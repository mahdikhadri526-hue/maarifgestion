DROP POLICY "Managers can upload PDV handover audio" ON storage.objects;

CREATE POLICY "Managers can upload PDV handover audio"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'pdv-handovers'
  AND (
    public.has_role(auth.uid(), 'manager')
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'regional_admin')
  )
  AND EXISTS (
    SELECT 1 FROM public.pdvs p
    WHERE p.id::text = (storage.foldername(storage.objects.name))[1]
      AND public.can_access_pdv(auth.uid(), p.id)
  )
);