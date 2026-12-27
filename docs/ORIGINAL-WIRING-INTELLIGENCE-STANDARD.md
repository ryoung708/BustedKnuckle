# IronKnuckle original wiring intelligence
Purpose: own independently authored diagnostic circuit maps that simplify a technician's current test. Do not copy OEM artwork or market conceptual drawings as exact wiring diagrams.

## Content levels
- Conceptual: original topology illustration of a general operating principle; no claimed vehicle pinout, location, wire color, connector ID, voltage threshold or component fitment.
- Independently measured: documented physical tracing and observation on a specific configuration, with permission to access the vehicle and document findings. Label unreviewed observations and unresolved branches.
- Vehicle-specific reviewed: independent technical reviewer confirms exact configuration, all published nodes and edges, operating conditions, test points and applicability; source rights reviewed. Require a revision-controlled release record. No extrapolation from one truck to a whole model range.

## Required circuit record
Circuit ID; revision; system and function; source type and provenance; author; evidence/measurement method; rights and publication authorization; vehicle make/model/year/build range; engine and emissions configuration where applicable; variant/exclusions; node identifiers and connector terminal facts only when supported; edge direction/function and evidence; unresolved items; reviewer and review date. Record any diagram/test limitations visibly. Preserve private identifying data separately; do not publish VINs, customer information, OEM drawings or restricted service-portal extracts.

## Source and publication boundaries
Use original vector artwork and original wording. Lawfully obtain and record functional facts; review contracts, copyright, database rights and access restrictions before publishing. Do not trace proprietary artwork, scrape subscriptions, bypass access controls, or reproduce manuals without authorization. Public availability does not establish commercial reuse rights. Seek legal review before commercial distribution of any uncertain source. Link to authorized source material when appropriate.

## First library targets
Starting supply/return/control; battery and power distribution; network segment and termination principles; analog sensor supply/return/signal; aftertreatment power and communication. Mack Anthem and Granite are candidate field-validation targets, not approved exact topology claims. Expand from independently verified configurations, not model-name guesses.

## Diagnostic integration
Each map must identify the current test boundary, operating condition, meter mode and safe setup, expected observation source, and the next decision. Show only relevant paths while preserving access to the larger conceptual map. Do not use an unloaded measurement to declare a loaded path good. Do not display energized resistance tests. Unknown architecture routes to applicability confirmation rather than a guessed drawing.

## Audit status
Conceptual visual library already exists in guided-test-library.js. Do not build a competing renderer. Vehicle-specific original schematics remain unverified until field evidence and independent review are available.

## Original illustration engine — first implementation
The existing `renderTestVisual` selector now delegates supported electrical scenes to `js/circuit-illustrator.js`. A scene declares reusable symbols, functional ports, orthogonal connections, example measurement points, and the current test boundary. The renderer rejects unsupported scene IDs and validates named endpoints, test-point placement, and the conceptual provenance label. Amber means test focus, not current flow, measured voltage, or a confirmed defect.

Initial catalog: protected feed/distribution, controller feed, switched feed, loaded lamp/general load, analog sensor supply/signal, integrated sensor/actuator external supply/return, starter command, battery bank voltage, and de-energized CAN resistance. These are thirteen conceptual variants, not thirteen vehicle-specific schematics. DCC and WiringHound use the same selection and renderer; electrical calculation and saved evidence remain separate. Existing specialized diagrams remain in place until deliberately migrated and tested.

Only built-in conceptual scenes may be rendered by this first release. Do not pass a VIN, OEM document, scanner report, or inferred pinout into the illustration catalog. A future reviewed vehicle-specific data model must establish independently measured topology, documented provenance/rights and reviewer approval before publication; none are claimed by this release.

## Second implementation — measured test boundaries
The shared catalog now has twenty original conceptual variants. Seven new generated scenes replace hand-coded illustrations: separate starter positive/return loaded drops, selected loaded segment, return path, closed disconnect, CAN leg voltage to a verified reference, controller supply/return, and documented network isolation. The additional sensor-end/controller-end signal point and external supply isolation stages use the same existing models. A voltage-drop meter is shown across a boundary, not in series; CAN leg voltage is distinct from de-energized pair resistance and waveform integrity.

WiringHound's existing technician-entered comparison is reused, rather than calculated by the renderer. For explicitly mapped scene/workflow/stage pairs only, a current out-of-limit confirmed comparison marks the corresponding example point or loaded test segment in violet, with the actual entered value and a caution. Amber remains planned test focus. Editing a reading or criterion clears confirmation and the violet marking; a within-limit or ambiguous reading never marks a defect. No fault code, guessed topology, prior cached result or observation selects an abnormal point. Mapped stages no longer render a redundant secondary boundary diagram; other stages retain their existing evidence presentation. DCC uses the shared static illustrations; its separate evidence panel is not changed by this release.

All twenty remain conceptual and retain the original-provenance label. No OEM diagrams, specifications, exact connector terminals or vehicle-specific circuit facts are introduced. Exact configurations still require independent evidence, applicability/technical review, and publication-rights review.

## Third implementation — original aftertreatment circuit boundaries
The shared engine now includes thirty-one conceptual scene variants. The eleven new scenes distinguish DEF dosing isolation and related sensor checks, pump electrical supply and pressure feedback, inlet/outlet NOx external boundaries, DEF tank sensor inspection, conditional powered DPF pressure sensing, technology-dependent EGT sensing, direct actuator testing, and architecture-neutral external isolation. Reuse existing DCC decision branches and WiringHound actuator stages rather than inferring a circuit from a fault name alone. Existing hydraulic, dosing performance, and other non-electrical illustrations remain intact.

The direct actuator scene separates the functional circuit from a disconnected, de-energized passive coil resistance example; resistance testing is applicable only where the component and authorized test method establish it. Unknown feedback/sensor/actuator architecture is shown as a functional boundary, not an assertion of wires, connector terminals, protocol, voltage, or physical layout. These scenes provide no new vehicle-specific applicability, limits, or automatically confirmed fault locations. DCC remains a static illustration consumer; the existing explicitly mapped WiringHound live measurement behavior is unchanged.

## Fourth implementation — interactive meter boundary tracing
The shared library now includes thirty-two conceptual variants, including a same-event upstream/downstream comparison for intermittent faults. WiringHound offers a per-stage "Trace a meter reading" selector only when the actual numeric field and an original scene have an explicit, compatible mapping. Focusing a mapped reading also selects its example boundary. Cyan means selected example, amber means planned test, and violet still means a confirmed out-of-limit comparison for the exact current reading. A selected point and an abnormal point may differ or overlap; neither is a proven defect. View selection is temporary, does not alter the entered value, applicable criteria, diagnostic observation, case record, or workflow recommendation, and resets on a new stage.

Expanded exact mappings include documented starter command, battery post checks, selected loaded segments, affected controller supply/return, integrated actuator external supply/return, approved isolated CAN pair resistance, and only the isolated passive-coil resistance example for direct actuators. Resistance comparisons highlight the illustrative test setup, not a failed coil or terminator. Ambiguous feed, direct control, wake-up, CAN leg voltage and other unsupported points do not receive guessed mappings. Existing measured-limit confirmation and invalidation rules remain authoritative. DCC continues to use the shared static scene catalog.
