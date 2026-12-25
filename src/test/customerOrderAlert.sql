-- Read-only regression cases; each result must be true on Lovable Cloud.
WITH cases(name, pickup_date, pickup_time, delivered, checked_at, expected) AS (VALUES
 ('before_24h', DATE '2026-12-26', TIME '15:30', false, TIMESTAMPTZ '2026-12-25 14:29:59+00', false),
 ('exactly_24h', DATE '2026-12-26', TIME '15:30', false, TIMESTAMPTZ '2026-12-25 14:30:00+00', true),
 ('within_24h', DATE '2026-12-26', TIME '15:30', false, TIMESTAMPTZ '2026-12-25 18:30:00+00', true),
 ('overdue_until_handed_over', DATE '2026-12-26', TIME '15:30', false, TIMESTAMPTZ '2026-12-27 14:30:00+00', true),
 ('handed_over', DATE '2026-12-26', TIME '15:30', true, TIMESTAMPTZ '2026-12-25 18:30:00+00', false),
 ('legacy_today', DATE '2026-12-26', NULL::time, false, TIMESTAMPTZ '2026-12-26 12:00:00+00', true),
 ('legacy_tomorrow', DATE '2026-12-26', NULL::time, false, TIMESTAMPTZ '2026-12-25 12:00:00+00', false),
 ('ramadan_24h', DATE '2026-02-20', TIME '15:30', false, TIMESTAMPTZ '2026-02-19 15:30:00+00', true)
)
SELECT name, public.customer_order_alert_due(pickup_date,pickup_time,delivered,checked_at) IS NOT DISTINCT FROM expected AS passed FROM cases;