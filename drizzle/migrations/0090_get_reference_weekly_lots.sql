CREATE OR REPLACE FUNCTION public.get_reference_weekly_lots(_article text)
RETURNS TABLE (
  id uuid,
  week_start text,
  day_of_week text,
  row_index integer,
  stock_initial numeric,
  entrees numeric,
  sorties numeric,
  lot_number text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    wt.id,
    wt.week_start,
    wt.day_of_week,
    wt.row_index,
    wt.stock_initial,
    wt.entrees,
    wt.sorties,
    wt.lot_number
  FROM public.weekly_tracking wt
  WHERE public.has_any_role(auth.uid())
    AND wt.pdv_id = '00000000-0000-0000-0000-000000000001'::uuid
    AND wt.fiche_type = 'Mouvement glaces & tartes'
    AND wt.article = _article;
$$;

REVOKE EXECUTE ON FUNCTION public.get_reference_weekly_lots(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_reference_weekly_lots(text) TO authenticated, service_role;