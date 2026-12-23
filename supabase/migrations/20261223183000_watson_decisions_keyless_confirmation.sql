-- x402 callers have no API key. Their rows carry the hash of a one-time code
-- instead, so every row still has exactly one way to be confirmed by its owner.
alter table public.watson_decisions
  alter column api_key_id drop not null,
  add column if not exists confirm_token_hash text,
  add constraint watson_decisions_has_owner
    check (api_key_id is not null or confirm_token_hash is not null);
