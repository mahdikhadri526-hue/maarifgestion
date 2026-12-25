CREATE OR REPLACE FUNCTION public.count_unread_pdv_handovers(p_pdv_id uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
 SELECT count(*) FROM public.pdv_handovers h
 WHERE h.pdv_id = p_pdv_id AND (select auth.uid()) IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM public.pdv_handover_reads r WHERE r.handover_id = h.id AND r.user_id = (select auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.count_unread_pdv_handovers(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.count_unread_pdv_handovers(uuid) TO authenticated;
CREATE INDEX IF NOT EXISTS pdv_handover_reads_user_handover_idx ON public.pdv_handover_reads(user_id, handover_id);