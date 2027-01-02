CREATE FUNCTION public.quality_temperature_cases(_offset integer,_history boolean,_pdv_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_quality_account(auth.uid()) THEN
    RAISE EXCEPTION 'Accès réservé au compte qualité' USING ERRCODE='42501';
  END IF;
  IF _offset IS NULL OR _offset<0 OR _history IS NULL THEN
    RAISE EXCEPTION 'Page invalide' USING ERRCODE='22023';
  END IF;
  SELECT jsonb_build_object(
    'total',(SELECT count(*) FROM public.fridge_temperatures t WHERE t.product_conformite='non_conforme' AND (t.quality_completed_at IS NOT NULL)=_history AND (_pdv_id IS NULL OR t.pdv_id=_pdv_id)),
    'rows',coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.control_date DESC,a.created_at DESC,a.id DESC) FROM (
      SELECT t.id,p.name AS pdv_name,t.equipment_name,t.temperature_haut,t.temperature_bas,t.product_temperature,t.performed_by,t.control_date,t.slot,t.created_at,t.quality_corrective_action,t.quality_completed_at
      FROM public.fridge_temperatures t JOIN public.pdvs p ON p.id=t.pdv_id
      WHERE t.product_conformite='non_conforme' AND (t.quality_completed_at IS NOT NULL)=_history AND (_pdv_id IS NULL OR t.pdv_id=_pdv_id)
      ORDER BY t.control_date DESC,t.created_at DESC,t.id DESC LIMIT 25 OFFSET _offset
    ) a),'[]'::jsonb),
    'pdvs',coalesce((SELECT jsonb_agg(jsonb_build_object('id',v.id,'name',v.name) ORDER BY v.name) FROM (
      SELECT DISTINCT p.id,p.name FROM public.fridge_temperatures t JOIN public.pdvs p ON p.id=t.pdv_id WHERE t.product_conformite='non_conforme'
    ) v),'[]'::jsonb)
  ) INTO result;
  RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.quality_temperature_cases(_offset integer DEFAULT 0,_history boolean DEFAULT false) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.quality_temperature_cases(_offset,_history,NULL::uuid) $$;
CREATE FUNCTION public.quality_temperature_alerts(_offset integer,_pdv_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.quality_temperature_cases(_offset,false,_pdv_id) $$;
REVOKE ALL ON FUNCTION public.quality_temperature_cases(integer,boolean,uuid),public.quality_temperature_alerts(integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.quality_temperature_cases(integer,boolean,uuid),public.quality_temperature_alerts(integer,uuid) TO authenticated;
CREATE INDEX fridge_quality_pdv_idx ON public.fridge_temperatures(pdv_id,quality_completed_at,control_date DESC,created_at DESC,id DESC) WHERE product_conformite='non_conforme';