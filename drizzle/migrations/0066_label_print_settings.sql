CREATE TABLE public.label_print_settings (
  user_id uuid PRIMARY KEY,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.label_print_settings TO authenticated;
GRANT ALL ON public.label_print_settings TO service_role;
ALTER TABLE public.label_print_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own label settings select" ON public.label_print_settings FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Own label settings insert" ON public.label_print_settings FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "Own label settings update" ON public.label_print_settings FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);