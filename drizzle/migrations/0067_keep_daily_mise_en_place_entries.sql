UPDATE public.mise_en_place_stocks
SET entry_date = CASE
  WHEN (date_trunc('month', week_start) + interval '1 month - 1 day')::date
       BETWEEN week_start AND (week_start + 6)::date
  THEN (date_trunc('month', week_start) + interval '1 month - 1 day')::date
  ELSE (week_start + 6)::date
END
WHERE entry_date IS NULL;

ALTER TABLE public.mise_en_place_stocks
  ALTER COLUMN entry_date SET NOT NULL;

ALTER TABLE public.mise_en_place_stocks
  DROP CONSTRAINT mise_en_place_stocks_pdv_product_week_key;

ALTER TABLE public.mise_en_place_stocks
  ADD CONSTRAINT mise_en_place_stocks_pdv_product_entry_date_key
  UNIQUE (pdv_id, product_id, entry_date);