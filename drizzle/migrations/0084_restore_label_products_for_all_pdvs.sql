INSERT INTO public.label_categories (pdv_id, name)
SELECT p.id, category.name
FROM public.pdvs AS p
CROSS JOIN (VALUES ('Tartes'), ('MISE EN PLACE')) AS category(name)
ON CONFLICT (pdv_id, name) DO NOTHING;

INSERT INTO public.label_products (
  pdv_id, name, production_date, dlc, lot, ingredients, allergens,
  custom_lines, category, shelf_life_days, photo
)
SELECT
  target.id, source.name, source.production_date, source.dlc, source.lot,
  source.ingredients, source.allergens, source.custom_lines, source.category,
  source.shelf_life_days, source.photo
FROM public.pdvs AS target
CROSS JOIN public.label_products AS source
WHERE source.pdv_id = '00000000-0000-0000-0000-000000000001'
  AND target.id <> '00000000-0000-0000-0000-000000000001'
  AND NOT EXISTS (
    SELECT 1
    FROM public.label_products AS existing
    WHERE existing.pdv_id = target.id
      AND existing.category = source.category
      AND existing.name = source.name
  );