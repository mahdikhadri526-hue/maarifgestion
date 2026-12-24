ALTER TABLE public.cash_handovers ADD COLUMN denominations_in_dirhams boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.cash_handovers.denominations_in_dirhams IS 'false = quantités historiques; true = montants saisis en dirhams';

CREATE OR REPLACE FUNCTION public.validate_cash_handover() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE item jsonb; key text; qty numeric;
BEGIN
 IF length(trim(NEW.incoming_manager)) = 0 THEN RAISE EXCEPTION 'Le manager qui prend le coffre est obligatoire'; END IF;
 IF NEW.large_notes_amount < 0 THEN RAISE EXCEPTION 'Montant des grands billets invalide'; END IF;
 IF jsonb_typeof(NEW.denominations) <> 'object' THEN RAISE EXCEPTION 'Comptage invalide'; END IF;
 IF NEW.denominations - ARRAY['1','2','5','10','20','50'] <> '{}'::jsonb THEN RAISE EXCEPTION 'Coupure invalide'; END IF;
 FOREACH key IN ARRAY ARRAY['1','2','5','10','20','50'] LOOP
  IF NOT (NEW.denominations ? key) OR jsonb_typeof(NEW.denominations->key) <> 'number' THEN RAISE EXCEPTION 'Montant obligatoire'; END IF;
  qty := (NEW.denominations->>key)::numeric;
  IF NEW.denominations_in_dirhams THEN
   IF qty < 0 OR qty > 9999999999.99 OR qty <> round(qty,2) THEN RAISE EXCEPTION 'Montant en dirhams invalide'; END IF;
  ELSE
   IF qty < 0 OR qty <> trunc(qty) OR qty > 1000000 THEN RAISE EXCEPTION 'Quantité invalide'; END IF;
  END IF;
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