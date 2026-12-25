CREATE TABLE public.till_cashiers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), pdv_id uuid NOT NULL REFERENCES public.pdvs(id),
 name text NOT NULL CHECK (length(trim(name)) > 0), active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(pdv_id,name)
);
GRANT SELECT,INSERT,UPDATE ON public.till_cashiers TO authenticated;
GRANT ALL ON public.till_cashiers TO service_role;
ALTER TABLE public.till_cashiers ENABLE ROW LEVEL SECURITY;
CREATE INDEX till_cashiers_pdv_idx ON public.till_cashiers(pdv_id);
CREATE POLICY "PDV members read cashiers" ON public.till_cashiers FOR SELECT TO authenticated USING (public.can_access_pdv((select auth.uid()),pdv_id));
CREATE POLICY "Only admins add cashiers" ON public.till_cashiers FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()),'admin') AND public.can_access_pdv((select auth.uid()),pdv_id));
CREATE POLICY "Only admins edit cashiers" ON public.till_cashiers FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()),'admin') AND public.can_access_pdv((select auth.uid()),pdv_id)) WITH CHECK (public.has_role((select auth.uid()),'admin') AND public.can_access_pdv((select auth.uid()),pdv_id));
CREATE TABLE public.till_handovers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), pdv_id uuid NOT NULL REFERENCES public.pdvs(id), cashier_id uuid NOT NULL REFERENCES public.till_cashiers(id), incoming_manager text NOT NULL,
 occurred_at timestamptz NOT NULL, count_day date GENERATED ALWAYS AS ((occurred_at AT TIME ZONE 'Africa/Casablanca')::date) STORED,
 count_type text NOT NULL CHECK (count_type IN ('arrival','departure')), denominations jsonb NOT NULL,
 denominations_in_dirhams boolean NOT NULL DEFAULT true CHECK (denominations_in_dirhams), large_notes_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (large_notes_amount >= 0),
 credits jsonb NOT NULL DEFAULT '[]'::jsonb, created_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN public.till_handovers.incoming_manager IS 'Snapshot of the selected cashier name, using the shared monetary handover field contract.';
GRANT SELECT,INSERT ON public.till_handovers TO authenticated;
GRANT ALL ON public.till_handovers TO service_role;
ALTER TABLE public.till_handovers ENABLE ROW LEVEL SECURITY;
CREATE INDEX till_handovers_pdv_created_idx ON public.till_handovers(pdv_id,created_at DESC,id DESC);
CREATE INDEX till_handovers_day_idx ON public.till_handovers(pdv_id,count_day,created_at DESC,id DESC);
CREATE INDEX till_handovers_cashier_idx ON public.till_handovers(cashier_id);
CREATE INDEX till_handovers_creator_idx ON public.till_handovers(created_by);
CREATE POLICY "PDV members read till handovers" ON public.till_handovers FOR SELECT TO authenticated USING (public.can_access_pdv((select auth.uid()),pdv_id));
CREATE POLICY "PDV staff create till handovers" ON public.till_handovers FOR INSERT TO authenticated WITH CHECK (created_by=(select auth.uid()) AND public.can_access_pdv((select auth.uid()),pdv_id) AND (public.has_role((select auth.uid()),'operator') OR public.has_role((select auth.uid()),'manager') OR public.has_role((select auth.uid()),'admin') OR public.has_role((select auth.uid()),'regional_admin')));
CREATE FUNCTION public.validate_till_cashier() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 SELECT name INTO NEW.incoming_manager FROM public.till_cashiers WHERE id=NEW.cashier_id AND pdv_id=NEW.pdv_id AND active;
 IF NEW.incoming_manager IS NULL THEN RAISE EXCEPTION 'Choisissez un caissier actif ajouté par l’administrateur pour ce PDV.' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER a_validate_till_cashier BEFORE INSERT ON public.till_handovers FOR EACH ROW EXECUTE FUNCTION public.validate_till_cashier();
CREATE TRIGGER b_validate_till_amounts BEFORE INSERT ON public.till_handovers FOR EACH ROW EXECUTE FUNCTION public.validate_cash_handover();
CREATE TRIGGER c_validate_till_credit_recipient BEFORE INSERT ON public.till_handovers FOR EACH ROW EXECUTE FUNCTION public.validate_cash_credit_recipient();
ALTER PUBLICATION supabase_realtime ADD TABLE public.till_cashiers;