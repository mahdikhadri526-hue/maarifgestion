CREATE TABLE public.label_pdv_print_settings (
  pdv_id uuid PRIMARY KEY REFERENCES public.pdvs(id) ON DELETE CASCADE,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.label_pdv_print_settings TO authenticated;
ALTER TABLE public.label_pdv_print_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY label_pdv_settings_read ON public.label_pdv_print_settings FOR SELECT TO authenticated
  USING ((SELECT has_any_role((SELECT auth.uid()))) AND can_access_pdv((SELECT auth.uid()), pdv_id));
CREATE POLICY label_pdv_settings_insert ON public.label_pdv_print_settings FOR INSERT TO authenticated
  WITH CHECK ((SELECT has_any_role((SELECT auth.uid()))) AND can_access_pdv((SELECT auth.uid()), pdv_id));
CREATE POLICY label_pdv_settings_update ON public.label_pdv_print_settings FOR UPDATE TO authenticated
  USING ((SELECT has_any_role((SELECT auth.uid()))) AND can_access_pdv((SELECT auth.uid()), pdv_id))
  WITH CHECK ((SELECT has_any_role((SELECT auth.uid()))) AND can_access_pdv((SELECT auth.uid()), pdv_id));
INSERT INTO public.label_pdv_print_settings (pdv_id, settings, updated_by, updated_at)
SELECT p.id, s.settings, s.user_id, s.updated_at
FROM public.label_print_settings s CROSS JOIN public.pdvs p
WHERE can_access_pdv(s.user_id, p.id)
ON CONFLICT (pdv_id) DO NOTHING;