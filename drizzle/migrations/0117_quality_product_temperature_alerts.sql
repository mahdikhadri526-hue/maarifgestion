CREATE OR REPLACE FUNCTION public.quality_temperature_alerts(_offset integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_quality_account(auth.uid()) THEN RAISE EXCEPTION 'Accès réservé au compte qualité' USING ERRCODE='42501'; END IF;
 IF _offset IS NULL OR _offset < 0 THEN RAISE EXCEPTION 'Page invalide' USING ERRCODE='22023'; END IF;
 SELECT jsonb_build_object('total', (SELECT count(*) FROM public.fridge_temperatures WHERE product_conformite='non_conforme'), 'rows', COALESCE((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.control_date DESC,a.created_at DESC,a.id DESC) FROM (SELECT t.id,p.name AS pdv_name,t.equipment_name,t.temperature_haut,t.temperature_bas,t.product_temperature,t.performed_by,t.control_date,t.slot,t.created_at FROM public.fridge_temperatures t JOIN public.pdvs p ON p.id=t.pdv_id WHERE t.product_conformite='non_conforme' ORDER BY t.control_date DESC,t.created_at DESC,t.id DESC LIMIT 25 OFFSET _offset) a), '[]'::jsonb)) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.quality_temperature_alerts(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quality_temperature_alerts(integer) TO authenticated;
CREATE INDEX IF NOT EXISTS fridge_product_nc_alerts_idx ON public.fridge_temperatures(control_date DESC,created_at DESC,id DESC) WHERE product_conformite='non_conforme';