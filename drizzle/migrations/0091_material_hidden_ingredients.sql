CREATE TABLE public.material_hidden_ingredients (
  pdv_id uuid NOT NULL REFERENCES public.pdvs(id) ON DELETE CASCADE,
  ingredient_id text NOT NULL CHECK (char_length(ingredient_id) BETWEEN 1 AND 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (pdv_id, ingredient_id)
);
GRANT SELECT, INSERT, DELETE ON public.material_hidden_ingredients TO authenticated;
GRANT ALL ON public.material_hidden_ingredients TO service_role;
ALTER TABLE public.material_hidden_ingredients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "material_hidden select pdv" ON public.material_hidden_ingredients FOR SELECT TO authenticated
  USING (public.can_access_pdv((select auth.uid()), pdv_id));
CREATE POLICY "material_hidden insert pdv" ON public.material_hidden_ingredients FOR INSERT TO authenticated
  WITH CHECK (public.can_access_pdv((select auth.uid()), pdv_id));
CREATE POLICY "material_hidden delete pdv" ON public.material_hidden_ingredients FOR DELETE TO authenticated
  USING (public.can_access_pdv((select auth.uid()), pdv_id));