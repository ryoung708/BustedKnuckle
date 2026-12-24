// Public source-link metadata only. No OEM document copies, personal data or paid/private content.
// Curated references are candidates, not approval, a diagnostic outcome, or VIN applicability.
// Update a superseded bulletin in place; preserve NHTSA record aliases for deduplication.
// documentKind classifies publication purpose, not evidentiary approval. Only service
// guidance may appear as fault/symptom reading aids; software and recalls are library-only.
export const PUBLIC_BULLETIN_REFERENCES = [
  {
    "number": "GDC21-010",
    "documentKind": "service",
    "title": "Low DEF pressure: supply and pressure-build review",
    "system": "Aftertreatment / DEF",
    "date": "2021-07-27",
    "recordIds": [
      "10199704"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2021/MC-10199704-0001.pdf",
    "makes": [
      "Mack"
    ],
    "minYear": null,
    "maxYear": null,
    "codes": [
      "P20E892"
    ],
    "scope": "Mack US13–US21 emissions; exact P20E8-92; confirm build and installed delivery system",
    "summary": "Inspect fluid availability and condition, supply restrictions and recent line routing changes before deeper testing. Review leakage and heating or feedback evidence using the current procedure; no automatic pump replacement.",
    "emissionsRange": {
      "min": 13,
      "max": 21
    }
  },
  {
    "number": "RD21-038",
    "documentKind": "service",
    "title": "Low DEF pressure: Volvo supply and pressure-build review",
    "system": "Aftertreatment / DEF",
    "date": "2021-07-27",
    "recordIds": [
      "10199739"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2021/MC-10199739-0001.pdf",
    "makes": [
      "Volvo"
    ],
    "minYear": null,
    "maxYear": null,
    "codes": [
      "P20E892"
    ],
    "scope": "Volvo US13–US21 emissions; exact P20E8-92; verify current build and installed delivery design",
    "summary": "Review actual fluid availability, condition and temperature, recently serviced line routing, restrictions at the vent and filters, leakage and pressure feedback. Use the current approved test to establish the cause; do not infer a failed pump.",
    "emissionsRange": {
      "min": 13,
      "max": 21
    }
  },
  {
    "number": "CBR-2303",
    "documentKind": "service",
    "title": "DEF dosing-valve evidence before replacement (version 1)",
    "system": "Aftertreatment / DEF",
    "date": "2023-07-01",
    "recordIds": [
      "10240202"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2023/MC-10240202-0001.pdf",
    "makes": [
      "Mack"
    ],
    "minYear": 2014,
    "maxYear": null,
    "codes": [
      "P202D00",
      "P208E00",
      "P103B00"
    ],
    "scope": "Mack AN, CHU/CXU/PI, GU/GR, LEU, LR, MRU/TE, TD; MY2014 onward; US10+OBD13 and newer",
    "summary": "Review the original authorized dosing test and document measured delivery against the applicable specification before considering valve replacement. A fault code, deposits or reported leak alone do not establish reduced delivery.",
    "modelGroup": "defDoser",
    "minimumEmissions": {
      "generation": 10,
      "obdAtMinimum": 13
    }
  },
  {
    "number": "CBR-2298",
    "documentKind": "service",
    "title": "DEF dosing-valve evidence before replacement (version 4)",
    "system": "Aftertreatment / DEF",
    "date": "2023-07-01",
    "recordIds": [
      "10240252"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2023/MC-10240252-0001.pdf",
    "makes": [
      "Volvo"
    ],
    "minYear": 2014,
    "maxYear": null,
    "codes": [
      "P202D00",
      "P208E00",
      "P103B00"
    ],
    "scope": "Volvo VAH, VHD, VNL, VNM, VNR, VNX; MY2014 onward; US10+OBD13 and newer",
    "summary": "Document measured delivery under the applicable approved dosing test and review current service direction before considering a valve replacement. Do not infer a failed valve from a stored code or crystallization alone.",
    "modelGroup": "defDoser",
    "minimumEmissions": {
      "generation": 10,
      "obdAtMinimum": 13
    }
  },
  {
    "number": "CBR-2585-3",
    "documentKind": "service",
    "title": "Wheel speed sensor harness clearance",
    "system": "Brakes / ABS",
    "date": "2026-07-07",
    "recordIds": [
      "11035504",
      "11035481"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2026/MC-11035504-0001.pdf",
    "sourceByMake": {
      "volvo": "https://static.nhtsa.gov/odi/tsbs/2026/MC-11035481-0001.pdf"
    },
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2024,
    "maxYear": null,
    "codes": [
      "C106718",
      "C106818"
    ],
    "scope": "Mack AN (4), PR; Volvo VN (4)",
    "summary": "Check whether the harness contacts the shock or shows abrasion; confirm the applicable bracket guidance before replacing a sensor.",
    "modelGroup": "v4"
  },
  {
    "number": "CBR-2606-1",
    "documentKind": "service",
    "title": "Low fuel pressure: hand primer contamination",
    "system": "Fuel",
    "date": "2026-11-23",
    "recordIds": [
      "11040311",
      "11040297"
    ],
    "url": "https://oemdtc.com/tsb/11040311/",
    "sourceByMake": {
      "volvo": "https://oemdtc.com/tsb/11040297/"
    },
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2017,
    "maxYear": null,
    "codes": [
      "P016F00",
      "P008A00",
      "P00BA00"
    ],
    "scope": "US17 onward; Mack AN, PI, PR (4), GR, TE, LR; Volvo VN and VN (4)",
    "summary": "Consider debris in the primer/check valve before deeper testing. Follow the current service instructions; if no debris is found or faults recur, continue normal diagnostics.",
    "modelGroup": "fuel"
  },
  {
    "number": "CBR-2568-7",
    "documentKind": "service",
    "title": "Ultracapacitor communication and starting difficulty",
    "system": "Starting / Electrical",
    "date": "2026-11-03",
    "recordIds": [
      "11040310",
      "11040296"
    ],
    "url": "https://oemdtc.com/tsb/11040310/",
    "sourceByMake": {
      "volvo": "https://oemdtc.com/tsb/11040296/"
    },
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2024,
    "maxYear": null,
    "codes": [
      "U100687"
    ],
    "scope": "Mack AN (4), PR; Volvo VN (4); CCIOM fault with startability concern",
    "summary": "Confirm the complaint and CCIOM reporting source. Review service-pack guidance and the applicable power, ground and LIN checks; do not infer module failure.",
    "modelGroup": "v4"
  },
  {
    "number": "CBR-2603-2",
    "documentKind": "service",
    "title": "Starting or cluster failure after programming",
    "system": "Programming / Starting",
    "date": "2026-10-13",
    "recordIds": [
      "11038981",
      "11038995"
    ],
    "url": "https://oemdtc.com/tsb/11038981/",
    "sourceByMake": {
      "mack": "https://oemdtc.com/tsb/11038995/"
    },
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2025,
    "maxYear": null,
    "codes": [],
    "scope": "Mack AN (4), PR (4); Volvo VN (4); after shop or OTA programming",
    "summary": "Confirm the complaint began after programming and verify vehicle applicability. Have qualified staff review Safe State and ECU lock status using current OEM tools and the authorized recovery sequence. If starting is not restored, review applicable CBR-2596 guidance or escalate to OEM support before service-pack updates. After recovery, verify starting, cluster operation and remaining faults. Do not infer hardware failure or bypass safeguards.",
    "modelGroup": "v4",
    "symptom": "post_programming_start"
  },
  {
    "number": "CBR-2472-2",
    "documentKind": "service",
    "title": "PTT communication error during fault retrieval",
    "system": "Diagnostics / Communication",
    "date": "2025-05-29",
    "recordIds": [
      "11018846",
      "11018821"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2025/MC-11018846-0001.pdf",
    "sourceByMake": {
      "mack": "https://oemdtc.com/tsb/11018821/"
    },
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2025,
    "maxYear": null,
    "codes": [],
    "scope": "Mack PR (4); Volvo VN (4); MY2025 onward; PTT communication-failed popup during DTC retrieval",
    "summary": "Distinguish the diagnostic-tool error from confirmed controller unavailability. Record the actual popup and tool context; check the current authorized service direction before any recovery action. Do not infer a physical CAN defect or program a module from a failed read alone.",
    "modelGroup": "prVn4",
    "symptom": "ptt_read_failure"
  },
  {
    "number": "CBR-2592-1",
    "documentKind": "service",
    "title": "Intermittent loss of throttle",
    "system": "Transmission / Software",
    "date": "2026-06-22",
    "recordIds": [
      "11034135"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2026/MC-11034135-0001.pdf",
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2024,
    "maxYear": null,
    "codes": [
      "P107B86"
    ],
    "scope": "Mack AN, GR, LR, PI, TE; Volvo VN, VHD, VNM, VNX; transmission DTC with intermittent throttle loss",
    "summary": "Confirm transmission reporting controller and actual throttle symptom; assess applicable VECU software before condemning pedal circuitry.",
    "modelGroup": "throttle"
  },
  {
    "number": "CBR-2408-23",
    "documentKind": "service",
    "title": "Air production modulator excessive flow",
    "system": "Air / Brakes",
    "date": "2026-10-29",
    "recordIds": [
      "11038976",
      "11038978"
    ],
    "url": "https://oemdtc.com/tsb/11038976/",
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2024,
    "maxYear": null,
    "codes": [
      "C10129B"
    ],
    "scope": "Mack PR (4); Volvo VN (4); APM",
    "summary": "Follow current guided diagnostics first. Distinguish truck/trailer air demand and leakage from an internal APM fault; use OEM safety procedures for air tests.",
    "modelGroup": "prVn4"
  },
  {
    "number": "CBR-2502-7",
    "documentKind": "service",
    "title": "Mack battery sensor calibration and configuration",
    "system": "Starting / Electrical",
    "date": "2026-05-06",
    "recordIds": [
      "11033133"
    ],
    "url": "https://oemdtc.com/tsb/11033133/",
    "makes": [
      "Mack"
    ],
    "minYear": 2025,
    "maxYear": null,
    "codes": [
      "C118454",
      "C118056",
      "C118057"
    ],
    "scope": "Mack PR and AN (4); examples of calibration/configuration codes",
    "summary": "Check sensor configuration, harness and relevant software before replacement; use the applicable OEM calibration procedure.",
    "modelGroup": "v4"
  },
  {
    "number": "CBR-2435-20",
    "documentKind": "service",
    "title": "Volvo battery sensor calibration and configuration",
    "system": "Starting / Electrical",
    "date": "2026-05-06",
    "recordIds": [
      "11033135"
    ],
    "url": "https://oemdtc.com/tsb/11033135/",
    "makes": [
      "Volvo"
    ],
    "minYear": 2024,
    "maxYear": null,
    "codes": [
      "C118454",
      "C118056",
      "C118057"
    ],
    "scope": "Volvo VN (4); version 20; examples of calibration/configuration codes",
    "summary": "Check sensor installation, configuration and LIN integrity before attempting the applicable OEM calibration.",
    "modelGroup": "v4"
  },
  {
    "number": "CBR-2590-3",
    "documentKind": "service",
    "title": "Instrument cluster blackout",
    "system": "Electrical / Software",
    "date": "2026-09-23",
    "recordIds": [
      "11034121",
      "11034132",
      "11037666"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2026/MC-11037666-0001.pdf",
    "sourceByMake": {
      "mack": "https://static.nhtsa.gov/odi/tsbs/2026/MC-11037666-0001.pdf"
    },
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2024,
    "maxYear": null,
    "codes": [],
    "scope": "Mack AN (4), PR; Volvo VN (4)",
    "summary": "Document the blackout and remaining functions. Confirm the current applicable OEM service pack with qualified staff; the former standalone accessory kit is included in service-pack content. If blackout persists after the applicable update, follow OEM guided diagnostics and retain supply and communication checks. Do not infer component failure from the symptom alone.",
    "modelGroup": "v4",
    "symptom": "cluster_blackout"
  },
  {
    "number": "M-371-005A",
    "documentKind": "service",
    "title": "ELD jumper harness and key-off battery drain",
    "system": "Electrical",
    "date": "2026-09-12",
    "recordIds": [
      "11037821"
    ],
    "url": "https://oemdtc.com/tsb/11037821/",
    "makes": [
      "Mack"
    ],
    "minYear": null,
    "maxYear": null,
    "codes": [],
    "scope": "Version 4 Mack; build dates 2024-09-09 to 2026-09-04",
    "summary": "Investigate whether the RP1226-connected ELD remains powered after shutdown. Confirm build date and applicable OEM harness remedy.",
    "modelGroup": "v4"
  },
  {
    "number": "M-258-040",
    "documentKind": "service",
    "title": "DEF level sensor harness routing (Mack)",
    "system": "Aftertreatment / Electrical",
    "date": "2021-06",
    "recordIds": [
      "10217015"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2022/MC-10217015-0001.pdf#page=6",
    "makes": [
      "Mack"
    ],
    "minYear": null,
    "maxYear": null,
    "codes": [],
    "scope": "Certain DEF-equipped Mack trucks built before 2019-10-21",
    "summary": "Review routing and water-ingress guidance for the applicable tank and build; no blanket sensor replacement.",
    "modelGroup": ""
  },
  {
    "number": "V-258-040",
    "documentKind": "service",
    "title": "DEF level sensor harness routing (Volvo)",
    "system": "Aftertreatment / Electrical",
    "date": "2021-06",
    "recordIds": [
      "11018813"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2025/MC-11018813-0001.pdf#page=7",
    "makes": [
      "Volvo"
    ],
    "minYear": null,
    "maxYear": null,
    "codes": [],
    "scope": "Certain DEF-equipped Volvo trucks built before 2019-10-21",
    "summary": "Review routing and water-ingress guidance for the applicable tank and build; no blanket sensor replacement.",
    "modelGroup": ""
  },
  {
    "number": "26V620 / SC0500",
    "documentKind": "recall",
    "title": "Braking software safety recall",
    "system": "Brakes / Recall",
    "date": "2026-09-30",
    "recordIds": [
      "26V620"
    ],
    "url": "https://static.nhtsa.gov/odi/rcl/2026/RCAK-26V620-5954.pdf",
    "makes": [
      "Mack"
    ],
    "minYear": 2026,
    "maxYear": 2027,
    "codes": [],
    "scope": "Certain AN (4) and PR (4) with tanker package; NHTSA acknowledgment date",
    "summary": "Confirm open campaign by VIN and applicable dealer remedy. Do not infer wiring or hardware failure.",
    "modelGroup": "v4"
  },
  {
    "number": "CBR-2107-22",
    "documentKind": "service",
    "title": "DEF level / quality sensor troubleshooting",
    "system": "Aftertreatment",
    "date": "2026-01-07",
    "recordIds": [
      "11028032"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2026/MC-11028032-0001.pdf",
    "makes": [
      "Mack"
    ],
    "minYear": 2017,
    "maxYear": 2024,
    "codes": [
      "P205B64",
      "P203A13",
      "P203C00",
      "P206A13",
      "P206C00",
      "P206B64",
      "P205A13",
      "P205C00",
      "P204364",
      "P203F00",
      "P203B00",
      "U02A200",
      "P24FF00",
      "P207F00"
    ],
    "scope": "US17+OBD16 to US22+OBD2023; excludes AN (4) and PR (4)",
    "summary": "Distinguish communication, fluid level/quality, temperature and sensor-specific faults; the code alone is not a replacement decision.",
    "modelGroup": "uqls"
  },
  {
    "number": "CBR-2596-1",
    "documentKind": "service",
    "title": "ECM-related no crank / no start",
    "system": "Starting / Engine",
    "date": "2026-08-07",
    "recordIds": [
      "11036585",
      "11036575"
    ],
    "url": "https://oemdtc.com/tsb/11036585/",
    "sourceByMake": {
      "volvo": "https://oemdtc.com/tsb/11036575/"
    },
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2024,
    "maxYear": null,
    "codes": [
      "U010000",
      "P062B00",
      "U300001"
    ],
    "scope": "Mack AN (4), PR; Volvo VN (4); specific starting complaint and controller profiles",
    "summary": "Confirm the symptom, reporting controllers and voltage, power and ground integrity; distinguish isolated ECM loss from multiple offline modules. No automatic ECM replacement.",
    "modelGroup": "v4"
  },
  {
    "number": "CBR-2591-1",
    "documentKind": "software",
    "title": "Engine ECU software release notes",
    "system": "Engine / Software",
    "date": "2026-06-16",
    "recordIds": [
      "11034133"
    ],
    "url": "https://oemdtc.com/tsb/11034133/",
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2024,
    "maxYear": null,
    "codes": [],
    "scope": "Mack AN (4), PR; Volvo VN (4)",
    "summary": "Review applicable software status when unexplained faults or changed injection testing are reported; no automatic fault routing without exact evidence.",
    "modelGroup": "v4"
  },
  {
    "number": "CBR-2411-1",
    "documentKind": "service",
    "title": "SCR deposits versus actual leakage",
    "system": "Aftertreatment",
    "date": "2024-10-23",
    "recordIds": [
      "11009707",
      "11009746"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2024/MC-11009707-0001.pdf",
    "sourceByMake": {
      "volvo": "https://static.nhtsa.gov/odi/tsbs/2024/MC-11009746-0001.pdf"
    },
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2024,
    "maxYear": null,
    "codes": [],
    "scope": "MY2024 onward; Mack AN, GR, GU, CHU, CXU, PI; Volvo VN, VAH, VHD; one-box SCR residue during pre-delivery inspection (PDI)",
    "summary": "Compare the actual residue condition with the OEM reference images and current approved leak evaluation. If leakage is verified, preserve photos and diagnostic findings for authorized service support. Residue alone does not establish a failed assembly or authorize replacement or vehicle release.",
    "modelGroup": "scrOneBox",
    "symptom": "scr_pdi_residue"
  },
  {
    "number": "26V747 / SC0503",
    "documentKind": "recall",
    "title": "Driveline separation safety recall",
    "system": "Driveline / Recall",
    "date": "2026-11-17",
    "recordIds": [
      "26V747"
    ],
    "url": "https://static.nhtsa.gov/odi/rcl/2026/RCAK-26V747-2073.pdf",
    "makes": [
      "Mack"
    ],
    "minYear": 2027,
    "maxYear": 2027,
    "codes": [],
    "scope": "Certain 2027 Mack AN (4), PR (4), PI/PN, GR, TE, LR; NHTSA acknowledgment date",
    "summary": "Verify campaign status by VIN and arrange the authorized inspection/remedy; do not treat a model match as proof of coverage.",
    "modelGroup": ""
  },
  {
    "number": "CBR-2467-5",
    "documentKind": "service",
    "title": "Service Required cluster message: identify maintenance trigger",
    "system": "Electrical / Maintenance",
    "date": "2025-11-05",
    "recordIds": [
      "11026000"
    ],
    "url": "https://static.nhtsa.gov/odi/tsbs/2025/MC-11026000-0001.pdf",
    "makes": [
      "Mack",
      "Volvo"
    ],
    "minYear": 2025,
    "maxYear": null,
    "codes": [],
    "scope": "MY2025 onward Volvo VN (4), Mack PR (4); Mack AN (4) appears in title only, applicability uncertain; confirm VIN/build",
    "summary": "Check cluster maintenance alerts for oil, air filter and batteries. If maintenance reports are unavailable, use the documented OEM monitoring operation to identify the trigger. Battery warning calls for battery testing, not automatic replacement. If no alert is active, consult the documented OEM reset and escalation procedure. Do not infer a wiring fault from the message alone.",
    "modelGroup": "prVn4"
  }
];
