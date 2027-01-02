CREATE OR REPLACE FUNCTION public.evaluate_weekly_entry_temperature() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
DECLARE
  min_temp numeric;
  max_temp numeric;
BEGIN
  IF NEW.entree_temperature IS NULL THEN
    IF (NEW.entrees IS NOT NULL OR NULLIF(btrim(coalesce(NEW.lot_number, '')), '') IS NOT NULL)
      AND EXISTS (
        SELECT 1 FROM public.weekly_article_settings s
        WHERE s.pdv_id = NEW.pdv_id
          AND s.article = NEW.article
          AND s.category IN ('glace','tarte')
          AND s.temperature_enabled = true
          AND s.active = true
      ) THEN
      RAISE EXCEPTION 'Température obligatoire pour l’article % : complétez chaque entrée avant d’enregistrer', NEW.article USING ERRCODE='23514';
    END IF;
    NEW.entree_temperature_conformite := NULL;
    NEW.entree_temperature_min := NULL;
    NEW.entree_temperature_max := NULL;
    RETURN NEW;
  END IF;

  SELECT s.temperature_min, s.temperature_max
    INTO min_temp, max_temp
    FROM public.weekly_article_settings s
    WHERE s.pdv_id = NEW.pdv_id
      AND s.article = NEW.article
      AND s.category IN ('glace','tarte')
      AND s.temperature_enabled = true
      AND s.active = true
    ORDER BY s.created_at DESC
    LIMIT 1;

  IF NOT FOUND OR (min_temp IS NULL AND max_temp IS NULL) THEN
    NEW.entree_temperature_conformite := NULL;
    NEW.entree_temperature_min := NULL;
    NEW.entree_temperature_max := NULL;
  ELSE
    NEW.entree_temperature_min := min_temp;
    NEW.entree_temperature_max := max_temp;
    IF max_temp IS NOT NULL THEN
      NEW.entree_temperature_conformite := CASE
        WHEN NEW.entree_temperature <= GREATEST(min_temp, max_temp) THEN 'conforme'
        ELSE 'non_conforme'
      END;
    ELSE
      NEW.entree_temperature_conformite := CASE
        WHEN NEW.entree_temperature < min_temp THEN 'non_conforme'
        ELSE 'conforme'
      END;
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER weekly_entry_temperature_content_update
BEFORE UPDATE OF entrees, lot_number ON public.weekly_tracking
FOR EACH ROW EXECUTE FUNCTION public.evaluate_weekly_entry_temperature();