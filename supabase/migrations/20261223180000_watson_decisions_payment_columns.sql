-- What Watson recommended for paying each decision, so savings can be tracked
-- over time. Additive only: rows from before this date keep nulls.
alter table public.watson_decisions
  add column if not exists currency text,
  add column if not exists payment_method text,
  add column if not exists payment_cost numeric,
  add column if not exists payment_cost_complete boolean,
  add column if not exists payment_saving_vs_next_best numeric;
