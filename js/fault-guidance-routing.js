import {defLeakSteps} from "./def-pressure-leakage.js";
import {valvePinConfig,valvePinChoices,evaluateValvePinTest,valveIsolationStage,valveBranchState,valveContactConfig,valveContactChoices,valveContactField,valveRepairAction,valvePinHoldAction} from "./def-heater-valve-tests.js";
import {currentScanFaults,recordedEvidenceTime} from "./fault-evidence-scope.js";
import {mackProcedureController} from "./oem-fault-guidance.js";
import { interpretFaultCode } from "./fault-interpreter.js";

// Identify the affected subsystem before interpreting the failure mode.
// Pressure, low, intermittent and sensor alone do not identify a subsystem.
function classifyDescription(value){
 const text=String(value||"").toLowerCase().replace(/[-–—]/g," ");
 if(/\b(?:egr|exhaust gas recirculation)\b/.test(text))return "egr";
 if(/\b(?:reductant|def|diesel exhaust fluid|doser|dosing|scr|nox|dpf|soot|after.?treatment|catalyst|particulate filter|exhaust gas temperature|egt)\b/.test(text))return "aftertreatment";
 if(/\b(?:fuel|fuel rail|common rail|rail pressure|injector)\b/.test(text)&&/\b(?:pressure|supply|delivery|pump|rail|metering)\b/.test(text))return "fuel_supply";
 if(/\b(?:lost communication|data link|network communication|message timeout|invalid data received from|communication fault)\b/.test(text))return "network";
 if(/\bwheel speed\b/.test(text)&&!/\bwheel based vehicle speed\b/.test(text))return "wheel_speed";
 if(/\b(?:engine|compression) brake\b|\bvcb\b/.test(text))return "general";
 if(/\b(?:transmission|gearbox|clutch|drivetrain)\b/.test(text))return "drivetrain";
 if(/\b(?:engine oil|lubrication|oil pressure)\b/.test(text))return "lubrication";
 if(/\b(?:engine coolant|coolant|cooling system)\b/.test(text))return "cooling";
 if(/\b(?:brake (?:application |air |sensing )?pressure|brake air|air brake|braking|brake system|abs|anti.?lock brake)\b/.test(text))return "braking";
 if(/\b(?:boost|underboost|overboost|turbo|turbocharger|supercharger|intake|air flow|airflow|manifold)\b/.test(text))return "air_boost";
 if(/\b(?:circuit|open circuit|short|voltage|electrical|sensor|battery potential|alternator current)\b/.test(text))return "electrical";
 return "general";
}
export function classifyFaultGuidanceSystem(fault={},manufacturer=""){
 const code=String(fault.code||"").trim();
 const catalog=interpretFaultCode((manufacturer?manufacturer+" ":"")+code);
 const description=String(fault.description||catalog.description||"");
 const definition=[catalog.description,fault.description].filter(Boolean).join(" ");
 const catalogSystem=classifyDescription(catalog.description);
 // Mack reports can abbreviate received invalid ABS data as "Invalid ABS data".
 // Reconcile only this exact code/description pair against the network catalog,
 // not arbitrary ABS fault text or contradictory wheel/electrical descriptions.
 const invalidAbsShorthand=/^mack(?: trucks)?$/i.test(String(manufacturer).trim())&&code.toUpperCase().replace(/[^A-Z0-9]/g,"")==="U041500"&&catalogSystem==="network"&&/^invalid\s+abs\s+data[.!]?$/i.test(String(fault.description||"").trim());
 // These report labels omit "speed" and sometimes "ABS". Match axle and
 // side explicitly rather than collapsing all wheel sensor descriptions.
 const wheelChannels={SPN790FMI9:"1 right",SPN791FMI9:"2 left",SPN792FMI9:"2 right"};
 const wheelChannel= /^mack(?: trucks)?$/i.test(String(manufacturer).trim())&&wheelChannels[code.toUpperCase().replace(/[^A-Z0-9]/g,"")];
 const wheelLabel=wheelChannel&&/^wheel\s+(?:sensor|speed(?:\s+sensor)?)(?:\s+abs)?\s+axle\s+(\d+)\s+(left|right)[.!]?$/i.exec(String(fault.description||"").trim());
 const wheelMismatch=Boolean(wheelLabel&&wheelChannel!==wheelLabel[1]+" "+wheelLabel[2].toLowerCase());
 const wheelShorthand=wheelLabel&&!wheelMismatch&&["wheel_speed","braking"].includes(catalogSystem);
 const suppliedSystem=invalidAbsShorthand?"network":wheelShorthand?catalogSystem:classifyDescription(fault.description);
 const volvoDefPressure=/^volvo(?: trucks)?$/i.test(String(manufacturer).trim())&&/^P20E8[-_ ]?92$/i.test(code)&&String(fault.controller||"").trim().toUpperCase()==="ACM";
 const knownDefPressure=volvoDefPressure||/^P20E8(?:[-_ ]?00)?$/i.test(code)||(/\bmack\b/i.test(manufacturer)&&/^(?:P202D00|P20E892|SPN4374FMI0|SPN5392FMI31)$/.test(code.toUpperCase().replace(/[^A-Z0-9]/g,""))&&(!fault.controller||String(fault.controller).trim().toUpperCase()===(/^SPN/i.test(code)?"SA 61":"ACM")));
 const knownNetwork=/^(?:SPN\s*63[89](?:\s|$|\/)|U0[0-9A-F]{3}(?:[-_ ]?[0-9A-F]{2})?$)/i.test(code);
 let system=knownDefPressure?"aftertreatment":catalogSystem!=="general"?catalogSystem:suppliedSystem!=="general"?suppliedSystem:knownNetwork?"network":"general";
 const conflict=wheelMismatch||(knownDefPressure&&[catalogSystem,suppliedSystem].some(x=>x!=="general"&&x!=="aftertreatment"))||(!knownDefPressure&&catalogSystem!=="general"&&suppliedSystem!=="general"&&catalogSystem!==suppliedSystem);
 if(conflict)system="general";
 const failureMode=/\b(?:open circuit|circuit open|circuit\/open|short circuit|short to (?:ground|power|battery)|circuit (?:low|high)|voltage (?:low|high|below|above))\b/i.test(definition)?"electrical":/\b(?:lost communication|data link|message timeout|abnormal update rate)\b/i.test(definition)?"communication":/\b(?:implausible|erratic|range[\/ ](?:or )?performance|rationality)\b/i.test(definition)?"plausibility":/\bcircuit\b/i.test(definition)?"electrical":"unconfirmed";
 return {system,description:catalog.description,confidence:catalog.confidence||"unverified",conflict,failureMode,fuelArchitecture:system==="fuel_supply"?(/\b(?:common rail|fuel rail|rail pressure)\b/i.test(definition)?"rail":/\b(?:low[ -]pressure fuel|fuel delivery pressure|fuel supply pressure)\b/i.test(definition)?"low_side":"unknown"):"",subsystem:system==="aftertreatment"&&(knownDefPressure||(/\b(?:reductant|def|diesel exhaust fluid)(?: (?:supply|delivery|pump))? pressure\b/i.test(description)&&!/\b(?:sensor|circuit|air[ -]pressure)\b/i.test(description)))?"def_pressure":""};
}
// Original evidence-first Mack DEF delivery branches. These are not a
// reproduction of OEM pinpoint procedures; the technician confirms the
// installed architecture, current service operation and applicable limits.
// Shop-first checks are recommendations, not completed findings or additional gates.
export const defPressureInspectionActions=Object.freeze([
 "Check the actual DEF level, fluid temperature and condition. Look for freezing, contamination or crystallization; use the approved quality check when needed.",
 "Before opening or removing anything, secure the vehicle, allow the system to cool and follow the OEM shutdown and depressurization procedure.",
 "Where fitted and accessible by the approved method, remove the filler-neck screen and look for debris in the screen and tank. Inspect the tank pickup/filter and tank vent.",
 "Inspect the pump filter element and the inlet-line screen/filter where fitted, plus supply connections and routing for blockage, damage or air entry.",
 "Inspect the tank, pump housing, lines, fittings and dosing area for visible leakage. Localize actual leakage; deposits alone are not proof.",
 "Record observed concerns and prioritize their correction or isolation before operating the system. Do not run a pressure or dosing test with an unsafe leak, frozen or unavailable fluid."
]);
export const defPressureOperationActions=Object.freeze([
 "If the basic inspection and vehicle prerequisites permit, run the approved DEF startup / pressure build and hold test (PTT 2589-08-03-05 Test A where applicable). Record requested and actual pressure, build/hold duration, fluid temperature and applicable limits.",
 "When the pressure system can operate safely and the OEM test permits, run the applicable DEF dosing quantity test (Test B where applicable) if the delivery or leakage complaint calls for it. Measure and record the collected volume, test duration and OEM criteria.",
 "Use the actual inspection and test findings to choose the next diagnostic branch. Never report a test as completed if it was not run."
]);
const defDeliveryBranches=[
 {id:"def_pressure_supply",title:"Check DEF supply and prime",instruction:"Use the recorded basic inspection to locate the supply or prime concern. If needed, complete the applicable fluid, filler-neck/tank screen, tank vent, pump filter, inlet-line screen and suction connection checks. Use the approved prime/restriction procedure to distinguish contamination, blockage, freezing and air entry. Do not operate the pump with unsuitable fluid or an unsafe condition.",choices:["Supply or priming defect demonstrated","Supply and prime meet criteria; pressure still fails to build","Evidence of pressure loss after build","Test incomplete or inconclusive"],transitions:{"Supply or priming defect demonstrated":"def_pressure_isolate","Supply and prime meet criteria; pressure still fails to build":"def_pressure_pump","Evidence of pressure loss after build":"def_pressure_leak"},defEvidence:["Supply / prime test result","Confirmed defect / location"]},
 {id:"def_pressure_leak",title:"Locate pressure loss",instruction:"Begin with the recorded external inspection; identify the actual leaking location if visible and distinguish tank, line, fitting and pump housing leakage. If a visible leak makes running the test unsafe, record the inspection method, location and that the pressure retention test was not run; do not create test readings. Otherwise use the approved pressure retention and leakage evaluation. If pressure drops with no external leak located, use the applicable dosing and internal leakage evaluations; do not infer a failed pump.",choices:["External leak located and demonstrated","No external leak located; pressure loss persists","Pressure loss not reproduced or test incomplete"],transitions:{"External leak located and demonstrated":"def_pressure_isolate","No external leak located; pressure loss persists":"def_pressure_dosing"},defEvidence:["Pressure retention test result","Confirmed defect / location"]},
 {id:"def_pressure_dosing",title:"Evaluate dosing valve and internal leakage",instruction:"Use the current OEM dosing and leakage tests to separate a valve concern from the rest of the pressure system. Confirm pressure and other test prerequisites before running the applicable dosing quantity test. Record measured collected DEF volume, test duration and applicable limits. For P202D00 review CBR-2303 before considering valve replacement; documented reduced delivery on the applicable dosing test is required by that publication. Deposits or a code alone do not establish a failed valve.",choices:["Applicable dosing or leakage test confirms the defect","Dosing evaluation passes; pressure delivery remains abnormal","Pressure feedback differs from approved reference","Test incomplete or inconclusive"],transitions:{"Applicable dosing or leakage test confirms the defect":"def_pressure_isolate","Dosing evaluation passes; pressure delivery remains abnormal":"def_pressure_pump","Pressure feedback differs from approved reference":"def_pressure_feedback"},defEvidence:["Dosing test result / measured delivery","Applicable delivery criteria","Confirmed defect / location"]},
 {id:"def_pressure_pump",title:"Compare pump command, speed and delivery",instruction:"Record requested and actual pump speed when supported, command/enable state and simultaneous pressure. Use the applicable loaded electrical and hydraulic checks to distinguish control or supply problems from a verified pump defect. Do not condemn the pump from motor speed or low pressure alone.",choices:["Applicable test establishes a pump, control or supply defect","Pump response acceptable; pressure feedback discrepancy remains","No defect established or test incomplete"],transitions:{"Applicable test establishes a pump, control or supply defect":"def_pressure_isolate","Pump response acceptable; pressure feedback discrepancy remains":"def_pressure_feedback"},defEvidence:["Pump control / delivery test result","Confirmed defect / location"]},
 {id:"def_pressure_feedback",title:"Check pressure feedback plausibility",instruction:"Compare the reported pressure with the approved reference check under equivalent conditions. If they disagree, follow the documented sensor, signal, supply and return checks for the installed design. An implausible scan reading is not proof of a hydraulic failure.",choices:["Applicable test establishes a pressure feedback defect","Feedback agrees; actual pressure fails to build","Feedback agrees; actual pressure cannot be maintained","Reference check incomplete or cause unresolved"],transitions:{"Applicable test establishes a pressure feedback defect":"def_pressure_isolate","Feedback agrees; actual pressure fails to build":"def_pressure_supply","Feedback agrees; actual pressure cannot be maintained":"def_pressure_leak"},defEvidence:["Pressure reference / feedback test result","Confirmed defect / location"]}
].map(step=>({...step,optional:true,defDeliveryBranch:true}));
const defDeliveryTestChoices=["Supply or fluid concern found during inspection","Visible DEF leak found during inspection","Pressure meets OEM criteria","Pressure builds slowly or fails to build","Pressure builds but cannot be maintained","Pressure reading implausible","Prime or supply response abnormal","Pump speed or command response abnormal","Dosing test abnormal","Test incomplete"];
const defDeliveryTestRouting={"Supply or fluid concern found during inspection":"def_pressure_supply","Visible DEF leak found during inspection":"def_pressure_leak","Pressure builds slowly or fails to build":"def_pressure_supply","Pressure builds but cannot be maintained":"def_pressure_leak","Pressure reading implausible":"def_pressure_feedback","Prime or supply response abnormal":"def_pressure_supply","Pump speed or command response abnormal":"def_pressure_pump","Dosing test abnormal":"def_pressure_dosing"};
const defDeliveryTestFocus={
 P20E800:"Record actual pressure build and retention against the current applicable OEM criteria; distinguish hydraulic delivery from feedback error.",
 P202D00:"Capture initial, achieved and retained pressure in the applicable leakage evaluation. If pressure falls, locate the defect rather than assuming which component leaks.",
 SPN5392FMI31:"Record fluid availability and the applicable priming result with the pressure response. Distinguish supply or air-entry evidence from a delivery defect.",
 P20E892:"Compare requested and actual delivery pressure during the specified build and retention conditions. Review GDC21-010 for applicable supply checks.",
 SPN4374FMI0:"Record requested and actual pump speed and command alongside pressure under the applicable test conditions. Speed alone does not establish pump failure."
};
export function getDefPressureGuidance(fault={},manufacturer=""){
 const route=classifyFaultGuidanceSystem(fault,manufacturer);
 if(route.subsystem!=="def_pressure"||route.conflict||route.failureMode==="electrical"||route.failureMode==="communication")return null;
 const exact=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 const volvoExact=/^volvo(?: trucks)?$/i.test(String(manufacturer).trim())&&exact==="P20E892";
 // The bulletin does not establish a reporting ECU. Only launch the existing
 // evidence-backed delivery route for an explicitly reported ACM; other
 // controllers and missing identity require applicable diagnostic research.
 if(volvoExact&&String(fault.controller||"").trim().toUpperCase()!=="ACM")return null;
 const preliminaryExact=/^mack(?: trucks)?$/i.test(String(manufacturer).trim())&&exact==="P20E800"&&String(fault.controller||"").trim().toUpperCase()==="ACM";
 const lrExact=preliminaryExact||volvoExact||/\bmack\b/i.test(manufacturer)&&["P202D00","P20E892","SPN4374FMI0","SPN5392FMI31"].includes(exact);
 const pinpointLeak=/^mack(?: trucks)?$/i.test(String(manufacturer).trim())&&exact==="P202D00"&&String(fault.controller||"").trim().toUpperCase()==="ACM";
 const deliveryIdentity=volvoExact?{defDeliveryMake:"volvo",defDeliveryFocus:exact}:{};
 const volvoReference={sourceTitle:"Volvo RD21-038 · exact P20E8-92, US13–US21; verify applicability",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10199739-0001.pdf"};
 const operationReference={title:"Mack SCR test A/B example (PTT 2589-08-03-05); verify current build and procedure; not an exact-code fault tree",url:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10206068-0001.pdf"};
 const focus={P20E800:"Use the current exact-code procedure to distinguish pressure generation, retention and feedback; no historical suffix substitution.",P202D00:"Prioritize the approved leakage / pressure hold test; do not assume an external or internal leak.",SPN5392FMI31:"Use the applicable priming test to distinguish supply availability, restrictions and air entry.",SPN4374FMI0:"Record commanded and actual pump speed together with pressure; do not condemn the pump on speed alone.",P20E892:"Review Mack GDC21-010 applicability before using its pressure diagnostic guidance."};
 return {title:"Diagnose "+String(fault.code||"")+" · DEF supply pressure",category:"Aftertreatment · DEF delivery",faultGuidance:true,system:"aftertreatment",subsystem:"def_pressure",routingVersion:pinpointLeak?6:lrExact?4:2,...(volvoExact?volvoReference:preliminaryExact?{}:lrExact?(exact==="P20E892"?{sourceTitle:"Mack GDC21-010 · exact P20E8-92, US13–US21; verify applicability",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10199704-0001.pdf",relatedSources:[operationReference]}:exact==="P202D00"?{sourceTitle:"Mack CBR-2303 · P202D00 dosing valve review, US10+OBD13 and newer; not a full pressure procedure",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2023/MC-10240202-0001.pdf",relatedSources:[{title:"Related P20E8-92 supply checks — not P202D00 procedure",url:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10199704-0001.pdf"},operationReference]}:{relatedSources:[{title:"Related Mack GDC21-010 P20E8-92 only; not this exact code",url:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10199704-0001.pdf"},operationReference]}):{}),caution:volvoExact?"Confirm actual reporting ECU, installed architecture, current authorized procedure and criteria. RD21-038 is a historical US13–US21 reference for P20E8-92, not a complete pinpoint test or verification of P20E8-00. Never open a hot or pressurized system; no pump replacement from the code alone.":"Confirm exact OEM fault definition, architecture, approved DEF test and specifications. Historical Mack P20E8 base-code information and P20E8-92 guidance do not verify P20E8-00. Never open a pressurized or hot system. Do not replace the pump from the code alone.",steps:pinpointLeak?defLeakSteps():[
 {id:"def_pressure_confirm",title:"Confirm DEF pressure fault",instruction:"Save the reporting controller scan. Confirm the exact reported code and suffix in current service information, status, related DEF supply, temperature, electrical and dosing faults, fluid level and OEM test for this build. Do not proceed from the base-code or another suffix alone. "+defPressureInspectionActions.join(" ")+(volvoExact?" Review Volvo RD21-038 for applicable preliminary checks, including whether supply, return or dosing lines were switched during recent service.":lrExact?" "+focus[exact]:""),...deliveryIdentity,choices:["Definition and applicable test confirmed","Related fault requires diagnosis first","Fault inactive or not reproduced","Definition or procedure unavailable"]},
 {id:"def_pressure_test",title:"Compare requested and actual DEF pressure",instruction:(volvoExact?defPressureOperationActions.join(" ").replace(" (PTT 2589-08-03-05 Test A where applicable)","").replace(" (Test B where applicable)",""):defPressureOperationActions.join(" "))+(volvoExact?" Compare requested and actual pressure during the applicable build and retention conditions after reviewing RD21-038 preliminary checks.":lrExact?" "+defDeliveryTestFocus[exact]:""),...(lrExact?{defDeliveryFocus:exact,transitions:defDeliveryTestRouting}:{}),...deliveryIdentity,choices:lrExact?defDeliveryTestChoices:["Pressure meets OEM criteria","Pressure builds slowly or fails to build","Pressure builds but cannot be maintained","Pressure reading implausible","Test incomplete"]},
 ...(lrExact?defDeliveryBranches.map(step=>({...step,...deliveryIdentity,...(["def_pressure_feedback","def_pressure_pump"].includes(step.id)?{defElectricalFocus:exact,defElectricalMake:volvoExact?"volvo":"mack"}:{}),instruction:(volvoExact||preliminaryExact)?step.instruction.replace("For P202D00 review CBR-2303 before considering valve replacement; documented reduced delivery on the applicable dosing test is required by that publication. ",""):step.instruction,choices:[...step.choices],transitions:{...step.transitions}})):[]),
 {id:"def_pressure_isolate",title:"Isolate DEF delivery or pressure feedback",instruction:"Follow the applicable OEM pinpoint test. Distinguish fluid condition or freezing, supply restriction, leakage, pump command and supply, and pressure-feedback accuracy. Use only documented test points and approved depressurization procedures."+(lrExact?" Record the confirmed defect and actual repair; repeat the original test including the code-specific abnormal condition.":""),...(lrExact?{defDeliveryFocus:exact}:{}),...deliveryIdentity,choices:["Defect confirmed and corrected","Defect identified; repair pending","Cause remains unresolved","Procedure unavailable"]},
 {id:"def_pressure_verify",title:"Verify DEF pressure and original fault",instruction:"Repeat the authorized pressure test and original fault conditions where safe. Record before/after pressure, confirmed cause, repair and fresh scan. Do not force regeneration unless the OEM procedure authorizes it."+(lrExact?" Independently review the selected code and the original code-specific pressure, prime, dosing or speed observation. A pressure pass alone does not clear other faults.":""),...(lrExact?{defDeliveryFocus:exact}:{}),...deliveryIdentity,choices:["Cause and repair verified","Repair complete; verification pending","Cause remains unconfirmed",...(lrExact?["Original fault remains or returns"]:[])],terminal:true}
 ]};
}

// Exact Mack code profiles. Original test guidance; linked public service
// information is a historical applicability lead, not an OEM certification.
// Case-derived component identities; original investigative checks, not OEM pinpoint trees.
const MACK_OPEN_CIRCUIT={
 P20B113:{component:"DEF heater coolant control valve",controller:"ACM",workflow:"general_electrical",confirm:"Secure the truck, cool the coolant system and never open pressurized lines; follow the applicable shutdown procedure before disconnecting. Inspect the valve connector and accessible harness for loose or damaged terminals, corrosion, rubbing or broken wires.",test:"Confirm the installed valve circuit and current vehicle-specific procedure before measuring. First compare end-to-end resistance of the documented feed and control conductors, with both ends isolated and absence of voltage verified as prescribed. Record each measured result and its test points. If the control path fails, split it at a documented intermediate connector. If both paths fail, investigate each path and any documented common boundary. Feed continuity does not prove loaded supply integrity. If the harness checks pass and the applicable procedure calls for a component check, test an isolated passive coil against its OEM specification or use the designated electronic-interface test. Never assume driver polarity or apply external power.",isolate:"Divide the failed conductor at the documented intermediate connector (for example, a chassis-to-SCR harness connection where fitted). With the circuit safely isolated, check the same conductor independently on the controller/chassis side and valve/SCR side; record both actual readings and test points. If only one side fails, follow that harness section, especially immediately behind the connector, at supports, bends and contact points. Check terminal retention and inspect adjacent conductors for chafing or separation. If both sides pass, inspect the mating terminals and intermittent conditions; if both fail, subdivide each failing side. If a connector is not accessible or the diagram is uncertain, stop and obtain the applicable procedure. Correct only the proven defect using an approved repair; if the valve or output is suspected, establish that boundary with its applicable test instead.",retest:"After the documented repair, repeat the original failed check (including solenoid resistance at measured temperature if applicable) and both isolated end-to-end feed and control measurements at the original points and comparable conditions. Check the repaired section and adjacent wires as applicable. Use the OEM limits; continuity alone does not prove a loaded circuit. If the original failure remains, return to isolation.",verify:"Repeat the failed measurement, then use the authorized DEF coolant-valve command/response test when temperature and enable conditions permit. Verify the exact DTC on a fresh scan; do not treat clearing it as a repair."},
 SPN3363FMI5:{component:"DEF tank heating circuit",controller:"SA 61",workflow:"general_electrical",confirm:"Start at the documented DEF tank heating circuit connector and harness. Inspect for loose pins, corrosion, fluid intrusion, chafing near the tank, or a disconnected connector. Identify what SA 61 monitors on this build: valve, heater or other interface. Do not assume this code and a coolant-valve fault refer to the same circuit.",test:"Use the applicable heater/control architecture and specified enable conditions. Capture commanded state and actual feedback/current if available. For a documented isolated passive load only, use the approved resistance test; otherwise use the prescribed electronic-interface test. Inspect and test each documented external feed, return or control segment. Never apply external power or assume a universal heater resistance.",verify:"Repeat the actual failed circuit check and the authorized tank-heater operating/monitor check when conditions permit. Verify SPN 3363 FMI 5 independently and preserve unresolved coolant-valve or other faults."},
 P24AE13:{component:"Particulate matter sensor",controller:"EMS",workflow:"smart_sensor",confirm:"Start at the PM sensor external connector and harness near the aftertreatment system. Let the exhaust cool and follow the shutdown procedure. Look for heat damage, rubbing, loose terminals and contamination; record external sensor availability and related supply or communication faults. Keep inactive history separate from a current failure.",test:"Confirm the installed PM sensor and external interface from the applicable wiring. Follow its authorized supply, return and communication/status checks; divide the documented harness at approved connectors to locate an open. Do not ohm-test internal sensing/heater electronics, cut the integral harness or apply external voltage. Use current OEM sensor operation and readiness criteria.",verify:"Repeat the actual failed external circuit or authorized sensor test; confirm PM sensor availability/readiness and capture fresh exact P24AE-13 status under applicable conditions. No forced regeneration or replacement from historical status alone."}
};
export function mackOpenCircuitCandidate(fault={},manufacturer=""){
 const code=String(fault?.code||"").toUpperCase().replace(/[^A-Z0-9]/g,""),p=MACK_OPEN_CIRCUIT[code];
 if(!p||!/^mack(?: trucks)?$/i.test(String(manufacturer).trim())||mackProcedureController(fault).status==="conflict")return null;
 return {...p,code};
}
const MACK_SENSOR_PROFILES={
 P245213:{component:"DPF pressure sensor A",subsystem:"dpf_pressure_sensor_circuit",
  relatedSources:[{title:"Mack Group 28 · P2452-13 historical ACM monitor",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf#page=221",scope:"Electrical System Version 4, Release 03, build-date coverage beginning in 2016; printed page 214. Confirm exact controller, build and calibration.",note:"Historical monitor information supports circuit-open interpretation, not a VIN-specific repair procedure. Do not apply the historical terminal or monitor threshold as a universal test specification."}],
  confirm:"Identify sensor A using the build-specific diagram. Confirm its supply, return and signal architecture and capture its reported value and related reference-voltage faults. The historical Mack ACM monitor identifies an electrical circuit check, not measured DPF restriction. Reconcile the actual reporting controller with the current OEM scan and diagram.",
  test:"For a documented powered analog sensor, compare supply and return at the connector and check signal against the OEM pressure/voltage relationship. With the system safely depressurized, use the approved reference-pressure or zero-pressure procedure if specified. Check isolated wiring for opens only as prescribed. Inspect cooled, safely isolated pressure tubes/ports for blockage, leakage, kinks or incorrect routing if pressure readings are suspect; a tube defect alone does not prove an electrical open. Do not diagnose DPF restriction or force regeneration from an open-circuit code.",
  isolate:"Use the failed check to distinguish the sensor, connector, open supply/return/signal path or controller input. Verify shared reference and return circuits before replacing parts. Resolve the circuit defect before relying on differential-pressure data for a separate soot or restriction investigation."},
 P242A15:{component:"EGT bank 1 sensor 3",subsystem:"egt_sensor_circuit",
  confirm:"Locate bank 1 sensor 3 using the exact aftertreatment layout. Save exact P242A-15 status, reporting controller, temperature reading and related faults. Confirm sensor technology and current circuit diagram; this is open or short to supply, not a plausibility-only fault. Secure the truck and cool the exhaust before handling.",
  test:"Compare the indicated temperature with an applicable cold-soak or other OEM reference condition. If the OEM specifies a passive temperature sensor test, isolate it and compare resistance at a known temperature to the correct chart. Otherwise use the designated powered-sensor procedure. With the circuit isolated as prescribed, distinguish signal/return opens from a short to supply. Record actual test points, results and applicable criteria. A temperature deviation alone is insufficient. Never measure resistance on an energized circuit.",
  isolate:"Localize the confirmed open, short to supply, connector or sensor defect. Prove wiring and required controller feeds/grounds before considering ACM failure.",
  sourceTitle:"Mack GDC17-016 · P242A-15",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2020/MC-10173157-0001.pdf",sourceReference:"July 18, 2018; public bulletin lists connector, wiring, sensor and ACM candidates.",applicability:"Historical US13–US20 emissions scope; confirm current VIN/build, sensor position and procedure."},
 P220013:{component:"Inlet NOx sensor 1",subsystem:"inlet_nox_sensor",nox:true},
 P220513:{component:"Inlet NOx sensor 1",subsystem:"inlet_nox_sensor",nox:true}
};
// Exact Mack P2047-13: result routes are projected by the same DEF flowchart.
const doserRoutes={
 confirm:{"Applicable circuit confirmed; no related sensor / communication pattern":"circuit_inspect","Applicable circuit confirmed; related DEF sensor / communication pattern present":"circuit_related"},
 related:{"Related circuit defect corrected":"circuit_retest","Related circuit tested; no defect found":"circuit_inspect"},
 inspect:{"Connector or harness defect identified":"circuit_isolate","No visible defect; continue circuit test":"circuit_test"},
 test:{"Component fails applicable isolated test":"circuit_isolate","Harness or connector fails applicable test":"circuit_isolate","Supply or control output fails applicable test":"circuit_isolate"},
 isolate:{"Defect confirmed and corrected":"circuit_retest"},
 retest:{"Original failed test now meets OEM criteria":"circuit_verify","Original failure remains":"circuit_inspect"},
 verify:{"Cause and repair verified":"review","Fault remains or returns":"circuit_inspect"}
};
const doserEvidenceFields={
 related:["Related DEF sensor / communication test result","Confirmed defect / location","Actual correction performed"],
 inspect:["Connector / harness finding and location"],
 test:["Authorized circuit measurement","Actual valve circuit response","Documented circuit test points / applicable limit"],
 isolate:["Confirmed defect / location","Actual correction performed","Controller enable / feed / return and circuit integrity result"],
 retest:["Original failed measurement","Repeat measurement"],
 verify:["Applicable dosing operation / verification result","Fresh scan / original fault status"]
};
const doserInstructions={
 confirm:"Save exact reporting ECU, code and current scan status. Check other DEF sensor, pump, temperature and communication faults before assuming an open valve. Identify the installed dosing-valve circuit and obtain the current VIN-specific diagram and test procedure. Secure the truck and cool the exhaust. Review GDC17-014 applicability; it lists connector, harness and valve candidates, not a complete diagnostic tree.",
 related:"When the scan also shows pump or temperature-sensor communication issues, inspect the applicable DEF sensor circuit and connectors for chafing, terminal damage and contamination. Check ACM availability and documented feeds/returns as applicable; review K25735323. Locate and record a proven related defect or record the actual test that ruled it out. Do not claim a shared cause merely because both faults are present.",
 inspect:"With the system cooled and safely isolated per the OEM procedure, locate the dosing-valve electrical connector and trace its documented harness toward the reporting controller or intermediate connections. Inspect for DEF intrusion, corrosion, terminal retention, rubbing, melted insulation and broken wiring. Record a visible defect and its location; a clean connector does not prove the circuit is good.",
 test:"Identify the installed valve technology and wiring from the current diagram. For a documented passive coil, isolate it, verify absence of voltage, and compare measured resistance at the specified terminals against the applicable OEM criteria. Use the designated test instead for integrated electronics. Check isolated harness continuity and shorts only as specified; perform any required loaded supply, control and return tests with approved equipment. Record the actual measurement, test points, conditions and applicable limits. Do not supply external power or jumper an unknown output.",
 isolate:"Localize and document the actual failed valve, terminal, harness, related supply or control boundary before repair. If output is suspected, first prove controller enable, feeds/returns and circuit integrity using the current procedure. Secure and isolate electrical and any hot/pressurized fluid and coolant circuits before repair. Do not replace a valve or controller from P2047-13 alone.",
 retest:"Repeat the actual failed electrical or related-circuit test after the documented correction under comparable conditions. Record before/after measurements and criteria. If the failure remains, return to the physical circuit investigation.",
 verify:"After circuit integrity is confirmed, perform the approved applicable DEF dosing operation or original fault-specific verification where safe. Confirm the original fault outcome and a fresh scan; do not force regeneration or treat a cleared code as a passed functional test."
};
// Exact inlet NOx1 internal-failure codes share an inspection, not a repair.
// The direct current OEM direction must not trigger generic coil or network tests.
const inletNoxRoutes={
 confirm:{"Current OEM internal-failure direction confirmed; active or confirmed fault documented":"circuit_isolate","Applicable circuit and procedure confirmed":"circuit_inspect"},
 inspect:{"Connector or harness defect identified":"circuit_isolate","No visible defect; continue circuit test":"circuit_test"},
 test:{"Harness or connector fails applicable test":"circuit_isolate","Supply or control output fails applicable test":"circuit_isolate","Current OEM internal-failure direction established; revisit confirmation":"circuit_confirm"},
 isolate:{"Defect confirmed and corrected":"circuit_retest"},
 retest:{"Original failed test now meets OEM criteria":"circuit_verify","Original failure remains":"circuit_confirm"},
 verify:{"Cause and repair verified":"review","Fault remains or returns":"circuit_confirm"}
};
const inletNoxEvidence={
 confirm:["Active / OEM Confirmed status","Current applicable OEM sensor direction"],
 inspect:["Connector / harness finding and location"],
 test:["Documented supply / return reading","Inlet sensor communication / status","Applicable network test result","Confirmed defect / location"],
 isolate:["Confirmed cause / affected assembly","Actual correction performed"],
 retest:["Sensor readiness","Original applicable repeat result"],
 verify:["Fresh scan / original fault status","Completed verification / complaint outcome"]
};
// DPF pressure-sensor A circuit-open diagnosis remains electrical. Sensing
// line inspection is diagnostic context, not proof of the reported open.
const electricalSensorRoutes={
 confirm:{"Applicable circuit and procedure confirmed":"circuit_inspect"},
 inspect:inletNoxRoutes.inspect,
 test:{"Component fails applicable isolated test":"circuit_isolate","Harness or connector fails applicable test":"circuit_isolate","Supply or control output fails applicable test":"circuit_isolate"},
 isolate:inletNoxRoutes.isolate,
 retest:{"Original failed test now meets OEM criteria":"circuit_verify","Original failure remains":"circuit_inspect"},
 verify:{"Cause and repair verified":"review","Fault remains or returns":"circuit_inspect"}
};
const dpfPressureEvidence={
 inspect:["Connector / harness finding and location"],
 test:["Documented supply voltage (V)","Documented return reading","Signal reading","Applied reference pressure, if specified","Applicable sensor test / verdict","Supply / return integrity result","Confirmed defect / location"],
 isolate:inletNoxEvidence.isolate,
 retest:["Original failed check","Repeat measurement"],
 verify:["Fresh scan / original fault status","Completed pressure feedback verification"]
};
// Exact EGT sensor 3 open/short-to-supply: share the electrical route
// without treating a temperature deviation as an electrical failure.
const egtCircuitRoutes={...electricalSensorRoutes,test:{"Component fails applicable isolated test":"circuit_isolate","Harness or connector fails applicable test":"circuit_isolate","Controller-side feed, return or input check fails":"circuit_isolate"}};
const egtCircuitEvidence={
 inspect:[...inletNoxEvidence.inspect],
 test:["EGT sensor 3 temperature","Reference temperature","Isolated sensor resistance or authorized response","Signal / return open or short-to-supply result","Controller feed / return / signal result","Applicable sensor test / verdict","Circuit integrity / boundary result","Confirmed defect / location"],
 isolate:[...inletNoxEvidence.isolate],
 retest:["Original failed check","Repeat measurement"],
 verify:["Fresh scan / original fault status","Completed EGT feedback verification"]
};
export const MACK_AHI_REFERENCE=Object.freeze({
 sourceTitle:"Mack CBR-2157 · AHI troubleshooting guide, version 20 (January 2025)",
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2025/MC-11013431-0001.pdf",
 applicability:"Published January 7, 2025, MY2014 onward, US10+OBD13 and newer in the public copy. Confirm actual VIN, emissions, AHI configuration and latest OEM direction; historical public copy is not the current VIN-specific procedure."
});
export const VOLVO_AHI_REFERENCE=Object.freeze({
 sourceTitle:"Volvo AHI troubleshooting guide (July 2022 public copy)",
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10217029-0001.pdf",
 applicability:"US10+OBD13 and newer as stated in the July 29, 2022 Volvo guide. Confirm actual VIN, emissions, AHI configuration, reporting ECU and latest Volvo procedure; not a current VIN-specific authorization."
});
// Exact electrical faults listed in the historical make-specific publications.
// Do not borrow one make's specific replacement direction from the other.
export const ahiElectricalCodes=Object.freeze({
 P20E000:{component:"AHI fuel pressure sensor",mode:"high",subsystem:"ahi_pressure_sensor_circuit"},
 P20DA00:{component:"AHI fuel supply control",mode:"high",subsystem:"ahi_supply_control_circuit"},
 P20D900:{component:"AHI fuel supply control",mode:"low",subsystem:"ahi_supply_control_circuit"},
 P269A00:{component:"AHI exhaust fuel injector A",mode:"high",subsystem:"ahi_injector_control_circuit"},
 P269900:{component:"AHI exhaust fuel injector A",mode:"low",subsystem:"ahi_injector_control_circuit"},
 P24FB00:{component:"AHI fuel air purge valve control",mode:"high",subsystem:"ahi_purge_control_circuit"},
 P24FA00:{component:"AHI fuel air purge valve control",mode:"low",subsystem:"ahi_purge_control_circuit"},
 P269713:{component:"AHI exhaust fuel injector A",mode:"open",subsystem:"ahi_injector_control_circuit"},
 P20D713:{component:"AHI fuel supply control",mode:"open",subsystem:"ahi_supply_control_circuit"},
 P24F813:{component:"AHI fuel air purge valve control",mode:"open",subsystem:"ahi_purge_control_circuit"},
 P20DD00:{component:"AHI fuel pressure sensor",mode:"fault",subsystem:"ahi_pressure_sensor_circuit"},
 P20DD13:{component:"AHI fuel pressure sensor",mode:"open",subsystem:"ahi_pressure_sensor_circuit",mackOnly:true},
 P20E013:{component:"AHI fuel pressure sensor",mode:"fault",subsystem:"ahi_pressure_sensor_circuit",mackOnly:true,definitionConflict:true}
});
export const ahiMake=value=>/^mack(?: trucks)?$/i.test(String(value||"").trim())?"mack":/^volvo(?: trucks)?$/i.test(String(value||"").trim())?"volvo":"";
// K18013154 identifies both exact DPF faults, but does not name the
// reporting ECU. Treat engine/aftertreatment ECUs as candidates, not proof.
export const dpfFunctionalCodes=Object.freeze(["P246300","P245364"]);
export const DPF_ONE_BOX_REFERENCE=Object.freeze({
 sourceTitle:"Mack/Volvo K18013154 · one-box DPF pressure-tube fittings (April 2020)",
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2020/MC-10174627-0001.pdf",
 applicability:"Historical listed Mack Pinnacle/Granite and Volvo VNL/VNM/VNR/VAH/VHD, US17/GHG17 one-box EATS, 11L/13L MP7/MP8, US17+OBD16/18. Confirm actual VIN, layout, current OEM wording and applicability. Do not assume MY alone."
});
export function dpfControllerScope(fault={},manufacturer=""){
 const code=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,""),make=ahiMake(manufacturer);
 if(!make||!dpfFunctionalCodes.includes(code))return {status:"not-assessed",allowed:[],controller:""};
 const raw=String(fault.controller||"").trim().toUpperCase().replace(/\s+/g," ");
 const engine=["EMS","ECM","ENGINE CONTROL MODULE","ENGINE MANAGEMENT SYSTEM","ENGINE CONTROL MODULE (EMS)","MID 128","ENGINE ECU"];
 const aft=["ACM","AFTERTREATMENT CONTROL MODULE","AFTER-TREATMENT CONTROL MODULE"];
 const other=["VECU","VMCU","VEHICLE ECU","VEHICLE ECU (MID 144)","VEHICLE MASTER CONTROL UNIT","MID 144","TCM","TECU","TRANSMISSION ECU","TRANSMISSION ECU (TECU)","SA 3","ABS","BRAKE CONTROLLER","BRAKE CONTROLLER (SA 11)","SA 11","APM","CCIOM","LCM","MID 216","TGW","MID 140","MID 234","MID 223"];
 const controller=engine.includes(raw)?"EMS":aft.includes(raw)?"ACM":other.includes(raw)?raw:"";
 return {controller,allowed:[make==="volvo"?"ECM":"EMS","ACM"],basis:"catalog-candidate",status:!controller?"unconfirmed":["EMS","ACM"].includes(controller)?"candidate-match":"conflict"};
}
export function matchesDpfFunctionalStep(fault,vehicle,step){
 const code=String(fault?.code||"").toUpperCase().replace(/[^A-Z0-9]/g,""),make=ahiMake(vehicle?.make);
 return Boolean(make&&dpfFunctionalCodes.includes(code)&&step?.aftertreatmentFocus===code&&step.dpfFunctionalMake===make&&dpfControllerScope(fault,make).status!=="conflict");
}
export const ahiCircuitSupported=(code,make)=>Boolean(ahiMake(make)&&Object.hasOwn(ahiElectricalCodes,code)&&(!ahiElectricalCodes[code].mackOnly||ahiMake(make)==="mack"));
export const ahiPressureSensorCode=code=>Object.hasOwn(ahiElectricalCodes,code)&&ahiElectricalCodes[code].subsystem==="ahi_pressure_sensor_circuit";
// CBR-2157 page 5 specifically lists these two suffixed sensor rows with
// replacement direction after external checks; do not extend that direction to -00.
export const ahiSensorServiceDirection=(code,make)=>ahiMake(make)==="mack"&&["P20DD13","P20E013"].includes(code);
export const ahiFunctionalCodes=Object.freeze(["P20DC00","P24F700","P24F600","P20CF7A","P20D000","P20DE00"]);
export function ahiControllerScope(fault={},manufacturer=""){
 const code=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 const make=ahiMake(manufacturer);
 if(!make||(!ahiCircuitSupported(code,make)&&!ahiFunctionalCodes.includes(code)))return {status:"not-assessed",allowed:[],controller:""};
 const raw=String(fault.controller||"").trim().toUpperCase().replace(/\s+/g," ");
 const engine=["EMS","ECM","ENGINE CONTROL MODULE","ENGINE MANAGEMENT SYSTEM","ENGINE CONTROL MODULE (EMS)","MID 128","ENGINE ECU"];
 const incompatible=["ACM","AFTERTREATMENT CONTROL MODULE","AFTER-TREATMENT CONTROL MODULE","VECU","VMCU","VEHICLE ECU","VEHICLE MASTER CONTROL UNIT","TCM","TECU","ABS","APM","CCIOM"];
 const controller=engine.includes(raw)?"EMS":incompatible.includes(raw)?raw:"";
 return {controller,allowed:[make==="volvo"?"ECM":"EMS"],basis:"catalog-candidate",status:!controller?"unconfirmed":controller==="EMS"?"candidate-match":"conflict"};
}
export function ahiCircuitScope(fault={},manufacturer=""){
 const code=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 return Object.hasOwn(ahiElectricalCodes,code)?ahiControllerScope(fault,manufacturer):{status:"not-assessed",allowed:[],controller:""};
}
export function matchesAhiFunctionalStep(fault,vehicle,step){
 const code=String(fault?.code||"").toUpperCase().replace(/[^A-Z0-9]/g,""),make=ahiMake(vehicle?.make);
 return Boolean(make&&ahiFunctionalCodes.includes(code)&&(step?.ahiFocus===code||step?.ahiPressureFocus===code)&&(step.ahiFunctionalMake||"mack")===make&&ahiControllerScope(fault,make).status!=="conflict");
}
export function matchesAhiCircuitStep(fault,vehicle,step){
 const code=String(fault?.code||"").toUpperCase().replace(/[^A-Z0-9]/g,""),make=ahiMake(vehicle?.make);
 return Boolean(make&&ahiCircuitSupported(code,make)&&step?.ahiCircuitFocus===code&&step.ahiCircuitMake===make&&ahiCircuitScope(fault,make).status!=="conflict");
}
function buildAhiCircuit(fault,code,make){
 const {component,mode,subsystem,definitionConflict}=ahiElectricalCodes[code],sensor=ahiPressureSensorCode(code);
 const reference=make==="volvo"?VOLVO_AHI_REFERENCE:MACK_AHI_REFERENCE,serviceDirection=ahiSensorServiceDirection(code,make);
 const testRoutes={...electricalSensorRoutes.test,...(serviceDirection?{"Current OEM sensor replacement direction confirmed after external checks":"circuit_isolate"}:{})};
 const routes={...electricalSensorRoutes,test:testRoutes};
 const evidence={
  confirm:["Active / OEM Confirmed status","Applicable circuit / procedure reference",...(definitionConflict?["Exact current OEM definition / suffix"]:[])],
  inspect:["Connector / harness finding and location"],
  test:["Authorized circuit measurement / result","Documented test points / applicable limit","Confirmed defect / location","Component test / verdict","External circuit integrity / feed and return result",...(sensor?(serviceDirection?["Current OEM sensor service direction","External harness / connector check result"]:[]):["Command / enable and actual circuit response","Upstream air / fuel contamination review"])],
  isolate:["Confirmed cause / affected assembly","Actual correction performed"],
  retest:["Original failed check","Repeat measurement"],
  verify:["Fresh scan / original fault status","Completed AHI circuit / original monitor outcome"]
 };
 const step=(phase,title,instruction,choices,extra={})=>({id:"circuit_"+phase,title,instruction,choices,transitions:{...routes[phase]},ahiCircuitFocus:code,ahiCircuitMake:make,ahiCircuitComponent:component,ahiCircuitMode:mode,ahiCircuitServiceDirection:serviceDirection,ahiCircuitDefinitionConflict:Boolean(definitionConflict),ahiCircuitEvidence:evidence[phase],visualType:subsystem,...extra});
 return {title:"Diagnose "+fault.code+" · "+component+" circuit "+mode,category:"Aftertreatment · AHI electrical",system:"aftertreatment",subsystem,routingVersion:code==="P20E000"&&make==="mack"?12:11,faultGuidance:true,...reference,
 sourceReference:(make==="mack"?"CBR-2157 pages 4–5":"Volvo July 2022 guide page 4")+" distinguishes the "+component+" circuit "+mode+" from supply/delivery faults."+(serviceDirection?" The published sensor direction requires a checked harness and connector; confirm the current applicable direction before replacement.":sensor?" Inspect the sensor connector and harness as directed by the make-specific source. Use current pinpoint testing; no direct replacement path is established for this exact code.":" Inspect the module connector and harness; use the current approved circuit test."),
 caution:"Exhaust diesel dosing, not DEF. Secure the vehicle, cool exhaust, safely isolate fuel/air and electrical energy; use documented test points only. Do not energize unknown outputs or assume pinouts.",
 steps:[
 step("confirm","Confirm "+component+" circuit "+mode,"Save exact reporting ECU and active/Confirmed status, event data and related faults. Confirm engine ECU reporting identity; the bulletin is a source candidate, not proof of the controller for this VIN. Identify actual "+component+" architecture, current diagram and approved test. A circuit fault does not prove unexpected hydraulic pressure or a stuck valve. "+(definitionConflict?"The historical Mack guide labels this code high, but the 13 suffix may indicate an open circuit. Record the exact current OEM definition and monitor before selecting the electrical test. ":mode==="open"?"The 13 suffix suggests an open-circuit investigation; verify the exact current definition and test. ":"")+"If inactive only, preserve history; investigate any separate active complaint.",["Applicable circuit and procedure confirmed","Fault inactive or intermittent; capture conditions","Circuit or procedure not confirmed"]),
 step("inspect","Inspect "+component+" wiring","Cool and secure the truck; follow the current safe isolation procedure. Inspect documented connectors, terminal retention, oil/moisture, chafing, corrosion, heat damage and broken wires. Record an actual connector or wiring defect and location. A clean visual check does not establish electrical integrity.",["Connector or harness defect identified","No visible defect; continue circuit test","Inspection incomplete"]),
 step("test","Test "+component+" circuit "+mode,
 sensor?"Compare the documented reference/supply, return and actual signal against the applicable procedure. "+(mode==="high"?"Check for unintended high input and its applicable external causes. ":mode==="open"?"Localize an open or high resistance in the documented supply, return or signal path; check actual terminal fit and isolated continuity. ":"Use the current exact definition to select the correct reference, return or signal test; do not assume high, low or open from this label. ")+"Do not assume a three-wire design. "+(serviceDirection?"If applicable current Mack direction specifies sensor service after harness and connector checks, record that direction, current fault status and actual external check result; do not invent a failed sensor measurement.":"Use current "+(make==="volvo"?"Volvo":"Mack")+" pinpoint testing to prove the external or sensor defect; this source does not establish a direct replacement path.") :
 "Confirm the installed control architecture and specified command state. Check the documented "+(mode==="high"?"unintended higher-than-expected circuit potential or open/return behavior":mode==="low"?"lower-than-expected circuit potential, short to return or supply-loss behavior":"open/high-resistance conductor, terminal or component path")+" using the approved loaded/isolated tests. Record actual command/enable and response. Do not assume driver polarity. Isolate and verify de-energized before resistance; never jumper an unknown output. Prove controller feed/return and external circuit integrity before module correction. For an internal module defect, select the component-test verdict and record upstream air/fuel contamination review.",
 [...Object.keys(testRoutes),"All applicable circuit tests pass","Test incomplete or architecture uncertain"]),
 step("isolate","Correct supported AHI circuit defect","Record the localized connector, wire, supply, component or documented OEM-authorized sensor correction. Follow applicable isolation, installation and verification instructions. Do not replace the whole AHI module based on fault text; observe current air/fuel contamination and nozzle/line service requirements when relevant.",["Defect confirmed and corrected","Defect confirmed; repair pending","Cause remains unresolved","Procedure unavailable"]),
 step("retest","Repeat the original AHI circuit check","Repeat the applicable original failed or OEM-directed test after correction at comparable authorized conditions; record original and repeat readings/results. Do not force regeneration.",["Original failed test now meets OEM criteria","Original failure remains","Retest incomplete"]),
 step("verify","Verify original AHI circuit fault","Record valid feedback or actual control response, completed applicable original monitor and fresh reporting-ECU scan. Keep other current faults open; clearing the fault alone does not verify the repair.",["Cause and repair verified","Fault remains or returns","Verification incomplete"],{terminal:true})
 ]};
}
// Visual inspection is a standalone observation, not proof of circuit integrity.
export function valveInspectionStep(step){return step?.openCircuitFocus==="P20B113"&&["circuit_confirm","circuit_inspect"].includes(step.id);}
const valveInspectionChoices=["Connector or harness defect found","No visible damage","Inspection incomplete"];
// Keep original answers valid for saved plans/entries; only show a legacy answer when already recorded.
export function visibleCircuitChoices(step,savedChoice){
 if(!valveInspectionStep(step))return step.choices;
 return [...valveInspectionChoices,...(savedChoice&&step.choices.includes(savedChoice)&&!valveInspectionChoices.includes(savedChoice)?[savedChoice]:[])];
}
// Circuit-specific guidance preserves the subsystem; never infer pinout or topology.
export function getCircuitFaultGuidance(fault={},manufacturer=""){
 const route=classifyFaultGuidanceSystem(fault,manufacturer);
 const code=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 const make=ahiMake(manufacturer);
 if(make&&Object.hasOwn(ahiElectricalCodes,code)){if(!ahiCircuitSupported(code,make)||ahiCircuitScope(fault,make).status==="conflict"||route.conflict||route.failureMode!=="electrical")return null;return buildAhiCircuit(fault,code,make);}
 const dosing=code==="P204713"||/^(?:P204[789]|P205[012])$/.test(code);
 if(route.conflict||(!dosing&&route.failureMode!=="electrical"))return null;
 if(dosing&&route.system!=="aftertreatment")return null;
 const open=mackOpenCircuitCandidate(fault,manufacturer);
 const profile=open||(/mack/i.test(manufacturer)?MACK_SENSOR_PROFILES[code]:null);
 const component=dosing?"DEF dosing valve":profile?.component||"Indicated component";
 const exactValve=open?.code==="P20B113";
 const nox=!!profile?.nox;
 const exactInlet=nox&&/^mack(?: trucks)?$/i.test(String(manufacturer).trim());
 const exactEgt=code==="P242A15"&&/^mack(?: trucks)?$/i.test(String(manufacturer).trim());
 const exactDpf=code==="P245213"&&/^mack(?: trucks)?$/i.test(String(manufacturer).trim());
 const related=code==="P204713"&&/mack|volvo/i.test(manufacturer);
 const exactDoser=code==="P204713"&&/^mack(?: trucks)?$/i.test(String(manufacturer).trim());
 const family=profile?"Aftertreatment · "+component:dosing?"Aftertreatment · DEF dosing valve circuit":({aftertreatment:"Aftertreatment",fuel_supply:"Fuel system",cooling:"Cooling",lubrication:"Lubrication",drivetrain:"Drivetrain",braking:"Braking",wheel_speed:"Wheel speed",air_boost:"Air / boost",electrical:"Electrical"})[route.system]||"Electrical";
 const step=(id,title,instruction,choices,extra={})=>({id:"circuit_"+id,title,instruction:exactDoser?doserInstructions[id]:instruction,choices:exactEgt&&id==="test"?[...Object.keys(egtCircuitRoutes.test),"All applicable circuit tests pass","Test incomplete or architecture uncertain"]:exactInlet&&id==="test"?["Harness or connector fails applicable test","Supply or control output fails applicable test","Current OEM internal-failure direction established; revisit confirmation","All applicable circuit tests pass","Test incomplete or architecture uncertain"]:choices,...(profile?.subsystem?{visualType:profile.subsystem}:{}),...(open?{openCircuitFocus:code,openCircuitComponent:open.component}:{}),...(exactDoser?{visualType:"def_doser_circuit",defDoserFocus:code,transitions:{...doserRoutes[id]},doserEvidence:[...(doserEvidenceFields[id]||[])]}:{}),...(exactInlet?{inletNoxFocus:true,transitions:{...inletNoxRoutes[id]},inletEvidence:[...(inletNoxEvidence[id]||[])]}:{}),...(exactDpf?{dpfPressureFocus:true,transitions:{...electricalSensorRoutes[id]},dpfEvidence:[...(dpfPressureEvidence[id]||[])]}:{}),...(exactEgt?{egtCircuitFocus:true,transitions:{...egtCircuitRoutes[id]},egtCircuitEvidence:[...(egtCircuitEvidence[id]||[])]}:{}),...(exactValve&&["confirm","inspect"].includes(id)?{choices:[...new Set([...valveInspectionChoices,...choices])]}:{}),...(exactValve&&id==="test"?{choices:["Feed continuity present; control path open or high resistance","Both conductor paths fail applicable continuity checks",...choices]}:{}),...extra});
 return {title:"Diagnose "+fault.code+" · "+(dosing?(code==="P204713"?"DEF dosing valve open circuit":"DEF dosing valve circuit fault"):family+" circuit fault"),category:dosing?family:family+" · circuit diagnosis",system:route.system,subsystem:profile?.subsystem||(dosing?"def_doser_circuit":"component_circuit"),routingVersion:exactValve?9:open?7:exactDoser||exactInlet||exactDpf||exactEgt?6:profile?5:4,faultGuidance:true,
 caution:"Use the exact wiring diagram, shutdown procedure and OEM test limits. No guessed pins, resistance values, external power or bypasses. For hot or pressurized systems, follow safe shutdown and isolation. Do not road-test an unsafe vehicle.",
 ...(profile?.sourceTitle?{sourceTitle:profile.sourceTitle,sourceUrl:profile.sourceUrl,sourceReference:profile.sourceReference,applicability:profile.applicability}:{}),
 ...(nox?{sourceTitle:"Mack NOx sensor troubleshooting guide",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2023/MC-10238787-0001.pdf",sourceReference:"July 2023 public copy; inlet sensor failure category distinguishes internal faults from supply and data-link faults.",applicability:"US10+OBD13 and newer per historical guide; confirm exact vehicle and current service direction."}:{}),
 ...(exactDoser?{sourceTitle:"Mack GDC17-014 · P2047-13 (US13–US20)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2020/MC-10173153-0001.pdf",sourceReference:"Historical Mack bulletin lists connector, harness and dosing valve candidates and a replacement procedure; not a complete fault tree.",applicability:"Confirm current VIN, emissions, reporting ECU and approved electrical procedure. No transferred resistance or pinout."}:related?{sourceTitle:"DEF dosing valve circuit — public service references",sourceReference:"K25735323; Volvo RD17-040 (applicability confirmation required)"}:{}),
 relatedSources:related?[{title:"K25735323 · DEF sensor circuit may generate P204713",url:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10200965-0001.pdf",note:"Public 2021 service article; confirm applicability. Related sensor circuit issues can disrupt ACM communication and DEF pump operation."},{title:"Volvo RD17-040 · P2047-13 (US13–US20)",url:"https://static.nhtsa.gov/odi/tsbs/2020/MC-10173492-0001.pdf",note:"Volvo reference, not a Mack repair authorization. Connector, harness and dosing valve are possible causes; verify exact build."}]:(profile?.relatedSources||[]),
 steps:[
 step("confirm",exactValve?"Inspect DEF heater valve connector and harness":open?"Inspect "+component.toLowerCase()+" connector and harness":"Identify "+component.toLowerCase()+" circuit",nox?"Save exact NOx1 DTC status including the OEM Confirmed flag. Confirm inlet identity, emissions, current service direction and related supply or data-link codes. The public Mack guide describes smart sensors with unique network identities. Record the current repair direction and status if selecting the internal-failure route; do not swap inlet/outlet sensors or cut their integral harness.":profile?.confirm||"Confirm the reporting controller, fault status, applicable component, wiring diagram and circuit architecture. Capture related faults and event data. Do not assume a simple coil or ground-switched output.",open?["Documented circuit identified; connector or harness defect found","Documented circuit identified; no visible damage","Fault inactive or intermittent; capture conditions","Circuit or procedure not confirmed"]:nox?["Current OEM internal-failure direction confirmed; active or confirmed fault documented","Applicable circuit and procedure confirmed","Fault inactive or intermittent; capture conditions","Circuit or procedure not confirmed"]:related?["Applicable circuit confirmed; no related sensor / communication pattern","Applicable circuit confirmed; related DEF sensor / communication pattern present","Fault inactive or intermittent; capture conditions","Circuit or procedure not confirmed"]:["Applicable circuit and procedure confirmed","Fault inactive or intermittent; capture conditions","Circuit or procedure not confirmed"]),
 ...(related?[step("related","Check related DEF sensor circuit","If pump communication or temperature-sensor faults accompany P204713, check the applicable DEF sensor circuit, connectors and harness for chafing using K25735323 as an applicability-checked lead. Confirm ACM operation before isolating the dosing valve.",["Related circuit defect corrected","Related circuit tested; no defect found","Related fault unresolved","Applicable procedure unavailable"],{optional:true})]:[]),
 ...(exactValve?["coil","control","supply"].map(phase=>{
  const cfg=valvePinConfig({id:"circuit_valve_"+phase,openCircuitFocus:code});
  return step("valve_"+phase,cfg.title,cfg.instruction,valvePinChoices);
 }):[ step("inspect",exactValve?"Inspect DEF heater valve connector and harness":"Inspect "+component.toLowerCase()+" connector and harness",exactValve?open.confirm:"With the vehicle secured and system in the specified safe state, inspect terminal retention, corrosion, contamination and heat/chafe damage along the documented circuit. Use approved terminal tools.",["Connector or harness defect identified","No visible defect; continue circuit test","Inspection incomplete"],open?{optional:true}:{}),
 step("test","Test "+component.toLowerCase()+" circuit",nox?"Use the designated smart-sensor diagnostic procedure: establish supply/return and network integrity at documented test points and verify sensor communication/status under the required conditions. Do not ohm-test internal sensing elements or apply external power. The internal-failure code category is not interchangeable with power-supply or lost-communication codes. If current OEM internal-failure direction becomes established, return to confirmation; do not infer it from an external circuit test.":profile?.test||"Use the OEM pinpoint procedure. For a confirmed passive coil, isolate and de-energize before any specified coil resistance check. For smart or integrated electronics use their designated test instead. Check isolated harness continuity or shorts only as prescribed; confirm loaded supply/control using approved equipment. Record exact points and results.",["Component fails applicable isolated test","Harness or connector fails applicable test","Supply or control output fails applicable test","All applicable circuit tests pass","Test incomplete or architecture uncertain"])]),
 ...(exactValve?["control_chassis","control_scr","control_contact","supply_chassis","supply_scr","supply_contact","coil_confirm"].map(phase=>{
  const id="circuit_valve_"+phase,ref={id,openCircuitFocus:code},cfg=valvePinConfig(ref),contact=valveContactConfig(ref);
  return cfg?step("valve_"+phase,cfg.title,cfg.instruction,valvePinChoices,{optional:true}):step("valve_"+phase,"Inspect FCUT pin "+contact.fc+" contact · "+contact.path,"Both isolated sections passed but the assembled conductor failed. Inspect FCUT pin "+contact.fc+" mating terminals for retention, corrosion, tension and damage using the approved terminal procedure. Repeat the assembled-path check as appropriate; do not assume contact failure without evidence.",valveContactChoices,{optional:true});
 }):[]),
 ...(exactValve?[step("valve_command","Check intermittent fault and loaded command","All isolated checks passed. Check terminal fit and intermittent harness conditions; use the authorized command/response and loaded supply/control tests with the required temperature and enable conditions. Record a localized failed check before correcting anything. Do not condemn ACM from continuity alone.",["Applicable dynamic test identifies a defect","No defect reproduced","Test incomplete / reference not confirmed"],{optional:true})]:[]),
 step("isolate","Localize and correct the proven circuit defect",nox?"If current OEM direction explicitly applies to the documented active/confirmed internal-failure code, perform its authorized inlet-sensor repair. Otherwise isolate the external supply, return, harness or network defect supported by the applicable tests. Record the affected assembly or localized external defect and actual correction. No replacement from inactive status alone.":exactValve?"Follow the measured failed section(s) shown above or the documented visible/dynamic defect. Inspect the localized harness behind the connector, clips and rub points, or the confirmed component/terminal defect. Document the actual physical cause and correction for each failed boundary. Use approved wiring repair methods or replace the affected confirmed failed harness if repair is not permitted or practical. If the failed boundary is not proven, continue isolation; do not replace parts from a suspected boundary.":profile?.isolate||"Follow the supported branch from the failed measurement. Confirm component, terminal, harness or controller-side defect with the exact pinpoint test. Prove controller feeds, grounds, enable and circuit integrity before considering a driver fault.",["Defect confirmed and corrected","Defect confirmed; repair pending","Cause remains unresolved","Procedure unavailable"]),
 step("retest","Repeat failed circuit test",exactValve?open.retest:nox?"Repeat the OEM-directed evaluation or reproduce the original monitored fault conditions safely. Record sensor readiness, communication, fault status and applicable before/after evidence. Do not treat an unready sensor or cleared scan as a pass.":exactDpf?"Repeat the original failed electrical measurement or approved sensor evaluation under comparable conditions; record before/after evidence. Confirm pressure feedback at the prescribed operating/reference condition before assessing restriction.":exactEgt?"Repeat the localized failed electrical test at the same documented points and comparable conditions. Record before/after evidence and check EGT feedback under the specified reference condition.":"Repeat the original failed measurement or related circuit test with the same applicable setup and operating conditions. Record before/after readings.",["Original failed test now meets OEM criteria","Original failure remains","Retest incomplete"]),
 step("verify","Verify circuit operation and rescan",open?open.verify:nox?"Confirm inlet sensor readiness and operation under OEM-defined conditions; rescan and verify the selected fault does not recur. Confirm any required OEM post-repair procedure.":exactDpf?"Confirm valid pressure feedback under the applicable OEM conditions and record a fresh scan. Verify the selected electrical fault independently; do not force a regeneration or assume DPF restriction is resolved.":exactEgt?"Confirm sensor 3 reports valid temperature under the applicable OEM reference conditions and capture a fresh scan. Verify the selected circuit fault independently; no forced regeneration or automatic closure of other faults.":dosing?"Run the applicable authorized dosing functional test only after circuit integrity is confirmed. Verify the original fault conditions, fresh controller scan and proper operation. Do not force regeneration or assume clearing codes proves repair.":"Repeat the original operating conditions safely, perform the applicable functional test and rescan. Verify the fault does not return.",["Cause and repair verified","Fault remains or returns","Verification incomplete"],{terminal:true})
 ]};
}
// Compatible additive refresh: no step/index or existing observation is removed.
export function refreshValveCircuitPlan(saved,current){
 if(!saved||!current||saved.routingVersion!==current.routingVersion||current.steps?.[0]?.openCircuitFocus!=="P20B113"||saved.steps?.length!==current.steps.length)return saved;
 return saved.steps.every((step,i)=>step.openCircuitFocus==="P20B113"&&step.id===current.steps[i].id&&Array.isArray(step.choices)&&step.choices.every(choice=>current.steps[i].choices.includes(choice)))?current:saved;
}
export function circuitFaultRecommendation(record,steps,step,choice){
 const entries=record.entries||{}, norm=x=>String(x||"").trim().toLowerCase();
 const hold=(reason,action)=>({stepId:step.id,state:"hold",reason,action});
 const go=(id,reason)=>{const target=steps.find(s=>s.id==="circuit_"+id);return target?{stepId:target.id,state:"next",reason,action:target.instruction}:hold("Required step missing","Restore the applicable plan.");};
 const c=norm(choice);
 // Field-derived P20B113 isolation logic. Preserve existing steps and results;
 // the split choices guide localization rather than awarding repair credit.
 if(step.openCircuitFocus==="P20B113"){
  if(valveInspectionStep(step)){
   if(c==="connector or harness defect found")return go("isolate","A visible defect needs localization and confirmation before repair.");
   if(c==="no visible damage"||c==="documented circuit identified; no visible damage"||c==="no visible defect; continue circuit test")return go(steps.some(s=>s.id==="circuit_valve_coil")?"valve_coil":"test","No visible damage; measure solenoid resistance next.");
   if(c==="inspection incomplete")return hold("Connector and harness inspection incomplete.","Finish the safe visual inspection before choosing its result.");
  }
  const entry=phase=>entries["circuit_"+phase]||{};
  const has=(phase,label)=>typeof entry(phase).measurements?.mackTestEvidence?.values?.[label]==="string"&&Boolean(entry(phase).measurements.mackTestEvidence.values[label].trim());
  const complete=(phase,labels)=>labels.every(label=>has(phase,label));
  const pinPhases=["valve_coil","valve_control","valve_supply"];
  const pinResult=phase=>{
   const e=entry(phase),target=steps.find(s=>s.id==="circuit_"+phase);
   const result=e.skipped?null:evaluateValvePinTest(target,e.measurements?.mackTestEvidence?.values);
   return result&&norm(e.choice)===norm(valvePinChoices[result.verdict==="within"?0:1])?result:null;
  };
  const pinpoint=steps.some(valveIsolationStage);
  const branch=()=>valveBranchState(entries);
  const visualDefect=()=>["connector or harness defect found","documented circuit identified; connector or harness defect found"].includes(norm(entry("confirm").choice))&&!entry("confirm").skipped;
  const inspected=()=>!entry("confirm").skipped&&["no visible damage","documented circuit identified; no visible damage"].includes(norm(entry("confirm").choice));
  const supportedRepair=()=>visualDefect()||inspected()&&pinPhases.every(p=>pinResult(p))&&(
   pinPhases.some(p=>pinResult(p)?.verdict==="outside")&&branch().complete&&branch().targets.length>0||
   pinPhases.every(p=>pinResult(p)?.verdict==="within")&&!entry("valve_command").skipped&&norm(entry("valve_command").choice)==="applicable dynamic test identifies a defect"&&complete("valve_command",["Authorized dynamic test / result","Localized failed boundary"])
  );
  if(valveIsolationStage(step)){
   if(!inspected())return go("confirm","Complete the connector and harness inspection first.");
   const state=branch();
   if(state.next===step.id){
    const e=entries[step.id]||{},values=e.measurements?.mackTestEvidence?.values;
    if(valveContactConfig(step))return hold("Contact failure is not yet established.","Inspect both mating terminals, retention and fit; repeat the assembled path using the approved setup. Record the actual contact defect if confirmed.");
    if(step.id==="circuit_valve_coil_confirm"&&evaluateValvePinTest(step,values)?.verdict==="within")return hold("Isolated coil failure is not yet confirmed.","Recheck the original test setup, measured temperature and intermittent conditions; do not replace a coil that now passes without confirming the defect.");
    return hold("Measured result or applicable limit is missing or does not match the selected result.",valvePinHoldAction(step,values,e.choice));
   }
   const actions=state.targets.map(valveRepairAction).filter(Boolean).join(" ");
   const recommendation=go(state.next.replace(/^circuit_/,""),(actions?actions+" ":"")+(state.complete?"All indicated isolation tests are recorded; confirm and repair the localized defects.":"Continue with the next required failed-circuit boundary."));
   return actions?{...recommendation,action:actions+" "+(state.complete?"Record the actual correction, then repeat the original tests.":"Check the remaining indicated boundary: "+recommendation.action)}:recommendation;
  }
  if(valvePinConfig(step)){
   const phase=step.id.replace(/^circuit_/,""),idx=pinPhases.indexOf(phase);
   for(const previous of pinPhases.slice(0,idx))if(!pinResult(previous))return go(previous,"Complete the earlier pinpoint test with a matching measured result.");
   const result=pinResult(phase);
   if(!result||norm(entry(phase).choice)!==c)return hold("Measured result or applicable limit is missing or does not match the selected result.",valvePinHoldAction(step,entry(phase).measurements?.mackTestEvidence?.values,entry(phase).choice));
   if(idx<2)return go(pinPhases[idx+1],"Measurement recorded; check the next circuit boundary.");
   const failed=pinPhases.filter(p=>pinResult(p)?.verdict==="outside");
   const boundaries={valve_coil:"Y81 solenoid pins 1–4",valve_control:"control path: ACM 4 → FCUT 8 → Y81 1",valve_supply:"supply path: ACM 62 → FCUT 12 → Y81 4"};
   return failed.length?go(pinpoint?branch().next.replace(/^circuit_/,""):"isolate","Failed check(s): "+failed.map(p=>boundaries[p]).join("; ")+". Localize each failed boundary before repair."):go("valve_command","All three isolated checks meet applicable limits. Investigate intermittent or loaded faults.");
  }
  if(step.id==="circuit_valve_command"){
   if(pinPhases.some(p=>pinResult(p)?.verdict!=="within"))return hold("Complete and evaluate the three isolated checks first.","Return to the solenoid and conductors.");
   if(c==="applicable dynamic test identifies a defect"&&complete("valve_command",["Authorized dynamic test / result","Localized failed boundary"]))return go("isolate","Dynamic test identifies a boundary; prove and correct the defect.");
   return hold("No supported dynamic-test defect recorded.","Check intermittent conditions and current authorized command/loaded test; do not replace ACM without proof.");
  }
  const split=phase=>complete(phase,["Controller / chassis-side conductor result","Valve / SCR-side conductor result","Intermediate connector / test points"]);
  if(step.id==="circuit_test"&&["feed continuity present; control path open or high resistance","both conductor paths fail applicable continuity checks"].includes(c)){
   if(!complete("test",["Feed conductor end-to-end resistance","Control conductor end-to-end resistance","Documented test points / OEM limit"]))return hold("Record both measured conductor paths and applicable criteria.","Enter the actual isolated end-to-end readings and documented points before dividing the circuit.");
   return go("isolate",c.startsWith("feed")?"Control-path failure is supported; a feed continuity reading does not prove loaded supply. Split the control conductor.":"Both paths need isolation; investigate each and any documented common connection.");
  }
  if(step.id==="circuit_isolate"){
   if(pinpoint&&!supportedRepair()&&!pinPhases.every(p=>pinResult(p)))return hold("No supported failed test boundary recorded.","Complete inspection and applicable pinpoint tests before claiming a repair.");
   if(pinpoint&&!visualDefect()&&!inspected())return go("confirm","Complete connector and harness inspection first.");
   if(steps.some(valvePinConfig)){
    const visual=["connector or harness defect found","documented circuit identified; connector or harness defect found"].includes(norm(entry("confirm").choice))&&!entry("confirm").skipped;
    const pinsDone=pinPhases.every(p=>pinResult(p));
    const failed=pinsDone&&pinPhases.some(p=>pinResult(p)?.verdict==="outside")&&(!pinpoint||branch().complete&&branch().targets.length>0);
    if(pinpoint&&pinsDone&&pinPhases.some(p=>pinResult(p)?.verdict==="outside")&&!branch().complete)return go(branch().next.replace(/^circuit_/,""),"Finish every indicated isolation test before documenting repair.");
    const dynamic=pinsDone&&pinPhases.every(p=>pinResult(p)?.verdict==="within")&&norm(entry("valve_command").choice)==="applicable dynamic test identifies a defect"&&complete("valve_command",["Authorized dynamic test / result","Localized failed boundary"]);
    if(!visual&&!failed&&!dynamic)return hold("No supported failed test boundary recorded.","Complete the connector inspection and applicable pinpoint or dynamic tests before claiming a repair.");
   }
   const splitActions={
    "controller / chassis side fails; valve / scr side passes":["Failed controller/chassis-side boundary.","Trace only the failed conductor on the controller/chassis side. Inspect directly behind the intermediate connector, clips, bends and rub points; record the physical defect before repairing."],
    "valve / scr side fails; controller / chassis side passes":["Failed valve/SCR-side boundary.","Trace the failed conductor toward the valve, including connector backshells, heat and chafe points; record the defect before repairing."],
    "both isolated sides fail":["Both measured sections fail.","Subdivide each failed section at documented accessible boundaries; check the exact points and meter setup. Do not assume one fault explains both."],
    "both isolated sides pass; assembled path fails":["Individual sections pass but the assembled path fails.","Inspect mating terminal fit, connector retention and intermittent evidence; repeat the assembled-path test under comparable approved conditions."],
   };
   if(!pinpoint&&Object.hasOwn(splitActions,c)){
    if(!split("isolate"))return hold("Record both isolated harness-side results.","Enter the actual results on each side and documented test points; then choose the supported boundary.");
    return hold(...splitActions[c]);
   }
   if(c==="defect confirmed; repair pending")return hold("Defect found; repair not yet verified.","Record its exact location, inspect adjacent wiring, perform the approved correction, then repeat the original measurements.");
   if(c==="defect confirmed and corrected"&&!complete("isolate",["Failed measurement / localized defect","Actual correction"]))return hold("Document the localized defect and actual correction.","Record the proven location and repair performed; a suspected break or transferred finding alone is not a repair.");
  }
  if(step.id==="circuit_retest"){
   if(pinpoint&&!supportedRepair())return hold("Repair boundary is not established.","Complete all applicable isolation tests and document the proven defect before retesting.");
   if(c==="original failure remains")return go("isolate","Original failure persists; recheck the failed conductor boundary.");
   if(c==="original failed test now meets oem criteria"&&!complete("retest",["Original failed check","Repeat result","Repeat feed conductor result","Repeat control conductor result"]))return hold("Record original and repeated results for both conductors.","Repeat the isolated end-to-end checks at the same documented points before the functional test.");
  }
  if(step.id==="circuit_verify"){
   if(pinpoint&&!supportedRepair())return hold("Repair boundary is not established.","Complete all applicable isolation tests and document the proven defect before verification.");
   if(c==="fault remains or returns")return go("isolate","Fault remains or returns; reopen the circuit boundary instead of closing the case.");
   if(c==="cause and repair verified"){
    if(!complete("isolate",["Failed measurement / localized defect","Actual correction"])||!complete("retest",["Original failed check","Repeat result","Repeat feed conductor result","Repeat control conductor result"]))return hold("The original correction and both repeat measurements are required.","Return to the correction and repeat-test steps and record the actual findings.");
    if(!complete("verify",["Authorized functional test / monitor result","Fresh exact fault status"]))return hold("Functional verification and fresh scan are required.","Record the authorized command/response or monitor result and the original fault status after repair.");
   }
  }
 }
 if(step.inletNoxFocus||step.dpfPressureFocus||step.egtCircuitFocus||step.ahiCircuitFocus){
  const dpf=step.dpfPressureFocus===true,egt=step.egtCircuitFocus===true,ahi=Object.hasOwn(ahiElectricalCodes,step.ahiCircuitFocus),ahiSensor=ahiPressureSensorCode(step.ahiCircuitFocus);
  const selected=step.choices.find(answer=>norm(answer)===c),route=step.transitions?.[selected];
  const entry=phase=>entries["circuit_"+phase]||{},time=phase=>entry(phase).skipped?NaN:recordedEvidenceTime(entry(phase));
  const picked=(phase,answer)=>norm(entry(phase).choice)===norm(answer);
  const has=value=>typeof value==="string"&&Boolean(value.trim());
  const value=(phase,label)=>has(entry(phase).measurements?.mackTestEvidence?.values?.[label]);
  const complete=(phase,labels=[])=>Number.isFinite(time(phase))&&labels.every(label=>value(phase,label));
  const measured=(phase,labels=[])=>complete(phase,labels)&&has(entry(phase).measurements?.mackTestEvidence?.condition)&&has(entry(phase).measurements?.mackTestEvidence?.specification);
  const authorized=!dpf&&!egt&&!ahi&&complete("confirm",["Active / OEM Confirmed status","Current applicable OEM sensor direction"])&&picked("confirm","Current OEM internal-failure direction confirmed; active or confirmed fault documented");
  const external=complete("confirm",ahi?["Active / OEM Confirmed status","Applicable circuit / procedure reference",...(ahiElectricalCodes[step.ahiCircuitFocus]?.definitionConflict?["Exact current OEM definition / suffix"]:[])]:[])&&picked("confirm","Applicable circuit and procedure confirmed");
  const inspected=external&&complete("inspect")&&time("inspect")>=time("confirm");
  const visible=inspected&&picked("inspect","Connector or harness defect identified")&&complete("inspect",["Connector / harness finding and location"]);
  const externalTest=inspected&&picked("inspect","No visible defect; continue circuit test")&&time("test")>=time("inspect");
  const actual=(ahi?["Authorized circuit measurement / result"]:egt?["Isolated sensor resistance or authorized response","Signal / return open or short-to-supply result","Controller feed / return / signal result"]:dpf?["Documented supply voltage (V)","Documented return reading","Signal reading","Applicable sensor test / verdict"]:["Documented supply / return reading","Inlet sensor communication / status","Applicable network test result"]).some(label=>value("test",label));
  const component=(dpf||egt||ahi)&&picked("test","Component fails applicable isolated test");
  const externalFailure=["Harness or connector fails applicable test",egt?"Controller-side feed, return or input check fails":"Supply or control output fails applicable test"].some(answer=>picked("test",answer));
  const componentProof=component&&measured("test",ahi?["Authorized circuit measurement / result","Documented test points / applicable limit","Component test / verdict","External circuit integrity / feed and return result",...(!ahiSensor?["Command / enable and actual circuit response","Upstream air / fuel contamination review"]:[])]:egt?["Isolated sensor resistance or authorized response","Applicable sensor test / verdict","Circuit integrity / boundary result"]:["Applicable sensor test / verdict","Supply / return integrity result"]);
  const ahiDirection=ahiSensor&&ahiSensorServiceDirection(step.ahiCircuitFocus,step.ahiCircuitMake)&&step.ahiCircuitServiceDirection===true&&steps.find(s=>s.id==="circuit_test")?.transitions?.["Current OEM sensor replacement direction confirmed after external checks"]==="circuit_isolate"&&picked("test","Current OEM sensor replacement direction confirmed after external checks")&&measured("test",["Current OEM sensor service direction","External harness / connector check result","External circuit integrity / feed and return result","Confirmed defect / location"]);
  const ahiBoundary=!ahi||measured("test",["Authorized circuit measurement / result","Documented test points / applicable limit",...(!ahiSensor?["Command / enable and actual circuit response"]:[]),...(picked("test","Supply or control output fails applicable test")?["External circuit integrity / feed and return result"]:[])]);
  const boundarySpecific=!egt||(picked("test","Harness or connector fails applicable test")?value("test","Signal / return open or short-to-supply result"):picked("test","Controller-side feed, return or input check fails")?value("test","Controller feed / return / signal result")&&value("test","Circuit integrity / boundary result"):componentProof);
  const failed=externalTest&&(ahiDirection||(actual&&ahiBoundary&&boundarySpecific&&measured("test",["Confirmed defect / location"])&&(externalFailure||componentProof)));
  const correctionBoundary=authorized||visible||failed;
  const corrected=correctionBoundary&&picked("isolate","Defect confirmed and corrected")&&complete("isolate",["Confirmed cause / affected assembly","Actual correction performed"])&&time("isolate")>=Math.max(authorized?time("confirm"):-Infinity,visible?time("inspect"):-Infinity,failed?time("test"):-Infinity);
  const newest=Math.max(-Infinity,...["confirm","inspect","test","isolate"].map(time).filter(Number.isFinite));
  const currentCorrection=corrected&&time("isolate")>=newest;
  const repeated=currentCorrection&&picked("retest","Original failed test now meets OEM criteria")&&measured("retest",dpf||egt||ahi?["Original failed check","Repeat measurement"]:["Sensor readiness","Original applicable repeat result"])&&time("retest")>=time("isolate");
  const stop=reason=>hold(reason,reason);
  if(!route)return stop(ahi?"Keep the exact AHI circuit diagnosis open; establish a supported boundary or current applicable service direction.":egt?"Record the applicable electrical finding. Temperature deviation or an intermittent code alone does not prove an electrical open or short to supply.":dpf?"Record the current applicable electrical finding. A passing circuit or tube blockage alone does not establish the cause of P2452-13.":"Record the current applicable finding. Inactive-only faults, unavailable procedures and passing external tests do not by themselves prove a failed NOx1 sensor.");
  if(ahi&&step.id==="circuit_confirm"&&route==="circuit_inspect"&&!external)return stop("Record exact current fault status and applicable circuit reference before proceeding.");
  if(step.id==="circuit_confirm"&&route==="circuit_isolate"&&!authorized)return stop("Record the current Active/Confirmed status and applicable OEM internal-sensor service direction.");
  if(route==="circuit_test"&&!inspected)return stop("Confirm the current procedure and complete the physical connector/harness inspection first.");
  if(step.id==="circuit_inspect"&&route==="circuit_isolate"&&!visible)return stop("Record the observed connector or harness defect and location.");
  if(step.id==="circuit_test"&&route==="circuit_isolate"&&!failed)return stop(component?"Record the actual applicable sensor test verdict, confirmed feed/return integrity, conditions, reference and localized defect.":"Record the actual applicable circuit measurement, criteria, conditions and localized defect.");
  if(route==="circuit_retest"&&!currentCorrection)return stop(dpf||egt||ahi?"Record the supported circuit defect and actual correction.":"Record the authorized sensor repair or proven external defect and actual correction.");
  if(route==="circuit_verify"&&!repeated)return stop(dpf||egt||ahi?"Record the original failed check and repeat measurement after the current correction.":"Record the original repeat result and sensor readiness after the current correction.");
  if(route==="review"){
   if(!repeated||!complete("verify",ahi?["Fresh scan / original fault status","Completed AHI circuit / original monitor outcome"]:egt?["Fresh scan / original fault status","Completed EGT feedback verification"]:dpf?["Fresh scan / original fault status","Completed pressure feedback verification"]:["Fresh scan / original fault status","Completed verification / complaint outcome"])||time("verify")<time("retest"))return stop("Record the fresh scan and completed original fault verification after the repeat test.");
   return {stepId:step.id,state:"review",reason:ahi?"Supported AHI electrical correction and original verification recorded.":egt?"Supported EGT sensor 3 circuit correction and original verification recorded.":dpf?"Supported DPF pressure circuit correction and original verification recorded.":"Supported inlet NOx correction and original verification recorded.",action:"Review the applicable OEM direction or external test, actual repair and fresh scan."};
  }
  return go(route.replace(/^circuit_/,""),ahi?"Recorded observation directs the next applicable AHI circuit check.":egt?"Recorded observation directs the next applicable EGT sensor 3 circuit check.":dpf?"Recorded observation directs the next applicable pressure-sensor circuit check.":"Recorded observation directs the next applicable inlet NOx check.");
 }
 if(step.defDoserFocus==="P204713"){
  const selected=step.choices.find(answer=>norm(answer)===c),route=step.transitions?.[selected];
  const entry=phase=>entries["circuit_"+phase]||{},time=phase=>entry(phase).skipped?NaN:recordedEvidenceTime(entry(phase));
  const picked=(phase,answer)=>norm(entry(phase).choice)===norm(answer);
  const has=value=>typeof value==="string"&&Boolean(value.trim());
  const measured=(phase,labels)=>{
   const m=entry(phase).measurements?.mackTestEvidence;
   return Number.isFinite(time(phase))&&has(m?.condition)&&has(m?.specification)&&labels.every(label=>has(m?.values?.[label]));
  };
  const confirmed=Number.isFinite(time("confirm"))&&["Applicable circuit confirmed; no related sensor / communication pattern","Applicable circuit confirmed; related DEF sensor / communication pattern present"].some(answer=>picked("confirm",answer));
  const relatedRequired=picked("confirm","Applicable circuit confirmed; related DEF sensor / communication pattern present");
  const relatedChecked=confirmed&&relatedRequired&&time("related")>=time("confirm")&&measured("related",["Related DEF sensor / communication test result"]);
  const relatedFixed=relatedChecked&&picked("related","Related circuit defect corrected")&&measured("related",["Confirmed defect / location","Actual correction performed"]);
  const inspectReady=confirmed&&(!relatedRequired||(relatedChecked&&picked("related","Related circuit tested; no defect found")));
  const inspectCurrent=inspectReady&&Number.isFinite(time("inspect"))&&time("inspect")>=Math.max(time("confirm"),relatedRequired?time("related"):-Infinity);
  const visible=inspectCurrent&&picked("inspect","Connector or harness defect identified")&&measured("inspect",["Connector / harness finding and location"]);
  const testCurrent=inspectCurrent&&picked("inspect","No visible defect; continue circuit test")&&time("test")>=time("inspect");
  const failedTest=testCurrent&&["Component fails applicable isolated test","Harness or connector fails applicable test","Supply or control output fails applicable test"].some(answer=>picked("test",answer))&&measured("test",["Authorized circuit measurement","Documented circuit test points / applicable limit"]);
  const boundary=visible||failedTest;
  const driverBoundary=failedTest&&picked("test","Supply or control output fails applicable test");
  const correctionFields=["Confirmed defect / location","Actual correction performed",...(driverBoundary?["Controller enable / feed / return and circuit integrity result"]:[])];
  const localFixed=boundary&&picked("isolate","Defect confirmed and corrected")&&measured("isolate",correctionFields)&&time("isolate")>=Math.max(visible?time("inspect"):-Infinity,failedTest?time("test"):-Infinity);
  const correctionTime=Math.max(relatedFixed?time("related"):-Infinity,localFixed?time("isolate"):-Infinity);
  const newestInvestigation=Math.max(-Infinity,...["confirm","related","inspect","test","isolate"].map(time).filter(Number.isFinite));
  const corrected=Number.isFinite(correctionTime)&&correctionTime>=newestInvestigation;
  const repeated=corrected&&picked("retest","Original failed test now meets OEM criteria")&&measured("retest",["Original failed measurement","Repeat measurement"])&&time("retest")>=correctionTime;
  const stop=reason=>hold(reason,reason);
  if(!route)return c==="all applicable circuit tests pass"?stop("Circuit tests pass; review intermittent conditions, terminal fit and related controller evidence. Keep the diagnosis open."):stop("Record the applicable finding or resolve the missing procedure/unsafe condition. The diagnosis remains open.");
  if(step.id==="circuit_related"&&!relatedChecked)return stop("Record the actual related DEF sensor or communication test, condition and procedure before continuing.");
  if(step.id==="circuit_inspect"&&route==="circuit_test"&&!inspectCurrent)return stop("Confirm the applicable circuit and complete any indicated related-circuit check before testing.");
  if(step.id==="circuit_inspect"&&route==="circuit_isolate"&&!visible)return stop("Record the connector or harness defect and location under the applicable inspection conditions.");
  if(step.id==="circuit_test"&&route==="circuit_isolate"&&!failedTest)return stop("Record the failed circuit measurement, documented test points, applicable criteria and conditions before correction.");
  if(route==="circuit_retest"&&!corrected)return stop(driverBoundary?"Document the controller enable, feeds/returns and circuit integrity as well as the localized defect and actual correction.":"Document the test-supported defect and actual correction before repeating the original test.");
  if(route==="circuit_verify"&&!repeated)return stop("Record the original failed and repeat measurement under comparable conditions after the supported correction.");
  if(route==="review"){
   if(!repeated||!measured("verify",["Applicable dosing operation / verification result","Fresh scan / original fault status"])||time("verify")<time("retest"))return stop("Record original fault-specific verification and a fresh scan after the documented repeat test; a cleared code alone is not proof.");
   return {stepId:step.id,state:"review",reason:"Supported electrical correction and original verification recorded.",action:"Review the actual cause, applicable test evidence, repair and fresh scan before closing."};
  }
  return go(route.replace(/^circuit_/,""),"Recorded observation directs the next applicable circuit test.");
 }
 if(step.id==="circuit_confirm"){
  if(step.openCircuitFocus&&c==="documented circuit identified; connector or harness defect found")return go("isolate","Inspect the recorded physical defect and establish the failed circuit boundary before repair.");
  if(step.openCircuitFocus&&c==="documented circuit identified; no visible damage")return go("test","The documented circuit is identified; visual inspection alone does not establish integrity.");
  if(c==="current oem internal-failure direction confirmed; active or confirmed fault documented"&&step.choices.includes("Current OEM internal-failure direction confirmed; active or confirmed fault documented"))return go("isolate","Technician confirmed the current applicable OEM internal-failure direction and fault status; record the authorized repair.");
  if(c==="applicable circuit confirmed; related def sensor / communication pattern present")return go("related","Related DEF sensor or communication evidence requires review first.");
  if(["applicable circuit confirmed; no related sensor / communication pattern","applicable circuit and procedure confirmed"].includes(c))return go("inspect","Applicable circuit identified.");
 }
 if(step.id==="circuit_related"){
  if(c==="related circuit defect corrected")return go("retest","Related circuit correction recorded; verify the original failed test.");
  if(c==="related circuit tested; no defect found")return go("inspect","Related circuit did not establish a cause.");
 }
 if(step.id==="circuit_inspect"){
  if(c==="connector or harness defect identified")return go("isolate","Physical evidence identifies a circuit boundary.");
  if(c==="no visible defect; continue circuit test")return go("test","Visual inspection alone cannot establish circuit integrity.");
 }
 if(step.id==="circuit_test"){
  if(["component fails applicable isolated test","harness or connector fails applicable test","supply or control output fails applicable test"].includes(c))return go("isolate","Applicable circuit test failed; isolate the supported defect.");
  if(c==="all applicable circuit tests pass")return hold("Circuit tests pass but the reported fault is unresolved.","Review intermittent conditions, terminal fit and related controller evidence; use the next applicable OEM test.");
 }
 if(step.id==="circuit_isolate"&&c==="defect confirmed and corrected")return go("retest","Physical correction recorded.");
 // A repeat result must follow the current supported correction, not a stale
 // result from an earlier attempt. Preserve the old evidence for review.
 const observedTime=e=>e?.skipped?NaN:recordedEvidenceTime(e);
 const corrections=[["circuit_isolate","defect confirmed and corrected"],["circuit_related","related circuit defect corrected"]].filter(([id,answer])=>norm(entries[id]?.choice)===answer&&!entries[id]?.skipped);
 const lastCorrection=Math.max(-Infinity,...corrections.map(([id])=>observedTime(entries[id])).filter(Number.isFinite));
 const lastInvestigation=Math.max(-Infinity,...["circuit_confirm","circuit_inspect","circuit_test","circuit_valve_coil","circuit_valve_control","circuit_valve_supply","circuit_valve_command","circuit_related","circuit_isolate",...steps.filter(valveIsolationStage).map(s=>s.id)].map(id=>observedTime(entries[id])).filter(Number.isFinite));
 const corrected=Number.isFinite(lastCorrection)&&lastCorrection>=lastInvestigation&&corrections.every(([id])=>Number.isFinite(observedTime(entries[id])));
 const repeat=entries.circuit_retest||{},repeatTime=observedTime(repeat);
 const retested=corrected&&norm(repeat.choice)==="original failed test now meets oem criteria"&&Number.isFinite(repeatTime)&&repeatTime>=lastCorrection;
 if(step.id==="circuit_retest"){
  if(c==="original failure remains")return go("inspect","Original fault persists; recheck circuit boundary and conditions.");
  if(c==="original failed test now meets oem criteria"&&retested)return go("verify","Failed test now passes after a recorded correction.");
 }
 if(step.id==="circuit_verify"){
  if(c==="fault remains or returns")return go("inspect","Fault returned; continue isolation.");
  if(c==="cause and repair verified"&&retested&&Number.isFinite(observedTime(entries.circuit_verify))&&observedTime(entries.circuit_verify)>=repeatTime)return {stepId:step.id,state:"review",reason:"Correction and repeat-test observations recorded.",action:"Save physical cause, repair, actual readings and fresh scan."};
 }
 return hold("Circuit diagnosis or verification is incomplete.","Record the applicable test and actual observation. Do not infer a repair from a fault code or incomplete result.");
}

// Mack P016F00: CBR-aware common-rail fuel pressure guidance.
// The public CBRs below are case-history / repair-information references;
// current PTT Guided Diagnostics and exact vehicle applicability remain authoritative.
// One conservative candidate screen for the existing historical common-rail
// references. This is not VIN eligibility or confirmation of fuel architecture.
export function mackCommonRailReferenceScope(vehicle={}){
 const clean=value=>String(value??"").trim();
 const yearText=clean(vehicle.year||vehicle.modelYear);
 const year=/^\d{4}$/.test(yearText)?Number(yearText):NaN;
 const model=clean(vehicle.model||vehicle.chassis).toUpperCase();
 const engine=clean(vehicle.engineModel||vehicle.engine).toUpperCase();
 const engineMake=clean(vehicle.engineManufacturer||vehicle.engineMake).toUpperCase();
 const engineManufacturerConflict=Boolean(engineMake&&!/^(?:MACK|MACK TRUCKS|VOLVO|VOLVO TRUCKS)$/.test(engineMake));
 const emissions=clean(vehicle.emissions||vehicle.emissionsFamily).toUpperCase().replace(/\s/g,"");
 const make=ahiMake(vehicle.make);
 const modelMatch=make==="volvo"?/^(?:VN|VNL|VNM|VNR|VNX|VAH|VHD)(?:$|[\s-]|[0-9])/i.test(model):/\b(?:TE|LR|MRU|AN|CHU|CXU|GR|GU|PI)(?:\b|[0-9])|\b(?:ANTHEM|GRANITE|PINNACLE|TERRAPRO)\b/i.test(model);
 const engineMatch=(make==="volvo"?/^(?:D11|D13|11L|13L)$/i:/^(?:MP7|MP8|11L|13L)$/i).test(engine)&&!engineManufacturerConflict;
 const obd=emissions.match(/^US17\+OBD(?:20)?(16|18|19)$/);
 return {
  k010Candidate:Boolean(make)&&year>=2018&&modelMatch&&engineMatch&&Boolean(obd),
  k947Candidate:Boolean(make)&&year>=2018&&year<=2019&&(make==="volvo"?/^(?:VNL|VNR|VNX|VAH|VHD)(?:$|[\s-]|[0-9])/i.test(model):modelMatch)&&engineMatch&&Boolean(obd&&["16","18"].includes(obd[1])),
  engineManufacturerConflict,engineMatch
 };
}
// K12213022 explicitly lists base DTCs that prevent the historical PTT dye
// test. Only exact suffixes documented in tags get specialized candidates.
export const FUEL_LEAK_PREREQUISITE_REFERENCE={title:"K12213022 · common-rail leak test prerequisites",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10207552-0001.pdf#page=1",scope:"Mack/Volvo common rail, US17+OBD16 and newer at publication, commonly MY2018 onward; confirm installed engine and currently supported PTT operation.",note:"Active listed electrical codes can prevent the approved dye test. A PTT exception is not a mechanical leak measurement. Resolve applicable electrical prerequisites using current OEM guidance; never bypass the test or loosen pressurized lines."};
export const FUEL_CIRCUIT_CODES=Object.freeze({
 P025614:{channel:"B",mode:"tag 14"},P025900:{channel:"B",mode:"high"},
 P2A1614:{channel:"D",mode:"tag 14"},P2A1900:{channel:"D",mode:"high"},
 P2A1E14:{channel:"F",mode:"tag 14"},P2A2100:{channel:"F",mode:"high"},
 P009B13:{channel:"ePRV",mode:"open"}
});
export const FUEL_DYE_PREREQUISITE_BASES=Object.freeze(["P0259","P0256","P2A16","P2A19","P2A1E","P2A21","P009D","P009C","P009B","P0191","P0192","P0190"]);
export const FUEL_FILTER_WARNING_REFERENCE={title:"KC-2055 · Check Fuel Filter warning",url:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10189863-0001.pdf",scope:"Historical Mack MY2021 warning implementation; confirm listed cluster/EMS software and configuration.",note:"A filter warning can exist without a DTC. Review history and actual supply pressure in the applicable PTT Fuel Pressure operation; a warning or DTC clear does not establish a filter restriction or successful repair."};
export function fuelReliefReference(make){
 const m=ahiMake(make);if(!m)return null;
 return {title:(m==="mack"?"Mack":"Volvo")+" FSB 237-021 rev 2 · common-rail relief control",url:m==="mack"?"https://static.nhtsa.gov/odi/tsbs/2021/MC-10195320-0001.pdf":"https://static.nhtsa.gov/odi/tsbs/2021/MC-10195311-0001.pdf",scope:"May 2021 release 02; listed "+(m==="mack"?"MP7/MP8 Mack models":"D11/D13 Volvo VAH/VHD/VN")+" built November 14, 2016 through May 4, 2020; verify actual VIN, hardware and latest authorized direction.",note:"This historical bulletin describes an OEM-authorized hardware and software remedy for applicable vehicles. Confirm actual ePRV configuration, current eligibility and service direction; do not install a kit, bypass the circuit or alter calibration based on the DTC alone."};
}
export const FUEL_MECHANICAL_CODES=Object.freeze({
 P00C600:{kind:"crank",description:"Fuel rail pressure too low during engine cranking"},
 P009400:{kind:"leak",description:"Fuel system leak detected — small leak"},
 P025700:{kind:"meter",channel:"B",description:"Injection pump fuel metering control B — range/performance (cam/rotor/injector)"},
 P2A1700:{kind:"meter",channel:"D",description:"Injection pump fuel metering control D — range/performance (cam/rotor/injector)"},
 P2A1F00:{kind:"meter",channel:"F",description:"Injection pump fuel metering control F — range/performance (cam/rotor/injector)"}
});
export const FUEL_SMALL_LEAK_REFERENCE={title:"K90358413 · small fuel-system leak",url:"https://static.nhtsa.gov/odi/tsbs/2018/MC-10143803-9999.pdf",scope:"Historical listed Mack/Volvo common-rail US17+OBD16/18, commonly MY2018/2019; confirm current vehicle and monitor applicability.",note:"Review applicable software, oil dilution evidence, related fuel pressure DTCs, tank vent and secondary filter seal. If indicated, use the currently authorized leak test only after prerequisites are met. Never infer a physical leak or safe operation from a code or absence of one."};
export const FUEL_CAM_REFERENCE={title:"K88992892 · assembled camshaft injector-lobe inspection",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10207672-0001.pdf",scope:"Historical Mack/Volvo common-rail US17+OBD16 and later at publication, only applicable assembled camshaft and pumping injector layout.",note:"A shifted assembled injector-pump cam lobe can affect metering performance. Confirm actual channel and current cam/rocker inspection procedure; establish physical evidence before condemning a camshaft or injector."};
export const FUEL_SOFTWARE_REFERENCE={title:"October 2022 EMS · cranking pressure and small leak monitor",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10228945-0001.pdf",scope:"Historical US21+OBD22 13L VGT/TC or US17+OBD22 11L; confirm actual engine, VIN and current software service direction.",note:"The release lists fewer P00C6-00 occurrences and removal of the P0094-00 monitor on applicable calibrations. No universal software diagnosis: independent physical pressure/leak verification remains necessary. Do not force a calibration change or claim a removed monitor passed."};
export function fuelSoftwareCandidate(vehicle={}){
 const em=String(vehicle.emissions||vehicle.emissionsFamily||"").replace(/\s/g,"").toUpperCase(),engine=String(vehicle.engine||vehicle.engineFamily||"");
 return (em==="US21+OBD22"&&/13l|mp8|d13/i.test(engine))||(em==="US17+OBD22"&&/11l|mp7|d11/i.test(engine));
}
export const COMMON_RAIL_PRESSURE_CODES=Object.freeze(["P008A00","P008700","P016F00","P228F00"]);
export const VOLVO_COMMON_RAIL_REFERENCE={title:"Volvo K40914241 · common-rail fuel-system fault family (June 2022)",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10213671-0001.pdf",scope:"Published Volvo common-rail US17+OBD16/18/19, MY2018–2020; verify actual engine, VIN/build and current PTT procedure."};
export const VOLVO_FILTER_SEAL_REFERENCE={title:"K01029637 · damaged secondary fuel-filter lip seal",url:"https://static.nhtsa.gov/odi/tsbs/2018/MC-10153480-9999.pdf",scope:"Historical listed Volvo/Mack common-rail MY2018 onward and US17+OBD16/18/19; confirm actual code combination, engine and current service direction."};
export function fuelSystemControllerScope(fault={},make=""){
 const code=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,""),controller=mackProcedureController(fault).controller;
 if(!ahiMake(make)||!Object.hasOwn(FUEL_CIRCUIT_CODES,code)&&!Object.hasOwn(FUEL_MECHANICAL_CODES,code)&&!(ahiMake(make)==="volvo"&&COMMON_RAIL_PRESSURE_CODES.includes(code)))return {status:"not-assessed",controller,allowed:[]};
 return {status:controller?controller==="EMS"?"candidate-match":"conflict":"unconfirmed",controller,allowed:["EMS"],basis:"existing-procedure"};
}
// Public historical guidance, shared by the existing common-rail paths.
export const MACK_COMMON_RAIL_REFERENCE={
 title:"K40914241 · common-rail fuel-system fault family",
 url:"https://static.nhtsa.gov/odi/tsbs/2019/MC-10170139-9999.pdf",
 scope:"Listed 2018–2020 common-rail models, MP7/MP8 or 11L/13L, US17+OBD16/18/19; confirm current VIN-specific PTT guidance."
};
export const MACK_PRIMER_REFERENCE={
 title:"CBR-2606-1 · hand-primer contamination check",
 url:"https://static.oemdtc.com/NHTSA-PDFs/MC-11040311-0001.pdf",
 scope:"Published 23 November 2026; US17 and later, MY2017 onward, listed Mack AN, AN(4), PI, PR(4), GR, TE, LR. Confirm actual build and installed primer.",
 note:"For the applicable configuration, inspect the primer and check valve for contamination before continuing. Correct documented defects per current OEM instructions and repeat the fault check. If the fault returns, continue diagnosis."
};
export function getP016F00Guidance(fault = {}, caseRecord = {}) {
  const code = String(fault.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const vehicle = caseRecord.vehicle || {};
  const make=ahiMake(vehicle.make),volvo=make==="volvo";
  if (code !== "P016F00" || !make || fuelSystemControllerScope(fault,make).status==="conflict") return null;

  const allFaults = currentScanFaults(caseRecord);
  const codes = new Set(allFaults.map(item => String(item.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "")));
  codes.add(code);
  const has = value => codes.has(value);
  const hasEprvPrecursor = has("P009B13");
  const hasK010Combination = has("P016F00") && (has("P008700") || has("P228F00"));
  const {k010Candidate}=mackCommonRailReferenceScope(vehicle);
  return {
    title: (volvo?"Volvo":"Mack")+" P016F00 · Common-rail fuel pressure diagnosis",
    commonRailMake:make,
    ...(volvo?{routingVersion:11}:{}),
    category: "Fuel system · common rail",
    faultGuidance: true,
    faultSpecific: true,
    sourceTitle: volvo?VOLVO_FILTER_SEAL_REFERENCE.title:"Mack CBR K01029637 / K40914241 · Common Rail Fuel System",
    sourceReference: "K01029637 (2019) · K40914241 (2019; updated PTT guidance noted January 2020)",
    sourceUrl: volvo?VOLVO_FILTER_SEAL_REFERENCE.url:"https://oemdtc.com/tsb/10153480/",
    applicability: "K01029637: model year 2018 and newer, US17+OBD16 and newer common-rail configurations; confirm exact model, engine and emissions. K40914241: 2018–2020, US17+OBD16/18/19, Mack/Volvo listed models, 11L/13L, MP7/MP8. K94743326 applies only when P009B-13 is also present and its own vehicle/emissions scope is met.",
    caution: "Public historical CBR references are historical repair information, not a replacement for current PTT Guided Diagnostics. Confirm VIN, engine serial, emissions/calibration and current Tech Tool version. Do not assume the CBR applies to every P016F00 case. Never loosen high-pressure fuel lines while the system is running or pressurized.",
    relatedSources: [
      FUEL_LEAK_PREREQUISITE_REFERENCE,
      volvo?VOLVO_FILTER_SEAL_REFERENCE:{title:"K01029637 · damaged secondary fuel-filter lip seal",url:"https://oemdtc.com/tsb/10153480/"},
      volvo?VOLVO_COMMON_RAIL_REFERENCE:MACK_COMMON_RAIL_REFERENCE,
      ...(!volvo?[MACK_PRIMER_REFERENCE]:[]),
      {title:"K94743326 · historical P009B-13 EPRV circuit open",url:"https://static.nhtsa.gov/odi/tsbs/2019/MC-10160190-9999.pdf"},
      ...(volvo?[fuelReliefReference(make)]:[{title:"Mack FSB 237-021 rev 2 · EPRV technical repair",url:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10195320-0001.pdf"},
      {title:"Mack S7567 · March 2021 campaign document, public copy with 2024 expiration",url:"https://static.nhtsa.gov/odi/tsbs/2023/MC-10243451-0001.pdf"}])
    ],
    steps: [
      {
        id: "p016f_confirm",
        title: "Confirm vehicle applicability, related codes and diagnostic access",
        instruction: "Confirm Mack model, model year, engine family/serial, common-rail configuration and emissions generation from VIN/build data. Save the complete EMS readout and event data. Check for P0087-00, P016F-00, P228F-00 and P009B-13. CBR K40914241 lists the common-rail fault family and directs technicians to current PTT Guided Diagnostics; its published update specifies PTT 2.7.85 or newer. If P009B-13 is active, use the current applicable OEM EPRV procedure first; historical K94743326 is not universal. Do not assume K01029637 applies unless its code combination and emissions/year scope are met.",
        test: "VIN/build applicability, emissions, engine family, full DTC readout and PTT version",
        prompt: "Use vehicle product details in PTT and the current Mack service portal. CBR K01029637 discusses combinations among P0087-00, P016F-00 and P228F-00; verify current OEM applicability, including cases with two of these codes. K40914241 lists the common-rail fault family.",
        choices: [
          "P009B-13 is also active; diagnose EPRV circuit first",
          "P0087-00, P016F-00 and P228F-00 all present; K01029637 applicability confirmed",
          "P016F-00 and one other K01029637 code present; current OEM applicability confirmed",
          "P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed",
          "Vehicle, emissions or engine applicability unknown / outside listed CBR scope",
          "PTT unavailable or below 2.7.85; use alternate OEM service information",
          "Both faults inactive after EPRV repair; original conditions reproduced"
        ]
      },
      {
        id: "p016f_cbr_filter",
        title: "Inspect the CBR fuel-tank vent filter and secondary-filter lip seal",
        instruction: "For an OEM-confirmed applicable combination of the listed codes, follow CBR K01029637: verify the fuel-tank vent filter is present and not clogged; inspect the vent-filter hose connections at the filter housing and fuel tank; remove the secondary fuel filter and inspect its lip seal for damage. Photograph both vent-filter connections, the top of the secondary filter showing the lip seal, and the filter canister date code. Attach the photos and findings to the Mack eService case as directed. A damaged lip seal can allow unfiltered fuel to bypass the filter and enter the high-pressure system. Do not treat a visual pass as proof of correct fuel pressure.",
        test: "Fuel tank vent filter presence/condition and hose connections; secondary fuel-filter lip seal and date code",
        prompt: "Follow the inspection and photo requirements in Mack CBR K01029637. Do not substitute a different filter or assume a seal defect without inspecting the actual part.",
        choices: [
          "Vent filter / connection restriction or damage found",
          "Secondary fuel-filter lip seal damaged",
          "Both CBR inspection areas checked; no defect found",
          "Inspection or required photos / eService documentation incomplete"
        ]
      },
      {
        id: "p016f_low_side",
        title: "Verify low-side fuel supply pressure",
        instruction: "Use current PTT Guided Diagnostics when available. If PTT is unavailable, use an authorized current Mack/Volvo service procedure for the exact engine family and serial number. Test low-pressure supply at the specified test point(s) and under the operating condition that sets the fault. Record actual pressure, units, engine speed/load, test location and exact specification. Evaluate the applicable supply/transfer pump, filters, tank pickup, restriction and air ingress only as directed. Do not call the low side good from a visual inspection or idle-only reading if the fault occurs under load.",
        test: "Low-side supply pressure and stability under the fault conditions",
        prompt: "Use PTT or an authorized current Mack/Volvo service procedure for the exact engine and serial number to identify the test port, adapter, operating condition and pressure limits. If neither is available, do not guess a test point or pressure limit.",
        choices: ["Low-side pressure meets OEM specification under the fault conditions", "Low-side pressure below OEM specification", "Pressure unstable or air / restriction evidence found", "Low-side test incomplete / specification unavailable"]
      },
      {
        id: "p016f_low_side_isolate",
        title: "Isolate the low-side supply abnormality",
        instruction: "The low-side pressure did not meet the applicable OEM specification or was unstable. Use current PTT Guided Diagnostics or an authorized current Mack/Volvo service procedure for the exact engine family and serial number to distinguish supply/transfer-pump output, filter or line restriction, tank pickup/vent restriction and air ingress. Follow the prescribed test order and test points. Change one condition at a time and record commanded state, actual pressure, operating conditions and specification. A pressure result alone does not prove which component failed.",
        test: "Engine-specific low-pressure supply pinpoint tests",
        prompt: "Use PTT or the authorized current Mack/Volvo service procedure for this engine and serial number. Do not use generic pressure limits, pinouts or replacement assumptions.",
        choices: ["Defect confirmed and corrected", "Defect identified; repair pending", "No low-side cause isolated", "Low-side isolation procedure / specification unavailable"]
      },
      {
        id: "p016f_low_side_retest",
        title: "Repeat low-side pressure test after correction",
        instruction: "Repeat the original low-side pressure test using the same OEM-authorized procedure, test point, equipment, operating state and fault conditions. Record actual pressure, units, engine speed/load and the exact engine/serial-specific limit. Compare the result with the original failed reading. Do not move to high-side diagnosis unless low-side supply now passes.",
        test: "Before / after low-side supply pressure under original fault conditions",
        prompt: "Repeat the exact OEM-authorized low-pressure test used before the repair; retain both readings and test conditions.",
        choices: ["Low-side pressure meets OEM specification under the original fault conditions", "Low-side pressure remains below OEM specification", "Pressure remains unstable or air / restriction evidence remains", "Repeat test incomplete / original fault conditions not reproduced"]
      },
      {
        id: "p016f_high_side",
        title: "If low side passes, compare commanded vs. actual rail pressure",
        instruction: "Before an applicable common-rail leak test, review active electrical metering, relief and pressure-sensor prerequisites in current PTT. A test exception is not a leak result; do not bypass it. Because low-side supply has been verified within specification, move to the high-pressure system. Use PTT or another scan tool that supports the required engine parameters to monitor commanded and actual rail pressure together during the same crank / idle / loaded condition that sets P016F00. Record both values, units, engine speed/load and applicable OEM limits. Determine whether actual rail pressure follows the commanded target. If actual pressure falls behind, continue with the current engine-specific PTT high-pressure generation/control and leakage tests. If values track but the fault remains, investigate sensor plausibility, signal integrity and intermittent conditions using the OEM procedure. Never loosen a high-pressure line to check for flow.",
        test: "Commanded vs. actual fuel rail pressure under the fault conditions",
        prompt: "Use supported scan-tool live data and the correct Mack/Volvo service procedure for test conditions and limits.",
        choices: ["Actual rail pressure falls below commanded / cannot track target", "Actual rail pressure tracks commanded within OEM specification", "Rail-pressure data is implausible or sensor / circuit concern exists", "High-side test incomplete / specification unavailable"]
      },
      {
        id: "p016f_high_side_isolate",
        title: "Isolate the high-pressure control or delivery fault",
        instruction: "Use the exact engine-specific OEM pinpoint test (PTT or authorized service procedure) to distinguish high-pressure pump output, metering/pressure-control components, rail pressure control and injector return/leakage. Check only components and test ports identified by the OEM procedure. Record each commanded state, measured response and specification. If rail-pressure sensor data is implausible, verify its supply, ground and signal with the correct wiring diagram and test method before considering the sensor.",
        test: "OEM high-pressure pump / control / leakage pinpoint tests",
        prompt: "Follow the correct engine-family and serial-number-specific OEM diagnostic tree. Do not substitute generic pinouts, resistance values or pressure thresholds.",
        choices: ["A specific high-pressure control / delivery fault is isolated", "Sensor signal or circuit fault is isolated", "Specific high-pressure fault repaired", "Sensor circuit repaired", "Repair pending", "No abnormality found during the prescribed tests", "OEM pinpoint test or specification unavailable"]
      },
      {
        id: "p016f_verify",
        title: "Confirm the cause and verify fuel-pressure control",
        instruction: "Document the confirmed failure with measurements and applicable specification, repair only the supported cause, then repeat the original operating conditions. Compare commanded and actual rail pressure, rescan EMS and confirm whether P016F00 returns. Keep the outcome unconfirmed if the original failure conditions were not reproduced.",
        test: "Before / after fuel-pressure data and repeat scan",
        prompt: "Repeat the same conditions captured in the first step and preserve before-and-after scan reports.",
        choices: ["Cause and repair verified under original conditions", "Repair complete; verification pending", "Cause remains unconfirmed"],
        terminal: true
      },
      {id:"p016f_eprv_scope",title:"Confirm EPRV hardware and current OEM repair scope",instruction:"Verify actual build date, engine serial, emissions and installed EPRV hardware in OEM service information. Check whether conversion is already completed. FSB 237-021 revision 2 and S7567 are separate technical and campaign references; check current VIN-specific eligibility. Do not infer repair eligibility from P016F alone.",choices:["Current OEM conversion procedure confirmed applicable; original EPRV fitted","Conversion already completed or current OEM procedure directs different repair","Applicability or hardware not confirmed"],optional:true},
      {id:"p016f_eprv_repair",title:"Complete the authorized EPRV repair",instruction:"Use current authorized OEM service instructions with trained personnel. Confirm depressurization and fuel-system cleanliness. For an approved conversion, document hardware completion and conditional rail-pressure sensor/harness checks before software programming. Do not program the accessory kit before the required hardware work.",choices:["Authorized repair completed; hardware and software requirements satisfied","Repair pending or incomplete","Procedure or eligibility not confirmed"],optional:true},
      {id:"p016f_eprv_alternate",title:"Diagnose the current P009B circuit configuration",instruction:"Use current VIN-specific OEM diagnostics to verify installed hardware, software configuration and the applicable circuit. Investigate connector, harness and electrical faults only with the correct diagram. Do not apply historical EPRV pinouts to a converted or out-of-scope vehicle.",choices:["Authorized repair completed; hardware and software requirements satisfied","Repair pending or incomplete","Procedure or eligibility not confirmed"],optional:true},
      {id:"p016f_eprv_retest",title:"Repeat scan after EPRV repair",instruction:"Save a fresh EMS scan and repeat original fault conditions when safe. Update recorded P009B-13 and P016F-00 statuses from that scan. If P009B remains active/intermittent, continue its current OEM diagnostics before pressure testing.",choices:["P009B inactive after repair; reassess P016F","P009B remains active or intermittent","Retest incomplete or status unknown"],optional:true}

    ].map(step=>({...step,commonRailMake:make,...(volvo?{instruction:step.instruction.replaceAll("Mack eService","Volvo eService").replaceAll("Confirm Mack model","Confirm Volvo model").replace("FSB 237-021 revision 2 and S7567 are separate technical and campaign references; check current VIN-specific eligibility.","Review the Volvo FSB 237-021 revision 2 technical reference and current VIN-specific service direction."),...(step.id==="p016f_verify"?{instruction:step.instruction+" Enter comparable measured rail pressures, current tracking tolerance, confirmed defect/correction and fresh inactive exact DTC plus original monitor verdict (pass)."}:{}),...(step.prompt?{prompt:step.prompt.replaceAll("Mack service portal","Volvo service portal").replaceAll("Mack CBR","Volvo/Mack CBR")}: {})}:{})})),
    caseFlags: {hasEprvPrecursor,hasK010Combination,k010Candidate}
  };
}
