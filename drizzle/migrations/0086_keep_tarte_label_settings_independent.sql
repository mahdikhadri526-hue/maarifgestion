CREATE OR REPLACE FUNCTION public.save_tarte_label_product(
  p_id uuid,
  p_pdv_id uuid,
  p_name text,
  p_production_date date,
  p_dlc date,
  p_lot text,
  p_ingredients text,
  p_allergens text,
  p_custom_lines text,
  p_category text,
  p_shelf_life_days integer,
  p_photo text
)
RETURNS public.label_products
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  saved public.label_products;
BEGIN
  IF lower(btrim(p_category)) <> 'tartes' THEN
    RAISE EXCEPTION 'Cette fonction est réservée à la catégorie Tartes.';
  END IF;

  UPDATE public.label_products
  SET
    name = p_name,
    production_date = p_production_date,
    dlc = p_dlc,
    lot = p_lot,
    ingredients = p_ingredients,
    allergens = p_allergens,
    custom_lines = p_custom_lines,
    category = p_category,
    shelf_life_days = p_shelf_life_days,
    photo = p_photo
  WHERE id = p_id
    AND pdv_id = p_pdv_id
    AND lower(btrim(category)) = 'tartes'
  RETURNING * INTO saved;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produit Tarte introuvable dans ce point de vente.';
  END IF;

  RETURN saved;
END;
$$;

REVOKE ALL ON FUNCTION public.save_tarte_label_product(uuid, uuid, text, date, date, text, text, text, text, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_tarte_label_product(uuid, uuid, text, date, date, text, text, text, text, text, integer, text) TO authenticated, service_role;

COMMENT ON FUNCTION public.save_tarte_label_product(uuid, uuid, text, date, date, text, text, text, text, text, integer, text) IS 'Compatibility: saves only the selected Tarte; free lines are independent per product.';