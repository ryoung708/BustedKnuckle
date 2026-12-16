# OEM Knowledge Architecture and Source-of-Truth Plan

## Goal

Keep one authoritative, reviewable record for each OEM document and prevent the Technical Library, fault catalog, DCC, WiringHound, and OEM Specification Assistant from independently maintaining overlapping procedures.

This is an architecture change, not a request to delete working diagnostic guidance before a replacement is proven.

## Ownership boundaries

| Component | Owns | Must not become |
|---|---|---|
| Technical Library | Original authorized documents, document metadata, extracted text, storage permissions | A second diagnostic workflow engine |
| Bulletin Intelligence | Structured extraction tied to a specific document and revision; page/excerpt provenance; candidate/review status | An automatically trusted OEM instruction source |
| OEM Specification Assistant | Individual measurement/specification records, units, test conditions, location, applicability, source evidence and approval | A duplicate bulletin repository or general procedure store |
| OEM fault catalog | Fault-code identity, manufacturer/controller hints, fault family/group routing, source identifiers | A second copy of complete bulletin procedures |
| DCC | Case context, active faults, evidence, next-step presentation and decision history | A place to hardcode manufacturer procedures that already exist as reviewed bulletin records |
| WiringHound | Electrical test planning, circuit-specific measurements, wiring evidence and electrical decision logic | A separate copy of OEM bulletin storage or generic powertrain procedures |

## Current overlap found in the repository

1. Mack CBR 2107-22 is represented by a hand-authored workflow in `js/oem-fault-guidance.js`.
2. The same nine Mack UQLS yellow fault codes and source/applicability metadata are also listed in `data/oem-fault-catalog.json`. This is acceptable as a routing index only while it does not grow into a second procedure.
3. The Technical Library extracts bulletin content into `bulletin_intelligence` records. These records are currently reviewable but are not consumed by the DCC.
4. The DCC has a separate public-source research panel. Search results are leads, not validated instructions.
5. The OEM Specification Assistant stores individual specification records in `oem_specification_records`; these records are not yet wired into DCC measurement pass/fail logic.

## Source-of-truth rules

- The original OEM document is the ultimate evidence.
- An extracted bulletin is a candidate until a technician explicitly reviews and approves it.
- Approval is scoped to the exact document record and revision. A new revision must create a new review decision; it must not silently inherit approval.
- Every instruction shown in a diagnostic path must retain its source document, revision, page, and excerpt where available.
- A public search result or snippet is never an approved procedure.
- Applicability must be positively established. Unknown model, emissions family, serial range, chassis variant, or explicit exclusion means the bulletin cannot be treated as applicable.
- Conflicts between a bulletin and a manually authored fallback must be surfaced for review, not silently resolved by whichever source loads last.
- Candidate or rejected extractions must never drive diagnostic decisions.
- The DCC may present a reviewed procedure, but the DCC itself must not become the source of OEM technical truth.

## Safe consolidation sequence

### Phase 1 — establish the contract (this change)

Document the ownership boundaries and safety rules. Preserve all current behavior while the original bulletin OCR pipeline is still awaiting end-to-end verification.

### Phase 2 — validate the real document

Upload the actual Mack CBR 2107-22 PDF into the Technical Library. Verify extracted text, OCR where needed, all nine yellow codes, applicability, AN(4)/PR(4) exclusions, the diagnostic sequence, evaluation rules, replacement rules, revision/date, and page references against the original six-page PDF.

Do not mark it approved until the extraction has been checked against the source.

### Phase 3 — add a reviewed-bulletin adapter

Create one shared adapter that accepts only an approved bulletin record and produces a DCC-ready, provenance-carrying workflow. The adapter must enforce document/revision identity, fault-code match, applicability and exclusions. It must fail closed when evidence is missing or ambiguous.

### Phase 4 — migrate Mack CBR 2107-22

Make the approved bulletin record the primary source for the Mack UQLS workflow. Keep the current hand-authored workflow only as a clearly labelled fallback while migration is validated. Add regression tests that compare the generated path with the reviewed CBR sequence and confirm that excluded/unknown variants stop.

### Phase 5 — connect measurement specifications

Let the DCC and WiringHound request approved specification records through a shared lookup interface. Never infer pass/fail when the exact test conditions, units, applicability or source are missing. Do not merge the specification table with bulletin procedures; link the two through document/source identifiers.

### Phase 6 — remove stale duplication

Only after the new path passes regression and technician testing, remove duplicated procedure text and redundant source metadata. Keep the fault catalog as a compact routing index and keep the original document as the evidence source.

## Acceptance criteria

- One authoritative approved record per document revision and owner.
- No candidate or unverified public search result can drive a diagnostic procedure.
- DCC instructions preserve source and page-level provenance.
- Explicit exclusions and unknown applicability stop the workflow.
- Mack UQLS behavior remains correct for all nine yellow codes and does not apply the yellow procedure to green codes.
- Existing manually authored Mack guidance remains available until the approved-record integration is verified.
- No paid AI API is required for extraction, review, routing, or the initial integration.


## Public OEM source collection — initial Mack / Volvo registry

The initial curated source inventory is maintained in `data/public-oem-document-registry.json`. It records manufacturer-hosted manuals, wiring indexes, official training/resource portals and a small number of NHTSA-hosted dealer-bulletin records for discovery.

The registry is **not** a document mirror or a source of approved diagnostic procedures:

- Public OEM body-builder PDFs and wiring pages are indexed as `link-out-only` because the publications reserve reproduction/storage rights.
- Mack and Volvo eMedia/emissions service portals are marked `license-review-required`; an ordinary technician subscription is not proof of commercial SaaS display or redistribution rights.
- NHTSA-hosted dealer bulletins carrying a confidential / limited-distribution marking are recorded as `restricted-no-ingestion`. Public hosting does not remove those restrictions.
- Registry entries are source leads only. They cannot populate DCC steps, specifications or OEM-verified catalog entries without authorized content, exact applicability, review and permission evidence.

### Initial collection priorities

1. Mack current VECU5 electrical section and model/build-specific wiring index.
2. Volvo current VNL electrical section, legacy VECU4 reference and wiring index.
3. Engine and aftertreatment sections for each supported vehicle generation.
4. Transmission / mDRIVE / I-Shift material and authorized service procedures.
5. eMedia access and commercial integration permissions for VIN-specific repair procedures, wiring diagrams, specifications, CBR and TSB content.

Keep original authorized documents in the existing private Technical Library. Use Bulletin Intelligence for page-level extraction and review; use OEM Specification Assistant for individual approved measurements; keep DCC as the presentation/decision layer. Do not create a second document store or a second diagnostic brain.

## Automatic mapping — runtime coverage foundation

The shared `resolveExistingFaultGuidance` selector is the single entry point for the existing specialized procedure candidates. DCC launch, saved-path restoration, and the existing Mack experience audit now use it rather than maintaining separate precedence lists. Generic fallback remains in DCC. The selector returns a route identifier, a procedure confidence of source-referenced only when the selected plan includes a direct source title/link (otherwise unverified), and unconfirmed vehicle applicability. These are procedure-candidate attributes, distinct from catalog definition confidence. No candidate is marked OEM-verified by this selection. Existing version-based evidence archiving is preserved.

The current structured catalog has 73 Mack source rows (71 distinct codes, including two duplicated code identities with separate source rows) and one Volvo row. The audit retains every source row and the 20 legacy records separately. Automated tests check that the runtime selector returns candidate plans with measurement and visual coverage for the structured Mack rows, and report route and confidence counts. This does not independently verify any OEM procedure or prove field effectiveness. Exact reported-controller, VIN/build, emissions, revision and exclusion applicability still require positive confirmation. The next mapping phase must resolve those scopes and expand the evidence-backed queue without copying or independently maintaining procedures.


## Automatic mapping — phase 1: live match quality

The existing shared selector now returns an explicit mapping summary alongside its existing plan: exact manufacturer/code row count, definition confidence, reporting-controller candidate state, missing vehicle context, procedure source confidence and conservative scope status. DCC intake previews the mapping for each fault before launch; the existing source details show missing context and scope limits. The current UQLS scope evaluator is shared with the diagnostic brain, with the existing published range retained as a preliminary scope check, not an assertion of a confirmed emissions pairing. Existing specialist routes and their evidence gates remain authoritative. A candidate scope match is not VIN-specific applicability, approval, or verification. The fault audit reports the live Mack review inventory; do not add another persistent catalog or promote case-derived observations. No external service subscription, OEM procedure license or authorized current VIN-specific document is implied. Next: approved document-revision linkage and exact architecture/source review of the highest-priority gaps, followed by Volvo.
Phase 2 initial scope hardening: historical common-rail candidate checks use the actual engine model and separately reject conflicting entered engine manufacturers; ambiguous engine model text cannot establish architecture. UQLS rejects malformed years and placeholder chassis labels while preserving previously tested intermediate emissions generations. These checks do not establish VIN-specific applicability, document revision or commercial-use permission. Approved source linkage remains outstanding.


## Phase 3: revision-bound private references

Existing bulletin approval now records a binding to the original private document ID, storage identity, recorded revision, extraction timestamp and scope metadata in the existing reviewed JSON. DCC displays matching current revision-bound references at the active fault test. WiringHound continues to use the shared reviewed-reference lookup, distinguishing legacy references from current bound reviews. Stale bindings are excluded; legacy approvals are not silently upgraded. No private extracted instructions or storage paths are copied into cases or public output. Current vehicle applicability, exclusions, source permission and test evidence still require confirmation. This is a read-only linkage, not an approved procedure execution adapter; full step-level source review and specification integration remain separate acceptance milestones.


## Reviewed diagnostic step references

The existing private review record may include explicit reviewer-selected diagnostic page links. A link is keyed to exact code, DCC/WiringHound, stable logical test ID, a fingerprint of the public test definition/version and a page-cited extracted procedure step. A changed test or stale document binding cannot promote the old page as a current-test match. The Library reviewer explicitly selects the page from the original reference and approves the extraction; only the page number and original-document link are displayed in diagnostics. No private excerpts, observations or test results are copied. Fault-level references remain separate from step-level links. No automatic execution or OEM verification is implied.


## OEM Specs diagnostic integration

The existing measurement limit controls in DCC and WiringHound can retrieve private approved numerical records explicitly linked from a diagnostic test. Exact test fingerprint, reading label, manufacturer, model year, chassis model, engine and emissions must match. The original owned OEM document revision and extraction timestamp must remain current; unknown serial-range applicability, conflicting records, nominal-only records and mismatched units are excluded. The technician explicitly transfers the reference into existing limit controls, confirms conditions and records a measurement and observation separately. No source excerpts enter case records, no additional schema or evaluator is introduced, and no automatic component verdict is allowed. Existing unlinked records remain available in OEM Specs. Live authenticated source verification and expanded fault-specific OEM procedure coverage remain outstanding.


## Coverage expansion: Volvo report-derived review

Nine remaining Volvo report-derived definitions now have targeted preliminary evidence prompts in the existing definition-review route. The eight battery-sensor codes continue to use the existing technician-reported observation. Ethernet, CAN and LIN are distinguished; no network specification or topology is inferred. All seventeen case-derived entries remain unverified and hold for actual authorized OEM procedures. The 130 Mack catalog rows remain subject to their existing audit queue. This is not completion of OEM-specific coverage.


## OEM Specs lookup and management views

The existing OEM Specs page opens in Find a spec mode by default, with approved-only lookup, category and vehicle filtering, and source/conditions on results. Manage specs contains the existing research, candidate creation, review and record controls; diagnostic-test and Technical Library handoffs open management automatically. No data is copied and existing owner-scoped policies remain authoritative. This is a UX separation, not administrator authorization or a shared company catalog. Approved private records still require source/applicability confirmation and are not independently OEM verified.


## Private specification review lifecycle

Management can reopen an existing owned record, edit the source, conditions and values, then update it in place as a candidate or explicitly approve it. Approval requires a verified source revision. The original document revision must match if recorded; a diagnostic link remains unavailable until its separate stricter revision-bound checks are met. Edits outside a diagnostic handoff remove any existing diagnostic-step binding so the old association cannot silently survive changed criteria. No content or database record is published by this interface; existing ownership controls apply.


## Specification review queue lookup

Existing record filters now support independent management search and transmission-component scope metadata in both lookup and review. Source links retain a numeric source page when available. A component model is not a confirmed vehicle match, and approved-only retrieval remains enforced in Find a spec. No changes to database ownership or publication rights.


## Local specification evidence scanning

Manage specs can scan the selected private OEM-classified original's extracted page text for explicit supported-unit numerical expressions. Results contain source page and bounded exact context; uncertain table structure, component identity and actual conditions are not inferred. A reviewer can use a result in the existing candidate form; the draft must be saved as a candidate and reopened before approval. No automatic import, new storage, or external AI transfer. The scan is bounded and may omit ambiguous, unsupported or OCR-damaged expressions. It is not proof of source accuracy or vehicle applicability.
