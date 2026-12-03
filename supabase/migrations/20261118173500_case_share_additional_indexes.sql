-- Supplemental indexes retained from the original repository migration.
-- Unrecorded version: validate in staging before any production ledger repair.
create index if not exists ironknuckle_case_shares_case_id_idx on public.ironknuckle_case_shares (case_id);
create index if not exists ironknuckle_case_shares_owner_id_idx on public.ironknuckle_case_shares (owner_id);
