CREATE TABLE public.cash_count_options (pdv_id uuid NOT NULL REFERENCES public.pdvs(id), number integer NOT NULL CHECK(number>0 AND number<=9999), active boolean NOT NULL DEFAULT true, PRIMARY KEY(pdv_id,number));
GRANT SELECT,INSERT,UPDATE ON public.cash_count_options TO authenticated;
GRANT ALL ON public.cash_count_options TO service_role;
ALTER TABLE public.cash_count_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY "PDV reads count options" ON public.cash_count_options FOR SELECT TO authenticated USING(public.can_access_pdv((select auth.uid()),pdv_id));
CREATE POLICY "Admin adds count options" ON public.cash_count_options FOR INSERT TO authenticated WITH CHECK(public.has_role((select auth.uid()),'admin') AND public.can_access_pdv((select auth.uid()),pdv_id));
CREATE POLICY "Admin edits count options" ON public.cash_count_options FOR UPDATE TO authenticated USING(public.has_role((select auth.uid()),'admin') AND public.can_access_pdv((select auth.uid()),pdv_id)) WITH CHECK(public.has_role((select auth.uid()),'admin') AND public.can_access_pdv((select auth.uid()),pdv_id));
INSERT INTO public.cash_count_options(pdv_id,number) SELECT p.id,n FROM public.pdvs p CROSS JOIN generate_series(1,2) n;
ALTER TABLE public.cash_handovers ADD COLUMN count_number integer CHECK(count_number>0 AND count_number<=9999);
CREATE FUNCTION public.set_cash_count_number() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.count_number IS NOT NULL THEN
  PERFORM 1 FROM public.cash_count_options WHERE pdv_id=NEW.pdv_id AND number=NEW.count_number AND active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ce comptage n’est plus disponible pour ce PDV.' USING ERRCODE='23514'; END IF;
  NEW.count_type:=CASE WHEN NEW.count_number=2 THEN 'departure' ELSE 'arrival' END;
 END IF;
 RETURN NEW; END; $$;
CREATE TRIGGER a_set_cash_count_number BEFORE INSERT ON public.cash_handovers FOR EACH ROW EXECUTE FUNCTION public.set_cash_count_number();