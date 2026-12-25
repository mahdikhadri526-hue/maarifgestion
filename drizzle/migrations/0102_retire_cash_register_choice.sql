CREATE OR REPLACE FUNCTION public.assign_daily_cash_count() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE day_key date;
BEGIN
 IF NEW.count_type IS NULL OR NEW.count_type NOT IN ('arrival', 'departure') THEN
  RAISE EXCEPTION 'Choisissez Entrée ou Sortie.' USING ERRCODE = '23514';
 END IF;
 IF NEW.incoming_manager IS NULL OR length(trim(NEW.incoming_manager)) = 0 THEN
  RAISE EXCEPTION 'Renseignez le manager qui prend le coffre.' USING ERRCODE = '23514';
 END IF;
 NEW.cash_register := NULL;
 day_key := (NEW.occurred_at AT TIME ZONE 'Africa/Casablanca')::date;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.pdv_id::text || ':' || day_key::text, 0));
 IF EXISTS (SELECT 1 FROM public.cash_handovers WHERE pdv_id = NEW.pdv_id AND count_day = day_key AND count_type = NEW.count_type AND cash_register IS NULL) THEN
  RAISE EXCEPTION 'Ce comptage du coffre est déjà enregistré pour ce jour.' USING ERRCODE = '23505';
 END IF;
 RETURN NEW;
END;
$$;
COMMENT ON COLUMN public.cash_handovers.cash_register IS 'DEPRECATED: caisse conservée uniquement pour les anciens comptages ; les nouvelles passations utilisent un coffre unique.';