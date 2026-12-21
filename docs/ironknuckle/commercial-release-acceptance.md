# Commercial release acceptance — account isolation first

This is a staging-only test plan, not evidence of a successful production rollout. Reuse the existing entitlement contract, capability catalog, operation authorizer and security runbook. No real accounts, private records, project identifiers, credentials or live findings belong in this repository.

## Prerequisites
- Reconcile the migration baseline using the original migration SQL and a verified schema snapshot; see [migration history](../../supabase/MIGRATION_HISTORY_RECONCILIATION.md). A fresh branch is not assumed equivalent to production.
- Establish an isolated local/staging environment, with synthetic accounts A and B, separate authenticated sessions, an unauthenticated client and fake cases/documents/attachments. Never run fixture writes against production. Confirm backups and restore first.
- Keep sign-up, paywalls, subscription billing and founder provisioning unchanged in production until release approval.

## Acceptance matrix
| Surface | Positive control | Negative control |
|---|---|---|
| Cases | A creates, reads, edits, exports own case | B and signed-out cannot read, edit, delete or export A's case |
| Attachments/reviews | A links to own case and downloads own file | Cross-owner parent links, path mismatch and owner reassignment denied |
| Indexed faults | A creates/updates own case index | B cannot read A; A cannot reparent to B's case |
| Library | A retrieves own documents and files | B cannot access A's metadata or file bytes |
| Storage | Owner upload/download/delete works | Wrong owner path and signed-out requests fail |
| Share service | Explicit owner share yields authorized, expiring read-only reference | Invalid/expired link, wrong-owner path and unrelated case file never yield a signed file URL |
| Founder | Trusted, verified founder receives all implemented feature grants | Forged client grant and cross-account resource access denied |
| Downgrade | Signed-in owner retrieves and exports existing personal case/document history | Paid features denied when entitlement is unavailable or expired; ownership never bypassed |

Capture exact operation, expected result, observed response and affected row count for each test. For RLS updates, zero affected rows is a denial, not success. Exercise actual Auth/API/Storage/Edge Function paths, not merely SQL policy inspection. Check that all existing customer-facing diagnostics still work.

## Sequence after isolation passes
1. Bind a revocable founder grant to a verified server-authenticated account; require MFA and documented recovery. Do not publish founder identity or use browser metadata.
2. Design private diagnostic service delivery using the existing pure contracts. Keep all product enforcement server-side; public static modules are not a commercial authorization boundary.
3. Owner approves Free/Pro/Shop allocations, quotas and retention/downgrade behavior before payment integration. Never condition safety guidance or owned-record retrieval/export on an active payment.
4. Build verified, idempotent billing lifecycle and staging tests for trial, cancellation, expired/past-due, refund, event ordering and outage. No real charges or public signup before release approval.

Release gate: both repository CI gates, independent staging account tests, verified recovery, reviewed deployment diff and explicit production release decision. No completion claims based only on the prototype.

## Automated local API acceptance

The database replay workflow also runs a local-only integration test with two synthetic Auth users and separate sessions. It verifies positive and negative case access, owner edits, resource-owner reassignment, document metadata access and private file downloads. The test uses only local CLI credentials without printing them and refuses non-local API endpoints. A passing result covers this subset of the acceptance matrix; remaining child-reference and file-path integrity, shared-link behavior, real deployment parity, backup/restore, founder grants and billing remain separate checks. No production account or live security finding is part of this test.

The related-evidence increment adds parent ownership checks for case attachments and reviews, owner CRUD, cross-account and signed-out read denial, trigger-driven fault indexing and storage upload namespace checks. It does not replace broader validation of all cross-resource relationships, actual file sharing or production parity.

## Company knowledge publication

The [staging-only company specification publication increment](company-specification-publication.md) adds a server-only release projection and lookup contract, without migrating production or authorizing public distribution. Validate the full trusted publisher and customer HTTP path in a separate staging project before commercial use.


## Paid Technical Library staging increment

After unmodified migration replay and the baseline two-account API acceptance, the same local-only test installs the transaction-tested entitlement draft in the disposable stack (never the production project). It exercises actual Auth, RPC, table REST and Storage requests with synthetic identities: absent and erroneously granted Free access denied, current explicit Pro/Shop grants allowed, plan without feature denied, expiry and past-due deny new writes immediately, founder without billing can use own paid tools but cannot bypass tenant ownership, and grant revocation takes effect on the next request with the same token. Existing owned metadata/file exports and historical private reviews remain accessible on downgrade. Cross-owner bulletin parent associations and storage namespaces are rejected. Case Vault remains unaffected. Separate rolled-back SQL tests check privilege boundaries and forged/anonymous claims. A passing result is evidence for this draft in the disposable environment only, not a production entitlement or deployed paywall.


## Rights-approved company library delivery (staging)

The disposable replay also tests the staged shared bulletin reference RPC against synthetic release authorizations. Test a personal approval with no commercial release, current Pro/Shop/founder allow, Free/expired/past-due/revoked founder deny with the same session, signed-out and generic service-role denial, exact manufacturer and suffix filtering, bounded safe projection, private source/analysis/file/ledger isolation, expired/revoked commercial rights and changed review/original invalidation. This is an additional gate, not a replacement for any prior isolation test. The eventual production publisher, original-byte integrity, rights and citation review, deduplicated UI, protected server delivery to DCC/WiringHound and independent staging accounts remain release prerequisites. No OEM content or customer data is in these fixtures.


## Audited bulletin publication staging gate

Require isolated disposable replay of the existing specification publisher and the new bulletin publisher together. Verify the same restricted role/MFA/grant and current owner, matching expected row digests, current owned private Storage object ID/version and trusted paired byte attestations; reject mismatched bytes, lost/changed originals, stale reviews, unreviewed fault suffixes and missing rights/scope. Verify atomic existing-journal publication and withdrawal, no reader/anonymous/service mutations or raw evidence disclosure, and actual local Storage replacement invalidation. A passing draft is not a production byte verifier, installed publisher service, rights approval, customer launch or diagnosis verification. Complete these separately before release.
