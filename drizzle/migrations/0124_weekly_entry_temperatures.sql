ALTER TABLE public.weekly_tracking
  ADD COLUMN entree_temperature numeric;

ALTER TABLE public.weekly_article_settings
  ADD COLUMN temperature_enabled boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.weekly_tracking.entree_temperature IS 'Température en °C relevée pour cette entrée, sans effet sur les calculs de stock.';
COMMENT ON COLUMN public.weekly_article_settings.temperature_enabled IS 'True si la température doit être saisie pour les entrées de cet article dans ce PDV.';