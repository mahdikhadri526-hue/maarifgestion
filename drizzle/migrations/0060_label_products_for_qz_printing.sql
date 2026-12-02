CREATE TABLE public.label_products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 pdv_id uuid NOT NULL REFERENCES public.pdvs(id),
 name text NOT NULL CHECK (length(trim(name)) > 0),
 production_date date NOT NULL,
 dlc date NOT NULL CHECK (dlc >= production_date),
 lot text NOT NULL CHECK (length(trim(lot)) > 0),
 ingredients text NOT NULL CHECK (length(trim(ingredients)) > 0),
 allergens text NOT NULL CHECK (length(trim(allergens)) > 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.label_products TO authenticated;
GRANT ALL ON public.label_products TO service_role;
ALTER TABLE public.label_products ENABLE ROW LEVEL SECURITY;
CREATE INDEX label_products_pdv_idx ON public.label_products(pdv_id);
CREATE POLICY label_products_read ON public.label_products FOR SELECT TO authenticated USING (public.has_any_role(auth.uid()) AND public.can_access_pdv(auth.uid(), pdv_id));
CREATE POLICY label_products_insert ON public.label_products FOR INSERT TO authenticated WITH CHECK (public.can_manage_shared_catalog() AND public.can_access_pdv(auth.uid(), pdv_id));
CREATE POLICY label_products_update ON public.label_products FOR UPDATE TO authenticated USING (public.can_manage_shared_catalog() AND public.can_access_pdv(auth.uid(), pdv_id)) WITH CHECK (public.can_manage_shared_catalog() AND public.can_access_pdv(auth.uid(), pdv_id));
CREATE TRIGGER label_products_updated BEFORE UPDATE ON public.label_products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();