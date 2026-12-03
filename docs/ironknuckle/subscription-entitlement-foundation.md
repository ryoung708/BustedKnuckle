# Subscription entitlement foundation — design for review

Status: **inactive prototype, not a commercial subscription system**. Existing owner access, site navigation, diagnostic engines, authentication, database policies and billing are unchanged. No final tier allocations or prices are approved.

## Boundaries

A subscription determines a feature grant, not the right to access another person's data. The trusted server must independently authenticate the request, identify the account and (for future shops) membership, authorize the resource/owner, resolve current subscription state from authoritative records, evaluate the feature grant and enforce any quota. Neither local storage, a browser plan label, a checkout redirect, nor user-editable profile metadata establishes entitlement.

The pure contract in `backend/entitlement-contract.js` checks only explicit feature grants with recognized plan/status and finite expiry. It is intentionally not imported by the website, not deployed as an endpoint, and not a replacement for RLS, resource authorization, identity checks, or a verified subscription provider. A future server adapter must construct its inputs from trusted data; it must also handle errors without granting access. The prototype treats past-due and unknown statuses as denied until an explicit grace-period decision is made.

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

1. Confirm the plan matrix and quotas with the owner.
2. Establish private/server-side delivery for proprietary diagnostic logic; public static assets cannot enforce paid access.
3. Design authoritative account entitlements and shop memberships, least privilege and RLS. Test independent accounts and tenant boundaries on a separate staging project.
4. Verify billing provider events server-side, deduplicate events and handle cancellations, expiration, refunds and delayed/out-of-order delivery.
5. Connect the UI to a server-authorized feature projection; protect every corresponding server operation, not only navigation.
6. Verify owner access, trial, expiration, downgrade, billing failure, export, offline behavior and isolation before enabling a paywall.

The regression tests exercise the pure entitlement decision only. Production billing, data authorization, enforcement, subscription lifecycle and staging tests remain outstanding.
