CREATE TABLE public.fridge_temperature_limits (
  pdv_id uuid NOT NULL REFERENCES public.pdvs(id) ON DELETE CASCADE,
  equipment_code text NOT NULL,
  temp_min numeric,
  temp_max numeric,
  product_temp_min numeric,
  product_temp_max numeric,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (pdv_id, equipment_code),
  CONSTRAINT fridge_limits_range CHECK (temp_min IS NULL OR temp_max IS NULL OR temp_min <= temp_max),
  CONSTRAINT fridge_limits_product_range CHECK (product_temp_min IS NULL OR product_temp_max IS NULL OR product_temp_min <= product_temp_max)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fridge_temperature_limits TO authenticated;
GRANT ALL ON public.fridge_temperature_limits TO service_role;
ALTER TABLE public.fridge_temperature_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY fridge_limits_read ON public.fridge_temperature_limits FOR SELECT TO authenticated
  USING ((SELECT public.has_any_role((SELECT auth.uid()))) AND public.can_access_pdv((SELECT auth.uid()), pdv_id));
CREATE POLICY fridge_limits_insert ON public.fridge_temperature_limits FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin((SELECT auth.uid()))));
CREATE POLICY fridge_limits_update ON public.fridge_temperature_limits FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin((SELECT auth.uid()))))
  WITH CHECK ((SELECT public.is_admin((SELECT auth.uid()))));
CREATE POLICY fridge_limits_delete ON public.fridge_temperature_limits FOR DELETE TO authenticated
  USING ((SELECT public.is_admin((SELECT auth.uid()))));

ALTER TABLE public.fridge_temperatures
  ADD COLUMN product_temperature numeric,
  ADD COLUMN product_conformite text;