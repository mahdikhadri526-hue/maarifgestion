-- Integration checks run inside a rolled-back transaction: no stored permissions are changed.
BEGIN;
DO $$
DECLARE
  admin_id uuid;
  operator_id uuid;
  target_id uuid;
  flags_before jsonb;
  flags_after jsonb;
BEGIN
  SELECT user_id INTO admin_id FROM public.user_roles WHERE role = 'admin' LIMIT 1;
  SELECT user_id INTO operator_id FROM public.user_roles WHERE role = 'operator' LIMIT 1;
  SELECT id INTO target_id FROM public.pdvs ORDER BY id LIMIT 1;
  IF admin_id IS NULL OR operator_id IS NULL OR target_id IS NULL THEN
    RAISE EXCEPTION 'Fixtures administrateur/opérateur/PDV absentes';
  END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.id), '[]') INTO flags_before
  FROM public.pdv_permissions p WHERE pdv_id = target_id AND
    (permission_key LIKE 'cleaning_zone_off:%' OR permission_key LIKE 'fridge_zone_off:%' OR permission_key LIKE 'weekly_followup_off:%');
  PERFORM set_config('request.jwt.claim.sub', admin_id::text, true);
  PERFORM public.set_pdv_role_permissions(target_id, 'operator', ARRAY['view_weekly'], ARRAY['view_weekly','edit_weekly']);
  IF NOT EXISTS(SELECT 1 FROM public.pdv_permissions WHERE pdv_id=target_id AND permission_key='view_weekly' AND allowed) THEN
    RAISE EXCEPTION 'Permission view_weekly non enregistrée';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.pdv_permissions WHERE pdv_id=target_id AND permission_key='edit_weekly' AND NOT allowed) THEN
    RAISE EXCEPTION 'Permission edit_weekly non refusée';
  END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.id), '[]') INTO flags_after
  FROM public.pdv_permissions p WHERE pdv_id = target_id AND
    (permission_key LIKE 'cleaning_zone_off:%' OR permission_key LIKE 'fridge_zone_off:%' OR permission_key LIKE 'weekly_followup_off:%');
  IF flags_before IS DISTINCT FROM flags_after THEN RAISE EXCEPTION 'Réglages zones/suivis modifiés'; END IF;
  PERFORM set_config('request.jwt.claim.sub', operator_id::text, true);
  BEGIN
    PERFORM public.set_pdv_role_permissions(target_id, 'admin', ARRAY['edit_weekly'], ARRAY['edit_weekly']);
    RAISE EXCEPTION 'Opérateur autorisé à changer le rôle';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  BEGIN
    PERFORM public.set_pdv_role_permissions(target_id, 'admin', ARRAY['edit_weekly'], ARRAY['edit_weekly']);
    RAISE EXCEPTION 'Session absente autorisée à changer le rôle';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
ROLLBACK;