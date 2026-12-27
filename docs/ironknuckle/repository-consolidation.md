# Repository consolidation and ownership

## First audited batch

Baseline: main at 8a68c846506422e47f78fec029b5af2ddf019cea. Recursive tree contained 233 tracked files. Do not infer that a file is unused from its name or age.

Twelve equivalent HTML text/quoted-attribute escaping implementations were replaced by `js/html-escape.js`: DCC, WiringHound workspace, diagnostic presentation, guided-test library, vehicle display, measurement/retest evidence, Mack measurement profiles, step bulletins, cloud vault, architecture panel and focused electrical handoff. Each original helper was compared against the replacement with ten representative inputs. The helper deliberately does not sanitize URLs, JavaScript, CSS or arbitrary HTML. Scope/truncation and other non-identical transformations remain separate.

## Ownership boundaries

| Responsibility | Existing owner | Cleanup direction |
| --- | --- | --- |
| Approved homepage | index.html | Preserve visual baseline; changes require explicit review |
| Interior visual identity | css/forged-workspace.css | Shared brand tokens, headers and workspace navigation |
| Guided test presentation | css/precision-test-layout.css, js/diagnostic-presentation.js | Keep layout separate from diagnostic decisions |
| Responsive controls | css/mobile-workspace.css, mobile-ergonomics.css | Audit cascade and media-query overlap before moving declarations |
| Academy surfaces | css/academy-workspace.css | Keep learning UI separate from diagnostic state |
| Vehicle intake | diagnostic-intake.css, js/vehicle-intake-prefill.js, js/vehicle-identity-ui.js | Preserve field IDs and prefill semantics |
| Evidence and test logic | js/diagnostic-brain.js, js/diagnostic-engine.js, js/wiringhound-decision-engine.js, js/electrical-measurement-evidence.js | Preserve workflow-specific contracts and verification requirements |
| Private service access | js/supabase-client.js | Audit other client creation sites before migration; do not change auth or storage policies |
| Training models | Existing trainers and js/engine-cycle.js, js/electrical-network.js | Reuse proven calculation helpers; validate every model independently |

## Next batches (not yet implemented)

1. Consolidate equivalent private-client configuration in Technical Library and OEM Specification Assistant after current UI changes land; update browser fixtures and verify auth behavior.
2. Inventory CSS selector/property overlap with source order and media conditions; remove only proven redundant declarations. Keep diagnostic status colors separate from brand accents.
3. Audit import and runtime references, including dynamic routes, inline scripts, redirects and deployment configuration, before retiring files.
4. Reduce large inline page modules incrementally; preserve public URLs, persisted case schemas, fault catalogs, safety gates and test IDs.
5. Verify desktop/mobile acceptance, live private-account flows and actual iPhone Safari. Automated Chromium is not actual-device certification.

## Merge standard

Require both IronKnuckle CI / Quality Gate and Diagnostic browser acceptance on the exact current PR head, mergeability, and post-merge verification. Never bypass failures. Keep changes bounded, with regression tests and documented limitations. Do not delete code or merge diagnostic engines merely because they appear similar.

## Navigation and archive cleanup batch

The inventory at main commit `fc925cc9e7804a5b55e42f1df025d8d9762c1ba2` identified 81 tracked backup files totaling 3,441,557 bytes. All 18 root HTML pages were inspected for retired `ik-nav-menu` / `ik-nav-links` usage and direct `backups/` references; none were found. This batch removes obsolete menu styling and a duplicated focus rule while retaining shared keyboard focus treatment. The page-integrity gate now guards root HTML and root/js/css runtime sources against retired menu selectors and explicit backup path references. This is a static check, not proof against computed URLs or external bookmarks. Backups remain intact: Pages publishing configuration could not be inspected, and deployment exclusion, historical references and recoverability still need verification before moving or removing files.

## Account and draft-resume consolidation
- My account is the sole interactive sign-in, password setup/recovery and sign-out surface. All private workspaces continue to use the same Supabase SDK-managed session and their existing owner-scoped queries. Existing Case Vault and Technical Library email callback URLs remain unchanged; verified legacy callbacks route to My account without forwarding credential parameters. No auth policy, redirect allow-list, RLS policy or credential data has been changed. Existing signed-out browser-local cases remain in Case Vault.
- DCC presents the resume control immediately below its hero, independent of Case Setup. Both diagnostic workspaces consider the latest eligible local or currently loaded private-vault draft; compare versions of the same ID before selecting a case, exclude terminal/verified/unsupported records, and keep the active investigation untouched. Opening a draft is not a save or new case; the next technician save uses the existing persistence path. User-confirmed diagnostic evidence and original circuit illustrations are unchanged.
