# Subscription entitlement foundation — design for review

Status: **inactive prototype, not a commercial subscription system**. Existing owner access, site navigation, diagnostic engines, authentication, database policies and billing are unchanged. Free, Pro and Shop are the planned customer tiers; final feature allocations and prices remain undecided. The founder must retain full product access independent of billing.

## Boundaries

A subscription determines a feature grant, not the right to access another person's data. The trusted server must independently authenticate the request, identify the account and (for future shops) membership, authorize the resource/owner, resolve current subscription state from authoritative records, evaluate the feature grant and enforce any quota. Neither local storage, a browser plan label, a checkout redirect, nor user-editable profile metadata establishes entitlement.

The pure contract in `backend/entitlement-contract.js` checks only explicit feature grants with recognized plan/status and finite expiry. It is intentionally not imported by the website, not deployed as an endpoint, and not a replacement for RLS, resource authorization, identity checks, or a verified subscription provider. A future server adapter must construct its inputs from trusted data; it must also handle errors without granting access. The prototype treats past-due and unknown statuses as denied until an explicit grace-period decision is made.

## Founder master access — internal, not a customer plan

The founder account must have full access to every implemented product capability, with no subscription fees, commercial usage caps or trial expiration. This is a revocable, server-managed founder grant, not a shared password, service-role key, hard-coded email, public checkout tier, or editable profile flag. The prototype binds a trusted founder grant to the authenticated account identifier; all recognized feature IDs are eligible without a paid plan. New feature IDs automatically participate. The grant freshness deadline requires revalidation; it is not a billing expiration. No real identity has been bound yet.

Founder feature access does not bypass authentication, other account ownership, shop membership, data protection, safety checks or infrastructure abuse limits. Owner-only platform administration must use a separate audited administrative path. Use MFA and documented recovery; provision the founder grant through a restricted administrative operation after verifying the account. Never accept founder status from browser parameters. The contract is not deployed and cannot independently verify the provenance of its inputs.

## Capability inventory

`backend/launch-capability-catalog.js` classifies every current root HTML page as a workspace, public shell or legacy redirect. It connects existing pages to the shared capability IDs, without assigning plans or gating routes. Future Shop capabilities are identified separately. The tests require every new root HTML page to be classified; feature changes must update the catalog and entitlement tests together.

## Operation-level authorization prototype

`backend/product-authorization.js` demonstrates the trusted server boundary with a fixed operation allowlist. It accepts only a credential, operation ID and optional resource ID. Trusted dependencies independently authenticate the account, resolve an authoritative access record, and resolve resource identity and ownership. A missing/mismatched identity, resource, entitlement or unavailable dependency denies access. The founder grant does not bypass resource ownership. Existing personal case and document retrieval/export are independent of billing, as a proposed downgrade safeguard; future retention and export policy still needs approval. Product-specific usage caps are not implemented.

This adapter is not imported by the site, deployed or connected to live accounts. The tests use synthetic resolver functions only. Production request verification, resource queries, authorization of actual writes, quota enforcement, race-safe database policies, private-code delivery, billing, shop membership and real cross-account acceptance remain separate release requirements. A successful prototype decision must never be used as a replacement for authorization at the actual resource operation.

## Plan decisions for staging (other allocations remain proposed)

| Capability | Free candidate | Pro candidate | Shop candidate |
|---|---|---|---|
| Fault lookup | Basic | Expanded | Expanded |
| DCC and WiringHound | Limited guided access | Full | Full |
| Multi-fault correlation | To decide | Included | Included |
| Academy / Virtual Workshop | Selected lessons | Full | Full |
| Technical Library (paid tools) | No; existing owned records/export only | Included | Included |
| OEM specifications | To decide | Proposed | Proposed |
| Private Case Vault | Local history | Cloud storage | Cloud storage |
| Shop sharing / administration | No | No | Future, separate authorization |

The owner has selected paid Technical Library access for Pro/Shop with separate founder access. Existing owner retrieval/export and deletion remain available in the staging draft after downgrade; new additions and updates require a paid grant. Other allocations, limits, pricing, trial length, grace period, storage quotas and customer-facing claims remain undecided. Never gate safety warnings or degrade diagnostic correctness by plan. Preserve access to existing case data and a safe export path during subscription changes; define retention and downgrade behavior before release.

## Release prerequisites

1. Confirm the plan matrix and quotas with the owner; verify founder identity and provision revocable founder access in a trusted environment.
2. Establish private/server-side delivery for proprietary diagnostic logic; public static assets cannot enforce paid access.
3. Design authoritative account entitlements and shop memberships, least privilege and RLS. Test independent accounts and tenant boundaries on a separate staging project.
4. Verify billing provider events server-side, deduplicate events and handle cancellations, expiration, refunds and delayed/out-of-order delivery.
5. Connect the UI to a server-authorized feature projection; protect every corresponding server operation, not only navigation.
6. Verify owner access, trial, expiration, downgrade, billing failure, export, offline behavior and isolation before enabling a paywall.

The pure entitlement and operation tests are supplemented by a staged Technical Library database policy draft and disposable real-API acceptance. Production billing, verified administrative grant provisioning, deployed rights-approved shared content, the connected access UI, all other feature enforcement and production release remain outstanding.

## Commercial isolation acceptance

Use [the staging acceptance matrix](commercial-release-acceptance.md) before provisioning real founder grants or enabling a paywall. This is the next increment of the existing architecture, not a second entitlement system.


## Staged Technical Library database access

`supabase/staging/technical-library-entitlements.sql` is a disposable test draft, not a migration. It stages the authoritative account entitlement record and a separate revocable founder record in a non-exposed schema. No client or generic service role can assign grants. The private no-argument boolean check resolves only the verified actor's own current database grant; missing identities, anonymous sessions, Free, absent feature, expired, inactive and past-due subscriptions deny access. Founder grants are independent of billing, not independent of ownership. The authenticated-only `technical_library_access()` RPC is an invoker-only boolean projection for eventual UI use; it is not a new entitlement authority.

Restrictive RLS policies preserve existing ownership checks and require the library feature for document insertion/update, bulletin analysis insertion/update (with matching owned parent), and uploads/updates in the library bucket. Other buckets and Case Vault are unchanged. Existing owner metadata, original bytes, historical private review and deletion are preserved on lapse. Publicly shipped reference-link metadata remains public; no OEM original, private data, or paid company knowledge is placed into a static asset. Browser-side extraction code is not protected by these database policies. The later paid workspace must use verified rights-reviewed server-delivered company intelligence and the same grant, not claim the public link catalog is secret.

Do not apply to production yet. No founder is provisioned, no billing provider or commercial grant administration is connected, and no UI paywall is active. Require the existing CI, browser acceptance, disposable database replay/real-API tests, independent staging session/API tests, explicit verified founder provisioning with MFA and recovery, an audited grant change path, legal source rights review, and release approval. Once implemented, old signed URLs can remain usable until expiry; private customer exports are intentionally maintained.


## Staged company Technical Library delivery

`supabase/staging/company-library-delivery.sql` builds on the existing entitlement and company-specification publication drafts. The canonical original and approved bulletin analysis remain in the owner-scoped Technical Library; a separate private distribution authorization records reviewed customer-facing wording and exact source/review fingerprints. It is not a new extraction engine or a copy of the original. Personal approval, a founder entitlement, or an indexed public source lead does not create a commercial publication.

An authenticated, invoker-only `company_library_references` RPC calls a narrow read-only routine in the non-exposed access schema. Each request rechecks the current paid-library entitlement. It returns at most 50 current approved references for an exact Mack or Volvo manufacturer and optional exact normalized fault code (including its suffix). The response is limited to opaque publication ID, manufacturer, exact fault codes, curated label, revision, publication date, scope/exclusions, original summary, citation and approved public source URL. Source filenames, owner/review identifiers, storage paths, extracted/OEM text, private review notes, distribution evidence and digests remain private. Links are reading references only; make/code matches do not certify VIN, model, generation, controller or symptom applicability and cannot alter a diagnostic test or authorize a repair. A stale or missing binding, changed source/review row, revoked/expired rights or lapsed entitlement yields no released reference. Ownership and export policies for personal records are unchanged.

The draft deliberately exposes no publishing operation and seeds no real approvals. Before connecting the shared Technical Library and DCC/WiringHound presentation, extend the existing audited publisher boundary to bulletin releases, independently check commercial distribution and derivative-work rights, verify actual immutable source bytes (row fingerprints alone do not prove storage-byte integrity), validate complete applicability/exclusions and citation, enforce protected publication audit and revocation, then test real separate staging accounts. Only authorized original IronKnuckle wording belongs in releases; an OEM source link does not establish redistribution rights. Keep public catalog references distinct from paid released records; deduplicate against canonical citation/revision in the eventual UI. The first retrieval increment is bounded and does not include paging, signed original delivery, offline caching or live activation. Do not put protected release content in static web assets. No real subscriber/founder grant, billing, migration or visibility change is authorized by this draft.


## Staged audited bulletin publication and source-version binding

The bulletin publisher draft (`supabase/staging/company-library-publisher.sql`) extends the **existing** restricted NOLOGIN publisher role, live MFA and current administrative-grant check, and private append-only publication journal. It adds no separate publisher authority or customer-facing mutation endpoint. Only an approved review and canonical original owned by the verified actor can be prepared; the bucket must be private, the current Storage object must match owner, path and size, and the server must retain the exact master/source digests and object ID/version through confirmation. Publication requires explicit accuracy, scope and rights confirmations and finite expiration. Both reviewed and independently reverified SHA-256 byte hashes must be supplied by a trusted server, not browser claims or ETags. The database checks equality and locks the matching Storage metadata version; it does not download or hash the source bytes itself. A changed review, document, object version, missing original, or expired/withdrawn license hides a release immediately. Publish and revoke write the same journal atomically; no success event survives rejected publication. The private eligibility view is reused by publisher and subscriber, preserving the same exact fault/make and entitlement gates and ten-field safe customer projection. The journal is append-only to application roles, not immune to privileged administrator changes. Existing specification operations remain compatible.

The original-byte verifier, version-bound secure download, protected prepared review service, fixed parameterized bulletin transport, administrator recovery, rights review and real isolated staging verification must still be implemented/approved before any deployment. A version field is not proof of byte integrity or commercial redistribution rights. Do not introduce a live grant, migration, public route, original publication, or billing activity in this increment. Only synthetic rolled-back SQL fixtures and disposable local Storage API uploads are used in acceptance; no OEM documents or actual rights evidence are committed. Deduplicate the eventual customer reference cards against public catalog IDs/revisions; a reference does not establish VIN or exact diagnostic applicability.


## Shared diagnostic bulletin reference presentation

DCC and WiringHound use the same existing shared bulletin panel. Curated public references are now rendered immediately for exact supported manufacturer, model, year and fault code matches, independently of the private-library session/retrieval. Signed-out, offline, account changes and failed private lookups clear private material without suppressing available public evidence. WiringHound indicates distinct matching published leads across all attached/eligible handed-off codes on its existing research disclosure, even if the selected code has none; each selector option identifies its own lead count. Exact suffixes remain distinct, no fault order or test changes, and selected-code search results cannot update a different or superseded selection. Already-displayed filing identities are excluded from the explicit public search results without collapsing older versions. DCC now removes a public candidate only when the current test actually shows that same published filing, not because a different step or route has a link. Additional matching candidates are identified as fault-level reading aids (not linked test instructions); the existing Technical Library disclosure shows the matching public-lead count. Existing owner-scoped bound reviews and reviewer-linked pages continue to be advisory; neither source-referenced metadata nor owner approval establishes current VIN/controller applicability or authorizes a repair.

The same panel now has a **disabled-by-default** staging injection point for the company reference RPC. Shipped callers do not supply the loader and never invoke the unpublished RPC. The staging adapter projects only the ten existing released fields, rejects unexpected fields, malformed URL/date or mismatched make/exact code including suffix, and sends only canonical make and exact fault (no VIN, customer, owner, case, document IDs). Company cards are fault-level reference aids, distinctly labeled, escaped, and never treated as current-test pages or interpreted as OEM-verified instructions. Identical safe releases are deduplicated; distinct revisions remain visible; matching public filing/date is shown once. Current panel/session checks discard late account/fault responses and clear private/company content on sign-out, account or token change. No company material is embedded in static assets or persisted to case/local storage. The actual RPC remains the access authority; presentation is not an authorization boundary. Do not enable the loader in production until the audited byte verifier and publisher service, legal rights review, staging authorization checks and explicit production-release decision are completed. A previously displayed reference is refreshed on re-query/account/token changes, not a real-time entitlement revocation notification.
