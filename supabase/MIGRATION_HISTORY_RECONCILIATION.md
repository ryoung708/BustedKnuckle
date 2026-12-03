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

- The recorded case-sharing migration is recovered under `20261118173352_create_ironknuckle_case_shares.sql`. Two supplemental indexes from the former repository file are retained separately under its existing unrecorded version `20261118173500_case_share_additional_indexes.sql`. Both are required for fresh replay; the supplemental version must not be marked applied without reviewed staging evidence.
- The OEM specification records migration remains an unrecorded, required replay step. Preserve its existing definition and subsequent architecture hardening; do not assume the historical ledger is complete.
- Compare the complete replayed staging schema, policies, grants, functions and storage configuration with the intended production schema. In particular, verify the fault-record update policy, attachment path ownership and privileged service boundary.
- Never run historical migrations against a production database simply because a filename was recovered. Do not repair or mark ledger entries applied without an independently validated replay and reviewed release plan.

## Release gate

Use a disposable local or separately approved staging database. Run the full ordered migration history, compare effective schema and execute the [commercial account isolation acceptance plan](../docs/ironknuckle/commercial-release-acceptance.md) with synthetic accounts. Record results privately. No production migration history or database state was changed during recovery.


## Automated local replay gate

The Commercial database replay workflow initializes a disposable Supabase stack on a GitHub-hosted runner, replays the complete migration directory and executes schema smoke tests in `supabase/tests/database`. The CLI version is pinned. No remote project link, live credentials, production records, migration repair or deployment is used. The gate runs for database changes and can also be triggered manually. A successful result verifies a fresh replay in that local stack, not complete equivalence to production or real two-account isolation. Phase 2 must still validate the live-equivalent schema, test independent Auth/API/Storage sessions and resolve demonstrated authorization failures before founder provisioning.
