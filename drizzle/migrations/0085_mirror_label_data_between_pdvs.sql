CREATE TABLE public.label_pdv_mirrors (
  pdv_id uuid PRIMARY KEY REFERENCES public.pdvs(id) ON DELETE CASCADE,
  source_pdv_id uuid NOT NULL REFERENCES public.pdvs(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (pdv_id <> source_pdv_id)
);
GRANT SELECT ON public.label_pdv_mirrors TO authenticated;
GRANT ALL ON public.label_pdv_mirrors TO service_role;
ALTER TABLE public.label_pdv_mirrors ENABLE ROW LEVEL SECURITY;
CREATE POLICY label_pdv_mirrors_read ON public.label_pdv_mirrors FOR SELECT TO authenticated
  USING ((SELECT public.has_any_role((SELECT auth.uid()))) AND public.can_access_pdv((SELECT auth.uid()), pdv_id));
CREATE INDEX label_pdv_mirrors_source_idx ON public.label_pdv_mirrors(source_pdv_id);
COMMENT ON TABLE public.label_pdv_mirrors IS 'A mirror PDV receives every label product, category and print setting saved in its source PDV.';

INSERT INTO public.label_pdv_mirrors (pdv_id, source_pdv_id)
VALUES ('69bc24ff-6612-4bfc-90ae-f4678ed7c9e8', '00000000-0000-0000-0000-000000000001');

ALTER TABLE public.label_products ADD COLUMN source_id uuid REFERENCES public.label_products(id) ON DELETE CASCADE;
CREATE INDEX label_products_source_idx ON public.label_products(source_id);
COMMENT ON COLUMN public.label_products.source_id IS 'Set only on rows of a mirror PDV: the source PDV product this row copies.';

UPDATE public.label_products e
SET source_id = m.id
FROM public.label_products m
JOIN public.label_pdv_mirrors x ON x.source_pdv_id = m.pdv_id
WHERE e.pdv_id = x.pdv_id AND e.source_id IS NULL
  AND lower(e.name) = lower(m.name) AND e.category = m.category;

CREATE OR REPLACE FUNCTION public.mirror_label_product()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target uuid;
BEGIN
  IF NEW.source_id IS NOT NULL THEN
    RETURN NEW;
  END IF;
  FOR target IN SELECT pdv_id FROM public.label_pdv_mirrors WHERE source_pdv_id = NEW.pdv_id LOOP
    INSERT INTO public.label_categories (pdv_id, name) VALUES (target, NEW.category)
    ON CONFLICT (pdv_id, name) DO NOTHING;
    UPDATE public.label_products
    SET name = NEW.name, production_date = NEW.production_date, dlc = NEW.dlc, lot = NEW.lot,
        ingredients = NEW.ingredients, allergens = NEW.allergens, custom_lines = NEW.custom_lines,
        category = NEW.category, shelf_life_days = NEW.shelf_life_days, photo = NEW.photo
    WHERE pdv_id = target AND source_id = NEW.id;
    IF NOT FOUND THEN
      INSERT INTO public.label_products (pdv_id, source_id, name, production_date, dlc, lot, ingredients, allergens, custom_lines, category, shelf_life_days, photo)
      VALUES (target, NEW.id, NEW.name, NEW.production_date, NEW.dlc, NEW.lot, NEW.ingredients, NEW.allergens, NEW.custom_lines, NEW.category, NEW.shelf_life_days, NEW.photo);
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.mirror_label_product() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER label_products_mirror AFTER INSERT OR UPDATE ON public.label_products
  FOR EACH ROW EXECUTE FUNCTION public.mirror_label_product();

CREATE OR REPLACE FUNCTION public.mirror_label_category()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.label_categories (pdv_id, name)
  SELECT x.pdv_id, NEW.name FROM public.label_pdv_mirrors x WHERE x.source_pdv_id = NEW.pdv_id
  ON CONFLICT (pdv_id, name) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.mirror_label_category() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER label_categories_mirror AFTER INSERT ON public.label_categories
  FOR EACH ROW EXECUTE FUNCTION public.mirror_label_category();

CREATE OR REPLACE FUNCTION public.mirror_label_settings()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.label_pdv_print_settings (pdv_id, settings, updated_by, updated_at)
  SELECT x.pdv_id, NEW.settings, NEW.updated_by, NEW.updated_at
  FROM public.label_pdv_mirrors x WHERE x.source_pdv_id = NEW.pdv_id
  ON CONFLICT (pdv_id) DO UPDATE SET settings = EXCLUDED.settings, updated_by = EXCLUDED.updated_by, updated_at = EXCLUDED.updated_at;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.mirror_label_settings() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER label_pdv_print_settings_mirror AFTER INSERT OR UPDATE ON public.label_pdv_print_settings
  FOR EACH ROW EXECUTE FUNCTION public.mirror_label_settings();