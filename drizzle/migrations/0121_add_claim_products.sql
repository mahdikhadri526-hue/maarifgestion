CREATE TABLE public.claim_products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 pdv_id uuid NOT NULL REFERENCES public.pdvs(id),
 name text NOT NULL CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 120),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX claim_products_pdv_name_idx ON public.claim_products (pdv_id, lower(name));
GRANT SELECT, INSERT ON public.claim_products TO authenticated;
GRANT ALL ON public.claim_products TO service_role;
ALTER TABLE public.claim_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read claim products for accessible PDV" ON public.claim_products FOR SELECT TO authenticated USING (public.can_access_pdv((select auth.uid()), pdv_id));
CREATE POLICY "Add claim products for accessible PDV" ON public.claim_products FOR INSERT TO authenticated WITH CHECK (public.can_access_pdv((select auth.uid()), pdv_id));