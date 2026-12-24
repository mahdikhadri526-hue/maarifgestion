CREATE OR REPLACE FUNCTION public.assign_daily_cash_count() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE day_key date; has_arrival boolean; has_departure boolean;
BEGIN
  day_key := (NEW.occurred_at AT TIME ZONE 'Africa/Casablanca')::date;
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.pdv_id::text || ':' || day_key::text, 0));
  SELECT coalesce(bool_or(count_type = 'arrival'), false), coalesce(bool_or(count_type = 'departure'), false)
    INTO has_arrival, has_departure FROM public.cash_handovers
    WHERE pdv_id = NEW.pdv_id AND count_day = day_key;
  IF NOT has_arrival THEN NEW.count_type := 'arrival';
  ELSIF NOT has_departure THEN NEW.count_type := 'departure';
  ELSE RAISE EXCEPTION 'Les deux comptages du coffre sont déjà enregistrés pour ce jour.' USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER assign_daily_cash_count BEFORE INSERT ON public.cash_handovers FOR EACH ROW EXECUTE FUNCTION public.assign_daily_cash_count();