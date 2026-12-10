# Fault-by-fault diagnostic review
Start with the actual three structured catalogs, not the number of possible industry codes. The JSON register is review-only, not a second runtime fault catalog. Duplicate code definitions remain separate rows because controller and source context may differ. The legacy library, additional manufacturers, FMI variants and complaint-first workflows need separate inventories.

## Review sequence
1. Confirm exact code, failure subtype, reporting controller, source and manufacturer-specific meaning; distinguish the parameter from the failure mode.
2. Establish affected component/function and vehicle architecture, build/calibration applicability and safety prerequisites.
3. Choose or revise an existing reusable diagnostic plan. Group codes only when source and applicability support the same tests. Explicitly document differences.
4. Review every observation branch, test conditions, units, approved test points, specifications and safe stopping conditions. Passing one measurement must not confirm a repair.
5. Add exact-code unit and actual workspace regression tests; include failure, incomplete, intermittent and retest outcomes.
6. Independent technical review and real vehicle validation before an exact OEM-specific procedure is represented as validated. Maintain source rights and provenance; no guessed pinouts or specifications.

## Status
- queued: inventoried, no individual triage.
- triaged: candidate component, failure mode and workflow target from the existing description; not verified.
- implementation-tested: specific path and branching tests passed for this definition.
- technical-reviewed: independent review of source, applicability, procedure and tests is recorded.
- field-validated: technical review and documented applicable vehicle testing completed.

The starting register contains 52 Mack source records triaged and 89 standardized OBD plus 51 J1939 parameter records queued. A parameter row is not a validated SPN/FMI combination. P204713 and P016F00 have existing dedicated paths, but their complete review remains open; do not count a passing CI run as independent technical review. P20E8 is a prior correction outside this initial structured catalog register; add legacy and supplemental code inventories next.

## First batch after triage
Mack aftertreatment: P245213, P242A15, P220013, P220513, P203F00 and P114500. Preserve existing nine-code UQLS source-specific procedure and its applicability exclusions. Next: ECU supply, network and ABS/wheel-speed codes, then start inhibit and fuel architecture. Treat safety-critical brake and low-pressure oil conditions with appropriate safe-stop constraints.

Run npm run test:fault-audit. A changed source row must be reassessed, not silently re-marked validated. Tests check inventory coverage and drift, not technical correctness. All release claims must distinguish source triage, software verification and independent technical/field validation.

## Field report intake — 2016 Mack GU (report printed 2026-12-10)
Technician-supplied scan transcription; identifiers omitted. Reporting controller EMS for all rows. Engine, emissions family and calibration not confirmed. Vehicle clock reports July 2015 despite the 2026 print date; do not infer recent event timing or causality. These are review candidates, not validated procedures or a second runtime catalog.

| Exact code | Reported description | Report status / count | Review action |
|---|---|---|---|
| P103C00 | NOx catalyst efficiency inducement, SCR unit | Active / 1 | Check existing coverage; assess relationship to P20EE00 without assuming cause. |
| P114000 | Volvo Compression Brake (VCB) control oil temperature too low | Inactive / 0 | Existing structured EMS variants; retain both and review applicability. |
| P113712 | Oil thermostat, circuit short to battery | Active / 10 | Review exact subtype separately from P113713; confirm installed circuit and approved tests. |
| P05E400 | Park brake sensor/switch circuit low | Inactive / 2 | Check coverage; verify brake input architecture and safety prerequisites. |
| P24F700 | Exhaust aftertreatment fuel air purge valve stuck closed | Active / 1 | Check coverage; verify applicable dosing/purge architecture before correlating. |
| P20EE00 | SCR NOx catalyst efficiency below threshold (bank 1) | Active / 1 | Existing structured row; review EMS applicability and SCR prerequisites. |

All descriptions have no additional information except P113712, which explicitly reports short to battery. Review exact code/controller/application against existing catalogs and workflows before adding runtime definitions. No pinouts, specifications, confirmed root causes or completed repairs are established by this scan.
