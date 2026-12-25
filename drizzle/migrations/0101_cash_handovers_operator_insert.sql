DROP POLICY "PDV managers create cash handovers" ON public.cash_handovers;
CREATE POLICY "PDV staff create cash handovers" ON public.cash_handovers FOR INSERT TO authenticated
WITH CHECK (
  created_by = (SELECT auth.uid())
  AND public.can_access_pdv((SELECT auth.uid()), pdv_id)
  AND ((SELECT public.has_role((SELECT auth.uid()), 'operator'::app_role))
    OR (SELECT public.has_role((SELECT auth.uid()), 'manager'::app_role))
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::app_role))
    OR (SELECT public.has_role((SELECT auth.uid()), 'regional_admin'::app_role)))
);