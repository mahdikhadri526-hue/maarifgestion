CREATE TABLE public.stuff_control_slot_settings (
 pdv_id uuid PRIMARY KEY REFERENCES public.pdvs(id) ON DELETE CASCADE,
 slots text[] NOT NULL DEFAULT ARRAY['08h00','10h00','12h00','14h00','16h00','18h00','20h00','22h00','00h00']::text[],
 CONSTRAINT stuff_slots_valid CHECK (cardinality(slots) = 0 OR array_to_string(slots, ',') ~ '^([01][0-9]|2[0-3])h[0-5][0-9](,([01][0-9]|2[0-3])h[0-5][0-9])*$')
);
GRANT SELECT, INSERT, UPDATE ON public.stuff_control_slot_settings TO authenticated;
GRANT ALL ON public.stuff_control_slot_settings TO service_role;
ALTER TABLE public.stuff_control_slot_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY stuff_slots_read ON public.stuff_control_slot_settings FOR SELECT TO authenticated USING (public.can_access_pdv((select auth.uid()), pdv_id));
CREATE POLICY stuff_slots_insert ON public.stuff_control_slot_settings FOR INSERT TO authenticated WITH CHECK (public.is_admin((select auth.uid())) AND public.can_access_pdv((select auth.uid()), pdv_id));
CREATE POLICY stuff_slots_update ON public.stuff_control_slot_settings FOR UPDATE TO authenticated USING (public.is_admin((select auth.uid())) AND public.can_access_pdv((select auth.uid()), pdv_id)) WITH CHECK (public.is_admin((select auth.uid())) AND public.can_access_pdv((select auth.uid()), pdv_id));