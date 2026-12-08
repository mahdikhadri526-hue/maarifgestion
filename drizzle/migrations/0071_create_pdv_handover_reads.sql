CREATE TABLE public.pdv_handover_reads (
  handover_id uuid NOT NULL REFERENCES public.pdv_handovers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (handover_id, user_id)
);
GRANT SELECT, INSERT ON public.pdv_handover_reads TO authenticated;
GRANT ALL ON public.pdv_handover_reads TO service_role;
ALTER TABLE public.pdv_handover_reads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own handover reads" ON public.pdv_handover_reads FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users mark accessible handovers read" ON public.pdv_handover_reads FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.pdv_handovers h WHERE h.id = handover_id AND public.can_access_pdv(auth.uid(), h.pdv_id)));