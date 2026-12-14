CREATE POLICY "PDV read label logos" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'label-logos' AND (
  EXISTS (SELECT 1 FROM public.pdvs p WHERE p.id::text = (storage.foldername(name))[1] AND public.can_access_pdv((SELECT auth.uid()), p.id))
  OR EXISTS (SELECT 1 FROM public.label_pdv_print_settings s WHERE public.can_access_pdv((SELECT auth.uid()), s.pdv_id) AND position(name in s.settings::text) > 0)
));
CREATE POLICY "PDV upload label logos" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'label-logos' AND EXISTS (SELECT 1 FROM public.pdvs p WHERE p.id::text = (storage.foldername(name))[1] AND public.can_access_pdv((SELECT auth.uid()), p.id)));