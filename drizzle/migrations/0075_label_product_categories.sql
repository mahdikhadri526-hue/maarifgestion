CREATE TABLE public.label_categories (
 id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
 pdv_id uuid NOT NULL REFERENCES public.pdvs(id),
 name text NOT NULL CHECK (name = btrim(name) AND length(name) BETWEEN 1 AND 80),
 UNIQUE(pdv_id,name)
);
GRANT SELECT, INSERT ON public.label_categories TO authenticated;
GRANT ALL ON public.label_categories TO service_role;
ALTER TABLE public.label_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY label_categories_read ON public.label_categories FOR SELECT TO authenticated USING ((SELECT public.has_any_role(auth.uid())) AND public.can_access_pdv((SELECT auth.uid()),pdv_id));
CREATE POLICY label_categories_insert ON public.label_categories FOR INSERT TO authenticated WITH CHECK ((SELECT public.can_manage_shared_catalog()) AND public.can_access_pdv((SELECT auth.uid()),pdv_id));
INSERT INTO public.label_categories(pdv_id,name) SELECT id,'Tartes' FROM public.pdvs;
ALTER TABLE public.label_products ADD COLUMN category text NOT NULL DEFAULT 'Tartes';
ALTER TABLE public.label_products ADD CONSTRAINT label_products_category_pdv_fk FOREIGN KEY(pdv_id,category) REFERENCES public.label_categories(pdv_id,name);
CREATE INDEX label_products_category_idx ON public.label_products(pdv_id,category);
COMMENT ON COLUMN public.label_products.category IS 'Organization only; never included in printed label fields';