ALTER TABLE public.cash_handovers ADD COLUMN cash_register text CHECK (cash_register IN ('emporter', 'salle'));
COMMENT ON COLUMN public.cash_handovers.cash_register IS 'Caisse comptée (emporter ou salle) pour les PDV à deux caisses ; NULL = caisse unique ou historique.';
DROP INDEX public.cash_handovers_daily_count_unique;
CREATE UNIQUE INDEX cash_handovers_daily_count_unique ON public.cash_handovers (pdv_id, count_day, count_type, COALESCE(cash_register, '')) WHERE count_type IS NOT NULL;

CREATE OR REPLACE FUNCTION public.assign_daily_cash_count() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE day_key date; two_registers boolean;
BEGIN
 IF NEW.count_type IS NULL OR NEW.count_type NOT IN ('arrival', 'departure') THEN
  RAISE EXCEPTION 'Choisissez Entrée ou Sortie.' USING ERRCODE = '23514';
 END IF;
 IF NEW.incoming_manager IS NULL OR length(trim(NEW.incoming_manager)) = 0 THEN
  RAISE EXCEPTION 'Renseignez le manager qui prend le coffre.' USING ERRCODE = '23514';
 END IF;
 two_registers := EXISTS (SELECT 1 FROM public.pdv_permissions WHERE pdv_id = NEW.pdv_id AND permission_key = 'cash_two_registers' AND allowed);
 IF two_registers AND NEW.cash_register IS NULL THEN
  RAISE EXCEPTION 'Choisissez Emporter ou Salle.' USING ERRCODE = '23514';
 END IF;
 IF NOT two_registers THEN NEW.cash_register := NULL; END IF;
 day_key := (NEW.occurred_at AT TIME ZONE 'Africa/Casablanca')::date;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.pdv_id::text || ':' || day_key::text, 0));
 IF EXISTS (SELECT 1 FROM public.cash_handovers WHERE pdv_id = NEW.pdv_id AND count_day = day_key AND count_type = NEW.count_type AND cash_register IS NOT DISTINCT FROM NEW.cash_register) THEN
  RAISE EXCEPTION 'Ce comptage du coffre est déjà enregistré pour ce jour.' USING ERRCODE = '23505';
 END IF;
 RETURN NEW;
END;
$$;