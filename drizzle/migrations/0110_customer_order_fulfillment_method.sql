ALTER TABLE public.customer_orders ADD COLUMN fulfillment_method text;
CREATE FUNCTION public.validate_customer_order_method() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.fulfillment_method IS NOT NULL AND NEW.fulfillment_method NOT IN ('delivery','pickup') THEN RAISE EXCEPTION 'Choisissez Livraison ou Récupération sur place.' USING ERRCODE='23514'; END IF;
 RETURN NEW; END $$;
CREATE TRIGGER validate_customer_order_method BEFORE INSERT OR UPDATE ON public.customer_orders FOR EACH ROW EXECUTE FUNCTION public.validate_customer_order_method();
CREATE OR REPLACE FUNCTION public.save_customer_order(p_pdv_id uuid,p_order_id uuid,p_input jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE v_id uuid; v_item jsonb; v_position integer=0; BEGIN
 IF NOT public.can_manage_customer_orders(p_pdv_id) THEN RAISE EXCEPTION 'Saisie non autorisée pour ce PDV.' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(p_input->'items') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Ajoutez au moins un produit.' USING ERRCODE='23514'; END IF;
 IF jsonb_array_length(p_input->'items') NOT BETWEEN 1 AND 100 OR coalesce(p_input->>'pickup_date','')='' THEN RAISE EXCEPTION 'Date et produits obligatoires (100 maximum).' USING ERRCODE='23514'; END IF;
 IF p_order_id IS NULL THEN
 INSERT INTO public.customer_orders(pdv_id,order_kind,pickup_date,customer_name,phone,taken_by,delivered,paid,fulfillment_method) VALUES(p_pdv_id,p_input->>'order_kind',(p_input->>'pickup_date')::date,btrim(p_input->>'customer_name'),btrim(p_input->>'phone'),btrim(p_input->>'taken_by'),(p_input->>'delivered')::boolean,(p_input->>'paid')::boolean,p_input->>'fulfillment_method') RETURNING id INTO v_id;
 ELSE
 UPDATE public.customer_orders SET order_kind=p_input->>'order_kind',pickup_date=(p_input->>'pickup_date')::date,customer_name=btrim(p_input->>'customer_name'),phone=btrim(p_input->>'phone'),taken_by=btrim(p_input->>'taken_by'),delivered=(p_input->>'delivered')::boolean,paid=(p_input->>'paid')::boolean,fulfillment_method=CASE WHEN p_input ? 'fulfillment_method' THEN p_input->>'fulfillment_method' ELSE fulfillment_method END WHERE id=p_order_id AND pdv_id=p_pdv_id RETURNING id INTO v_id;
 IF v_id IS NULL THEN RAISE EXCEPTION 'Commande inaccessible.' USING ERRCODE='42501'; END IF;
 DELETE FROM public.customer_order_items WHERE customer_order_id=v_id;
 END IF;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_input->'items') LOOP
 INSERT INTO public.customer_order_items(customer_order_id,product_name,quantity,position) VALUES(v_id,btrim(v_item->>'product_name'),(v_item->>'quantity')::numeric,v_position); v_position=v_position+1;
 END LOOP; RETURN v_id;
 END $$;