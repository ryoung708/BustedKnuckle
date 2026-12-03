# Supabase migration history reconciliation

Status: partial reconciliation, not a verified fresh-environment rebuild.

## Recovered from the authoritative migration ledger

These migration files contain the original recorded SQL, without guessed DDL or no-op replacements:

- `20261103010107_ironknuckle_private_case_vault.sql`
- `20261103010129_ironknuckle_rls_and_index_hardening.sql`
- `20261120214946_diagnostic_fault_record_index_and_case_sync.sql`

Two repository files matched the ledger SQL (ignoring trailing whitespace) and are restored under their recorded versions:

- `20261117172810_technical_library_pdf_text_extraction.sql`
- `20261125181542_bulletin_intelligence.sql`

The historical SQL is retained as recorded, including legacy policy/function definitions. Its presence does not establish that it is safe to apply independently or that current controls are sufficient. Subsequent migrations and staged authorization tests remain necessary.

## Outstanding differences

- The case-sharing migration is recorded under a different version in the database. The repository version also includes two additional case/owner indexes not present in that recorded SQL. Preserve the existing file until the effective indexes and appropriate corrective migration order have been verified.
- The OEM specification records migration exists in the repository but not in the recorded database migration ledger. Verify the full effective schema, policies, grants and triggers before deciding how to reconcile.
- Compare the complete replayed staging schema, policies, grants, functions and storage configuration with the intended production schema. In particular, verify the fault-record update policy, attachment path ownership and privileged service boundary.
- Never run historical migrations against a production database simply because a filename was recovered. Do not repair or mark ledger entries applied without an independently validated replay and reviewed release plan.

## Release gate

Use a disposable local or separately approved staging database. Run the full ordered migration history, compare effective schema and execute the [commercial account isolation acceptance plan](../docs/ironknuckle/commercial-release-acceptance.md) with synthetic accounts. Record results privately. No production migration history or database state was changed during recovery.

