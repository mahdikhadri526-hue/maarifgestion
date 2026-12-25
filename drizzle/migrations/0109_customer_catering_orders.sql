CREATE TABLE public.customer_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), pdv_id uuid NOT NULL REFERENCES public.pdvs(id),
 order_kind text NOT NULL DEFAULT 'client', pickup_date date NOT NULL,
 customer_name text NOT NULL, phone text NOT NULL, taken_by text NOT NULL,
 delivered boolean NOT NULL DEFAULT false, paid boolean NOT NULL DEFAULT false,
 created_by uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX customer_orders_pdv_pickup_idx ON public.customer_orders(pdv_id,pickup_date,id);
CREATE INDEX customer_orders_creator_idx ON public.customer_orders(created_by);
GRANT SELECT,INSERT,UPDATE ON public.customer_orders TO authenticated;
GRANT ALL ON public.customer_orders TO service_role;
ALTER TABLE public.customer_orders ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.can_manage_customer_orders(_pdv_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT public.can_access_pdv((select auth.uid()),_pdv_id) AND ((select public.has_role((select auth.uid()),'admin')) OR (select public.has_role((select auth.uid()),'regional_admin')) OR (select public.has_role((select auth.uid()),'manager')) OR (select public.has_role((select auth.uid()),'operator'))) $$;
REVOKE ALL ON FUNCTION public.can_manage_customer_orders(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.can_manage_customer_orders(uuid) TO authenticated,service_role;
CREATE POLICY customer_orders_read ON public.customer_orders FOR SELECT TO authenticated USING (public.can_access_pdv((select auth.uid()),pdv_id));
CREATE POLICY customer_orders_insert ON public.customer_orders FOR INSERT TO authenticated WITH CHECK (created_by=(select auth.uid()) AND public.can_manage_customer_orders(pdv_id));
CREATE POLICY customer_orders_update ON public.customer_orders FOR UPDATE TO authenticated USING (public.can_manage_customer_orders(pdv_id)) WITH CHECK (public.can_manage_customer_orders(pdv_id));
CREATE TABLE public.customer_order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), customer_order_id uuid NOT NULL REFERENCES public.customer_orders(id) ON DELETE CASCADE,
 product_name text NOT NULL, quantity numeric NOT NULL, position integer NOT NULL DEFAULT 0
);
CREATE INDEX customer_order_items_order_idx ON public.customer_order_items(customer_order_id,position,id);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.customer_order_items TO authenticated;
GRANT ALL ON public.customer_order_items TO service_role;
ALTER TABLE public.customer_order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY customer_order_items_read ON public.customer_order_items FOR SELECT TO authenticated USING (customer_order_id IN (SELECT id FROM public.customer_orders));
CREATE POLICY customer_order_items_insert ON public.customer_order_items FOR INSERT TO authenticated WITH CHECK (customer_order_id IN (SELECT id FROM public.customer_orders WHERE public.can_manage_customer_orders(pdv_id)));
CREATE POLICY customer_order_items_update ON public.customer_order_items FOR UPDATE TO authenticated USING (customer_order_id IN (SELECT id FROM public.customer_orders WHERE public.can_manage_customer_orders(pdv_id))) WITH CHECK (customer_order_id IN (SELECT id FROM public.customer_orders WHERE public.can_manage_customer_orders(pdv_id)));
CREATE POLICY customer_order_items_delete ON public.customer_order_items FOR DELETE TO authenticated USING (customer_order_id IN (SELECT id FROM public.customer_orders WHERE public.can_manage_customer_orders(pdv_id)));
CREATE FUNCTION public.validate_customer_order() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.order_kind NOT IN ('client','traiteur') OR length(btrim(NEW.customer_name)) NOT BETWEEN 1 AND 120 OR length(btrim(NEW.phone)) NOT BETWEEN 1 AND 40 OR length(btrim(NEW.taken_by)) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Client, téléphone et personne ayant pris la commande obligatoires.' USING ERRCODE='23514'; END IF;
 IF TG_OP='UPDATE' AND (NEW.pdv_id<>OLD.pdv_id OR NEW.created_by<>OLD.created_by OR NEW.created_at<>OLD.created_at) THEN RAISE EXCEPTION 'Origine de la commande non modifiable.' USING ERRCODE='23514'; END IF;
 NEW.updated_at=now(); RETURN NEW; END $$;
CREATE TRIGGER validate_customer_order BEFORE INSERT OR UPDATE ON public.customer_orders FOR EACH ROW EXECUTE FUNCTION public.validate_customer_order();
CREATE FUNCTION public.validate_customer_order_item() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF length(btrim(NEW.product_name)) NOT BETWEEN 1 AND 160 OR NEW.quantity<=0 OR NEW.quantity>1000000 OR NEW.quantity::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Produit obligatoire et quantité positive.' USING ERRCODE='23514'; END IF; RETURN NEW; END $$;
CREATE TRIGGER validate_customer_order_item BEFORE INSERT OR UPDATE ON public.customer_order_items FOR EACH ROW EXECUTE FUNCTION public.validate_customer_order_item();
CREATE FUNCTION public.save_customer_order(p_pdv_id uuid,p_order_id uuid,p_input jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE v_id uuid; v_item jsonb; v_position integer=0; BEGIN
 IF NOT public.can_manage_customer_orders(p_pdv_id) THEN RAISE EXCEPTION 'Saisie non autorisée pour ce PDV.' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(p_input->'items') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Ajoutez au moins un produit.' USING ERRCODE='23514'; END IF;
 IF jsonb_array_length(p_input->'items') NOT BETWEEN 1 AND 100 OR coalesce(p_input->>'pickup_date','')='' THEN RAISE EXCEPTION 'Date et produits obligatoires (100 maximum).' USING ERRCODE='23514'; END IF;
 IF p_order_id IS NULL THEN
 INSERT INTO public.customer_orders(pdv_id,order_kind,pickup_date,customer_name,phone,taken_by,delivered,paid) VALUES(p_pdv_id,p_input->>'order_kind',(p_input->>'pickup_date')::date,btrim(p_input->>'customer_name'),btrim(p_input->>'phone'),btrim(p_input->>'taken_by'),(p_input->>'delivered')::boolean,(p_input->>'paid')::boolean) RETURNING id INTO v_id;
 ELSE
 UPDATE public.customer_orders SET order_kind=p_input->>'order_kind',pickup_date=(p_input->>'pickup_date')::date,customer_name=btrim(p_input->>'customer_name'),phone=btrim(p_input->>'phone'),taken_by=btrim(p_input->>'taken_by'),delivered=(p_input->>'delivered')::boolean,paid=(p_input->>'paid')::boolean WHERE id=p_order_id AND pdv_id=p_pdv_id RETURNING id INTO v_id;
 IF v_id IS NULL THEN RAISE EXCEPTION 'Commande inaccessible.' USING ERRCODE='42501'; END IF;
 DELETE FROM public.customer_order_items WHERE customer_order_id=v_id;
 END IF;
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_input->'items') LOOP
 INSERT INTO public.customer_order_items(customer_order_id,product_name,quantity,position) VALUES(v_id,btrim(v_item->>'product_name'),(v_item->>'quantity')::numeric,v_position); v_position=v_position+1;
 END LOOP; RETURN v_id;
 END $$;
REVOKE ALL ON FUNCTION public.save_customer_order(uuid,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_customer_order(uuid,uuid,jsonb) TO authenticated,service_role;