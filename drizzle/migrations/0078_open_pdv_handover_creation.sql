DROP POLICY "Managers can create PDV handovers" ON public.pdv_handovers;

CREATE POLICY "PDV members can create PDV handovers"
ON public.pdv_handovers FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND public.can_access_pdv(auth.uid(), pdv_id)
);

DROP POLICY "Managers can upload PDV handover audio" ON storage.objects;

CREATE POLICY "PDV members can upload PDV handover audio"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'pdv-handovers'
  AND EXISTS (
    SELECT 1 FROM public.pdvs p
    WHERE p.id::text = (storage.foldername(storage.objects.name))[1]
      AND public.can_access_pdv(auth.uid(), p.id)
  )
);