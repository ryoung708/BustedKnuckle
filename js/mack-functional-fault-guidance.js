import {classifyFaultGuidanceSystem} from "./fault-guidance-routing.js";
const norm=x=>String(x||"").trim().toLowerCase();
const stage=(id,title,instruction,visualType,transitions,extra={})=>({id:"functional_"+id,title,instruction,visualType,choices:Object.keys(transitions),transitions,...extra});
const stop=reason=>({hold:reason});
const missing="Complete the applicable check and record its actual result.";
const verify=(id,title,instruction,visual,back)=>stage(id,title,instruction,visual,{"Original condition resolved; no component defect established":"review-condition","Repair and original test verified":"review-repair","Original fault remains or returns":back,"Verification incomplete":stop(missing)},{terminal:true});
const level=[
stage("level_confirm","Confirm DEF level fault","Save exact fault and related tank-sensor codes. Confirm tank architecture and the applicable OEM level test. P203F00 alone does not justify a tank-sensor replacement.","def_level_compare",{"Definition and level-check procedure confirmed":"level_compare","Related sensor fault requires diagnosis first":stop("Open the related attached fault; confirm its applicable procedure before evaluating level."),"Definition or procedure not confirmed":stop(missing)}),
stage("level_compare","Compare actual DEF level with scan data","Park level. Use the approved physical quantity check and compare the reported level. Check whether freezing or an unavailable signal makes the comparison invalid. Record actual quantity and scan reading.","def_level_compare",{"Actual level low and reported level agrees":"level_fill","Actual level adequate but reported level low or invalid":"level_feedback","Level and reported reading agree; warning not reproduced":stop("Preserve event data and review the applicable warning conditions."),"Comparison invalid or incomplete":stop(missing)}),
stage("level_fill","Restore DEF quantity and check for loss","Check for leakage or abnormal consumption. Refill with approved DEF using the prescribed method; do not add water or overfill. If a physical leak is found, isolate and correct it.","def_level_compare",{"Normal low quantity corrected; no leak found":"level_retest","Leak or abnormal consumption confirmed":"level_isolate","Refill or inspection incomplete":stop(missing)}),
stage("level_feedback","Isolate incorrect DEF level feedback","Verify actual fluid condition and applicable sensing technology. Check the level mechanism if fitted, connectors, supply, return, and smart-sensor communication as specified. Do not treat every tank sensor as a float or a passive resistor.","def_level_compare",{"Defect identified by applicable tests":"level_isolate","Related sensor or network fault requires diagnosis":stop("Open the related fault and follow its specific electrical or network path."),"No cause established":stop("Continue current OEM guided diagnostics; do not replace the sensor from a low-level code alone."),"Test incomplete":stop(missing)}),
stage("level_isolate","Correct the proven DEF level cause","Repair the confirmed leak, fluid-level feedback fault or other supported cause using the applicable procedure. Preserve the evidence that established it.","def_level_compare",{"Defect confirmed and corrected":"level_retest","Repair pending or cause unresolved":stop(missing)}),
stage("level_retest","Repeat physical level and scan comparison","Repeat the approved quantity comparison and applicable warning-monitor conditions after correction. Record fresh data; do not infer a pass from clearing codes.","def_level_compare",{"Level agrees and original warning condition resolved":"level_verify","Level discrepancy or warning remains":"level_compare","Retest incomplete":stop(missing)}),
verify("level_verify","Verify DEF level and warning status","Confirm correct quantity, valid reported level and applicable monitor completion; record a fresh scan. Normal refill is not a component repair.","def_level_compare","level_compare")
];
const power=[
stage("ecu_confirm","Identify reporting ECU and voltage event","Save reporting controller, key state and event data. Identify actual module power and return paths. If ACM voltage and smart-sensor communication faults occur together, review GDC21-001 applicability before replacing sensors.","ecu_module_voltage",{"Reporting ECU and applicable voltage test confirmed":"ecu_battery","Reporting controller or procedure uncertain":stop(missing)}),
stage("ecu_battery","Check voltage at battery posts","Check actual battery configuration and battery condition. Measure directly at the bank posts under the OEM-specified conditions, including the fault event when safe. Evaluate charging and battery capacity as applicable.","ecu_battery_voltage",{"Battery supply meets applicable criteria":"ecu_module","Battery or charging supply outside criteria":"ecu_battery_fix","Test incomplete":stop(missing)}),
stage("ecu_battery_fix","Isolate battery or charging supply defect","Follow the approved battery/charging procedure. Identify weak batteries, charging defects or interconnect losses; correct only the supported cause.","ecu_battery_voltage",{"Defect confirmed and corrected":"ecu_retest","Cause or repair unresolved":stop(missing)}),
stage("ecu_module","Measure voltage across ECU supply and return","At documented accessible points, measure across the reporting ECU's supply and return while the required load is present. Compare with simultaneous battery voltage and reported ECU voltage. Use approved breakout tools.","ecu_module_voltage",{"Effective ECU voltage low with battery supply acceptable":"ecu_supply_drop","ECU terminal voltage acceptable but reported voltage implausible":"ecu_feedback","All readings meet criteria; fault not reproduced":stop("Capture the original dropout conditions and intermittent connection evidence."),"Test incomplete":stop(missing)}),
stage("ecu_supply_drop","Measure loaded positive-side voltage drop","Measure across the documented positive feed from source to ECU, under the specified load. Divide the path into safe accessible segments if excessive. Record applicable limits.","ecu_positive_drop",{"Positive feed drop excessive":"ecu_isolate","Positive feed drop acceptable":"ecu_return_drop","Load or test unavailable":stop(missing)}),
stage("ecu_return_drop","Measure loaded ECU return voltage drop","Measure from the documented ECU return to battery negative under the specified load. Check individual return paths as required. Never bypass the ground or use resistance on an energized circuit.","ecu_return_drop",{"Return drop excessive":"ecu_isolate","Return drop acceptable; module reading remains abnormal":"ecu_feedback","Load or test unavailable":stop(missing)}),
stage("ecu_feedback","Check supply sensing and event conditions","Reconcile actual terminal voltage, all required feeds/returns and scan data. Follow the OEM pinpoint procedure; consider an internal fault only after external circuits and operating conditions are proven.","ecu_module_voltage",{"Defect identified by applicable tests":"ecu_isolate","Cause not established":stop("Repeat the applicable event capture; do not condemn the ECU from the code."),"Test incomplete":stop(missing)}),
stage("ecu_isolate","Correct the isolated ECU supply defect","Correct the proven feed, return, connector or other documented defect. Use approved terminal repairs and correct torque from current service information.","ecu_module_voltage",{"Defect confirmed and corrected":"ecu_retest","Cause or repair unresolved":stop(missing)}),
stage("ecu_retest","Repeat battery and ECU voltage checks","Repeat the original failed check under comparable load and confirm battery, module supply and return, and reported voltage now meet applicable criteria. Capture related faults.","ecu_module_voltage",{"Original voltage fault corrected; loaded tests pass":"ecu_verify","Voltage fault remains":"ecu_battery","Retest incomplete":stop(missing)}),
verify("ecu_verify","Verify ECU supply and related fault status","Confirm the original operating conditions and stable effective voltage; record a fresh scan. Reassess related communication and sensor faults individually.","ecu_module_voltage","ecu_battery")
];
const pto=[
stage("pto_confirm","Confirm PTO-related start inhibit","Secure vehicle and equipment, parking brake applied, wheels chocked as appropriate, transmission in the required neutral state. Confirm reporting controller and actual start symptom. This code indicates an inhibit, not a failed starter.","pto_state",{"Applicable PTO and start-inhibit procedure confirmed":"pto_compare","Vehicle or equipment not safe to test":stop("Secure the vehicle and PTO equipment before any test."),"Definition or procedure uncertain":stop(missing)}),
stage("pto_compare","Compare PTO request, actual state and start enable","With equipment secured and the engine/start system in the prescribed safe state, read the available PTO request, feedback, neutral and starter authorization parameters. Identify whether the controller is correctly preventing a start.","pto_state",{"PTO legitimately active; start inhibited":"pto_release","PTO commanded off but controller reports active":"pto_input","PTO inactive and start enabled; no-crank still present":"pto_handoff","Normal crank but engine will not start":"pto_dcc","Status unavailable or contradictory":stop(missing)}),
stage("pto_release","Disengage PTO using normal controls","Follow the vehicle/equipment operating procedure to disengage PTO and confirm feedback. Never jump a starter or bypass an interlock.","pto_state",{"PTO inactive and normal start restored":"pto_retest","PTO command off but feedback remains active":"pto_input","PTO cannot be safely disengaged":stop(missing)}),
stage("pto_input","Trace false PTO-active indication","Use the configuration-specific procedure to compare the actual PTO mechanism, switch/request, feedback, body-builder inputs and network data as applicable. Confirm the incorrect input before probing its documented circuit.","pto_state",{"Defect identified by applicable checks":"pto_isolate","Controller state correct; other start fault remains":"pto_handoff","Cause not established or test incomplete":stop(missing)}),
stage("pto_isolate","Correct the proven PTO input or control defect","Repair only the confirmed mechanical, switch, harness, configuration or communication issue using the current authorized procedure. Do not defeat the PTO interlock.","pto_state",{"Defect confirmed and corrected":"pto_retest","Repair pending or cause unresolved":stop(missing)}),
stage("pto_handoff","Continue with starting-system diagnosis","Start enable is present but starter engagement is not established. Use the existing WiringHound Starting System workflow; preserve this case as reference and do not assume the PTO code explains the remaining symptom.","pto_state",{"Continue in WiringHound":stop("Transfer saved findings using the existing WiringHound handoff; select Starting System and verify the symptom.")}),
stage("pto_dcc","Continue with engine no-start diagnosis","Normal cranking is not a PTO starter-inhibit failure. Return to the original investigation and use the DCC crank/no-start workflow.","pto_state",{"Continue engine no-start diagnosis":stop("Return to the original case and continue the applicable crank/no-start investigation.")}),
stage("pto_retest","Recheck PTO status and start authorization","Use normal controls and safe conditions to confirm PTO feedback, start authorization and actual starting behavior. Verify the interlock has not been bypassed.","pto_state",{"PTO status correct and normal start restored":"pto_verify","PTO status or original symptom remains abnormal":"pto_compare","Retest incomplete":stop(missing)}),
verify("pto_verify","Verify starting behavior and interlock","Confirm safe normal starting and PTO interlock operation using the applicable authorized procedure. Record a fresh scan. A normally active interlock requires no component replacement.","pto_state","pto_compare")
];
// Source-specific condition checks plus reusable focused isolation/retest sequence.
// No numerical limits or exact topology are inferred from a catalog description.
function focused(prefix,p){
 const id=n=>prefix+"_"+n;
 const check=stage(id("compare"),p.checkTitle,p.check,p.visual,{
  [p.firstResult]:id("first"),
  [p.secondResult]:id("second"),
  ...(p.normal?{[p.normal]:id("condition")}:{}),
  "No abnormality established":stop("Review the event record and applicable fault-setting conditions; do not replace a component."),
  "Test incomplete or unsafe":stop(missing)
 });
 return [
 stage(id("confirm"),p.confirmTitle,p.confirm,p.confirmVisual||p.visual,p.initialFindings||{"Applicable definition and test procedure confirmed":id("compare"),"Definition, configuration or safe setup uncertain":stop(missing)}),
 check,
 stage(id("first"),p.firstTitle,p.first,p.firstVisual||p.visual,{"Defect identified by applicable tests":id("isolate"),"First boundary passes; second boundary needs testing":id("second"),"Cause unresolved or test incomplete":stop(missing)},{optional:true}),
 stage(id("second"),p.secondTitle,p.second,p.secondVisual||p.visual,{"Defect identified by applicable tests":id("isolate"),"Cause remains unresolved":stop("Continue applicable OEM pinpoint testing; do not infer a failed component."),"Test incomplete":stop(missing)},{optional:true}),
 ...(p.normal?[stage(id("condition"),p.normalTitle,p.normalInstruction,p.visual,{"Normal operating condition confirmed; no defect found":id("retest"),"Abnormality or complaint remains":id("compare"),"Evidence incomplete":stop(missing)},{optional:true})]:[]),
 stage(id("isolate"),"Correct the proven "+p.repairLabel+" defect",p.repair,p.visual,{"Defect confirmed and corrected":id("retest"),"Repair pending or cause unresolved":stop(missing)},{optional:true}),
 stage(id("retest"),p.retestTitle,p.retest,p.visual,{"Original condition meets applicable criteria":id("verify"),"Original abnormality remains":id("compare"),"Retest incomplete":stop(missing)}),
 verify(id("verify"),"Verify "+p.verifyLabel,p.verify,p.visual,id("compare"))
 ];
}
const wheel={
 system:"wheel_speed",subsystem:"wheel_speed_signal",visual:"wheel_signal",repairLabel:"wheel-speed",verifyLabel:"wheel-speed operation",
 confirmTitle:"Identify the affected ABS wheel-speed channel",confirm:"Secure the truck. Confirm ABS ECU manufacturer, exact SPN/FMI meaning and installed axle/channel mapping. FMI wording alone is not a test instruction. Compare the controller's own data before diagnosing vehicle CAN. Do not drive an unsafe vehicle.",
 checkTitle:"Compare wheel-speed channels",check:"Use the approved stationary or safely supported wheel test and scan data. Check the indicated channel against the other applicable channels at comparable wheel speed. Record signal, dropouts, and the exact test condition.",
 firstResult:"Local wheel-speed signal missing or abnormal",firstTitle:"Inspect the indicated wheel end",first:"Check sensor seating, tone ring condition, bearing play and harness at the affected wheel using the applicable brake manufacturer procedure. Do not assume a universal air gap.",
 secondResult:"Wheel-speed signal valid at ABS ECU; reported data abnormal",secondTitle:"Check sensor signal path and reported data",second:"Confirm active/passive sensor architecture and use approved signal measurement at documented points. Compare sensor output and ECU input; if local data are valid but another ECU reports invalid data, inspect source message and receiver before replacing the sensor.",
 repair:"Correct only the proven wheel-end, sensor, terminal, harness or documented data-path defect. Never bypass ABS. Follow required adjustment, calibration and safety procedures.",
 retestTitle:"Repeat the wheel-speed comparison",retest:"Repeat the applicable signal and wheel-end checks under the prescribed safe conditions. Confirm affected channel and related data agree.",verify:"Verify ABS readiness and fresh scan according to the specific brake system procedure. A cleared lamp is not proof of repair; do not return an unsafe vehicle to service.",
 sourceTitle:"Bendix ABS diagnostic reference (Appendix B)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10208812-0001.pdf",sourceReference:"SPN 789–792 mapping and controller-specific FMI distinctions; FMI 9 may represent weak signal at drive-off.",applicability:"Bendix reference only when the installed ECU and revision match. Other controllers may differ; verify the actual channel and failure definition."
};
const network={
 system:"network",subsystem:"source_message_integrity",visual:"network_message",repairLabel:"communication",verifyLabel:"source and receiving controller data",
 confirmTitle:"Identify the reporting controller and missing or invalid message",confirm:"Save a full controller scan. Identify the reporting ECU, source ECU, bus type, gateway and exact message or parameter. Legacy MID codes may use J1587/J1708 rather than CAN; never apply CAN termination tests to another bus.",
 checkTitle:"Compare source and receiving controller data",check:"Determine whether the source ECU communicates, whether its local parameter is valid and whether the receiver obtains a valid update. Review related voltage/reset faults and timestamps.",
 firstResult:"Source controller offline or resetting",firstTitle:"Prove source ECU power and return",first:"Use the applicable loaded feed/return checks at documented points. Confirm wake-up, supply and ground before investigating the network.",firstVisual:"ecu_module_voltage",
 secondResult:"Source online; message missing, delayed or invalid",secondTitle:"Isolate source message or network boundary",second:"If local source data are invalid, diagnose the source parameter first. If valid locally, use the correct bus/gateway procedure to inspect message delivery, wiring and termination where applicable. Use WiringHound J1939 only for a confirmed J1939 bus; de-energize before resistance tests.",
 repair:"Correct the proven supply, source parameter, network segment, configuration or receiving-side defect using the applicable procedure. Do not replace a controller from a communication code alone.",
 retestTitle:"Repeat controller scan and message comparison",retest:"Repeat the original event capture with source and receiver online. Confirm valid data and updates under comparable conditions.",verify:"Save a fresh scan across the involved controllers. Confirm the original complaint and message fault are resolved; diagnose remaining local faults independently."
};
const turbo={
 system:"air_boost",subsystem:"turbo_actuator_control",visual:"turbo_feedback",repairLabel:"boost-control",verifyLabel:"boost control",
 confirmTitle:"Identify turbo actuator and boost-control architecture",confirm:"Confirm exact P0046-07 definition, engine, turbo and actuator design. Review related supply, communication, boost sensor and air-path faults. Let hot parts cool; do not manually force an actuator or perform unapproved sweeps.",
 checkTitle:"Compare commanded and actual turbo response",check:"Use applicable scan data or authorized actuator test. Compare commanded position, actual position and boost response under specified conditions. Record command, response and operating state.",
 firstResult:"Actuator command present but position does not follow",firstTitle:"Isolate actuator supply, control and mechanical response",first:"Confirm applicable power/return, control or communication, then use the OEM actuator and linkage test. Do not force vanes, adjust stops or replace an actuator before confirming the mechanical boundary.",
 secondResult:"Actuator tracks command but boost response abnormal",secondTitle:"Check air path and pressure feedback",second:"Use approved air-path, charge-air leak, exhaust restriction and boost sensor plausibility checks as indicated. Do not assume the turbo has failed from boost discrepancy alone.",
 repair:"Repair the confirmed actuator, wiring, mechanical control, air-path or feedback fault. Follow build-specific calibration and installation requirements.",
 retestTitle:"Repeat commanded versus actual turbo response",retest:"Repeat the authorized actuator/boost test under equivalent conditions, recording command, position and pressure.",verify:"Confirm applicable boost response, calibration, related fault status and original symptom under safe conditions."
};
const vcb={
 system:"engine_brake",subsystem:"compression_brake_temperature",visual:"vcb_temp",repairLabel:"engine-brake",verifyLabel:"engine-brake condition",
 confirmTitle:"Confirm P1140-00 status and oil-temperature event",confirm:"Check exact fault status, oil temperature at engine-brake request and actual braking complaint. Mack K51504202 identifies the inactive code as informational; confirm current applicability before concluding no repair.",
 checkTitle:"Compare oil temperature and engine-brake request",check:"Review saved event data and current oil temperature plausibility. Do not provoke cold engine braking. Evaluate only under normal approved conditions.",
 firstResult:"Oil temperature reading implausible",firstTitle:"Check oil-temperature feedback",first:"Use the applicable sensor architecture and reference check; compare the indicated reading with a valid independent reference before isolating the circuit.",
 secondResult:"Engine-brake concern persists at normal oil temperature",secondTitle:"Check engine-brake prerequisites",second:"Follow current engine-brake guided diagnostics for enable, oil conditions and actual response. Do not diagnose oil-pressure loss from this temperature code; stop if unsafe lubrication is suspected.",
 normal:"Inactive code; applicable informational condition confirmed",normalTitle:"Record informational cold-oil event",normalInstruction:"Explain the cold-oil activation limit to the operator. No repair indicated by this inactive code alone. Investigate any separate complaint independently.",
 repair:"Correct only a separately confirmed feedback or engine-brake defect using the applicable OEM procedure.",
 retestTitle:"Recheck normal operating temperature and event status",retest:"Record plausible oil temperature and normal operating state. For a repaired concern repeat the applicable authorized engine-brake check; for an informational event no induced fault is needed.",verify:"Record the status and any separate unresolved complaint. Do not mark an informational event as a verified component repair.",
 sourceTitle:"Mack K51504202 · inactive P1140-00",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10204031-0001.pdf",sourceReference:"November 2021 public article: inactive P1140-00 is driver information.",applicability:"Inactive P1140-00 only; current applicability and any independent active concern must be confirmed."
};
const clutch={
 system:"drivetrain",subsystem:"clutch_load_protection",visual:"clutch_load",repairLabel:"clutch-control",verifyLabel:"clutch operating condition",
 confirmTitle:"Confirm clutch-load protection event",confirm:"Identify mDRIVE/AMT variant, P1060-63 event context and actual shifting complaint. Review selected starting gear, load, grade and related clutch codes. The published CCA guide does not support actuator replacement from P106063 alone.",
 checkTitle:"Review starting gear, vehicle load and clutch response",check:"Use recorded event data and applicable scan parameters. Compare selected starting gear, load and clutch response; do not deliberately overheat or slip the clutch to reproduce the event.",
 firstResult:"Clutch response abnormal under applicable conditions",firstTitle:"Check clutch control and wear evidence",first:"Follow the exact transmission procedure for clutch wear, commanded versus actual movement and required pneumatic/electrical inputs. Do not infer an air leak from P106063 alone.",
 secondResult:"Related clutch or transmission fault present",secondTitle:"Evaluate related transmission fault first",second:"Open the relevant attached fault and follow its current procedure; preserve event history. Confirm any independent defect before repair.",
 normal:"Event explained by starting gear or load; no independent symptom",normalTitle:"Record load-related operating event",normalInstruction:"Document event conditions and advise the operator using the approved starting-gear guidance. Do not replace the CCA for this code alone.",
 repair:"Correct only the independently proven clutch-control, wear, pneumatic or other transmission defect. Complete required calibration.",
 retestTitle:"Recheck normal take-off conditions",retest:"Verify the applicable stationary or controlled operating checks under safe conditions. Record clutch response and current code status.",verify:"Confirm normal operation or documented load event, and identify any remaining complaint.",
 sourceTitle:"AMT CCA diagnostic guidance · public article",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10227191-0001.pdf",sourceReference:"November 2022 public copy, page 3: P106063 is associated with starting gear/load, not by itself a CCA replacement trigger.",applicability:"Confirm current transmission configuration and OEM procedure; other clutch faults require their own evaluation."
};
const brake={
 system:"drivetrain",subsystem:"brake_shift_interlock",visual:"brake_interlock",repairLabel:"brake-input",verifyLabel:"brake input and shift interlock",
 confirmTitle:"Confirm P1055-94 brake-switch event",confirm:"Secure vehicle against movement; keep people clear, verify safe service brake operation. Identify transmission and current OEM procedure. Review whether a gear was selected before applying the service brake.",
 checkTitle:"Compare service brake input and shift authorization",check:"Use stationary scan checks first. Compare pedal application, brake input states and transmission authorization. Only trained personnel may perform the applicable OEM gear-engagement test with vehicle secured and area clear.",
 firstResult:"Brake input disagrees with pedal or actual pressure",firstTitle:"Compare brake pressure and switch states",first:"Use the applicable Mack brake-contact test with approved external pressure measurement and scan states if authorized for this build. Compare to current specifications; evaluate application and release response. Do not open an energized pneumatic circuit.",
 secondResult:"Brake input correct but gear engagement abnormal",secondTitle:"Check other transmission enable conditions",second:"Review neutral, gear command, interlock prerequisites and related transmission faults. Do not bypass interlocks or assume a bad brake switch.",
 normal:"Normal shift interlock event confirmed; no other symptom",normalTitle:"Record normal brake-before-shift requirement",normalInstruction:"Explain the required service-brake application before gear selection. Do not replace a switch when normal operation and current procedure support an operator event.",
 repair:"Correct the demonstrated brake input, pneumatic restriction, wiring or independent transmission defect using the applicable procedure. Do not release a truck with an unresolved braking defect.",
 retestTitle:"Recheck brake application, release and authorization",retest:"Repeat applicable safe brake-input and shift checks; confirm correct state changes and no unresolved symptoms.",verify:"Document brake operation and interlock readiness; do not mark normal operator behavior as a component repair.",
 sourceTitle:"Mack KC-2093 · P105594 special instructions",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10200806-0001.pdf",sourceReference:"August 2021 article distinguishes normal brake-before-shift event from abnormal brake-contact response.",applicability:"Confirm current chassis/transmission, safe setup and current OEM brake-contact procedure."
};
const nextProfiles={};
function addProfile(codes,p,prefix,title,overrides={}){
 for(const code of codes){const specific={...p,...(overrides[code]||{})};nextProfiles[code]={...specific,title:typeof title==="function"?title(code):title,steps:focused(prefix,specific),category:({wheel:"Braking · wheel speed",network:"Electrical · message integrity",turbo:"Engine · boost control",vcb:"Engine · compression brake",clutch:"Transmission · clutch load",brake:"Transmission · brake input",coolant:"Engine · cooling",idle:"Engine · idle control",input:"Electrical · driver input",load:"Electrical · load circuit",brakeSource:"Braking · source correlation",shutdown:"Electrical · ECU shutdown",fuel:"Engine · fuel pressure",egr:"Engine · EGR flow",egt:"Aftertreatment · EGT plausibility"})[prefix],routingVersion:7};}
}
addProfile(["SPN789FMI9","SPN790FMI9","SPN791FMI9","SPN792FMI9","SPN792FMI10","SPN792FMI7"],wheel,"wheel",code=>"ABS "+code+" · verify controller-specific wheel channel",{
 SPN792FMI7:{checkTitle:"Inspect wheel-end response and compare wheel-speed data",check:"Confirm exact ECU-specific FMI 7 definition; inspect the indicated wheel end, tone ring, sensor seating and bearing condition using approved procedures. Compare signal under safely supported test conditions. Do not infer a network fault or universal gap."}
});
addProfile(["P215A64"],{...wheel,subsystem:"vehicle_speed_correlation",checkTitle:"Compare vehicle speed and ABS wheel-speed source data",check:"Compare the vehicle-speed parameter, ABS source wheel speeds and the reporting controller's received data at comparable approved conditions. Confirm configuration/tire calibration and source identity. Do not assume a single wheel sensor."},"wheel","Vehicle speed / wheel speed correlation");
addProfile(["SPN639FMI2","U010087","U041500","PID84FMI9","PSID201FMI9","PSID204FMI9"],network,"network",code=>"Controller data integrity · "+code,{
 U041500:{check:"ABS invalid data is not necessarily a bus failure. Compare ABS local fault status and wheel-speed parameters with the receiving ECU data; source parameter faults take priority over physical bus tests."},
 U010087:{confirm:"Identify EMS as the missing source and the reporting receiver. Save full controller scan and event status; confirm actual network topology and ECU wake-up before testing."},
 PSID201FMI9:{confirm:"Confirm gear selector reporting ECU and MID144 source in the actual build. Establish the actual bus type before electrical measurements; MID alone does not prove CAN."},
 PSID204FMI9:{confirm:"Confirm light control module reporting ECU and MID136 source. Establish the actual bus type before electrical measurements; MID alone does not prove CAN."},
 PID84FMI9:{confirm:"Identify the vehicle-speed source and MID140 reporting controller from the scan. Establish bus type and exact parameter mapping."}
});
addProfile(["P004607"],turbo,"turbo","Turbo boost control response");
addProfile(["P114000"],vcb,"vcb","Compression brake oil-temperature condition");
addProfile(["P106063"],clutch,"clutch","Clutch load protection event");
addProfile(["P105594"],brake,"brake","Brake input / shift authorization");


// Remaining case-derived Mack profiles. Controller and exact definition must be
// confirmed from the current scan; historical case wording is not universal.
const caseScope="Case-derived definition; confirm current reporting controller, exact subtype, VIN/build and authorized test before proceeding. No historical status, pinout or specification is assumed.";
const candidate=(system,subsystem,visual,repairLabel,verifyLabel,p)=>({system,subsystem,visual,repairLabel,verifyLabel,applicability:caseScope,...p});
const coolant=candidate("cooling","coolant_level","coolant_quantity","coolant-level","coolant level and cooling system",{
 confirmTitle:"Confirm coolant level fault safely",confirm:"Confirm EMS P256000 definition, temperature and event history. If coolant is dangerously low or overheating is suspected, shut down safely. Never open a hot or pressurized cooling system.",
 checkTitle:"Compare cold coolant level and reported level",check:"With system cooled and safely depressurized as specified, check actual reservoir level against the applicable marks. Compare scan status with actual level. Inspect for external loss and save temperature and level data.",
 firstResult:"Actual coolant level below applicable limit",firstTitle:"Locate coolant loss or incorrect fill",first:"Check approved cold-system inspection and leak test. Use the specified pressure limit and equipment; investigate internal loss only with supporting evidence. Restore correct coolant after resolving the cause.",
 secondResult:"Actual level correct but reported level incorrect",secondTitle:"Check coolant level sensor and input",second:"Identify installed sensor architecture. Compare actual level with sensor/input state using the approved test; inspect connector, wiring and documented supply/return as applicable.",
 repair:"Correct the proven leak, fill issue or level-feedback defect using current service information. Use specified coolant and bleed procedure.",
 retestTitle:"Recheck coolant level and reported status",retest:"After approved fill/bleed and safe operating checks, cool the system and repeat physical level and scan comparison. Verify no loss or overheating.",
 verify:"Verify stable coolant quantity, correct indication and original conditions. Do not release a truck with unexplained coolant loss or overheating."
});
const idle=candidate("engine","idle_speed_control","idle_command","idle-control","idle speed",{
 confirmTitle:"Confirm high-idle event and operating mode",confirm:"Confirm EMS P050700 and whether the engine is actually above requested idle. Secure truck in neutral, parking brake applied; verify PTO, regeneration, warm-up and remote idle requests. Do not run in an enclosed area.",
 checkTitle:"Compare requested and actual engine speed",check:"Use approved stationary scan checks. Record commanded idle, actual rpm, pedal request, PTO/remote idle and relevant temperature/enable data. Distinguish requested high idle from uncontrolled speed.",
 firstResult:"Actual rpm exceeds commanded rpm",firstTitle:"Isolate unintended engine-speed response",first:"Follow the exact engine procedure for speed feedback, fuel/air control and related faults. If unintended engine acceleration occurs, stop safely rather than continue testing.",
 secondResult:"Commanded idle unexpectedly elevated",secondTitle:"Trace idle request and enable inputs",second:"Compare accelerator, cruise, PTO, remote throttle and aftertreatment requests with physical controls and source ECU data. Verify the actual request before checking its circuit.",
 normal:"Authorized high-idle mode explains event; no abnormality",normalTitle:"Document authorized high-idle request",normalInstruction:"Confirm the mode and normal return to idle through approved controls; do not disable regeneration or PTO safeguards.",
 repair:"Correct only the proven input, configuration, feedback or engine-control defect.",
 retestTitle:"Repeat requested versus actual idle check",retest:"Repeat safe stationary checks with the relevant operating mode and verify requested and actual rpm agree within applicable criteria.",
 verify:"Confirm original symptom resolved and applicable monitor status; preserve scan evidence."
});
function inputProfile(component,controller){
 return candidate("electrical","driver_input","switch_state","driver-input",component+" operation",{
 confirmTitle:"Identify "+component+" input and controller",confirm:"Confirm "+controller+" and exact code/FMI meaning in the current scan. Identify physical control, source module, signal architecture and receiving ECU; check related voltage or communication faults. Secure the vehicle; do not test cruise engagement on the road.",
 checkTitle:"Compare "+component+" operation with scan input",check:"Operate the indicated control using approved stationary conditions. Compare physical position, source input and received command. Record both states, including release. A control-related code is not proof of a defective switch.",
 firstResult:"Physical control or local input does not respond correctly",firstTitle:"Isolate the local "+component+" input",first:"Check movement/return, connector and applicable switch, multiplexed or smart-input tests. Isolate circuits before resistance tests; never jumper unknown inputs or probe restraint-system circuits.",
 secondResult:"Local input correct but received command incorrect",secondTitle:"Trace source command to receiving module",second:"Check enable conditions and source/receiver parameter agreement. Confirm bus type and topology before network testing. Diagnose source data or communication boundary as supported.",
 repair:"Repair only the confirmed input, connector, harness, communication or configuration defect. Follow any required setup and calibration.",
 retestTitle:"Repeat "+component+" input and release check",retest:"Repeat approved stationary input tests and compare local and received states. Confirm no unintended actuation and record fresh scan.",
 verify:"Verify the original control function safely and confirm required interlocks; do not bypass any input."
 });
}
function loadProfile(component,mode,controller){
 const shortHigh=mode==="high_voltage",over=mode==="overcurrent";
 return candidate("electrical","load_circuit","load_boundary","load-circuit",component+" operation",{
 confirmTitle:"Identify "+component+" circuit and fault subtype",confirm:"Confirm "+controller+" and exact PSID/FMI and output architecture from current OEM information. Identify conventional lamp/motor, LED or smart output, protection, command, feed and return. Do not apply external power or defeat protection.",
 checkTitle:"Compare "+component+" command and electrical response",check:"Use approved stationary functional and circuit checks. Compare commanded state, actual load operation, driver protection status and documented voltage/current measurements. "+(shortHigh?"Check for unwanted voltage in the prescribed isolated state; do not assume high-side switching.":over?"Evaluate excessive current or short to return using the approved isolated circuit test; do not repeatedly reset protection.":"Check for absent current or open path using the approved load and feed/return test."),
 firstResult:shortHigh?"Unexpected voltage present at documented test boundary":over?"Excess current or grounded path confirmed":"Load current absent or below applicable criteria",
 firstTitle:shortHigh?"Isolate unintended supply or backfeed":over?"Isolate excessive current or shorted load":"Isolate open load or feed/return path",
 first:"Follow the diagram and approved isolation sequence to distinguish the load from the harness and controller output. Use approved test equipment; de-energize and verify absence of voltage before continuity/resistance checks. Do not short or bypass terminals.",
 secondResult:"Command or controller output does not follow request",secondTitle:"Check command, protection and module output",second:"Compare input request and driver status, prove module supplies/returns and applicable circuit integrity. A protected output does not prove a defective controller.",
 repair:"Repair the confirmed load, terminal, wire, supply/return or command defect. Restore specified protection and routing; do not install higher-rated fuses.",
 retestTitle:"Repeat "+component+" functional and circuit check",retest:"Repeat the failed test under applicable load and confirm correct operation in commanded on/off states. Check associated outputs and protection.",
 verify:"Verify correct load function and fresh scan. For safety-critical lamps, verify operation before road use."
 });
}
const brakeSource=candidate("braking","brake_signal_correlation","brake_interlock","brake-input","brake source agreement",{
 confirmTitle:"Identify brake-source signal and reporting controller",confirm:"Confirm VECU P100D62 definition and all applicable brake-source inputs. Secure the vehicle. Do not road-test with a suspected braking defect.",
 checkTitle:"Compare brake source signals at application and release",check:"Under approved stationary conditions compare actual brake application/release, relevant source parameters and receiver values. Identify which signal differs; use approved pressure checks where specified.",
 firstResult:"Physical brake state and source signal disagree",firstTitle:"Isolate incorrect brake source input",first:"Use the actual brake-source architecture and approved pressure/switch/sensor test. Do not open a pressurized pneumatic circuit or bypass interlocks.",
 secondResult:"Source signal correct but receiver comparison disagrees",secondTitle:"Compare source message and receiving input",second:"Verify source status, receiver parameter and update timing. Check correct bus and configuration rather than assuming a failed switch.",
 repair:"Correct only the proven brake source, signal path or receiving-side defect using applicable procedures.",
 retestTitle:"Repeat brake-source comparison",retest:"Recheck approved stationary application/release and source/receiver agreement, including relevant safety interlocks.",
 verify:"Confirm brake operation and fresh scan; keep unresolved braking faults out of service."
});
const shutdown=candidate("electrical","ecu_shutdown_event","network_message","ECU shutdown","controller shutdown and wake-up",{
 confirmTitle:"Confirm critical MSW or improper shutdown event",confirm:"Confirm MID144 PSID230 FMI9 definition for actual VECU/software. Review scan timestamps, key state, battery isolation history and other controller reset events. Do not infer a CAN failure or corrupt software from FMI9 alone.",
 checkTitle:"Compare shutdown event, ECU supply and communication",check:"Use approved scan/event logging and voltage checks during normal key transitions. Compare source and receiver availability and documented VECU power/return. Do not intentionally interrupt power during programming or shutdown.",
 firstResult:"Power interruption or reset confirmed",firstTitle:"Isolate VECU power or shutdown supply",first:"Check documented constant/switched feeds, return and disconnect timing under applicable load. Confirm shutdown requirements and related battery events.",firstVisual:"ecu_module_voltage",
 secondResult:"Stable supply but repeated software or message event",secondTitle:"Review software and source-message evidence",second:"Confirm current software/calibration and service information. Diagnose actual source/receiver message boundary and related faults. Only authorized programming procedures; do not flash a module based solely on code.",
 repair:"Correct the proven supply, timing, wiring or separately confirmed software/configuration issue.",
 retestTitle:"Repeat approved shutdown and wake-up checks",retest:"Perform normal prescribed key-off and wake-up sequence. Confirm retained supply, communication and event status; record fresh scan.",
 verify:"Verify no repeat event or unresolved loss of vehicle functions."
});
function fuelProfile(rail){
 return candidate("fuel_supply",rail?"rail_pressure":"low_side_pressure","fuel_pressure_boundary","fuel-pressure",rail?"rail pressure":"fuel supply pressure",{
 confirmTitle:rail?"Confirm rail-pressure fault and common-rail architecture":"Inspect the fuel supply",
 confirmVisual:rail?"fuel_pressure_boundary":"fuel_supply_inspection",
 initialFindings:rail?undefined:{"Filter, contamination or supply-line concern found":"fuel_first","No visible supply issues found":"fuel_compare","Unable to inspect; scan data available":"fuel_compare","Unsafe to inspect":stop("Secure the vehicle and correct unsafe conditions before testing.")},
 confirm:rail?"Confirm common-rail architecture before high-pressure testing. Review applicable active priority faults. Never loosen pressurized fuel lines.":"With engine off and vehicle secured, check fuel level, filter service history, accessible supply lines for leaks or damage, and visible contamination. Review attached active fuel faults. Never loosen pressurized fuel lines.",
 checkTitle:rail?"Compare requested and actual rail pressure":"Measure approved low-side fuel supply pressure",
 check:rail?"For confirmed common rail, use approved scan data to compare requested and actual rail pressure under specified conditions. Confirm low-side supply meets the applicable procedure before high-pressure isolation. Record operating state and actual values.":"Use the OEM-designated low-pressure port or approved scan parameter and specified test conditions. Record units, actual pressure and applicable limit. Compare independent measurement to scan value when prescribed.",
 firstResult:rail?"Rail pressure low and low-side supply abnormal":"Actual low-side pressure outside specification",
 firstTitle:"Isolate low-pressure delivery",first:"Use the engine-specific sequence for fuel quality, supply restriction, air ingress, filter/seal integrity and supply-pump delivery. Do not assume the filter or pump has failed. Use approved test ports only.",
 secondResult:rail?"Low-side supply passes but rail pressure or feedback abnormal":"Mechanical supply pressure normal but indicated value abnormal",
 secondTitle:rail?"Isolate rail pressure control or feedback":"Isolate low-side pressure feedback",
 second:rail?"Follow current common-rail pinpoint procedure for control, leakage and pressure feedback using approved equipment. Never open high-pressure lines. Confirm architecture before any test.":"Compare approved physical reading and sensor data. Verify documented sensor supply/return and feedback architecture before isolating a circuit or sensor defect.",
 repair:"Repair only the confirmed delivery, control or feedback defect; follow prescribed fuel-system cleanliness, priming and leak checks.",
 retestTitle:"Repeat original pressure test",retest:"Repeat the failed pressure/feedback measurement under equivalent safe conditions. Record before/after values and related active codes.",
 verify:"Confirm original fault and symptom resolved under applicable conditions. A cleared code or one passing measurement is not proof of repair."
 });
}
addProfile(["P256000"],coolant,"coolant","Coolant level low");
addProfile(["P050700"],idle,"idle","Idle speed higher than expected");
addProfile(["PSID40FMI7"],inputProfile("steering wheel button","LCM"),"input","Steering wheel button response");
addProfile(["U104407","PPID1592FMI12"],inputProfile("cruise control panel","VECU / MID144 where applicable"),"input","Cruise control panel response");
addProfile(["SID244FMI12"],inputProfile("cruise enable switch","VECU / MID144"),"input","Cruise enable switch");
addProfile(["PSID33FMI12"],inputProfile("high/low beam switch","LCM / MID216"),"input","High/low beam command");
addProfile(["PSID104"],loadProfile("washer pump","open","LCM"),"load","Washer pump low current / open");
addProfile(["PSID10"],loadProfile("left brake lamp","overcurrent","LCM"),"load","Left brake lamp excessive current");
addProfile(["PSID4FMI3"],loadProfile("right low beam","high_voltage","LCM"),"load","Right low-beam unexpected voltage");
addProfile(["PSID14FMI3"],loadProfile("right-front turn signal","high_voltage","LCM"),"load","Right-front turn signal unexpected voltage");
addProfile(["P100D62"],brakeSource,"brakeSource","Brake source signal correlation");
addProfile(["PSID230FMI9"],shutdown,"shutdown","Critical MSW / improper shutdown");
addProfile(["P008A00"],fuelProfile(false),"fuel","Low-pressure fuel supply");
addProfile(["P008700"],fuelProfile(true),"fuel","Rail/system fuel pressure low");

const egr=candidate("egr","egr_insufficient_flow","egr_flow","EGR flow","EGR system operation",{
 confirmTitle:"Confirm EGR flow fault and applicable test",confirm:"Confirm engine, emissions, VGT or turbo-compound architecture and current EMS software. Save related EGR, turbo and pressure/temperature sensor faults and event data. Use the current PTT EGR analysis procedure for the exact build. The June 2023 US21+OBD2020 article identifies operation 2939-08-03-03 for applicable updated software; do not assume it applies to every engine.",
 checkTitle:"Compare EGR command, valve response and flow evidence",check:"With safe ventilation and vehicle secured, perform the authorized EGR system analysis. Record commanded and actual valve position, EGR differential pressure, EGR temperature and applicable turbo response. Use the specified operating conditions. Distinguish valve movement, actual flow and measurement plausibility.",
 firstResult:"Valve response or physical EGR flow abnormal",firstTitle:"Isolate EGR valve response or restricted flow",first:"Use the applicable flow-test evidence to distinguish valve movement from a restriction in the cooler or flow passages. Inspect only with the engine safely shut down and cooled as required. Check venturi and sensing passages where applicable. Do not replace a cooler or valve from P0401 alone.",
 secondResult:"Valve and physical flow response normal; feedback implausible",secondTitle:"Check EGR differential pressure and temperature feedback",second:"Inspect applicable sensing tubes and ports for obstruction, moisture or damage. Compare readings with the authorized reference test; confirm sensor technology and circuit integrity before replacing a sensor. Check current software/service information for false-code concerns.",
 repair:"Correct the proven valve, flow restriction, sensing-path, circuit or separately confirmed calibration issue using current OEM service information. Do not disable or bypass EGR.",
 retestTitle:"Repeat EGR system analysis",retest:"Repeat the applicable original test and operating conditions. Compare before/after valve response and flow evidence; capture a fresh scan.",
 verify:"Verify EGR monitor completion and the original complaint under approved conditions. Keep unresolved faults open.",
 sourceTitle:"Mack/Volvo EGR system analysis references",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2023/MC-10238758-0001.pdf",sourceReference:"June 2023 EMS improvement list; K52535491 (2019) describes earlier VGT-specific flow/valve/feedback diagnosis.",applicability:"Confirm actual engine and software. Historical K52535491 applies to specified US10–US17 VGT MP7/MP8 and Volvo 11L/13L configurations; Mack FSB 293-027 has narrow 2010–2013 build scope. Do not reuse historical numerical limits universally."
});
addProfile(["P040100","P0401"],egr,"egr","EGR flow insufficient");
const egt1=candidate("aftertreatment","egt1_plausibility","egt1_plausibility","EGT plausibility","EGT sensor 1 operation",{
 confirmTitle:"Confirm EGT sensor 1 and fault applicability",
 confirm:"Record P2080-64 status, reporting controller, emissions and related EGT codes. Confirm bank 1 sensor 1 from the installed exhaust layout. Check current OEM software and service information, including K10136130 only on applicable US14+OBD13/OBD15 builds. Secure the truck; do not force regeneration.",
 checkTitle:"Review software and compare EGT temperature plausibility",
 check:"Review applicable software updates and PTT detailed Confirmed DTC status. If current OEM direction permits physical diagnosis, compare all applicable EGT and ambient readings under the prescribed cold-soak reference condition. Record actual readings, units and limits. Do not assume equal readings while the exhaust is hot.",
 firstResult:"Applicable software or soak-time issue identified",
 firstTitle:"Confirm and correct applicable software issue",
 first:"Use current OEM service information to verify the calibration and prescribed update for the exact chassis. Have authorized personnel perform any required programming. If applicable K10136130 directs no repair for a non-confirmed code with current software, preserve scan evidence and follow the actual complaint. Do not replace parts for a software-related code.",
 secondResult:"Confirmed fault or abnormal EGT response requires physical testing",
 secondTitle:"Isolate sensor location, exhaust leakage or signal error",
 second:"Allow exhaust to cool. Verify sensor 1 is in the documented position and its connector is correctly routed. Inspect exhaust integrity, relevant charge-air leakage where specified, terminals and heat/chafe damage. Use the OEM temperature-reference and sensor/circuit test for the installed technology. Never ohm-test an energized circuit. Prove the actual defect before replacement.",
 repair:"Record and correct only the confirmed calibration, sensor placement, leakage, harness or EGT sensor defect using the applicable procedure. A code by itself is not proof of a failed sensor.",
 retestTitle:"Repeat EGT plausibility check after correction",
 retest:"Repeat the original approved cold-soak or other OEM temperature plausibility test under comparable conditions. Record fresh EGT and ambient values, fault status and relevant software evidence. Do not force a regeneration to clear a plausibility fault.",
 verify:"Confirm the original monitor conditions and fresh fault status, including Confirmed DTC where applicable. Verify regeneration or dosing readiness only with the applicable safe OEM procedure. Keep an incomplete monitor or returning fault open.",
 sourceTitle:"Mack GDC21-011 · EGT plausibility (December 2021)",
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10206166-0001.pdf",
 sourceReference:"GDC17-016 identifies P2080-64 as signal plausibility. K10136130 (https://static.nhtsa.gov/odi/tsbs/2018/MC-10143853-9999.pdf) documents a scoped soak-time software condition.",
 applicability:"GDC21-011 US13–US21 emissions. K10136130 only specified US14+OBD13 and OBD15 chassis. Confirm current VIN-specific direction; no historical numerical thresholds are assumed."
});
addProfile(["P208064"],egt1,"egt","EGT bank 1 sensor 1 plausibility");
const regulator=candidate("fuel_supply","regulator_learning","fuel_pressure_boundary","fuel-control","fuel pressure control",{
 confirmTitle:"Confirm common-rail regulator learning fault",
 confirm:"Save the EMS scan and event data. Identify common-rail MP7/MP8, VIN/build, emissions and current PTT. Check P0087-00 and P016F-00; if present with P228F-00, verify K01029637 applicability. A high learned correction does not mean actual rail pressure is high. Never open pressurized lines.",
 checkTitle:"Compare fuel supply and rail-pressure evidence",
 check:"Use the current OEM fuel-system procedure. Check low-side supply at the approved test point under fault conditions; record requested and actual rail pressure, and available regulator learning/control parameters. For an applicable K01029637 code combination inspect the vent filter, connections and secondary filter seal, documenting required evidence. Never infer a regulator failure from the learning code alone.",
 firstResult:"Low-side delivery or applicable filter/vent defect established",firstTitle:"Isolate the fuel supply defect",first:"Use the applicable low-side pinpoint sequence to establish the restriction, air ingress, filter seal or delivery defect. Document the applicable K01029637 inspections and eService evidence when directed. A visual inspection alone is not a pressure test.",
 secondResult:"Low-side supply meets criteria; regulator learning or rail feedback abnormal",secondTitle:"Isolate rail control or feedback",second:"Follow current common-rail PTT guided diagnosis for regulator learning, pressure generation, leakage and feedback. Use approved scan data and equipment; never loosen pressurized lines. Prove the defect before repair.",
 repair:"Correct only the supported fuel delivery, control or feedback defect with the approved procedure and cleanliness precautions.",
 retestTitle:"Repeat fuel pressure and learning checks",retest:"Repeat the failed tests under comparable approved conditions. Record low-side, commanded and actual rail pressure and applicable learning status.",
 verify:"Confirm original symptom, monitor conditions and fresh scan. Keep incomplete learning or returning faults open.",
 sourceTitle:"K40914241 / K01029637 · Mack common-rail fuel system",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2019/MC-10170139-9999.pdf",sourceReference:"K01029637: https://static.nhtsa.gov/odi/tsbs/2018/MC-10152942-9999.pdf",applicability:"Historical listed 2018–2020 MP7/MP8 common-rail configurations; confirm current VIN-specific instructions."
});
const soot=candidate("aftertreatment","dpf_soot","dpf_soot_compare","DPF soot cause","DPF soot monitor",{
 confirmTitle:"Check DPF soot status and regeneration restrictions",
 confirm:"Secure truck in an approved area. Save EMS/ACM scan, soot estimate, pressure/temperature faults, regeneration history and inhibit status. Confirm emissions, VGT or turbo-compound architecture and applicable software. Do not force regeneration or operate beyond OEM soot-load restrictions.",
 checkTitle:"Compare soot estimate with DPF pressure evidence",
 check:"Use the current OEM DPF assessment at the specified safe conditions. Record soot estimate, differential pressure, exhaust flow/engine state, temperature, regeneration history and inhibit reason. Validate pressure feedback and sensing passages before interpreting restriction. Use current soot service limits, not generic thresholds.",
 firstResult:"Valid pressure/soot evidence indicates restriction or excessive soot",firstTitle:"Find the cause of excessive soot or failed regeneration",first:"Review failed regeneration reasons, air-management faults, exhaust leakage and applicable software. Follow current OEM soot-load service direction; approved off-vehicle service may be required. Do not command regeneration until the OEM procedure explicitly permits it.",
 secondResult:"Pressure feedback, soot estimate or event evidence inconsistent",secondTitle:"Validate DPF pressure and soot-monitor inputs",second:"Verify pressure sensor reference, sensing passages and temperature data using the approved safe checks. Review the applicable software, including historical intake-throttle icing concerns in CBR-126 only for matching configurations. Do not condemn the PM sensor or DPF from this code alone.",
 repair:"Correct only the supported cause and follow the OEM soot-load service procedure; never bypass emissions controls or reset soot estimates without authorized completed service.",
 retestTitle:"Repeat the applicable DPF assessment",retest:"Record fresh pressure, soot estimate, inhibit and fault status after authorized correction under comparable approved conditions.",
 verify:"Confirm soot monitor and original complaint resolved under approved conditions. Do not return an unsafe truck to service; keep incomplete monitors open.",
 sourceTitle:"Mack/Volvo CBR-126 v5 · EMS software",sourceUrl:"https://static.oemdtc.com/NHTSA-PDFs/MC-11029445-0001.pdf",sourceReference:"Mack FSB 284-064 identifies P24A4 as excessive DPF soot: https://static.nhtsa.gov/odi/tsbs/2018/MC-10142682-9999.pdf",applicability:"CBR-126 historical MY2018–2019 US17+OBD2016/18 scope. FSB 284-064 specified OBD2015 builds. Verify current vehicle-specific direction."
});
addProfile(["P228F00"],regulator,"regulator","Fuel regulator learning limit high");
addProfile(["P24A400"],soot,"soot","DPF soot accumulation too high");
nextProfiles.P228F00.category="Engine · fuel pressure control";
nextProfiles.P24A400.category="Aftertreatment · DPF soot";
nextProfiles.P228F00.routingVersion=9;
nextProfiles.P24A400.routingVersion=9;
const pmTip=candidate("aftertreatment","pm_tip","pm_sensor_tip","PM sensor","PM sensor monitor",{
 confirmTitle:"Check PM sensor code and applicable software",
 confirm:"Save P1031-00 and related P24DA, supply, communication and DPF faults, including the Confirmed flag. Identify emissions and SCR layout. For vertical SCR common-rail US17+OBD16/18, review KC-274 before sensor replacement. Cool exhaust before handling.",
 checkTitle:"Review software status and PM sensor evidence",
 check:"For the applicable KC-274 configuration, check current applicability of PI0883 first; if not applicable, review FSB 284-067. Record EMS/ACM calibration, active and confirmed status, related faults and sensor readiness. If software is current or outside that scope, use the current PM sensor troubleshooting procedure. Resolve relevant supply or communication faults separately.",
 firstResult:"Applicable software correction required",firstTitle:"Complete the authorized software direction",
 first:"Have qualified personnel perform only current applicable OEM programming with approved equipment and stable power. Save programming evidence and fresh scan. Continue separate diagnosis if other issues remain.",
 secondResult:"Software direction resolved; PM fault or related evidence requires testing",secondTitle:"Inspect PM sensor installation and supporting circuits",
 second:"With exhaust cool, inspect mounting/orientation and connector/harness condition. For repeated failures, review applicable water-ingress service direction. Use documented smart-sensor supply and communication tests for related faults. Do not probe internal sensing elements or cut the harness. Apply the current OEM active/confirmed replacement direction only after software and applicability checks.",
 repair:"Complete only supported software, installation, wiring or OEM-directed sensor repair. Handle the fragile sensor carefully; use correct orientation and approved procedure. Do not lubricate tip or threads.",
 retestTitle:"Repeat the PM sensor evaluation",retest:"Capture a fresh scan and verify sensor readiness, original monitor and related codes according to the applicable procedure. A cleared scan or incomplete monitor is not a pass.",
 verify:"Confirm original complaint and PM monitor result. Investigate separate derate or related faults independently; keep uncompleted monitoring open.",
 sourceTitle:"Mack KC-274 and PM sensor troubleshooting guide",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10188130-0001.pdf",sourceReference:"KC-274 / K00527512; PM guide February 2022 https://static.nhtsa.gov/odi/tsbs/2022/MC-10208579-0001.pdf",applicability:"KC-274 vertical SCR US17+OBD16/18 common rail; general PM guide US14+OBD16 and newer. Verify current build and service direction."
});
const injectorOffset=candidate("fuel_supply","injector_offset","injector_balance","cylinder contribution","cold-start injector learning",{
 confirmTitle:"Check cylinder 5 cold-start learning conditions",
 confirm:"Save P1026-00 event data and related codes. Confirm exact engine, calibration, cylinder numbering and applicable PTT monitor. Record soak duration, temperature, engine speed and PTO/load state. Historical Group 28 requires a prior engine-off period and stable stationary operation; do not apply its numerical conditions universally.",
 checkTitle:"Compare cylinder 5 contribution and learning data",
 check:"Use approved cold-start monitor and cylinder contribution test. Record cylinder 5 learning offset, comparison cylinder data, engine speed, temperature, PTO/load state and related codes. Check prerequisites and fuel supply evidence. Offset alone does not establish injector failure.",
 firstResult:"Monitor conditions or shared fuel/load evidence abnormal",firstTitle:"Isolate shared delivery or operating condition",
 first:"Check applicable fuel quality, delivery and load evidence; resolve relevant prerequisite faults with their own procedures. Verify stable conditions before repeating the learning assessment. Never loosen a pressurized fuel line.",
 secondResult:"Conditions valid; cylinder 5 contribution remains abnormal",secondTitle:"Isolate cylinder 5 contribution fault",
 second:"Use applicable PTT contribution, electrical and mechanical pinpoint tests to distinguish injector, wiring and cylinder mechanical condition. Use documented test points and approved equipment. Do not energize or resistance-test an unknown injector circuit or infer replacement from offset alone.",
 repair:"Correct only the supported fuel/load, electrical, injector or mechanical defect using current OEM procedure. Perform required coding or calibration only as authorized.",
 retestTitle:"Repeat the cold-start contribution test",retest:"Recreate applicable monitor conditions after required soak. Record fresh cylinder 5 offset, comparison data and monitor status. Do not mark verified before the monitor completes.",
 verify:"Confirm original symptom and cold-start monitor completion; save fresh scan. Returning fault or incomplete monitor remains open.",
 sourceTitle:"Group 28 Troubleshooting (2022)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10217012-0001.pdf",sourceReference:"Printed pp. 189–190; exact P102600 monitor definition. Secondary Mack MP8 list corroborates code; no universal numerical limits copied.",applicability:"Confirm exact engine and calibration in current OEM information."
});
addProfile(["P103100"],pmTip,"pmTip","PM sensor clogged tip");
addProfile(["P102600"],injectorOffset,"injectorOffset","Cylinder 5 cold-start injector learning");
nextProfiles.P103100.category="Aftertreatment · PM sensor";
nextProfiles.P102600.category="Engine · cylinder contribution";
nextProfiles.P103100.routingVersion=10;
nextProfiles.P102600.routingVersion=10;
const mapHigh=candidate("air_boost","map_signal_high","map_pressure_test","MAP circuit","MAP/barometric pressure feedback",{
 confirmTitle:"Identify the MAP/barometric pressure sensor circuit",
 confirm:"Save exact EMS scan, pressure and reference-voltage faults. With engine stopped, identify the actual pressure sensor, reference circuit, return and signal architecture from current service information. Secure the vehicle and avoid hot or moving parts.",
 checkTitle:"Compare engine-off pressure and sensor circuit readings",
 check:"At the approved key-on engine-off condition, compare MAP with the applicable barometric reference using the same absolute pressure units. For a documented powered analog sensor, measure supply and signal to documented sensor return with approved breakout equipment. Record actual values and applicable limits. A high signal is not proof of excessive boost.",
 firstResult:"Supply, return or shared reference abnormal",firstTitle:"Isolate sensor supply or return",
 first:"Check related reference faults and approved loaded supply/return measurements. Isolate the affected branch using the actual wiring diagram. Never jumper the reference to battery or ground.",
 secondResult:"Supply and return meet criteria; signal or pressure data abnormal",secondTitle:"Separate sensor signal fault from pressure feedback",
 second:"Compare signal at the sensor and controller using the documented procedure; isolate wiring only in the prescribed de-energized state. Inspect connector, sensing port and signal path; compare an approved known pressure reference when specified. Prove sensor or wiring fault before repair.",
 repair:"Repair only the proven reference, return, signal, connector or sensor defect with approved service procedure.",
 retestTitle:"Repeat engine-off pressure and electrical comparison",
 retest:"Repeat the original measurement at comparable conditions. Record MAP, barometric reference, supply, return and signal evidence. Verify the original fault condition under safe applicable operation.",
 verify:"Confirm valid pressure readings and completed monitor, original complaint and fresh scan. Do not close if the code returns or monitor is incomplete.",
 sourceTitle:"Group 28 Troubleshooting (2022)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf",sourceReference:"Printed page 151, exact P010800 circuit-high definition; no universal terminal or voltage copied.",applicability:"Confirm exact Mack engine and calibration; secondary Mack MP8 code list corroborates definition."
});
const ectLow=candidate("cooling","ect_signal_low","ect_reference_test","coolant temperature circuit","coolant temperature feedback",{
 confirmTitle:"Identify coolant temperature sensor and safe test conditions",
 confirm:"Save EMS scan, event temperature and related supply or temperature codes. Confirm actual sensor technology, diagram and current procedure. Let engine cool before handling; never open a hot pressurized cooling system. A circuit-low code is not a low coolant-temperature diagnosis.",
 checkTitle:"Compare cold-soak temperature and electrical evidence",
 check:"Use approved cold-soak reference conditions. Compare indicated coolant temperature with ambient and other applicable temperature channels. Check signal and documented return using the specified key state and approved test points. For a documented passive sensor only, use the isolated resistance/temperature chart if the procedure requires it. Never resistance-test an energized circuit.",
 firstResult:"Return, wiring or shared circuit evidence abnormal",firstTitle:"Isolate the coolant sensor circuit",
 first:"Use the documented circuit and safe isolation sequence to distinguish short to return, connector damage, shared return or input fault. Do not bridge sensor terminals or apply external power.",
 secondResult:"Circuit supply/return conditions valid; temperature or sensor response implausible",secondTitle:"Compare sensor response against known temperature",
 second:"Use the applicable reference-temperature and sensor test. For passive technology, measure resistance only after verified safe isolation; for powered sensors use its documented signal method. Prove the sensor or wiring defect before replacement.",
 repair:"Correct only the confirmed circuit, connector or sensor defect. Follow approved coolant handling, filling and leak checks if the system is opened.",
 retestTitle:"Repeat coolant temperature and circuit check",
 retest:"Repeat original reference comparison and applicable electrical test. Record actual readings and monitor status; do not infer a pass from clearing the fault.",
 verify:"Verify normal temperature feedback, original concern and fresh scan after applicable monitor completion. Do not return an overheating vehicle to service.",
 sourceTitle:"Group 28 Troubleshooting (2022)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf",sourceReference:"Printed page 40, exact P011700 circuit-low definition; no universal terminal or voltage copied.",applicability:"Confirm exact Mack engine and calibration; secondary Mack MP8 code list corroborates definition."
});
addProfile(["P010800"],mapHigh,"mapHigh","MAP/barometric pressure circuit high");
addProfile(["P011700"],ectLow,"ectLow","Coolant temperature sensor circuit low");
nextProfiles.P010800.category="Engine · MAP pressure feedback";
nextProfiles.P011700.category="Engine · coolant temperature circuit";
nextProfiles.P010800.routingVersion=11;
nextProfiles.P011700.routingVersion=11;
const scrEfficiency=candidate("aftertreatment","scr_efficiency","scr_efficiency_compare","SCR system","SCR conversion efficiency",{
 confirmTitle:"Check SCR monitor status and related faults",
 confirm:"Save the full scan, event conditions and active/confirmed status. Identify EATS layout, emissions and build date. Check applicable current recall/campaign direction and one-box crystallization bulletin before proceeding. Address relevant upstream EGR, fuel/AHI, turbo, DPF and temperature faults, DEF dosing and NOx concerns first. Secure vehicle; no forced regeneration or emissions bypass.",
 checkTitle:"Compare SCR conversion and DEF delivery evidence",
 check:"Confirm current OEM bulletin and campaign direction. Evaluate DEF quality and approved dosing quantity (PTT 2589-08-03-05 subsections 1–3 where applicable), including deposit inspection after safe isolation. Evaluate NOx sensor condition, readiness and related faults before the applicable emissions/turbo-specific SCR assessment. Record inlet/outlet NOx, temperature, DEF evidence and OEM test verdict. Transient ppm values alone do not establish catalyst efficiency.",
 firstResult:"DEF quality, delivery or deposit evidence abnormal",firstTitle:"Isolate DEF delivery or crystallization",
 first:"Use the applicable DEF sample and dosing quantity test; inspect for leakage or deposits after safe cooldown and isolation. For substantial deposits in a confirmed one-box build from November 2018 through December 2020, check current applicability of M-258-041A. Do not apply its repair to other configurations. Do not force regeneration without current authorization.",
 secondResult:"DEF supply meets criteria; NOx or conversion evidence abnormal",secondTitle:"Validate NOx data and SCR monitor inputs",
 second:"Confirm inlet/outlet sensor identity, readiness and applicable plausibility tests, temperature and exhaust integrity. Use the current SCR efficiency test after prerequisite faults are corrected. Only consider catalyst service when the applicable OEM assessment establishes a catalyst defect; do not replace NOx sensors or catalyst solely from this code.",
 repair:"Correct the supported fluid, delivery, leakage, sensor, calibration or catalyst defect using current authorized instructions. Retain the evidence that established the cause.",
 retestTitle:"Repeat the original SCR assessment",
 retest:"Repeat the approved assessment under comparable required conditions; save fresh NOx, temperature, dosing evidence, monitor status and scan. A cleared DTC or incomplete monitor is not verification.",
 verify:"Confirm original complaint and applicable SCR monitor completed. Keep unresolved derate, returning faults or incomplete tests open.",
 sourceTitle:"Mack GDC18-061 and KC-740 / M-258-041A",
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10215321-0001.pdf",
 sourceReference:"GDC18-061 exact P20EE-00: https://static.nhtsa.gov/odi/tsbs/2020/MC-10173164-0001.pdf. M-258-041A: one-box SCR, specified build dates and substantial crystallization.",
 applicability:"GDC18-061 US17–US20; KC-740 US17+OBD2019 and newer. M-258-041A specific November 2018–December 2020 one-box build scope. Confirm VIN and current OEM direction. No SPN/FMI equivalence inferred."
});
addProfile(["P20EE00"],scrEfficiency,"scrEfficiency","SCR NOx conversion efficiency below threshold");
nextProfiles.P20EE00.category="Aftertreatment · SCR efficiency";
nextProfiles.P20EE00.routingVersion=12;

const ahiFuel={
 system:"aftertreatment",subsystem:"ahi_fuel_supply",visual:"ahi_fuel_boundary",repairLabel:"AHI fuel delivery",verifyLabel:"AHI fuel supply operation",
 confirmTitle:"Confirm P20DC00 and AHI fuel architecture",confirm:"Save current EMS scan and event data. Confirm active or OEM Confirmed P20DC00, installed AHI module, current PTT procedure and related fuel codes. If only historical, preserve the event and use symptom diagnosis. Secure truck, cool exhaust, follow fuel isolation; no unapproved regeneration.",
 checkTitle:"Check fuel supply before the AHI module",check:"Use approved low-pressure fuel delivery tests at documented points. Record supply readings, filter service/condition and tank fuel contamination. The public AHI guide calls for approved filters and checking tank fuel for debris. Review P008A00, P008700 and P016F00 as applicable; do not infer they are currently active. Compare AHI fuel command and response only under the authorized test conditions.",
 firstResult:"Upstream fuel delivery or contamination abnormal",firstTitle:"Isolate upstream fuel supply",first:"Follow the applicable supply procedure for tank fuel quality, filter restriction/seals, air ingress and delivery. Correct the upstream cause before retesting AHI. Do not loosen pressurized fuel lines.",
 secondResult:"Fuel supply acceptable; AHI command or response abnormal",secondTitle:"Isolate AHI fuel control",second:"Use the exact PTT AHI functional test and approved test points. Compare command and pressure/delivery response; distinguish hydraulic restriction, control feedback and the documented electrical boundary if indicated. Check applicable connector and harness only after identifying the circuit. Do not substitute DEF tests or assume a stuck valve is a failed module.",
 repair:"Correct only the proven fuel supply, contamination, AHI or documented circuit defect. Follow authorized cleaning, priming and leak checks. Before any applicable AHI module replacement, evaluate upstream fuel and air contamination.",
 retestTitle:"Repeat approved AHI fuel supply and response test",retest:"Repeat the failed test under comparable authorized conditions; save before/after supply and AHI response, fresh EMS status and any remaining related codes. Do not force regeneration without the applicable procedure.",
 verify:"Confirm the original AHI fault and complaint resolved under the applicable monitor conditions; an incomplete monitor or cleared code is not proof.",
 sourceTitle:"Mack/Volvo AHI Troubleshooting Guide (December 2021)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10206242-0001.pdf",sourceReference:"Pages 1–3: P20DC00 directs fuel supply and AHI module evaluation.",applicability:"US10+OBD13 and newer in historical guide; verify exact build and current PTT."
};
addProfile(["P20DC00"],ahiFuel,"ahiFuel","Aftertreatment hydrocarbon injector fuel supply");
nextProfiles.P20DC00.category="Aftertreatment · AHI fuel supply";
const transHigh={
 system:"electrical",subsystem:"transmission_circuit_high",visual:"trans_circuit_boundary",repairLabel:"transmission circuit",verifyLabel:"identified transmission circuit operation",
 confirmTitle:"Identify SPN 5891 on transmission source address 3",confirm:"The supplied report identifies FMI 3 only, not the component. Secure vehicle in neutral with wheels chocked. Obtain current transmission manufacturer, model, software and exact SPN 5891 component definition, circuit diagram and authorized pinpoint test. If unavailable, stop this fault path and use safe independent symptom diagnosis. Do not assume mDRIVE or a sensor.",
 checkTitle:"Compare identified circuit command and electrical response",check:"Only after confirming the actual circuit and its approved limits, record test points, reference/return or supply as applicable, and the measured response. Inspect terminal fit, moisture and chafe in the documented harness. Do not jumper unknown circuits, measure resistance live, or bypass transmission interlocks.",
 firstResult:"Documented harness or connector test abnormal",firstTitle:"Isolate high-voltage harness boundary",first:"Using the identified transmission diagram and authorized isolation procedure, distinguish short to supply, open return or connector fault as applicable. De-energize before resistance tests; never assume a universal voltage or terminal.",
 secondResult:"Harness tests pass; identified component or controller response abnormal",secondTitle:"Test identified component or controller boundary",second:"Follow the exact component technology test. Verify controller feeds, return and enable where required; distinguish component feedback from controller output. Do not apply passive-coil tests to smart electronics.",
 repair:"Correct the independently proven circuit defect using approved terminal and transmission service procedures. Complete any required setup or calibration.",
 retestTitle:"Repeat the identified circuit test",retest:"Repeat the same failed test with approved operating conditions and limits. Record before/after values, fresh SA 3 fault status and applicable stationary transmission checks.",
 verify:"Verify original conditions and safe transmission operation; no road test until safe and authorized.",
 sourceTitle:"Technician-supplied Mack GR PTT report, 2026-11-30",sourceReference:"SA 3 SPN 5891 FMI 3; exact component definition not independently established.",applicability:"Report-specific candidate only; require exact transmission definition and procedure before proceeding."
};
addProfile(["SPN5891FMI3"],transHigh,"transHigh","Transmission voltage high · identify exact circuit");
nextProfiles.SPN5891FMI3.category="Transmission · circuit identification";
addProfile(["PSID200FMI9"],{...network,confirmTitle:"Identify reporting MID140 or MID144 and EMS MID128 message path",confirm:"Save current full scan. Identify whether MID140 or MID144 reports PSID 200 FMI 9; confirm MID128 is the EMS source on this build. Identify exact message and actual bus/gateway before testing; MID alone does not prove J1939. Review power/reset faults and event timestamps.",sourceTitle:"Technician-supplied Mack GR PTT report, 2026-11-30",sourceReference:"MID144 PSID200 FMI9, data link MID128; exact bus and calibration require confirmation.",applicability:"Report-specific candidate; verify current vehicle topology and OEM procedure."},"network","Reporting controller to EMS data-link update");

const chuSource={sourceTitle:"Technician-supplied Mack CHU PTT report, 2026-12-01",sourceReference:"Historical inactive fault; exact procedure and configuration require OEM confirmation.",applicability:"2016 Mack CHU case evidence only; confirm installed configuration."};
for(const [code,source] of [["U114600","ECM on engine subnet"],["U010000","EMS"],["U02A200","reductant quality module"]]){
 addProfile([code],{...network,...chuSource,confirmTitle:"Review ACM and "+source+" availability",confirm:"Save full scan and compare event timestamps, current ACM status and "+source+" availability. Identify actual bus and gateway. If several sources disappeared together, inspect shared power/reset evidence first.",initialFindings:{"Source offline or resetting":"network_first","Source online or event historical":"network_compare","Unsafe to test":stop("Secure vehicle before testing.")}},"network","ACM communication with "+source);
}
addProfile(["U000188"],{...network,...chuSource,confirmTitle:"Inspect TGW backbone 2 communication status",confirm:"Save scan and identify affected controllers and actual backbone 2 topology. Check current bus-off status and related reset events; do not assume diagnostic connector represents this segment.",initialFindings:{"TGW or other source offline":"network_first","Controllers online or historical event":"network_compare","Unsafe to test":stop("Secure vehicle before testing.")}},"network","TGW backbone 2 bus off");
addProfile(["P113713"],{...loadProfile("oil thermostat solenoid","open","Engine controller"),...chuSource,visual:"oil_thermostat_reference",confirmTitle:"Inspect oil thermostat connector and harness",confirm:"Secure vehicle, switch off and allow engine to cool. Inspect connector and wiring for oil, loose terminals and damage. Reference circuit shown is from one documented 2016 vehicle; confirm applicability and test conditions before using terminal identifiers.",checkTitle:"Measure isolated solenoid resistance",check:"Disconnect solenoid with circuit de-energized and verify absence of voltage. Measure across component terminals 1 and 2 only if the reference configuration matches. Technician-supplied range: 6.5–11.5 ohms; confirm applicable test temperature and specification before judging. Record actual resistance.",firstResult:"Resistance outside confirmed range",firstTitle:"Confirm solenoid resistance defect",first:"Verify meter lead compensation, terminal contact, test temperature and applicable limit; repeat isolated measurement. Do not condemn the solenoid without confirming the result.",secondResult:"Resistance within confirmed range",secondTitle:"Check supply and control wiring",second:"For the confirmed reference circuit, check fuse F43 (15 A) and supply at solenoid terminal 1 under approved conditions. Isolate and de-energize before checking continuity from terminal 2 to engine controller EB:53. Check connector X11 terminal 21 on supply path. Do not jumper the driver or apply external power.",initialFindings:{"Connector or harness concern found":"load_second","No visible defect":"load_compare","Unsafe to inspect":stop("Allow engine to cool and secure vehicle.")},retest:"Repeat the original failed measurement under confirmed conditions and verify commanded operation. Record fresh fault status."},"load","Oil thermostat circuit open");
addProfile(["B100213"],{...network,...chuSource,confirmTitle:"Inspect TGW2 GPS antenna and cable",confirm:"Inspect accessible antenna and cable for damage or loose connections with ignition off. Confirm antenna type and approved coax test before disconnecting or measuring.",checkTitle:"Compare GPS reception and antenna fault status",check:"Use approved TGW diagnostics to compare reception and antenna circuit status under suitable sky visibility. Do not apply external voltage or generic resistance limits to active antennas.",firstResult:"Antenna or cable defect suspected",firstTitle:"Isolate antenna and cable",first:"Use approved antenna/coax checks for the installed type. Inspect connectors and routing; do not short antenna bias supply.",secondResult:"Antenna path passes but TGW reports fault",secondTitle:"Check TGW antenna input",second:"Verify TGW supplies and approved antenna input diagnostics before considering module repair.",initialFindings:{"Visible antenna or cable concern":"network_first","No visible concern or historical event":"network_compare","Unsafe to inspect":stop("Secure vehicle before testing.")}},"network","TGW2 GPS antenna open");
addProfile(["SPN1043FMI2"],{...network,...chuSource,confirmTitle:"Review ABS internal sensor supply and related faults",confirm:"Save ABS scan and inspect accessible ABS power and return connections. Identify controller and internal sensor supply definition; do not assume an external 5 V circuit.",checkTitle:"Compare ABS supply status and documented feeds",check:"Review controller internal supply status and related sensor faults. Verify documented external feeds and returns under approved conditions.",firstResult:"External feed or return abnormal",secondResult:"External supplies pass but internal supply fault recurs",secondTitle:"Check controller-specific internal supply procedure",second:"Use the ABS manufacturer pinpoint procedure to distinguish internal supply and any documented external load. Do not probe unidentified internal circuits.",initialFindings:{"Power or ground concern":"network_first","No visible concern or historical event":"network_compare","Unsafe to inspect":stop("Secure vehicle before testing.")}},"network","ABS internal sensor voltage supply");
addProfile(["PSID230FMI5"],{...shutdown,...chuSource,confirmTitle:"Inspect VECU supply and shutdown history",confirm:"Save MID144 PSID230 FMI5 event and review battery isolation, key-off timing and related resets. Inspect accessible documented feeds and returns. FMI5 is not FMI9; confirm exact controller procedure.",initialFindings:{"Supply interruption or connector concern":"shutdown_first","No visible concern or historical event":"shutdown_compare","Unsafe to inspect":stop("Secure vehicle before testing.")}},"shutdown","VECU critical MSW or improper shutdown FMI5");

const unverifiedLegacyCodes=new Set(["P226E00","P149600","P102A00","P020100","P026300","P004600","P204B00","P20AA00","P208000","SPN4364FMI18"]);
const profiles={
 P203F00:{system:"aftertreatment",subsystem:"def_level",steps:level,title:"DEF level low",sourceTitle:"Mack CBR 2107-22 (January 2026)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2026/MC-11028032-0001.pdf",sourceReference:"P203F00 is not a standalone sensor replacement trigger.",applicability:"2017–2024 Mack, US17+OBD16 to US22+OBD2023; excludes AN(4) and PR(4). Confirm current build and procedure."},
 P114500:{system:"aftertreatment",subsystem:"def_level",steps:level,title:"DEF level moderately low",sourceTitle:"Group 28 Troubleshooting — published reference",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf",sourceReference:"P114500 level-monitor definition, printed page 111. Do not borrow calibration limits or the P203F00 bulletin scope.",applicability:"Verify exact engine/calibration. This reference does not establish Mack VIN-specific applicability."},
 P056200:{system:"electrical",subsystem:"ecu_supply",steps:power,title:"ECU battery potential below range",sourceTitle:"Mack GDC21-001 (February 2021)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10190010-0001.pdf",sourceReference:"ACM power/ground and battery condition may explain related sensor communication faults.",applicability:"Historical US13–US20 scope and ACM-related pattern only. Confirm reporting controller; do not apply ACM-specific procedure to other ECUs."},
 P117900:{system:"electrical",subsystem:"pto_start_inhibit",steps:pto,title:"Starter inhibited — PTO active",sourceTitle:"Group 28 Troubleshooting — published reference",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf",sourceReference:"P117900 PTO-related starter deactivation, printed page 117.",applicability:"Confirm the actual chassis, PTO equipment, interlock logic and current service procedure."}
};
export function getMackFunctionalFaultGuidance(fault={},manufacturer=""){
 const code=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 if(!/\bmack\b/i.test(manufacturer)&&!(/\bvolvo\b/i.test(manufacturer)&&["P040100","P0401"].includes(code)))return null;
 if(unverifiedLegacyCodes.has(code)&&/\bmack\b/i.test(manufacturer))return {title:"Research "+code+" · exact Mack definition unverified",category:"Fault definition review",faultGuidance:true,routingVersion:10,caution:"Do not use the previous prototype description or component replacement advice. Continue independent symptom diagnosis if needed.",steps:[stage("legacy_definition","Capture the exact OEM definition","Save the scan, controller, engine and emissions. Obtain the exact current OEM code definition; enter the source and definition in notes. Use the original complaint workflow for safe independent diagnosis.","legacy_definition_review",{"Exact definition still unavailable":stop("Exact code definition is not verified. Return to the original case for symptom diagnosis; do not choose parts from the old prototype."),"OEM definition obtained; record for review":stop("Save the definition and source in notes. Return to the original case for the applicable diagnosis; this unverified plan cannot authorize a component repair.")})]};
 const p=profiles[code]||nextProfiles[code];
 if(!p||classifyFaultGuidanceSystem(fault,manufacturer).conflict)return null;
 return {...p,title:"Diagnose "+code+" · "+p.title,category:p.category||({def_level:"Aftertreatment · DEF level",ecu_supply:"Electrical · ECU supply",pto_start_inhibit:"Starting system · PTO inhibit"})[p.subsystem],faultGuidance:true,routingVersion:p.routingVersion||6,caution:"Confirm vehicle-specific service information and safe test conditions. Conceptual illustrations are not exact pinouts or specifications.",steps:p.steps.map(s=>({...s,choices:[...s.choices],transitions:{...s.transitions}}))};
}
export function functionalFaultRecommendation(record,steps,step,choice){
 const entries=record.entries||{},key=step.choices.find(x=>norm(x)===norm(choice)),route=key?step.transitions?.[key]:null;
 const hold=reason=>({stepId:step.id,state:"hold",reason,action:reason});
 if(!route||typeof route==="object")return hold(route?.hold||missing);
 const entry=id=>entries["functional_"+id]||{};
 const picked=(id,answer)=>norm(entry(id).choice)===norm(answer);
 const correctionIDs=steps.filter(s=>s.choices.includes("Defect confirmed and corrected")).map(s=>s.id.replace(/^functional_/,""));
 let corrected=correctionIDs.some(id=>picked(id,"Defect confirmed and corrected"));
 let normalCorrection=picked("level_fill","Normal low quantity corrected; no leak found")||picked("pto_release","PTO inactive and normal start restored")||steps.some(s=>picked(s.id.replace(/^functional_/,""),"Normal operating condition confirmed; no defect found"));
 let retest=step.id.includes("level_")?picked("level_retest","Level agrees and original warning condition resolved"):step.id.includes("ecu_")?picked("ecu_retest","Original voltage fault corrected; loaded tests pass"):step.id.includes("pto_")?picked("pto_retest","PTO status correct and normal start restored"):steps.some(s=>s.id.endsWith("_retest")&&picked(s.id.replace(/^functional_/,""),"Original condition meets applicable criteria"));
 // New focused plans must use results from the current diagnostic attempt.
 if(steps.some(s=>s.choices.includes("Original condition meets applicable criteria"))){
  const time=e=>Date.parse(e?.updatedAt||e?.recordedAt||"");
  const newest=list=>Math.max(-Infinity,...list.map(s=>time(entries[s.id])).filter(Number.isFinite));
  const lastInvestigation=newest(steps.filter(s=>/_(confirm|compare|first|second)$/.test(s.id)));
  const lastRepair=newest(steps.filter(s=>correctionIDs.includes(s.id.replace(/^functional_/,""))&&picked(s.id.replace(/^functional_/,""),"Defect confirmed and corrected")));
  const lastNormal=newest(steps.filter(s=>picked(s.id.replace(/^functional_/,""),"Normal operating condition confirmed; no defect found")));
  corrected=corrected&&Number.isFinite(lastRepair)&&lastRepair>=lastInvestigation;
  normalCorrection=normalCorrection&&Number.isFinite(lastNormal)&&lastNormal>=lastInvestigation;
  const lastRetest=newest(steps.filter(s=>s.id.endsWith("_retest")));
  retest=retest&&Number.isFinite(lastRetest)&&lastRetest>=Math.max(corrected?lastRepair:-Infinity,normalCorrection?lastNormal:-Infinity);
 }
 if(route==="review-repair"||route==="review-condition"){
  if(!retest||(route==="review-repair"?!corrected:!normalCorrection))return hold("Record the supported correction and successful repeat test before closing.");
  return {stepId:step.id,state:"review",verificationEligible:route==="review-repair",reason:route==="review-repair"?"Repair and retest documented.":"Normal operating condition restored; no component failure proven.",action:route==="review-repair"?"Record cause, repair and before/after evidence.":"Record the resolved condition without marking a component repair verified."};
 }
 if(route.endsWith("_verify")&&!corrected&&!normalCorrection)return hold("No correction has been recorded. Establish the cause or normal operating condition before verification.");
 const target=steps.find(s=>s.id==="functional_"+route);
 return target?{stepId:target.id,state:"next",reason:"Recorded observation directs the next focused test.",action:target.instruction}:hold("The next applicable test is unavailable.");
}
