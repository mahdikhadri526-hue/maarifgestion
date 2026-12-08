ALTER TABLE public.pdv_handovers DROP CONSTRAINT pdv_handovers_voice_fields;

ALTER TABLE public.pdv_handovers ADD CONSTRAINT pdv_handovers_voice_fields CHECK (
  kind <> 'voice' OR (
    expires_at IS NOT NULL
    AND (
      (audio_path IS NULL AND audio_mime_type IS NULL AND audio_duration_seconds IS NULL)
      OR (audio_path IS NOT NULL AND audio_mime_type IS NOT NULL)
    )
  )
);

DROP POLICY "PDV members can read current handovers" ON public.pdv_handovers;
CREATE POLICY "PDV members can read handovers"
ON public.pdv_handovers FOR SELECT TO authenticated
USING (public.can_access_pdv(auth.uid(), pdv_id));