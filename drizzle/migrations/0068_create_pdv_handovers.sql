CREATE TABLE public.pdv_handovers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pdv_id uuid NOT NULL REFERENCES public.pdvs(id),
  kind text NOT NULL CHECK (kind IN ('written', 'voice')),
  manager_name text NOT NULL CHECK (length(btrim(manager_name)) > 0),
  occurred_at timestamp with time zone NOT NULL DEFAULT now(),
  message text,
  audio_path text,
  audio_mime_type text,
  audio_duration_seconds integer CHECK (audio_duration_seconds IS NULL OR audio_duration_seconds > 0),
  expires_at timestamp with time zone,
  created_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT pdv_handovers_written_fields CHECK (
    kind <> 'written' OR (message IS NOT NULL AND length(btrim(message)) > 0 AND audio_path IS NULL AND expires_at IS NULL)
  ),
  CONSTRAINT pdv_handovers_voice_fields CHECK (
    kind <> 'voice' OR (audio_path IS NOT NULL AND audio_mime_type IS NOT NULL AND expires_at IS NOT NULL)
  )
);

GRANT SELECT, INSERT ON public.pdv_handovers TO authenticated;
GRANT ALL ON public.pdv_handovers TO service_role;

CREATE INDEX pdv_handovers_pdv_occurred_idx ON public.pdv_handovers (pdv_id, occurred_at DESC);
CREATE INDEX pdv_handovers_voice_expiry_idx ON public.pdv_handovers (expires_at) WHERE kind = 'voice';

CREATE OR REPLACE FUNCTION public.set_pdv_handover_retention()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.kind = 'voice' THEN
    NEW.expires_at := NEW.created_at + interval '15 days';
  ELSE
    NEW.expires_at := NULL;
    NEW.audio_path := NULL;
    NEW.audio_mime_type := NULL;
    NEW.audio_duration_seconds := NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER pdv_handovers_retention
BEFORE INSERT ON public.pdv_handovers
FOR EACH ROW EXECUTE FUNCTION public.set_pdv_handover_retention();

ALTER TABLE public.pdv_handovers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "PDV members can read current handovers"
ON public.pdv_handovers FOR SELECT TO authenticated
USING (
  public.can_access_pdv(auth.uid(), pdv_id)
  AND (kind = 'written' OR expires_at > now())
);

CREATE POLICY "Managers can create PDV handovers"
ON public.pdv_handovers FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND public.can_access_pdv(auth.uid(), pdv_id)
  AND (
    public.has_role(auth.uid(), 'manager')
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'regional_admin')
  )
);

CREATE POLICY "PDV members can read current handover audio"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'pdv-handovers'
  AND EXISTS (
    SELECT 1 FROM public.pdv_handovers h
    WHERE h.audio_path = storage.objects.name
      AND h.kind = 'voice'
      AND h.expires_at > now()
      AND public.can_access_pdv(auth.uid(), h.pdv_id)
  )
);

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
    WHERE p.id::text = (storage.foldername(name))[1]
      AND public.can_access_pdv(auth.uid(), p.id)
  )
);