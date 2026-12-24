CREATE TABLE public.cash_handovers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 pdv_id uuid NOT NULL REFERENCES public.pdvs(id),
 outgoing_manager text NOT NULL,
 incoming_manager text NOT NULL,
 occurred_at timestamptz NOT NULL,
 denominations jsonb NOT NULL DEFAULT '{"1":0,"2":0,"5":0,"10":0,"20":0,"50":0}'::jsonb,
 large_notes_amount numeric(12,2) NOT NULL DEFAULT 0,
 credits jsonb NOT NULL DEFAULT '[]'::jsonb,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.cash_handovers TO authenticated;
GRANT ALL ON public.cash_handovers TO service_role;
ALTER TABLE public.cash_handovers ENABLE ROW LEVEL SECURITY;
CREATE INDEX cash_handovers_pdv_created_idx ON public.cash_handovers(pdv_id, created_at DESC, id DESC);
CREATE INDEX cash_handovers_created_by_idx ON public.cash_handovers(created_by);
CREATE POLICY "PDV members read cash handovers" ON public.cash_handovers FOR SELECT TO authenticated USING (public.can_access_pdv((select auth.uid()), pdv_id));
CREATE POLICY "PDV managers create cash handovers" ON public.cash_handovers FOR INSERT TO authenticated WITH CHECK (created_by = (select auth.uid()) AND public.can_access_pdv((select auth.uid()), pdv_id) AND ((select public.has_role((select auth.uid()), 'manager')) OR (select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'regional_admin'))));
CREATE FUNCTION public.validate_cash_handover() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE item jsonb; key text; qty numeric;
BEGIN
 IF length(trim(NEW.outgoing_manager)) = 0 OR length(trim(NEW.incoming_manager)) = 0 THEN RAISE EXCEPTION 'Les deux managers sont obligatoires'; END IF;
 IF NEW.large_notes_amount < 0 THEN RAISE EXCEPTION 'Montant des grands billets invalide'; END IF;
 IF jsonb_typeof(NEW.denominations) <> 'object' THEN RAISE EXCEPTION 'Comptage invalide'; END IF;
 IF NEW.denominations - ARRAY['1','2','5','10','20','50'] <> '{}'::jsonb THEN RAISE EXCEPTION 'Coupure invalide'; END IF;
 FOREACH key IN ARRAY ARRAY['1','2','5','10','20','50'] LOOP
  IF NOT (NEW.denominations ? key) OR jsonb_typeof(NEW.denominations->key) <> 'number' THEN RAISE EXCEPTION 'Quantité obligatoire'; END IF;
  qty := (NEW.denominations->>key)::numeric;
  IF qty < 0 OR qty <> trunc(qty) OR qty > 1000000 THEN RAISE EXCEPTION 'Quantité invalide'; END IF;
 END LOOP;
 IF jsonb_typeof(NEW.credits) <> 'array' THEN RAISE EXCEPTION 'Crédits invalides'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(NEW.credits) LOOP
  IF jsonb_typeof(item) <> 'object' OR jsonb_typeof(item->'designation') IS DISTINCT FROM 'string' OR length(trim(item->>'designation')) = 0 THEN RAISE EXCEPTION 'Désignation obligatoire pour chaque crédit'; END IF;
  IF jsonb_typeof(item->'amount') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Montant crédit obligatoire'; END IF;
  qty := (item->>'amount')::numeric;
  IF qty <= 0 OR qty <> round(qty,2) THEN RAISE EXCEPTION 'Montant crédit invalide'; END IF;
 END LOOP;
 RETURN NEW;
END;
$$;
CREATE TRIGGER validate_cash_handover BEFORE INSERT OR UPDATE ON public.cash_handovers FOR EACH ROW EXECUTE FUNCTION public.validate_cash_handover();