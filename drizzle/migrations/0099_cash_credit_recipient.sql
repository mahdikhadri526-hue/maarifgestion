CREATE OR REPLACE FUNCTION public.validate_cash_credit_recipient()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE item jsonb;
BEGIN
 FOR item IN SELECT value FROM jsonb_array_elements(NEW.credits) LOOP
  IF jsonb_typeof(item->'recipient') IS DISTINCT FROM 'string' OR length(trim(item->>'recipient')) = 0 THEN
   RAISE EXCEPTION 'Chaque crédit doit indiquer la personne qui l’a pris.' USING ERRCODE = '23514';
  END IF;
 END LOOP;
 RETURN NEW;
END;
$$;
CREATE TRIGGER validate_cash_credit_recipient_before_insert BEFORE INSERT ON public.cash_handovers FOR EACH ROW EXECUTE FUNCTION public.validate_cash_credit_recipient();