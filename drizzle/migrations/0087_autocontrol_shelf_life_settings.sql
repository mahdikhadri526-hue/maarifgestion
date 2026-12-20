CREATE TABLE public.autocontrol_shelf_life_settings (
 pdv_id uuid NOT NULL REFERENCES public.pdvs(id) ON DELETE CASCADE,
 control_key text NOT NULL,
 shelf_life_days integer NOT NULL CHECK (shelf_life_days BETWEEN 0 AND 3650),
 PRIMARY KEY (pdv_id, control_key),
 CONSTRAINT autocontrol_shelf_life_key CHECK (control_key IN ('Oranges/Bigarreaux confits:Orange confit', 'Oranges/Bigarreaux confits:Bigarreaux confits', 'Décoration', 'Panaché', 'Cornet/Tulipe/Gaufrette', 'Pâte à gaufre', 'Pâte à crêpe', 'Autre'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.autocontrol_shelf_life_settings TO authenticated;
GRANT ALL ON public.autocontrol_shelf_life_settings TO service_role;
ALTER TABLE public.autocontrol_shelf_life_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY autocontrol_shelf_life_read ON public.autocontrol_shelf_life_settings FOR SELECT TO authenticated USING (public.can_access_pdv(auth.uid(), pdv_id) AND public.has_pdv_permission(auth.uid(), pdv_id, 'view_autocontrol'));
CREATE POLICY autocontrol_shelf_life_insert ON public.autocontrol_shelf_life_settings FOR INSERT TO authenticated WITH CHECK (public.can_access_pdv(auth.uid(), pdv_id) AND public.has_pdv_permission(auth.uid(), pdv_id, 'edit_autocontrol'));
CREATE POLICY autocontrol_shelf_life_update ON public.autocontrol_shelf_life_settings FOR UPDATE TO authenticated USING (public.can_access_pdv(auth.uid(), pdv_id) AND public.has_pdv_permission(auth.uid(), pdv_id, 'edit_autocontrol')) WITH CHECK (public.can_access_pdv(auth.uid(), pdv_id) AND public.has_pdv_permission(auth.uid(), pdv_id, 'edit_autocontrol'));
CREATE POLICY autocontrol_shelf_life_delete ON public.autocontrol_shelf_life_settings FOR DELETE TO authenticated USING (public.can_access_pdv(auth.uid(), pdv_id) AND public.has_pdv_permission(auth.uid(), pdv_id, 'edit_autocontrol'));
COMMENT ON TABLE public.autocontrol_shelf_life_settings IS 'Durées des prochains autocontrôles uniquement ; aucune réécriture historique.';