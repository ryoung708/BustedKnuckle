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

## Proposed plan decisions (not approved)

| Capability | Free candidate | Pro candidate | Shop candidate |
|---|---|---|---|
| Fault lookup | Basic | Expanded | Expanded |
| DCC and WiringHound | Limited guided access | Full | Full |
| Multi-fault correlation | To decide | Included | Included |
| Academy / Virtual Workshop | Selected lessons | Full | Full |
| Technical Library / OEM specifications | To decide | Included | Included |
| Private Case Vault | Local history | Cloud storage | Cloud storage |
| Shop sharing / administration | No | No | Future, separate authorization |

No limits, pricing, trial length, grace period, storage quotas or customer-facing claims are established by this proposal. Never gate safety warnings or degrade diagnostic correctness by plan. Preserve access to existing case data and a safe export path during subscription changes; define retention and downgrade behavior before release.

## Release prerequisites

1. Confirm the plan matrix and quotas with the owner; verify founder identity and provision revocable founder access in a trusted environment.
2. Establish private/server-side delivery for proprietary diagnostic logic; public static assets cannot enforce paid access.
3. Design authoritative account entitlements and shop memberships, least privilege and RLS. Test independent accounts and tenant boundaries on a separate staging project.
4. Verify billing provider events server-side, deduplicate events and handle cancellations, expiration, refunds and delayed/out-of-order delivery.
5. Connect the UI to a server-authorized feature projection; protect every corresponding server operation, not only navigation.
6. Verify owner access, trial, expiration, downgrade, billing failure, export, offline behavior and isolation before enabling a paywall.

The regression tests exercise the pure entitlement decision only. Production billing, data authorization, enforcement, subscription lifecycle and staging tests remain outstanding.

## Commercial isolation acceptance

Use [the staging acceptance matrix](commercial-release-acceptance.md) before provisioning real founder grants or enabling a paywall. This is the next increment of the existing architecture, not a second entitlement system.
