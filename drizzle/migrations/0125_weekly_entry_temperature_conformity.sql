ALTER TABLE public.weekly_article_settings
  ADD COLUMN temperature_min numeric,
  ADD COLUMN temperature_max numeric;

ALTER TABLE public.weekly_tracking
  ADD COLUMN entree_temperature_conformite text,
  ADD COLUMN entree_temperature_min numeric,
  ADD COLUMN entree_temperature_max numeric,
  ADD COLUMN quality_corrective_action text,
  ADD COLUMN quality_completed_at timestamptz;

ALTER TABLE public.weekly_tracking
  ADD CONSTRAINT weekly_entry_temperature_conformity_check CHECK (entree_temperature_conformite IS NULL OR entree_temperature_conformite IN ('conforme','non_conforme')),
  ADD CONSTRAINT weekly_quality_action_length CHECK (quality_corrective_action IS NULL OR length(quality_corrective_action) <= 2000),
  ADD CONSTRAINT weekly_quality_completion_action CHECK (quality_completed_at IS NULL OR length(btrim(coalesce(quality_corrective_action,''))) > 0);

COMMENT ON COLUMN public.weekly_article_settings.temperature_min IS 'Borne basse de la plage conforme choisie par l’administrateur pour cet article et ce PDV.';
COMMENT ON COLUMN public.weekly_article_settings.temperature_max IS 'Borne haute de la plage conforme choisie par l’administrateur ; une température plus froide reste conforme.';
COMMENT ON COLUMN public.weekly_tracking.entree_temperature_conformite IS 'Conformité figée lors de la saisie de la température de l’entrée, selon les bornes de l’article.';
COMMENT ON COLUMN public.weekly_tracking.entree_temperature_min IS 'Borne basse appliquée à cette entrée lors de sa saisie.';
COMMENT ON COLUMN public.weekly_tracking.entree_temperature_max IS 'Borne haute appliquée à cette entrée lors de sa saisie.';

CREATE FUNCTION public.evaluate_weekly_entry_temperature() RETURNS trigger
LANGUAGE plpgsql SET search_path=public AS $$
DECLARE
  min_temp numeric;
  max_temp numeric;
BEGIN
  IF NEW.entree_temperature IS NULL THEN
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

CREATE TRIGGER weekly_entry_temperature_insert
BEFORE INSERT ON public.weekly_tracking
FOR EACH ROW EXECUTE FUNCTION public.evaluate_weekly_entry_temperature();

CREATE TRIGGER weekly_entry_temperature_update
BEFORE UPDATE OF entree_temperature, article, pdv_id, entree_temperature_conformite ON public.weekly_tracking
FOR EACH ROW EXECUTE FUNCTION public.evaluate_weekly_entry_temperature();

CREATE TRIGGER guard_weekly_quality_temperature_action
BEFORE INSERT OR UPDATE ON public.weekly_tracking
FOR EACH ROW EXECUTE FUNCTION public.guard_quality_temperature_action();

CREATE OR REPLACE FUNCTION public.quality_temperature_cases(_offset integer, _history boolean, _pdv_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_quality_account(auth.uid()) THEN
    RAISE EXCEPTION 'Accès réservé au compte qualité' USING ERRCODE='42501';
  END IF;
  IF _offset IS NULL OR _offset < 0 OR _history IS NULL THEN
    RAISE EXCEPTION 'Page invalide' USING ERRCODE='22023';
  END IF;

  WITH cases AS (
    SELECT
      'fridge'::text AS source,
      t.id,
      t.pdv_id,
      p.name AS pdv_name,
      t.equipment_name,
      NULL::text AS article,
      t.temperature_haut,
      t.temperature_bas,
      t.product_temperature,
      NULL::numeric AS temperature_min,
      NULL::numeric AS temperature_max,
      t.performed_by,
      t.control_date::text AS control_date,
      t.slot,
      NULL::text AS week_start,
      NULL::text AS lot_number,
      NULL::integer AS row_index,
      t.created_at,
      t.quality_corrective_action,
      t.quality_completed_at
    FROM public.fridge_temperatures t
    JOIN public.pdvs p ON p.id = t.pdv_id
    WHERE t.product_conformite = 'non_conforme'

    UNION ALL

    SELECT
      'weekly_entry'::text AS source,
      w.id,
      w.pdv_id,
      p.name AS pdv_name,
      w.article AS equipment_name,
      w.article,
      NULL::numeric AS temperature_haut,
      NULL::numeric AS temperature_bas,
      w.entree_temperature AS product_temperature,
      w.entree_temperature_min AS temperature_min,
      w.entree_temperature_max AS temperature_max,
      w.visa_operateur AS performed_by,
      w.week_start AS control_date,
      w.day_of_week AS slot,
      w.week_start,
      w.lot_number,
      w.row_index,
      w.created_at,
      w.quality_corrective_action,
      w.quality_completed_at
    FROM public.weekly_tracking w
    JOIN public.pdvs p ON p.id = w.pdv_id
    WHERE w.entree_temperature_conformite = 'non_conforme'
  )
  SELECT jsonb_build_object(
    'total', (SELECT count(*) FROM cases c WHERE (c.quality_completed_at IS NOT NULL) = _history AND (_pdv_id IS NULL OR c.pdv_id = _pdv_id)),
    'rows', coalesce((
      SELECT jsonb_agg(to_jsonb(a) ORDER BY a.control_date DESC, a.created_at DESC, a.id DESC)
      FROM (
        SELECT * FROM cases c
        WHERE (c.quality_completed_at IS NOT NULL) = _history
          AND (_pdv_id IS NULL OR c.pdv_id = _pdv_id)
        ORDER BY c.control_date DESC, c.created_at DESC, c.id DESC
        LIMIT 25 OFFSET _offset
      ) a
    ), '[]'::jsonb),
    'pdvs', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', v.id, 'name', v.name) ORDER BY v.name)
      FROM (SELECT DISTINCT c.pdv_id AS id, c.pdv_name AS name FROM cases c) v
    ), '[]'::jsonb)
  ) INTO result;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.quality_temperature_cases(_offset integer DEFAULT 0, _history boolean DEFAULT false) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.quality_temperature_cases(_offset, _history, NULL::uuid)
$$;

CREATE OR REPLACE FUNCTION public.quality_temperature_alerts(_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.quality_temperature_cases(_offset, false)
$$;

CREATE OR REPLACE FUNCTION public.quality_temperature_alerts(_offset integer, _pdv_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.quality_temperature_cases(_offset, false, _pdv_id)
$$;

CREATE OR REPLACE FUNCTION public.save_quality_temperature_action(_id uuid, _action text, _complete boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  fridge_entry public.fridge_temperatures;
  weekly_entry public.weekly_tracking;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_quality_account(auth.uid()) THEN
    RAISE EXCEPTION 'Accès réservé au compte qualité' USING ERRCODE='42501';
  END IF;
  IF _action IS NULL OR length(btrim(_action)) = 0 OR length(_action) > 2000 OR _complete IS NULL THEN
    RAISE EXCEPTION 'Renseignez une action corrective (2000 caractères maximum)' USING ERRCODE='22023';
  END IF;

  SELECT * INTO fridge_entry FROM public.fridge_temperatures WHERE id = _id FOR UPDATE;
  IF FOUND THEN
    IF fridge_entry.product_conformite IS DISTINCT FROM 'non_conforme' THEN
      RAISE EXCEPTION 'Anomalie introuvable' USING ERRCODE='22023';
    END IF;
    IF fridge_entry.quality_completed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Cette anomalie est déjà dans l’historique' USING ERRCODE='22023';
    END IF;
    UPDATE public.fridge_temperatures
      SET quality_corrective_action = btrim(_action),
          quality_completed_at = CASE WHEN _complete THEN now() ELSE NULL END
      WHERE id = _id;
    RETURN;
  END IF;

  SELECT * INTO weekly_entry FROM public.weekly_tracking WHERE id = _id FOR UPDATE;
  IF NOT FOUND OR weekly_entry.entree_temperature_conformite IS DISTINCT FROM 'non_conforme' THEN
    RAISE EXCEPTION 'Anomalie introuvable' USING ERRCODE='22023';
  END IF;
  IF weekly_entry.quality_completed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Cette anomalie est déjà dans l’historique' USING ERRCODE='22023';
  END IF;
  UPDATE public.weekly_tracking
    SET quality_corrective_action = btrim(_action),
        quality_completed_at = CASE WHEN _complete THEN now() ELSE NULL END
    WHERE id = _id;
END $$;

REVOKE ALL ON FUNCTION public.quality_temperature_cases(integer,boolean,uuid), public.quality_temperature_cases(integer,boolean), public.quality_temperature_alerts(integer,uuid), public.quality_temperature_alerts(integer), public.save_quality_temperature_action(uuid,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.quality_temperature_cases(integer,boolean,uuid), public.quality_temperature_cases(integer,boolean), public.quality_temperature_alerts(integer,uuid), public.quality_temperature_alerts(integer), public.save_quality_temperature_action(uuid,text,boolean) TO authenticated;

CREATE INDEX weekly_quality_pdv_idx ON public.weekly_tracking(pdv_id, quality_completed_at, week_start DESC, created_at DESC, id DESC) WHERE entree_temperature_conformite = 'non_conforme';