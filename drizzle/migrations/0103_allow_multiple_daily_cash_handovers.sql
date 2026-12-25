DROP INDEX IF EXISTS public.cash_handovers_daily_count_unique;
CREATE INDEX IF NOT EXISTS cash_handovers_day_idx ON public.cash_handovers (pdv_id, count_day, created_at DESC, id DESC);
CREATE OR REPLACE FUNCTION public.assign_daily_cash_count() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.count_type IS NULL OR NEW.count_type NOT IN ('arrival', 'departure') THEN
  RAISE EXCEPTION 'Choisissez Entrée ou Sortie.' USING ERRCODE = '23514';
 END IF;
 IF NEW.incoming_manager IS NULL OR length(trim(NEW.incoming_manager)) = 0 THEN
  RAISE EXCEPTION 'Renseignez le manager qui prend le coffre.' USING ERRCODE = '23514';
 END IF;
 NEW.cash_register := NULL;
 RETURN NEW;
END;
$$;