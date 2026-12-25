ALTER TABLE public.customer_orders ADD COLUMN pickup_time time;
CREATE OR REPLACE FUNCTION public.save_customer_order(p_pdv_id uuid,p_order_id uuid,p_input jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE v_id uuid; v_item jsonb; v_position integer=0; v_key text; BEGIN
 IF NOT public.can_manage_customer_orders(p_pdv_id) THEN RAISE EXCEPTION 'Saisie non autorisée pour ce PDV.' USING ERRCODE='42501'; END IF;
 FOREACH v_key IN ARRAY ARRAY['order_kind','fulfillment_method','pickup_date','customer_name','phone','taken_by'] LOOP
 IF jsonb_typeof(p_input->v_key) IS DISTINCT FROM 'string' OR btrim(coalesce(p_input->>v_key,''))='' THEN RAISE EXCEPTION 'Remplissez toutes les cases de la commande.' USING ERRCODE='23514'; END IF;
 END LOOP;
 IF p_input ? 'pickup_time' AND (jsonb_typeof(p_input->'pickup_time') IS DISTINCT FROM 'string' OR coalesce(p_input->>'pickup_time','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:00)?$') THEN RAISE EXCEPTION 'Renseignez l’heure de récupération.' USING ERRCODE='23514'; END IF;
 IF p_input->>'order_kind' NOT IN ('client','traiteur') OR p_input->>'fulfillment_method' NOT IN ('delivery','pickup') OR jsonb_typeof(p_input->'delivered') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p_input->'paid') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Choisissez le type, le mode de remise et les deux statuts.' USING ERRCODE='23514'; END IF;
 IF jsonb_typeof(p_input->'items') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Ajoutez au moins un produit.' USING ERRCODE='23514'; END IF;
 IF jsonb_array_length(p_input->'items') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Ajoutez au moins un produit (100 maximum).' USING ERRCODE='23514'; END IF;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_input->'items') LOOP
 IF jsonb_typeof(v_item->'product_name') IS DISTINCT FROM 'string' OR btrim(coalesce(v_item->>'product_name',''))='' OR jsonb_typeof(v_item->'quantity') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Remplissez chaque produit et sa quantité.' USING ERRCODE='23514'; END IF;
 END LOOP;
 IF p_order_id IS NULL THEN
 INSERT INTO public.customer_orders(pdv_id,order_kind,pickup_date,pickup_time,customer_name,phone,taken_by,delivered,paid,fulfillment_method) VALUES(p_pdv_id,p_input->>'order_kind',(p_input->>'pickup_date')::date,(p_input->>'pickup_time')::time,btrim(p_input->>'customer_name'),btrim(p_input->>'phone'),btrim(p_input->>'taken_by'),(p_input->>'delivered')::boolean,(p_input->>'paid')::boolean,p_input->>'fulfillment_method') RETURNING id INTO v_id;
 ELSE
 UPDATE public.customer_orders SET order_kind=p_input->>'order_kind',pickup_date=(p_input->>'pickup_date')::date,pickup_time=CASE WHEN p_input ? 'pickup_time' THEN (p_input->>'pickup_time')::time ELSE pickup_time END,customer_name=btrim(p_input->>'customer_name'),phone=btrim(p_input->>'phone'),taken_by=btrim(p_input->>'taken_by'),delivered=(p_input->>'delivered')::boolean,paid=(p_input->>'paid')::boolean,fulfillment_method=p_input->>'fulfillment_method' WHERE id=p_order_id AND pdv_id=p_pdv_id RETURNING id INTO v_id;
 IF v_id IS NULL THEN RAISE EXCEPTION 'Commande inaccessible.' USING ERRCODE='42501'; END IF;
 DELETE FROM public.customer_order_items WHERE customer_order_id=v_id;
 END IF;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_input->'items') LOOP
 INSERT INTO public.customer_order_items(customer_order_id,product_name,quantity,position) VALUES(v_id,btrim(v_item->>'product_name'),(v_item->>'quantity')::numeric,v_position); v_position=v_position+1;
 END LOOP; RETURN v_id;
 END $$;
CREATE FUNCTION public.customer_order_alert_due(p_date date,p_time time,p_delivered boolean,p_now timestamptz DEFAULT now()) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT NOT p_delivered AND CASE WHEN p_time IS NULL THEN p_date=(p_now AT TIME ZONE 'Africa/Casablanca')::date ELSE (p_date+p_time) AT TIME ZONE 'Africa/Casablanca' <= p_now+interval '24 hours' END $$;
CREATE FUNCTION public.count_due_customer_orders(p_pdv_id uuid) RETURNS bigint LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT count(*) FROM public.customer_orders WHERE pdv_id=p_pdv_id AND public.customer_order_alert_due(pickup_date,pickup_time,delivered) $$;
REVOKE ALL ON FUNCTION public.customer_order_alert_due(date,time,boolean,timestamptz),public.count_due_customer_orders(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.customer_order_alert_due(date,time,boolean,timestamptz),public.count_due_customer_orders(uuid) TO authenticated,service_role;