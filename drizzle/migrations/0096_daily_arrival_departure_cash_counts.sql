ALTER TABLE public.cash_handovers ADD COLUMN count_type text CHECK (count_type IN ('arrival', 'departure'));
ALTER TABLE public.cash_handovers ADD COLUMN count_day date GENERATED ALWAYS AS ((occurred_at AT TIME ZONE 'Africa/Casablanca')::date) STORED;
CREATE UNIQUE INDEX cash_handovers_daily_count_unique ON public.cash_handovers (pdv_id, count_day, count_type) WHERE count_type IS NOT NULL;
COMMENT ON COLUMN public.cash_handovers.count_type IS 'Arrival or departure daily count; NULL preserves historical unclassified handovers.';