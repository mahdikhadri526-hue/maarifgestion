CREATE OR REPLACE FUNCTION public.has_pdv_permission(_user_id uuid, _pdv_id uuid, _permission_key text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT public.can_access_pdv(_user_id, _pdv_id) AND CASE
 WHEN public.is_admin(_user_id) OR public.is_regional_admin(_user_id)
 THEN public.has_permission(_user_id, _permission_key)
 WHEN EXISTS (SELECT 1 FROM public.user_permissions p WHERE p.user_id = _user_id AND p.permission_key = _permission_key AND NOT p.allowed) THEN false
 WHEN EXISTS (SELECT 1 FROM public.pdv_permissions p WHERE p.pdv_id = _pdv_id AND p.permission_key = _permission_key AND NOT p.allowed) THEN false
 ELSE EXISTS (SELECT 1 FROM public.user_permissions p WHERE p.user_id = _user_id AND p.permission_key = _permission_key AND p.allowed)
 OR EXISTS (SELECT 1 FROM public.pdv_permissions p WHERE p.pdv_id = _pdv_id AND p.permission_key = _permission_key AND p.allowed)
 END;
$$;
CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _permission_key text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT CASE
 WHEN _user_id IS NULL THEN false
 WHEN public.is_admin(_user_id) AND (
   EXISTS (SELECT 1 FROM auth.users u WHERE u.id = _user_id AND lower(u.email) = 'gestionmaarif1@gmail.com')
   OR NOT EXISTS (SELECT 1 FROM public.user_permissions p WHERE p.user_id = _user_id)
 ) THEN true
 WHEN public.is_admin(_user_id) OR public.is_regional_admin(_user_id)
 THEN EXISTS (SELECT 1 FROM public.user_permissions p WHERE p.user_id = _user_id AND p.permission_key = _permission_key AND p.allowed)
 WHEN EXISTS (SELECT 1 FROM public.user_permissions p WHERE p.user_id = _user_id AND p.permission_key = _permission_key AND NOT p.allowed) THEN false
 WHEN EXISTS (SELECT 1 FROM public.user_permissions p WHERE p.user_id = _user_id AND p.permission_key = _permission_key AND p.allowed) THEN true
 ELSE EXISTS (
   SELECT 1 FROM public.user_pdvs up JOIN public.pdvs d ON d.id = up.pdv_id AND d.active
   WHERE up.user_id = _user_id AND public.has_pdv_permission(_user_id, up.pdv_id, _permission_key)
 ) END;
$$;
REVOKE ALL ON FUNCTION public.has_pdv_permission(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_pdv_permission(uuid, uuid, text) TO authenticated, service_role;