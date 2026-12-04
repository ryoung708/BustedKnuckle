# Academy replacement standard — December 4, 2026

The previous instructional development passes are not acceptance evidence. The owner rejected the learner experience: confusing navigation, scattered information, weak explanations and trivial questions. The training presentation and assessment content must be rebuilt, not incrementally decorated. Previous entries below are historical implementation notes, not a completed educational audit.

## Required replacement architecture

- One course entry from the Academy, one ordered curriculum per course, one lesson destination per existing lesson ID. Keep standalone component maps, simulations and challenges as optional reference/practice, not alternate curricula.
- One focused lesson surface at a time, with clear curriculum return, previous/next, and an explicit Learn → Guided practice → Demonstrate flow. No competing subject switchers, component lists, duplicate explanations or unrelated check banks in the normal lesson surface.
- Teach the underlying mechanism in progressive steps with a relevant diagram and a worked example. Define unfamiliar terms before use. Explain the causal relationship between an operating condition, a measured result and a symptom. Fundamentals may use short concept checks, but not as substitutes for application.
- Guide the learner through an existing simulator task with a specific observation and explanation. Do not display solutions to assessment scenarios before an attempt. Use realistic, internally consistent shop evidence and plausible competing explanations, and explain why each answer is supported or unsupported. Include safe testing and verification in context.
- Rebuild the electrical foundations module first, then apply the approved instructional pattern to electrical meter skills, diesel, transmission, drivetrain, aftertreatment and vehicle networks. Review scope and prerequisites before accepting or changing the old 42-lesson inventory; count is not the target.
- Preserve existing routes, progress and assessment IDs as historical records. Do not silently reinterpret a legacy quiz pass as mastery of a replacement lesson. Define an explicit versioned assessment policy before changing credit semantics.
- Acceptance requires browser regression checks plus hands-on mobile/desktop review, technical review of illustrations and claims, and owner evaluation of instructional depth, navigation and assessment validity. Do not claim certification or field competence. No broad rollout until the reference module meets these criteria.

## Current implementation boundaries

PR #502 is a single-lesson presentation pilot, not the replacement curriculum. This course-navigation change simplifies the five direct non-electrical course entry pages and separates the home reference-library link from course entry; the existing electrical curriculum and legacy activity routes remain available. Rewriting lessons, building meaningful practical assessments, unifying the full course and lesson shell, and validating learner experience are outstanding. Pause cosmetic visual batches.

---

# Academy instructional rebuild

## Evidence and scope
Reviewed main learning.html, js/academy-navigation.js, js/academy-paths.js, js/academy-electrical.js and js/academy-progress.js. This is a targeted architecture and electrical content audit, not a full technical review of every simulator.

- Existing paths group six subjects by difficulty and link to activities; retain destinations and replace the activity-first catalog with ordered courses.
- Electrical has six existing lessons (basic, parallel, voltage, resistance, drop, isolate), diagrams and binary checks. Preserve IDs and deepen instruction.
- Existing progress uses local quickchecks, activities, lighting and passport keys. Preserve all keys and existing assessment semantics; a visit is not mastery.
- Existing component maps and labs are supporting resources, not evidence of complete courses.
- Additional subject-by-subject review remains required before claiming comprehensive coverage.

## Curriculum
Electrical foundation sequence: safety and meter setup; voltage/current/resistance and Ohm's law; series and parallel; protection and switching; voltage measurement; isolated resistance and continuity; loaded voltage drop; open and short isolation; diagram interpretation; batteries, starting and charging; parasitic draw; sensors and waveforms; guided diagnosis and verification.
Existing lessons must be reused, not copied into competing pages. Missing lessons must be labeled unavailable until authored and reviewed.
External coverage benchmark: https://www.ase.com/uploads/ASE_MedHeavyTruck_Study_Guide_2025_V2.pdf (T6). Independent curriculum, no ASE endorsement or certification claim.

## Acceptance criteria
- Existing Academy home becomes course-first with resume, course tiles, practice labs, challenges and Skill Passport; preserve legacy deep links.
- Each lesson has objective, component or concept identification, operation, failure, safe testing, interpretation, verification and assessment where applicable.
- Original or licensed visuals; generic teaching values explicitly labeled, OEM procedures verified before publication.
- Separate lesson reading/resume from successful assessment; no fabricated progress, no new competing passport.
- Keyboard access, narrow mobile layout, no horizontal overflow, reduced motion support.
- Regression and browser acceptance must pass on exact PR head before merge.
- No unrelated DCC, WiringHound, subscription or authentication changes.

## Release sequence
1. Inventory and curriculum contract.
2. Existing home and path integration; route and storage compatibility tests.
3. Electrical lesson expansion and practical assessment.
4. Engine and fuel, air and aftertreatment, networks, drivetrain and remaining subjects.
5. Full technical and mobile audit.

## Quality & Mastery phase — electrical lesson-first pilot
Live feedback: the landing page is approved but activity-first legacy navigation and lesson layout still feel like component browsing. Confirmed in current code: paths index activities, existing electrical renderer presents the diagram before the learning objective and places additional explanations in a collapsible details block. Rework the existing electrical lesson surface first: visible learning objective and core principle, existing diagram and practice, worked prediction with evidence explanation, failure/test/verification, then the existing assessed check. All 18 existing IDs and browser-local records are preserved. Reference terms remain optional; they are not the core instruction. This first implementation is not a claim that every electrical lesson is complete or that the other five subjects have been rebuilt. Next: audit each lesson for depth and accuracy, consolidate course sequencing and remove legacy activity-first entry points only when replacement routes are verified. Keep component maps and simulators as supporting practice, not separate competing courses.

## Individual lesson quality gate (desktop feedback, December 4)
The 42 existing topics are candidates for individual refinement, not completed educational courses. For every lesson: explain the principle in plain language; show a relevant visual; let learners predict and observe a condition change or reason through a worked case; explain the evidence and common misconceptions; connect it to a vehicle-specific approved test without inventing service limits; verify understanding. Preserve existing routes, assessment IDs and progress keys. No credit for visits or revealing examples. Initial electrical module work: basic circuit, Ohm's law, series/parallel, protection and relay models. All other topics remain open for lesson-level improvement and independent technical and visual review. Automated checks are not proof of instructional quality.

Electrical module 02 development pass: voltage probe selection and polarity, isolated resistance with parallel-path effect and unsafe-state block, numerical voltage-drop explanation using the existing model, and short-branch isolation. These are simplified teaching models, not OEM procedures. All four require browser and technical review. Nine of 42 topics have now received the deeper instructional development pass; none is declared independently validated.

Electrical module 03 development pass: matched ideal battery bank series/parallel voltage and capacity comparison; starting-system evidence including unavailable loaded measurements when no crank is authorized; charging-source and battery-terminal comparison with independent feed and return losses. All numerical cases are illustrative, not acceptance thresholds. Twelve of 42 topics have received deeper development; independent review and visual checks remain outstanding.

Electrical module 04 development pass: sensor supply/signal/return evidence, actuator command and current-path scenarios, shared-feed and individual-branch schematic reasoning, clamp placement and sleep-state examples, waveform synchronized to existing PWM slider, and a staged dim-lamp evidence example leading to the existing meter bench. All 18 electrical topics have received an instructional development pass; all remain subject to technical, visual and learner validation. The 24 topics in other courses remain open. Existing quick-check IDs and credit rules are unchanged.

Diesel development pass: existing stroke model now includes a cylinder illustration and crank/cam readouts, plus traceable intake and exhaust stages. Remaining four units now include architecture-aware fuel, boost evidence, coolant/oil, and no-start formative exercises with evidence maps and explanatory feedback. The seven diesel and eighteen electrical topics have received development passes (25 of 42); this does not constitute independently validated instructional completion. No new assessment credit or vehicle-specific thresholds. Remaining 17 topics, final integration and technical/visual review remain outstanding.

Aftertreatment and transmission/driveline development batches deepen the existing evidence lab and shared system-unit renderer. Vehicle network development adds termination-state feedback, reachable-module evidence and waveform/message interpretation using the existing J1939 trainer and nine formative cases. Across six courses, 42 existing topics have received an instructional development pass on merged or pending branches; this is not technical or educational signoff. Preserve original assessments and progress IDs. Final audit must verify all merges, sequence integrity, desktop/mobile visuals, technical correctness and nonduplicated instruction.

## Quality & Mastery audit — initial merged baseline
Baseline main: 933b1e49fd9e6bab407655daf82cf8b612ce7636. All 42 topics have been integrated; browser/CI acceptance is not independent technical, visual or learner validation.
- High: js/academy-system-explorer.js, mountSystemInstruction: diesel (7), transmission (6), drivetrain (5) previously recorded component checks rather than unit-objective performance. First remediation pilot: seven diesel units, two objective-aligned questions per unit with per-option feedback and both-correct requirement; use existing Skill Passport assessment storage, preserve previous component and activity IDs. No credit for a visit, reveal, formative exercise, or partial attempt. Not certification; transfer and retention require additional evidence. Transmission and drivetrain remain open.
- High: js/academy-course-home.js resume tracks electrical only; js/academy-paths.js electrical shortcuts skip ordered curriculum. Reconcile entry and resume across subjects without duplicate storage.
- Medium: js/academy-electrical.js mountInstructionalSteps copies lesson.facts into lesson objectives while reference retains them; consolidate after lesson review. Parallel/drop retain original diagram plus separate interactive demo. Inspect schematic and visual fidelity, not just DOM assertions.
- Open: full 42-lesson technical review, on-device visual review, learner effectiveness, course-level capstone assessments and diagnostic integration. Do not mark these verified from automated acceptance alone.

Mastery remediation extension: six transmission and five drivetrain lessons gain two objective-aligned questions each (22 questions), including new ratio and differential-speed calculations, evidence interpretation and repair verification. The diesel pilot renderer is generalized rather than duplicated. All 18 system units now have separate lesson checks within the existing Skill Passport, with no credit for partial attempts or reading. Existing component records retained. This measures a limited knowledge check, not retention, field competence or certification. Independent technical review and browser/visual verification remain required.

Electrical assessment remediation: all 18 existing electrical checks now add a second transfer question and answer-specific feedback in the existing check section. Both current selections must be correct before new credit is recorded; previously earned credit remains unchanged. No added assessment IDs or storage keys. Browser test verifies partial/wrong responses grant no credit and correct responses persist. Also separates system lesson check styling from the worked-example class to fix the demonstrated strict-selector failure. Remaining six aftertreatment/network assessments, course progression, technical and visual validation remain open.

Final assessment-development batch: three J1939 lessons and three aftertreatment lessons each gain an application question with option-specific feedback. J1939 requires correct principle and application selections for new existing-ID credit. Aftertreatment still requires both observations, supported interpretation and simulated retest, with the added application question required before verification. Existing earned records remain unchanged; no new progress keys or duplicated pages. All 42 lessons have received enhanced assessment development on merged or pending branches, not independent mastery or technical signoff. Full course progression, resume, visual review and learner validation remain outstanding.

Curriculum navigation remediation: five existing guided-path pages now show the complete ordered lesson index, actual lesson-level recorded-check counts and a first-unchecked/review link. Electrical retains its existing four-module outline; removed partial electrical shortcuts from guided paths and kept the existing practice and reference destinations. Home tiles now use lesson-assessment groups rather than component totals. All legacy URLs and prior records retained; no new pages or storage keys. Remaining: all-course last-visited resume, independent technical/visual review, assessment retention and course capstones.

Cross-course resume remediation: the homepage resumes the most recently visited valid lesson in any of the six courses, shows that course's recorded-check count, and preserves the separate electrical Passport resume and first-unchecked course outline. A validated track/lesson bookmark is stored within the existing quick-check record; previous electrical last-visit data remains a fallback. Visits never grant credit, and visiting legacy reference routes does not replace the bookmark. Browser-local only; no account sync. Added model and browser checks for all six tracks, preserving earlier credit. Independent visual and technical review remains outstanding.
