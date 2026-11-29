CREATE OR REPLACE FUNCTION public.set_pdv_role_permissions(_pdv_id uuid, _role public.app_role, _keys text[], _all_keys text[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Seul un administrateur peut modifier le rôle du PDV' USING ERRCODE = '42501';
  END IF;
  IF _keys IS NULL OR _all_keys IS NULL OR NOT (_keys <@ _all_keys) OR EXISTS (
    SELECT 1 FROM unnest(_all_keys) k WHERE k IS NULL OR k LIKE 'cleaning_zone_off:%' OR k LIKE 'fridge_zone_off:%' OR k LIKE 'weekly_followup_off:%'
  ) THEN
    RAISE EXCEPTION 'Liste de permissions invalide';
  END IF;
  UPDATE public.pdvs SET default_role = _role WHERE id = _pdv_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'PDV introuvable'; END IF;
  INSERT INTO public.pdv_permissions (pdv_id, permission_key, allowed)
  SELECT _pdv_id, k, k = ANY(_keys) FROM (SELECT DISTINCT unnest(_all_keys) k) keys
  ON CONFLICT (pdv_id, permission_key) DO UPDATE SET allowed = EXCLUDED.allowed;
END;
$$;
REVOKE ALL ON FUNCTION public.set_pdv_role_permissions(uuid, public.app_role, text[], text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_pdv_role_permissions(uuid, public.app_role, text[], text[]) TO authenticated, service_role;