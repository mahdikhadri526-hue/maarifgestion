ALTER TABLE public.cash_count_options ADD COLUMN label text CHECK(label IS NULL OR length(trim(label)) BETWEEN 1 AND 80);
ALTER TABLE public.cash_handovers ADD COLUMN count_label text;
CREATE TABLE public.till_count_options(pdv_id uuid NOT NULL REFERENCES public.pdvs(id), number integer NOT NULL CHECK(number BETWEEN 1 AND 9999), label text NOT NULL CHECK(length(trim(label)) BETWEEN 1 AND 80), active boolean NOT NULL DEFAULT true, PRIMARY KEY(pdv_id,number));
GRANT SELECT,INSERT,UPDATE ON public.till_count_options TO authenticated;
GRANT ALL ON public.till_count_options TO service_role;
ALTER TABLE public.till_count_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY "PDV reads till options" ON public.till_count_options FOR SELECT TO authenticated USING(public.can_access_pdv((select auth.uid()),pdv_id));
CREATE POLICY "Admin adds till options" ON public.till_count_options FOR INSERT TO authenticated WITH CHECK(public.has_role((select auth.uid()),'admin') AND public.can_access_pdv((select auth.uid()),pdv_id));
CREATE POLICY "Admin edits till options" ON public.till_count_options FOR UPDATE TO authenticated USING(public.has_role((select auth.uid()),'admin') AND public.can_access_pdv((select auth.uid()),pdv_id)) WITH CHECK(public.has_role((select auth.uid()),'admin') AND public.can_access_pdv((select auth.uid()),pdv_id));
INSERT INTO public.till_count_options(pdv_id,number,label) SELECT p.id,v.n,v.label FROM public.pdvs p CROSS JOIN (VALUES(1,'Matin'),(2,'Intermédiaire'),(3,'Soir')) v(n,label);
ALTER TABLE public.till_handovers ADD COLUMN count_number integer CHECK(count_number BETWEEN 1 AND 9999), ADD COLUMN count_label text;
CREATE OR REPLACE FUNCTION public.set_cash_count_number() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.count_number IS NOT NULL THEN
  SELECT coalesce(label,'Comptage '||number) INTO NEW.count_label FROM public.cash_count_options WHERE pdv_id=NEW.pdv_id AND number=NEW.count_number AND active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ce comptage n’est plus disponible pour ce PDV.' USING ERRCODE='23514'; END IF;
  NEW.count_type:=CASE WHEN NEW.count_number=2 THEN 'departure' ELSE 'arrival' END;
 END IF; RETURN NEW; END; $$;
CREATE FUNCTION public.set_till_count_option() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN
 IF NEW.count_number IS NOT NULL THEN
  SELECT label INTO NEW.count_label FROM public.till_count_options WHERE pdv_id=NEW.pdv_id AND number=NEW.count_number AND active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ce choix n’est plus disponible pour ce PDV.' USING ERRCODE='23514'; END IF;
  NEW.period:=CASE WHEN NEW.count_number=2 THEN 'intermediate' WHEN NEW.count_number=3 THEN 'evening' ELSE 'morning' END;
  NEW.count_type:=CASE WHEN NEW.count_number=3 THEN 'departure' ELSE 'arrival' END;
 END IF; RETURN NEW; END; $$;
CREATE TRIGGER a_0_set_till_count_option BEFORE INSERT ON public.till_handovers FOR EACH ROW EXECUTE FUNCTION public.set_till_count_option();