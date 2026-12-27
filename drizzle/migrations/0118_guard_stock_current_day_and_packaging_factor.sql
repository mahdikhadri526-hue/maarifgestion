CREATE OR REPLACE FUNCTION public.guard_stock_current_day() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE today_date date := (now() AT TIME ZONE 'Africa/Casablanca')::date; old_day date; new_day date;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  IF public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;
  IF TG_TABLE_NAME = 'stock_movements' THEN
    IF TG_OP <> 'INSERT' AND OLD.source = 'regularisation' THEN old_day := left(OLD.date,10)::date; END IF;
    IF TG_OP <> 'DELETE' AND NEW.source = 'regularisation' THEN new_day := left(NEW.date,10)::date; END IF;
  ELSIF TG_TABLE_NAME = 'mise_en_place_stocks' THEN
    IF TG_OP <> 'INSERT' THEN old_day := coalesce(OLD.entry_date, OLD.week_start); END IF;
    IF TG_OP <> 'DELETE' THEN new_day := coalesce(NEW.entry_date, NEW.week_start); END IF;
  ELSE
    IF TG_OP <> 'INSERT' THEN old_day := OLD.opening_date; END IF;
    IF TG_OP <> 'DELETE' THEN new_day := NEW.opening_date; END IF;
  END IF;
  IF (old_day IS NOT NULL AND old_day <> today_date) OR (new_day IS NOT NULL AND new_day <> today_date) THEN
    RAISE EXCEPTION 'Seul l’administrateur peut modifier un autre jour que le jour en cours.';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
REVOKE ALL ON FUNCTION public.guard_stock_current_day() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guard_stock_current_day() TO authenticated;
CREATE TRIGGER guard_stock_current_day BEFORE INSERT OR UPDATE OR DELETE ON public.stock_movements FOR EACH ROW EXECUTE FUNCTION public.guard_stock_current_day();
CREATE TRIGGER guard_mep_current_day BEFORE INSERT OR UPDATE OR DELETE ON public.mise_en_place_stocks FOR EACH ROW EXECUTE FUNCTION public.guard_stock_current_day();
CREATE TRIGGER guard_stock_opening_current_day BEFORE INSERT OR UPDATE OR DELETE ON public.stock_total_openings FOR EACH ROW EXECUTE FUNCTION public.guard_stock_current_day();
CREATE OR REPLACE FUNCTION public.guard_stock_pieces_per_kg() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE changed boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  IF public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;
  IF TG_OP = 'INSERT' THEN changed := coalesce(NEW.pieces_per_kg,'') <> '';
  ELSIF TG_OP = 'DELETE' THEN changed := coalesce(OLD.pieces_per_kg,'') <> '';
  ELSE changed := coalesce(NEW.pieces_per_kg,'') IS DISTINCT FROM coalesce(OLD.pieces_per_kg,''); END IF;
  IF changed THEN RAISE EXCEPTION 'Pièces / 1000 g : modification réservée à l’administrateur.'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
REVOKE ALL ON FUNCTION public.guard_stock_pieces_per_kg() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guard_stock_pieces_per_kg() TO authenticated;
CREATE TRIGGER guard_stock_pieces_per_kg BEFORE INSERT OR UPDATE OR DELETE ON public.stock_ref_conversions FOR EACH ROW EXECUTE FUNCTION public.guard_stock_pieces_per_kg();