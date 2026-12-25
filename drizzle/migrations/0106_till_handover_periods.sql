ALTER TABLE public.till_handovers ADD COLUMN period text CHECK (period IN ('morning','intermediate','evening'));
COMMENT ON COLUMN public.till_handovers.period IS 'Explicit cashier handover period: morning, intermediate or evening. Null preserves historical arrival/departure records and compatibility with older clients.';
CREATE FUNCTION public.set_till_handover_period() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.period IS NOT NULL THEN
  IF NEW.period NOT IN ('morning','intermediate','evening') THEN RAISE EXCEPTION 'Choisissez Matin, Intermédiaire ou Soir.' USING ERRCODE='23514'; END IF;
  NEW.count_type := CASE WHEN NEW.period='evening' THEN 'departure' ELSE 'arrival' END;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER a_set_till_handover_period BEFORE INSERT ON public.till_handovers FOR EACH ROW EXECUTE FUNCTION public.set_till_handover_period();