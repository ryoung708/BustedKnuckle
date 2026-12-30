import oemCatalog from "../data/oem-fault-catalog.json" with {type:"json"};
import {currentScanFaults,recordedEvidenceTime} from "./fault-evidence-scope.js";
import {mackProcedureController} from "./oem-fault-guidance.js";
import {classifyFaultGuidanceSystem,MACK_COMMON_RAIL_REFERENCE,MACK_PRIMER_REFERENCE,MACK_AHI_REFERENCE,VOLVO_AHI_REFERENCE,ahiFunctionalCodes,ahiMake,ahiControllerScope,dpfFunctionalCodes,dpfControllerScope,DPF_ONE_BOX_REFERENCE,FUEL_CIRCUIT_CODES,FUEL_MECHANICAL_CODES,FUEL_SMALL_LEAK_REFERENCE,FUEL_CAM_REFERENCE,FUEL_SOFTWARE_REFERENCE,FUEL_LEAK_PREREQUISITE_REFERENCE,FUEL_FILTER_WARNING_REFERENCE,fuelReliefReference,fuelSystemControllerScope,COMMON_RAIL_PRESSURE_CODES,VOLVO_COMMON_RAIL_REFERENCE,VOLVO_FILTER_SEAL_REFERENCE} from "./fault-guidance-routing.js";
import {guMeasurementConflict,MACK_PRELIMINARY_REVIEW,volvoPressureRetestComplete} from "./mack-measurement-profiles.js";
const norm=x=>String(x||"").trim().toLowerCase();
const stage=(id,title,instruction,visualType,transitions,extra={})=>({id:"functional_"+id,title,instruction,visualType,choices:Object.keys(transitions),transitions,...extra});
const stop=reason=>({hold:reason});
const missing="Complete the applicable check and record its actual result.";
const verify=(id,title,instruction,visual,back)=>stage(id,title,instruction,visual,{"Original condition resolved; no component defect established":"review-condition","Repair and original test verified":"review-repair","Original fault remains or returns":back,"Verification incomplete":stop(missing)},{terminal:true});
const level=[
stage("level_confirm","Confirm DEF level fault","Save the exact reporting controller and code, actual warning and related tank-sensor faults. Identify the installed sensing design and current OEM level procedure. A low-level code alone does not establish a failed sensor.","def_level_compare",{"Definition and level-check procedure confirmed":"level_compare","Related sensor fault requires diagnosis first":stop("Open the related attached fault; confirm its applicable procedure before evaluating level."),"Definition or procedure not confirmed":stop(missing)}),
stage("level_compare","Compare actual DEF level with scan data","Park level and secure the vehicle. Confirm actual fluid quantity using the approved inspection method; compare the tank level with the scan reading under the same conditions. Check for frozen fluid, contamination, tank leakage or an unavailable signal before treating the comparison as valid. Record actual quantity and reported level with units.","def_level_compare",{"Actual level low and reported level agrees":"level_fill","Actual level adequate but reported level low or invalid":"level_feedback","Level and reported reading agree; warning not reproduced":stop("Preserve event data and review the applicable warning conditions."),"Comparison invalid or incomplete":stop(missing)}),
stage("level_fill","Restore DEF quantity and check for loss","Check tank, pump, lines and fittings for visible leakage or abnormal consumption. If safe, restore the quantity using approved DEF and the prescribed fill method; do not add water or overfill. Record quantity restored/final level and the leakage inspection. If loss is confirmed, locate its cause before repair.","def_level_compare",{"Normal low quantity corrected; no leak found":"level_retest","Leak or abnormal consumption confirmed":"level_isolate","Refill or inspection incomplete":stop(missing)}),
stage("level_feedback","Isolate incorrect DEF level feedback","Verify liquid condition and the installed sensing technology. Inspect the level mechanism only if fitted and safely accessible under the applicable procedure. Check connectors, loaded supply/return and smart-sensor communication as specified. Record the test result and defect location. Do not assume a float, passive resistor or failed sensor.","def_level_compare",{"Defect identified by applicable tests":"level_isolate","Related sensor or network fault requires diagnosis":stop("Open the related fault and follow its specific electrical or network path."),"No cause established":stop("Continue current OEM guided diagnostics; do not replace the sensor from a low-level code alone."),"Test incomplete":stop(missing)}),
stage("level_isolate","Correct the proven DEF level cause","Localize the demonstrated leak, abnormal consumption or feedback defect with the applicable approved test. Record the confirmed defect and actual correction. Follow current repair and safety procedures; preserve evidence that established the cause.","def_level_compare",{"Defect confirmed and corrected":"level_retest","Repair pending or cause unresolved":stop(missing)}),
stage("level_retest","Repeat physical level and scan comparison","Repeat the approved physical and scan level comparison under comparable conditions. Confirm the applicable warning-monitor conditions; record both values and the observed warning response. Do not infer a pass from clearing codes.","def_level_compare",{"Level agrees and original warning condition resolved":"level_verify","Level discrepancy or warning remains":"level_compare","Retest incomplete":stop(missing)}),
verify("level_verify","Verify DEF level and warning status","Record the fresh scan, warning response and applicable monitor status after the repeat comparison. Normal refill is not a component repair. Keep any returning or independent fault open.","def_level_compare","level_compare")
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
  ...(p.extraCompareFindings||{}),
  ...(p.normal?{[p.normal]:id("condition")}:{}),
  "No abnormality established":stop("Review the event record and applicable fault-setting conditions; do not replace a component."),
  "Test incomplete or unsafe":stop(missing)
 });
 return [
 stage(id("confirm"),p.confirmTitle,p.confirm,p.confirmVisual||p.visual,p.initialFindings||{"Applicable definition and test procedure confirmed":id("compare"),"Definition, configuration or safe setup uncertain":stop(missing)}),
 check,
 ...(p.extraSteps||[]),
 stage(id("first"),p.firstTitle,p.first,p.firstVisual||p.visual,{"Defect identified by applicable tests":id("isolate"),"First boundary passes; second boundary needs testing":id("second"),"Cause unresolved or test incomplete":stop(missing),...(p.extraFirstFindings||{})},{optional:true}),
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
 sourceTitle:"Mack/Volvo K21293000 · turbo actuator coolant leakage",
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10203969-0001.pdf",
 sourceReference:"Public copy dated November 30, 2021; exact P0046-07 is tagged. Describes a coolant cup-plug failure mode, not the full fault tree.",
 applicability:"Historical article for applicable coolant-cooled turbo/actuator assemblies; model-year and emissions ranges are not stated. Confirm installed assembly, current VIN-specific procedure and observed symptoms. No universal replacement authorization.",
 system:"air_boost",subsystem:"turbo_actuator_control",visual:"turbo_feedback",repairLabel:"boost-control",verifyLabel:"boost control",
 confirmTitle:"Identify turbo actuator and boost-control architecture",confirm:"Confirm exact P0046-07 definition, engine, turbo and actuator design. Review related supply, communication, boost sensor and air-path faults. Let hot parts cool. For an applicable coolant-cooled assembly, check for coolant residue at the bearing-housing cup plugs, moisture in the actuator or its connector, and an actuator fuse concern using approved inspection and circuit procedures. Do not manually force an actuator or perform unapproved sweeps.",
 checkTitle:"Compare commanded and actual turbo response",check:"Use the current approved actuator and boost tests. If K04950238 applies, review the position and status plots from the Step Test in operation 2551-08-03-02; a green completion icon is not a valid test verdict. The 2022 copy did not recommend Full Stroke for diagnosis at that time; verify the current operation. Record commanded/actual position, applicable status and response, boost and operating state. If coolant contamination, supply loss or communication prevents safe testing, document that instead.",
 firstResult:"Actuator command present but position does not follow",extraCompareFindings:{"Supply, communication, coolant or documented software concern needs investigation":"turbo_first"},firstTitle:"Isolate actuator supply, control and mechanical response",first:"Prove supply, return and applicable communication first. Inspect the cooled assembly for cup-plug residue, contamination and related fuse concerns. Where the current procedure permits separation, secure and de-energize the unit, remove the actuator only as authorized, and compare its approved unloaded test with the installed sweep. A failed unloaded test supports the actuator boundary; a passing unloaded test with failed installed sweep redirects toward the turbo mechanism. Confirm specific service/calibration and coolant-leak direction (complete turbo versus actuator-only service); do not manually force vanes, power the actuator externally, or rely on the completion icon.",
 secondResult:"Actuator tracks command but boost response abnormal",secondTitle:"Check air path and pressure feedback",second:"Use approved air-path, charge-air leak, exhaust restriction and boost sensor plausibility checks as indicated. Do not assume the turbo has failed from boost discrepancy alone.",
 repair:"Repair the confirmed actuator, wiring, mechanical control, air-path or feedback fault. Follow build-specific calibration and installation requirements.",
 retestTitle:"Repeat commanded versus actual turbo response",retest:"Repeat applicable calibration and approved original test under safe comparable conditions. Record actual position/status trace, pressure response and monitor result; use current criteria, not just the completion icon.",verify:"Confirm applicable boost response, calibration, related fault status and original symptom under safe conditions."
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
 for(const code of codes){const specific={...p,...(overrides[code]||{})};nextProfiles[code]={...specific,title:typeof title==="function"?title(code):title,steps:focused(prefix,specific),category:({wheel:"Braking · wheel speed",network:"Electrical · message integrity",turbo:"Engine · boost control",boost:"Engine · boost pressure",vcb:"Engine · compression brake",clutch:"Transmission · clutch load",brake:"Transmission · brake input",coolant:"Engine · cooling",idle:"Engine · idle control",input:"Electrical · driver input",load:"Electrical · load circuit",brakeSource:"Braking · source correlation",shutdown:"Electrical · ECU shutdown",fuel:"Engine · fuel pressure",egr:"Engine · EGR flow",egt:"Aftertreatment · EGT plausibility"})[prefix],routingVersion:7};}
}
addProfile(["SPN789FMI9","SPN790FMI9","SPN791FMI9","SPN792FMI9","SPN792FMI10","SPN792FMI7"],wheel,"wheel",code=>"ABS "+code+" · verify controller-specific wheel channel",{
 SPN792FMI7:{checkTitle:"Inspect wheel-end response and compare wheel-speed data",check:"Confirm exact ECU-specific FMI 7 definition; inspect the indicated wheel end, tone ring, sensor seating and bearing condition using approved procedures. Compare signal under safely supported test conditions. Do not infer a network fault or universal gap."}
});
addProfile(["P215A64"],{...wheel,subsystem:"vehicle_speed_correlation",checkTitle:"Compare vehicle speed and ABS wheel-speed source data",check:"Compare the vehicle-speed parameter, ABS source wheel speeds and the reporting controller's received data at comparable approved conditions. Confirm configuration/tire calibration and source identity. Do not assume a single wheel sensor."},"wheel","Vehicle speed / wheel speed correlation");
addProfile(["SPN639FMI2","U010087","U041500","PID84FMI9","PSID201FMI9","PSID204FMI9"],network,"network",code=>"Controller data integrity · "+code,{
 U041500:{check:"ABS invalid data is not necessarily a bus failure. Compare ABS local fault status and wheel-speed parameters with the receiving ECU data; source parameter faults take priority over physical bus tests."},
 U010087:{confirmTitle:"Can Tech Tool communicate with the engine ECU?",confirmVisual:"ems_acm_availability",confirm:"Secure the truck in neutral with parking brake applied. Key on: open the controller list and try to read engine ECU and ACM identification or live data. Save the scan and compare whether other controllers, including ABS and transmission, respond. If communication is uncertain, establish scan-tool connection before electrical tests.",initialFindings:{"Engine ECU does not respond; other controllers respond":"network_first","Engine ECU and aftertreatment ECU both offline; other controllers respond":"network_shared_first","Engine ECU responds":"network_compare","Engine ECU communication comes and goes":"network_compare","Several controllers do not respond or scan connection is uncertain":"network_compare","Unable to check safely":stop("Secure the vehicle and establish a reliable scan connection before testing.")},extraCompareFindings:{"Engine ECU and aftertreatment ECU both offline; other controllers respond":"network_shared_first","All relevant controllers respond; no crank remains":stop("Return to the original case and continue starting-system diagnosis. Review crank request, neutral, start enable and interlocks; use the existing WiringHound starting-system workflow when applicable. Keep communication faults open until rechecked."),"Scan connection unreliable":stop("Restore a reliable diagnostic-tool connection and repeat the controller scan before drawing conclusions.")},extraSteps:[stage("network_shared_first","Check power and grounds for BOTH offline controllers","Why: two missing controllers with other modules online can share an upstream feed, return, wake-up or network issue, but may have independent faults. Key on, vehicle secured: use the VIN-specific ECM and ACM supply diagrams. Identify each supply fuse and test both sides to battery negative. If neither side has voltage, trace upstream; if only the input has voltage, inspect the fuse and contacts. With voltage on both sides, check each documented module supply and loaded ground drop; confirm required wake-up feeds. A blank scan-tool voltage is unavailable data, not zero volts. Compare the diagrams for a genuinely shared connection before testing it. Do not infer identical fuse numbers or pinouts.","ecu_module_voltage",{"Shared supply or ground defect proven":"network_isolate","No power at supply fuse inputs / external fuse box":"network_distribution_first","Engine ECU supply or ground abnormal; ACM passes":"network_first","ACM supply or ground abnormal; engine ECU passes":stop("Use the applicable ACM supply procedure to establish its defect. Keep EMS communication unresolved and repeat its independent scan and network checks."),"Both modules have verified supplies, grounds and wake-up":"network_second","Scan connection uncertain; repeat controller scan":"network_compare","Tests incomplete or unsafe":stop("Record actual readings and complete the applicable safe tests before concluding the cause.")},{optional:true}),stage("network_distribution_first","Does the external fuse box have its incoming battery feed?","Why: missing power at the fuse input points upstream, not to a failed ECU. Verify the actual distribution layout from the vehicle diagram. With the vehicle secured, measure battery-post voltage and the documented incoming supply terminal to battery negative in the required key state. Keep tools clear of adjacent live terminals. Distinguish a dead incoming feed from an intact feed with dead switched circuits.","power_distribution_path",{"Main incoming battery feed missing":"network_feed_first","Incoming battery feed present; switched circuits dead":"network_switch_first","Incoming feed and switched supply present":"network_shared_first","Test incomplete or diagram unavailable":stop("Identify the correct feed and record the actual voltages before proceeding.")},{optional:true}),stage("network_feed_first","Trace the missing main power feed","Use the documented route from the battery source through upstream protection, junctions and firewall pass-through connections, where fitted. Compare voltage on each side of an accessible connection under the prescribed conditions to locate where power disappears. Inspect for broken cable or terminal, loose connection, heat damage, corrosion and chafing. Isolate the battery supply using the OEM procedure and verify absence of voltage before handling or repairing a damaged main cable. Never bridge a protection device or pass-through.","power_distribution_path",{"Broken cable / open connection found at firewall pass-through":"network_isolate","Other upstream feed defect proven":"network_isolate","Main feed restored but switched circuits remain dead":"network_switch_first","Cause not established / test incomplete":stop("Trace the next documented upstream segment; do not replace an ECU or begin bus isolation until the supply issue is resolved.")},{optional:true}),stage("network_switch_first","Check why the switched supply is missing","With the main feed verified, identify the actual switching device and enable conditions. At approved points check supply, command, return and switched output, if fitted. A missing command requires tracing the ignition or controller enable path; a present command with missing output requires the applicable loaded switching-device and circuit tests. Do not jumper relays or interlocks.","power_distribution_path",{"Switching or enable circuit defect proven":"network_isolate","Switched supply restored; repeat module checks":"network_shared_first","Cause not established / test incomplete":stop("Continue the applicable supply or enable circuit test; no component failure is yet proven.")},{optional:true})],extraFirstFindings:{"ECM or ACM supply abnormal; second module also offline":"network_shared_first","No power at supply fuse inputs / external fuse box":"network_distribution_first"},checkTitle:"Check which controllers respond and when communication is lost",check:"With ignition on, compare engine ECU, VECU, TECU and ABS availability. Review active versus historic codes and matching event times. For a no-crank complaint, check available crank request, neutral and start authorization data; an EMS fault alone does not prove a starter or CAN fault. For intermittent faults, observe ECU availability during normal key transitions and a safe start request. Confirm the actual bus before network measurements.",firstResult:"Engine ECU offline or resetting",firstTitle:"Check engine ECU power and grounds",first:"Use the VIN-specific diagram to identify constant and switched feeds, fuses, power relay and grounds. Measure battery-post voltage. Test both sides of the identified fuse to battery negative. No voltage on either side: trace the upstream feed. Input voltage only: inspect fuse and contacts. Voltage on both sides: verify the required ECU feeds and loaded ground voltage drop at documented test points during the fault condition. Do not jumper the starter, relay or interlocks. If feeds and returns pass, confirm the actual network segment before testing it.",secondResult:"Engine ECU online; communication still missing or invalid",secondTitle:"Check the affected message or network segment",second:"Compare the reported missing message with available source and receiver data, and check whether ABS communication is also affected. If several controllers are offline, establish tool connectivity and shared power/ground evidence first. If both EMS and ACM are offline after supply and wake-up checks, identify any shared bus or gateway using the actual topology. Check the affected segment only with approved procedures; a diagnostic connector reading may not represent that segment. De-energize and verify absence of voltage before resistance testing. Confirm the correct network and OEM test points before physical bus tests. If communication is normal but no crank remains, continue the existing starting-system investigation; do not condemn the ECU.",repair:"Repair only the proven supply, ground, wake-up or network defect. For a broken main cable or pass-through terminal, isolate batteries and verify absence of voltage; use the applicable OEM cable/terminal repair, specified protection, torque and routing. Inspect the pass-through for heat, corrosion, loose retention and chafing; secure and protect the harness. Preserve the original readings and physical evidence.",retest:"Repeat the original failed electrical or network test under comparable conditions. For main-feed repairs, verify incoming fuse-box voltage, switched outputs where required, and each affected module supply under the prescribed load. Rescan EMS, ACM and the reporting controllers. If both EMS and ACM were offline, confirm each independently responds before treating the dual-offline condition as resolved. If no crank remains, return to starting-system diagnosis; do not claim the complaint is resolved. Recheck ABS availability separately if implicated.",verify:"Record fresh scan results and before/after evidence. For a no-crank case, verify normal crank and start separately using normal controls with the vehicle secured. Verify the original communication fault is resolved and record any remaining no-crank or other controller fault separately; never mark related faults verified from this result alone.",sourceTitle:"IronKnuckle technician field case — Mack no crank / no start, 2026-12-07",sourceReference:"Reported EMS and ACM offline, external fuse box unpowered, missing main incoming feed and broken cable at firewall pass-through. Repair and starting recovery not yet confirmed. ABS communication faults remain independent candidates.",applicability:"Field observation, not a universal Mack failure or OEM procedure. Confirm actual distribution layout and test points."},
 PSID201FMI9:{confirm:"Confirm gear selector reporting ECU and MID144 source in the actual build. Establish the actual bus type before electrical measurements; MID alone does not prove CAN."},
 PSID204FMI9:{confirm:"Confirm light control module reporting ECU and MID136 source. Establish the actual bus type before electrical measurements; MID alone does not prove CAN."},
 PID84FMI9:{confirm:"Identify the vehicle-speed source and MID140 reporting controller from the scan. Establish bus type and exact parameter mapping."}
});
addProfile(["P004607"],turbo,"turbo","Turbo boost control response");
addProfile(["P114000"],vcb,"vcb","Compression brake oil-temperature condition");
addProfile(["P106063"],clutch,"clutch","Clutch load protection event");
addProfile(["P105594"],brake,"brake","Brake input / shift authorization");


// Historical public service leads, not VIN-verified OEM pinpoint procedures.
// The same functional engine owns both paths; DEF delivery faults keep their
// existing pressure investigation and independent evidence.
const thermalProfiles={
 P24FF00:{
  prefix:"defHot",title:"DEF temperature too high",visual:"def_thermal",
  confirmTitle:"Confirm the DEF overtemperature fault",
  confirm:"Confirm exact ACM P24FF-00, current versus retained status, event temperature, coolant temperature, installed tank heating and sensing design, and current applicable OEM procedure. Do not open a hot or pressurized cooling system.",
  checkTitle:"Is the DEF actually too hot?",
  check:"Compare reported DEF temperature with an approved independent reference at comparable conditions. Record coolant and ambient temperature, units and current criteria. An implausible reading and genuine overheating require different tests.",
  firstResult:"Actual DEF temperature excessive; reference confirms scan",
  firstTitle:"Check unintended heat transfer",
  first:"On a confirmed coolant-heated tank design, evaluate heating command, valve function and coolant flow against current service information. If the valve checks out but the fluid is truly hot, verify hose routing and directional valve installation against the documented layout (K21901510 review lead). Do not reverse a valve or hoses merely because the code is present. Allow cooling and use OEM isolation before handling coolant lines.",
  secondResult:"Reported temperature high; independent reference disagrees",
  secondTitle:"Check misleading temperature feedback",
  second:"Verify the reference measurement and the installed temperature-sensing architecture. Follow the applicable sensor, connector, supply/return and data-path test. Smart tank sensors are not universal passive resistors. The related UQLS article excludes P24FF00 from its sensor replacement diagnostic steps.",
  retestTitle:"Repeat DEF temperature and heating response",
  retest:"Repeat the original approved temperature evaluation under comparable conditions. Confirm actual and indicated DEF temperature agree, and the applicable heating control/flow response meets criteria. Do not deliberately overheat the fluid.",
  verify:"Record the fresh ACM scan, temperature/monitor status and original fault outcome. This does not verify a separate heater, pump or pressure fault.",
  sourceTitle:"K21901510 · P24FF-00 high DEF temperature (historical service article)",
  sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10200964-0001.pdf",
  sourceReference:"2021 public service article: actual overheating with valve functioning requires checking directional installation.",
  relatedSources:[{title:"2022 UQLS diagnostic article · P24FF00 exclusion",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10208602-0001.pdf",note:"P24FF00 alone is not eligibility for the listed UQLS replacement diagnostic steps. Review coolant routing and current Guided Diagnostics."}],
  compareFields:["Reported DEF temperature / units","Reference DEF temperature / units","Coolant and ambient temperatures / units"],
  firstFields:["Heating command / valve or flow result","Confirmed defect / location"],
  secondFields:["Temperature feedback test result","Confirmed defect / location"],
  repeatFields:["Reported DEF temperature / units","Reference DEF temperature / units","Heating control / flow result","Original fault-specific repeat result"]
 },
 P20BA00:{
  prefix:"defHeater",title:"DEF heater A control performance",visual:"def_thermal",
  confirmTitle:"Confirm the DEF heater-performance fault",
  confirm:"Confirm ACM P20BA-00, current scan and any preserved historic/healed event, installed heating design, fluid availability, related delivery faults and applicable OEM test conditions. Review K44837354: on applicable designs the heater-performance monitor can be associated with pressure build failure. Do not condemn a heater from the label.",
  checkTitle:"Compare pressure build and heating response",
  check:"Use the authorized DEF pressure test and review tank temperature, coolant temperature, available heat command and available feedback under the specified conditions. If fluid is frozen, follow the approved thaw procedure before judging pump response. Distinguish a delivery problem with plausible temperature from evidence of inadequate heating.",
  firstResult:"DEF pressure build abnormal; heating evidence plausible",
  firstTitle:"Review the proven DEF delivery fault boundary",
  first:"If an exact DEF delivery fault is attached, open its existing DCC investigation for the appropriate supply/prime, leakage, pump or feedback test; otherwise use the current authorized pressure-specific test. Review fluid availability, supply routing, restrictions and leakage in that procedure. Record the actual applicable failed test and localized defect here; do not copy a pass or infer a common cause. Return to heating if the temperature evidence supports it.",
  secondResult:"Heating response abnormal or DEF remains frozen",
  secondTitle:"Determine why heating response is inadequate",
  second:"Confirm installed heating architecture and required conditions. For a coolant-heated tank, evaluate available heat, valve command/response, restriction and correct line routing as specified. For an electric heater, follow its documented enabled, loaded circuit checks. If temperature feedback is implausible, confirm it independently before judging actual heat transfer. Never energize an unknown heater or open a hot cooling system.",
  retestTitle:"Repeat pressure build AND heating evaluation",
  retest:"Repeat the approved pressure build/retention assessment and original heater monitor or heating response under comparable conditions. Record fluid state, reported temperatures, applicable commands and limits. A normal pressure reading alone does not verify heating performance.",
  verify:"Record fresh ACM scan and completion of the applicable original heater monitor. Do not mark separate delivery or temperature faults repaired solely from this result.",
  sourceTitle:"K44837354 · P20BA-00 and related P20E8-92 (historical service article)",
  sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10203983-0001.pdf",
  sourceReference:"2021 public Mack/Volvo service article relates this monitor to inability to build DEF pressure and potential heating-related freezing.",
  compareFields:["Requested / actual DEF pressure and units","Tank / coolant temperatures and units","Heating command / response or fluid state"],
  firstFields:["Applicable delivery test and failed result","Confirmed defect / location"],
  secondFields:["Heating or temperature feedback test result","Confirmed defect / location"],
  repeatFields:["Requested / actual DEF pressure and units","Tank / coolant temperatures and units","Heating response / monitor result","Original fault-specific repeat result"]
 }
};
for(const [code,t] of Object.entries(thermalProfiles)){
 const {prefix,...definition}=t;
 const p={...definition,system:"aftertreatment",subsystem:code==="P24FF00"?"def_temperature":"def_heating",category:"Aftertreatment · DEF temperature and heating",repairLabel:"DEF temperature or delivery",verifyLabel:"original DEF fault",applicability:"Historical service information, not VIN eligibility. Confirm exact ACM code, build, installed heating design and current procedure before testing. No transferred limits or universal component diagnosis.",repair:"Correct only the defect established by the documented applicable test. Obtain the current repair method and safety requirements. Keep the related fault queue independent and save the failed test evidence.",extraCompareFindings:{...(code==="P20BA00"?{"Temperature feedback implausible; verify independent reference":prefix+"_second"}:{}),"Fault inactive / not reproduced; preserve event evidence":stop("Keep this historical fault open for review. Do not replace a part or call it repaired without a reproduced defect and verification.")}};
 const labels={compare:t.compareFields,first:t.firstFields,second:t.secondFields,isolate:["Confirmed defect / location","Actual correction performed"],retest:t.repeatFields,verify:["Fresh scan / monitor status","Original fault verification result"]};
 nextProfiles[code]={...p,routingVersion:2,steps:focused(prefix,p).map(s=>{
  const phase=s.id.split("_").at(-1);
  return {...s,thermalCode:code,thermalEvidence:labels[phase]||[]};
 })};
}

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
 sourceTitle:rail?MACK_COMMON_RAIL_REFERENCE.title:"Mack GDC18-059 · low fuel pressure",
 sourceUrl:rail?MACK_COMMON_RAIL_REFERENCE.url:"https://static.nhtsa.gov/odi/tsbs/2020/MC-10173141-0001.pdf",
 sourceReference:rail?"January 2020 public copy lists P0087-00 and directs current PTT guided diagnosis.":"February 20, 2020 publication identifies P008A-00 and supply or pressure-feedback candidates.",
 applicability:caseScope+" "+(rail?MACK_COMMON_RAIL_REFERENCE.scope:"GDC18-059: US18–US20 emissions. Other linked documents have separate scope; verify current VIN-specific direction."),
 relatedSources:[...(rail?[FUEL_LEAK_PREREQUISITE_REFERENCE]:[MACK_COMMON_RAIL_REFERENCE,MACK_PRIMER_REFERENCE,FUEL_FILTER_WARNING_REFERENCE]),{title:"Mack GDC25-002 · simultaneous low fuel-pressure faults",url:"https://static.nhtsa.gov/odi/tsbs/2025/MC-11023377-0001.pdf",scope:"September 29, 2025; US24 and newer, product class B2, P008A-00 and P0087-00 active together (current or recorded event).",note:"Review applicable module updates and the filter-service direction only after confirming product class, simultaneous event and current service guidance. Do not infer the filter is defective from two code strings."}],
 confirmTitle:rail?"Confirm rail-pressure fault and common-rail architecture":"Inspect the fuel supply",
 confirmVisual:rail?"fuel_pressure_boundary":"fuel_supply_inspection",
 initialFindings:rail?undefined:{"Filter, contamination or supply-line concern found":"fuel_first","No visible supply issues found":"fuel_compare","Unable to inspect; scan data available":"fuel_compare","Unsafe to inspect":stop("Secure the vehicle and correct unsafe conditions before testing.")},
 confirm:rail?"Confirm common-rail architecture before high-pressure testing. Review applicable active priority faults. Never loosen pressurized fuel lines.":"With engine off and vehicle secured, check fuel level, filter service history, accessible supply lines for leaks or damage, and visible contamination. Review attached active fuel faults and applicable filter warning history, even if no DTC is present. Never loosen pressurized fuel lines.",
 checkTitle:rail?"Compare requested and actual rail pressure":"Measure approved low-side fuel supply pressure",
 check:rail?"For confirmed common rail, use approved scan data to compare requested and actual rail pressure under specified conditions. Confirm low-side supply meets the applicable procedure before high-pressure isolation. Record operating state and actual values.":"Use the OEM-designated low-pressure port or approved scan parameter and specified test conditions. Record units, actual pressure and applicable limit. Compare independent measurement to scan value when prescribed.",
 firstResult:rail?"Rail pressure low and low-side supply abnormal":"Actual low-side pressure outside specification",
 firstTitle:"Isolate low-pressure delivery",first:"Use the engine-specific sequence for fuel quality, supply restriction, air ingress, filter/seal integrity and supply-pump delivery. Do not assume the filter or pump has failed. Use approved test ports only.",
 secondResult:rail?"Low-side supply passes but rail pressure or feedback abnormal":"Mechanical supply pressure normal but indicated value abnormal",
 secondTitle:rail?"Isolate rail pressure control or feedback":"Isolate low-side pressure feedback",
 second:rail?"Follow current common-rail pinpoint procedure for control, leakage and pressure feedback using approved equipment. Review applicable active electrical DTCs and OEM leak-test permission first: a PTT exception does not prove leakage. Never open high-pressure lines. Confirm architecture before any test.":"Compare approved physical reading and sensor data. Verify documented sensor supply/return and feedback architecture before isolating a circuit or sensor defect.",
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
addProfile(["P0401"],egr,"egr","EGR flow insufficient");
const egrExactCodes=["P040100","P040200"];
const egrReference={sourceTitle:"Mack/Volvo K52535491 · EGR function-test diagnosis (May 2019)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2019/MC-10160169-9999.pdf",sourceReference:"Historical EGR function test; exact P0401-00 and P0402-00 among listed faults.",applicability:"Listed Mack MP7/MP8 and Volvo 11L/13L US10 through US17+OBD variants with VGT, not every engine or calibration. Confirm current VIN/build, turbo architecture and OEM procedure."};
const egrTempReference={title:"K86900043 · related EGR temperature feedback (November 2018)",url:"https://static.nhtsa.gov/odi/tsbs/2018/MC-10148618-9999.pdf",scope:"Historical listed Mack/Volvo US10–US17/2018 engines; verify applicability and occurrence pattern.",note:"Repeated temperature-sensor faults may distort flow/cooler monitors. Diagnose the supported temperature-sensor connector/feedback concern first and repeat the original flow monitor. The article does not list P0402."};
const egrSoftwareReference={title:"June 2023 EMS improvements · EGR analysis",url:"https://static.nhtsa.gov/odi/tsbs/2023/MC-10238758-0001.pdf",scope:"Historical US21+OBD2020 software and applicable architecture; verify actual calibration.",note:"Review current EGR analysis operation and software direction; do not transfer older VGT test limits to a different engine."};
const egrMackExcessReference={title:"Mack GDC20-058 · P0402-00 excessive EGR flow (August 2020)",url:"https://static.nhtsa.gov/odi/tsbs/2020/MC-10180443-0001.pdf",scope:"Historical English bulletin, Mack US13–US20. Verify actual engine, installed sensor generation and current direction.",note:"Check the venturi ports, sensing path, wiring, valve and charge-air system before correction. Sensor generation and connector arrangement can differ; use current approved instructions and required learning procedure only after actual supported service."};
addProfile(egrExactCodes,{...egr,...egrReference,
 confirm:"Save the exact reporting engine ECU, DTC and status, complete scan, engine/emissions and turbo architecture. Confirm the current PTT operation and safe test conditions. Review visible defects and related temperature, turbo or pressure codes first; do not start electrical disassembly or replace a valve just because flow is abnormal.",
 check:"Perform the currently applicable authorized EGR function test with the vehicle secured and ventilated. Where K52535491 applies, compare valve closed versus activated turbo-speed response with the specified coolant temperature, engine speed and VGT position; capture both actual responses and elapsed time under approved conditions. For different architecture use the current equivalent flow assessment. Under the confirmed historical K52535491 conditions only, a closed-valve turbo speed below 30,000 rpm suggests sticking; very little change when activated suggests a valve-opening problem; a speed decrease that stays above 20,000 rpm suggests possible restriction. The historical expected activated response is below 15,000 rpm within 10 seconds. Do not interpret intermediate values or apply these limits unless the current procedure confirms them. Compare actual valve position, differential pressure and temperature with current criteria.",
 first:"Use the actual closed/activated response or current equivalent to distinguish a valve that fails to move or seal from restricted cooler/flow passages. Review VGT conditions and charge-air leakage as applicable. Shut down, isolate and cool before physical inspection. A weak turbo-speed reaction narrows the boundary; it does not prove a failed cooler or valve.",
 second:"If actual valve/flow response is credible, compare EGR differential pressure and temperature with current plausibility criteria. For the historical applicable test, negative/very low pressure at full activation or temperature outside the expected coolant/exhaust relationship can indicate a sensing problem. Record actual values and current criteria. Inspect the cooled sensing passages, venturi, connector and wiring for obstruction, condensation, or contact damage. Test actual sensor response using the correct technology and diagram. A feedback discrepancy does not establish which component is defective.",
 repair:"Correct the documented valve, restriction, air-path, sensor, sensing-path, harness or calibration cause. Use current instructions for sensor generation, connector layout and required learning after actual service. Never disable EGR or reset learned data to conceal a failed test.",
 retest:"Repeat the original authorized EGR function or equivalent test under comparable conditions; record actual valve, pressure, temperature, turbo/flow response and original monitor result after correction.",
 verify:"Capture fresh exact DTC status, monitor completion and original complaint after repeat testing. Independently evaluate other faults; a clear code alone is not a pass."
},"egr",code=>code==="P040200"?"EGR flow excessive":"EGR flow insufficient",{P040200:{subsystem:"egr_excessive_flow",confirmTitle:"Confirm excessive EGR flow fault and applicable test",verifyLabel:"excessive EGR flow monitor",firstTitle:"Isolate EGR valve sealing or abnormal physical flow",first:"Use the applicable closed-valve and activated response to check whether the valve fails to seal or track, and evaluate charge-air system leakage or abnormal flow as directed. A restriction is not the default excessive-flow diagnosis. Cool and isolate before inspecting. If actual flow is credible, investigate sensing-path feedback instead."}});
const egrEvidence={
 confirm:["Exact reporting ECU / DTC and status","Installed engine / turbo architecture and applicability"],
 compare:["Commanded EGR valve position","Actual EGR valve position","EGR differential pressure","EGR temperature","Applicable turbo response","Closed / activated test or current equivalent result"],
 first:["Applicable boundary test / actual result","Confirmed defect / location"],
 second:["Applicable boundary test / actual result","Confirmed defect / location","Sensing passage / connector findings"],
 isolate:["Confirmed defect / location","Actual correction performed"],
 retest:["Commanded EGR valve position","Actual EGR valve position","EGR differential pressure","EGR temperature","Applicable turbo response","Original failed test / repeat result"],
 verify:["Fresh exact DTC status / monitor result","Original complaint outcome"]
};
for(const code of egrExactCodes){
 const p=nextProfiles[code];p.routingVersion=8;
 p.steps=p.steps.map(s=>({...s,egrFocus:code,egrEvidence:egrEvidence[s.id.split("_").at(-1)]}));
}
// Exact boost-monitor cases share the existing focused functional sequence.
const boostExactCodes=["P029900","P023400"];
const lowBoostReference={sourceTitle:"Mack/Volvo K95928350 · low boost complaints (December 2021)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10206241-0001.pdf",sourceReference:"Historical US13 and newer; exact P0299 / P0299-00, MID128 EMS.",applicability:"Historical Mack/Volvo US13 and newer emissions. Confirm exact VIN/build, engine rating, current calibration, architecture and current procedure. Low gauge reading alone does not establish a defect."};
const highBoostReference={sourceTitle:"Mack/Volvo MY2024 EMS software improvements (December 2023)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2023/MC-10248105-0001.pdf",sourceReference:"Historical MY2024 October 2023 VGT/TC software change list identifies exact P0234-00.",applicability:"Historical listed MY2024 Mack/Volvo vehicles; confirm current calibration and applicable OEM direction. Other builds need their own procedure; no universal monitor limit."};
const lowBoostSoftware={title:"October 2022 EMS improvement list · P0299-00",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225680-0001.pdf",scope:"Historical US21+OBD22 13L VGT/TC and US17+OBD22 11L only; verify actual software.",note:"Review the relevant software revision and current authorized direction before attributing a fault to hardware."};
const mackCacReference={title:"Mack M-265-002 · charge-air pipe clamp leakage (September 2022)",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10222608-0001.pdf",scope:"Historical Mack 2007 onward through publication; only matching crimp-clamp/piping design. Confirm current VIN-specific parts and procedure.",note:"Inspect actual hose, seal and clamp leakage/blowoff. A matching assembly may permit individual coupling/clamp service rather than replacing entire piping. Use current approved leak test, installation and torque; never improvise pressure fixtures."};
const volvoCacReference={title:"Volvo K50129260 / SNV15-013 · turbo oil and charge-air leakage",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10208503-0001.pdf",scope:"Applicable Volvo VGT and proven charge-air system failure; check current vehicle and service history.",note:"A sudden air-path leak can reverse the pressure balance across the turbo seals. Oil on the compressor side alone does not establish turbo failure. Repair proven leakage, review prior oil residue and verify whether an independent turbo/oil fault persists; address significant oil leakage safely."};
const upstreamDpfReference={title:"January 2023 · DPF assessment following upstream repairs",url:"https://static.nhtsa.gov/odi/tsbs/2023/MC-10230951-0001.pdf",scope:"Mack/Volvo article for a component failure capable of compromising the DPF; lists P0299 or significant boost leakage as examples.",note:"After correcting the upstream problem, review actual damage/contamination risk and current OEM DPF inspection direction. If applicable, document authorized outlet-smoke assessment and follow-up inspection disposition before EATS disassembly. Do not assume DPF failure or force regeneration."};
const boost=candidate("air_boost","boost_pressure_low","boost_air_path","boost-pressure","underboost monitor",{
 ...lowBoostReference,
 confirmTitle:"Confirm underboost fault and applicable procedure",
 confirm:"Save actual EMS code/status, counts, event data, engine rating, turbo control architecture and calibration. Confirm genuine low power or P0299 active/repeated history; the historical article does not justify diagnosing a low gauge reading alone when there is no P0299 history or other complaint. Review related boost, pressure-sensor, EGR and turbo-control faults; establish current OEM direction and safe setup.",
 checkTitle:"Compare estimated and actual boost pressure",
 check:"Use the current OEM monitor/test data under comparable approved conditions. Record estimated/target and actual boost in matching units and the same pressure basis (absolute or gauge), load, engine speed, monitor status and feedback plausibility. Do not compare dash peaks between engines or deliberately reproduce unsafe conditions. If sensor data are invalid, diagnose feedback first.",
 firstResult:"Actual pressure deviation supported; feedback plausible",
 firstTitle:"Trace the low-boost air and control path",
 first:"Review intake restriction, charge-air hoses/clamps and cooler leakage, exhaust leakage/restriction, EGR operation and applicable turbo command/actual response. Inspect cooled hoses, seals, clamps and cooler for actual leak evidence before condemning the turbo. For a major oil leak or unsafe condition, stop testing and use current OEM safety/service direction. Use the approved air-path leak and control tests only. Distinguish absent command from failure to respond; never force vanes or linkage. Prove the defect rather than replacing a turbo from P0299 alone.",
 secondResult:"Pressure feedback or control signal implausible",
 secondTitle:"Isolate pressure feedback or control signal",
 second:"Compare actual pressure with approved reference and related sensors under the prescribed conditions. Verify sensor identity, external connector and supply/return/signal or documented communication; review relevant command/enable evidence and current software. Do not assume a universal sensor pinout or test limit.",
 repair:"Record and correct only the proven air-path, control, mechanical, pressure-feedback or calibration issue. Use OEM installation, calibration and leak-test requirements; never bypass emissions or engine protections.",
 retestTitle:"Repeat the original boost monitor test",
 retest:"Repeat the approved original comparison under safe comparable conditions. Record actual values and the original monitor result using current criteria. For underboost with potential upstream DPF damage, review the applicable post-repair inspection guidance and actual disposition before release; do not force regeneration or dismantle EATS from this DTC alone.",
 verify:"Save a fresh scan and completed original boost monitor and complaint status after repair. Keep independent faults open; document applicable DPF risk disposition."
});
addProfile(boostExactCodes,boost,"boost",code=>code==="P029900"?"Turbocharger underboost":"Turbocharger overboost",{
 P023400:{...highBoostReference,subsystem:"boost_pressure_high",verifyLabel:"overboost monitor",confirmTitle:"Confirm overboost fault and applicable procedure",confirm:"Save actual EMS DTC/status, event data, installed turbo architecture and calibration. Review current software applicability; the MY2024 change list is evidence of a historical software improvement, not proof a given fault is software. Review related feedback, EGR and control faults. Do not deliberately reproduce an unsafe overboost or drive with an unresolved safety concern.",firstTitle:"Trace the excessive-boost control path",first:"When actual pressure is excessive and feedback credible, use approved stationary/controlled checks for the installed VGT, wastegate or other control architecture, command/actual response, linkage or applicable pneumatic/electrical controls. Evaluate air/EGR/exhaust path as indicated. Never adjust stops, manually force an actuator or deliberately induce overboost. Correct only the documented cause.",retest:"Repeat the original approved monitor/test only under safe conditions; use approved alternative verification if the original conditions are unsafe. Record actual pressure comparison and applicable original-monitor result; keep incomplete verification open.",verify:"Save fresh exact DTC/monitor status and original complaint result after the documented repeat test. Independently evaluate other faults."}
});
const boostEvidence={
 confirm:["Exact reporting ECU / DTC and status","Installed engine / turbo architecture and applicability"],
 compare:["Estimated boost pressure","Actual boost pressure","Pressure basis for both readings","Load / speed and monitor status","Pressure feedback / control finding"],
 first:["Applicable boundary test / actual result","Confirmed defect / location"],
 second:["Applicable boundary test / actual result","Confirmed defect / location","Pressure reference / circuit or control finding"],
 isolate:["Confirmed defect / location","Actual correction performed"],
 retest:["Estimated boost pressure","Actual boost pressure","Pressure basis for both readings","Original failed test / repeat result"],
 verify:["Fresh exact DTC status / monitor result","Original complaint outcome"]
};
for(const code of boostExactCodes){
 const p=nextProfiles[code];p.routingVersion=8;
 p.steps=p.steps.map(s=>{const phase=s.id.split("_").at(-1);return {...s,boostFocus:code,boostEvidence:[...boostEvidence[phase],...(code==="P029900"&&phase==="verify"?["Potential DPF damage / current OEM disposition"]:[])]};});
}
const egt1=candidate("aftertreatment","egt1_plausibility","egt1_plausibility","EGT plausibility","EGT sensor 1 operation",{
 confirmTitle:"Confirm EGT sensor 1 and fault applicability",
 confirm:"Record P2080-64 status, reporting controller, emissions and related EGT codes. Confirm bank 1 sensor 1 from the installed exhaust layout. Check current OEM software and service information, including K10136130 only on applicable US14+OBD13/OBD15 builds. Secure the truck; do not force regeneration.",
 checkTitle:"Review software and compare EGT temperature plausibility",
 check:"Review applicable software updates and PTT detailed Confirmed DTC status. If current OEM direction permits physical diagnosis, compare all applicable EGT and ambient readings under the prescribed cold-soak reference condition. Record actual readings, units and limits. Do not assume equal readings while the exhaust is hot.",
 firstResult:"Applicable software or soak-time issue identified",
 firstTitle:"Confirm applicable software correction",
 first:"Confirm the exact chassis, affected calibration and current authorized software action. Record the direction and programming prerequisites; perform the correction once in the correction step. If software is already current and the applicable OEM direction calls for no repair, return to the comparison and select the no-repair path. Do not replace parts for a software concern.",
 normal:"Current software; applicable non-confirmed event needs no repair",normalTitle:"Confirm the applicable no-repair disposition",normalInstruction:"For a matching current OEM direction (historical K10136130 is restricted to specified emissions), verify calibration is current and the fault is not OEM Confirmed. Record the actual status and whether any independent complaint remains. Do not replace parts; follow any other symptoms or faults independently.",
 secondResult:"Confirmed fault or abnormal EGT response requires physical testing",
 secondTitle:"Isolate sensor location, exhaust leakage or signal error",
 second:"Allow exhaust to cool. Verify sensor 1 is in the documented position and its connector is correctly routed. Inspect exhaust integrity, relevant charge-air leakage where specified, terminals and heat/chafe damage. Use the OEM temperature-reference and sensor/circuit test for the installed technology. Never ohm-test an energized circuit. Prove the actual defect before replacement.",
 repair:"Carry out the supported calibration, sensor placement, leakage, harness or EGT sensor correction once using the applicable procedure. Record actual work, including authorized programming evidence where applicable. A code alone does not establish a sensor defect.",
 retestTitle:"Recheck EGT plausibility or applicable software outcome",
 retest:"For a physical correction, repeat the original approved temperature comparison under comparable conditions. For a software correction or applicable no-repair disposition, follow the current OEM post-action evaluation and record its result and fresh status; complete any comparison actually required. No forced regeneration to clear a fault.",
 verify:"Confirm the original monitor conditions and fresh fault status, including Confirmed DTC where applicable. Verify regeneration or dosing readiness only with the applicable safe OEM procedure. Keep an incomplete monitor or returning fault open.",
 sourceTitle:"Mack GDC21-011 · EGT plausibility (December 2021)",
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10206166-0001.pdf",
 sourceReference:"GDC21-011 lists exact P2080-64 (bank 1 sensor 1). K10136130 (https://static.nhtsa.gov/odi/tsbs/2018/MC-10143853-9999.pdf) documents a scoped soak-time software condition.",
 applicability:"GDC21-011 US13–US21 emissions. K10136130 only specified US14+OBD13 and OBD15 chassis. Confirm current VIN-specific direction; no historical numerical thresholds are assumed.",
 relatedSources:[{title:"K10136130 · EGT soak-time software guidance",url:"https://static.nhtsa.gov/odi/tsbs/2018/MC-10143853-9999.pdf",scope:"Historical US14+OBD13 and OBD15 chassis only (commonly 2015 and 2016). Confirm actual emissions, current software and VIN-specific service direction.",note:"If current applicable direction matches, review calibration and detailed OEM Confirmed status. No component replacement for a non-confirmed historical event solely under this article; diagnose other symptoms independently."}]
});
addProfile(["P208064"],egt1,"egt","EGT bank 1 sensor 1 plausibility");
{
 const p=nextProfiles.P208064;
 p.steps=p.steps.map(s=>({...s,egtFocus:"P208064"}));
 p.routingVersion++;
}

const regulator=candidate("fuel_supply","regulator_learning","fuel_pressure_boundary","fuel-control","fuel pressure control",{
 confirmTitle:"Confirm common-rail regulator learning fault",
 confirm:"Save the EMS scan and event data. Identify common-rail MP7/MP8, VIN/build, emissions and current PTT. Check P0087-00 and P016F-00; if present with P228F-00, verify K01029637 applicability. A high learned correction does not mean actual rail pressure is high. Never open pressurized lines.",
 checkTitle:"Compare fuel supply and rail-pressure evidence",
 check:"Use the current OEM fuel-system procedure. Check low-side supply at the approved test point under fault conditions; record requested and actual rail pressure, and available regulator learning/control parameters. For an applicable K01029637 code combination inspect the vent filter, connections and secondary filter seal, documenting required evidence. Never infer a regulator failure from the learning code alone.",
 firstResult:"Low-side delivery or applicable filter/vent defect established",firstTitle:"Isolate the fuel supply defect",first:"Use the applicable low-side pinpoint sequence to establish the restriction, air ingress, filter seal or delivery defect. Document the applicable K01029637 inspections and eService evidence when directed. A visual inspection alone is not a pressure test.",
 secondResult:"Low-side supply meets criteria; regulator learning or rail feedback abnormal",secondTitle:"Isolate rail control or feedback",second:"Follow current common-rail PTT guided diagnosis for regulator learning, pressure generation, leakage and feedback. Confirm actual electrical prerequisites and leak-test permission; a PTT exception is not a leak result. Use approved scan data and equipment; never loosen pressurized lines. Prove the defect before repair.",
 repair:"Correct only the supported fuel delivery, control or feedback defect with the approved procedure and cleanliness precautions.",
 retestTitle:"Repeat fuel pressure and learning checks",retest:"Repeat the failed tests under comparable approved conditions. Record low-side, commanded and actual rail pressure and applicable learning status.",
 verify:"Confirm original symptom, monitor conditions and fresh scan. Keep incomplete learning or returning faults open.",
 relatedSources:[FUEL_LEAK_PREREQUISITE_REFERENCE],sourceTitle:"K40914241 / K01029637 · Mack common-rail fuel system",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2019/MC-10170139-9999.pdf",sourceReference:"K01029637: https://static.nhtsa.gov/odi/tsbs/2018/MC-10152942-9999.pdf",applicability:"Historical listed 2018–2020 MP7/MP8 common-rail configurations; confirm current VIN-specific instructions."
});
const soot=candidate("aftertreatment","dpf_soot","dpf_soot_compare","DPF soot cause","DPF soot monitor",{
 confirmTitle:"Check DPF soot status and regeneration restrictions",
 confirm:"Secure truck in an approved area. Save EMS/ACM scan, soot estimate, pressure/temperature faults, regeneration history and inhibit status. Confirm emissions, VGT or turbo-compound architecture and applicable software. Do not force regeneration or operate beyond OEM soot-load restrictions.",
 checkTitle:"Compare soot estimate with DPF pressure evidence",
 check:"Use the current OEM DPF assessment at the specified safe conditions. Record soot estimate, differential pressure, exhaust flow/engine state, temperature, regeneration history and inhibit reason. Inspect cooled, safely isolated sensing tubes and ports for incorrect routing, blockage, leaks, kinks or condensate; validate the pressure sensor before interpreting restriction. Use current soot service limits, not generic thresholds.",
 firstResult:"Valid pressure/soot evidence indicates restriction or excessive soot",firstTitle:"Find the cause of excessive soot or failed regeneration",first:"Review failed regeneration reasons, air-management faults, exhaust leakage and applicable software. Follow current OEM soot-load service direction; approved off-vehicle service may be required. Do not command regeneration until the OEM procedure explicitly permits it.",
 secondResult:"Pressure feedback, soot estimate or event evidence inconsistent",secondTitle:"Validate DPF pressure and soot-monitor inputs",second:"Verify pressure sensor reference and applicable sensor response. With exhaust cooled and isolated, inspect tubes and ports for soot blockage, leaks, kinks, condensate or incorrect routing; use the approved cleaning/test method and never direct pressure into the sensor. Verify temperature data. Review the applicable software, including historical intake-throttle icing concerns in CBR-126 only for matching configurations. Do not condemn the PM sensor or DPF from this code alone.",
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
// These exact codes share the existing soot evidence engine, but not the
// P24A4-specific software references or a mandatory replacement direction.
const dpfRelatedMack=[
 {title:"Mack GDC17-016 · P2463-00 (August 18, 2018)",url:"https://static.nhtsa.gov/odi/tsbs/2020/MC-10173173-0001.pdf",scope:"Published Mack US13–US20; check actual emissions, installed nozzle and current ECM/service direction.",note:"Lists failed or inhibited regeneration, exhaust fuel nozzle and catalyst as candidates. The historical nozzle repair instructions do not establish a failed component on this truck."},
 {title:"Mack GDC25-001 · P2463-00 (September 29, 2025)",url:"https://static.nhtsa.gov/odi/tsbs/2025/MC-11023376-0001.pdf",scope:"Published Mack US24 and newer Product Class B2. Confirm exact product class and current OEM service direction.",note:"Review software status and potential AHI/regen/catalyst causes for matching B2 configurations. Do not infer a failed nozzle, authorize replacement or force regeneration from this code."}
];
const dpfCommon={...soot,...DPF_ONE_BOX_REFERENCE,repairLabel:"DPF pressure or soot",
 sourceReference:"K18013154, April 2020: exact P2463-00/P2453-64, one-box pressure-tube fitting checks even when guided diagnosis finds no fault.",
 confirmTitle:"Confirm exact DPF fault and pressure-sensing configuration",
 confirm:"Save the exact reporting controller, code, fault status and event history. Identify installed DPF layout and actual pressure-sensing arrangement, emissions and safe soot-service limits. Check K18013154 applicability; if outside its scope, use current VIN-specific DPF procedure. Do not force a regeneration.",
 checkTitle:"Compare validated DPF pressure and soot evidence",
 check:"Review applicable PTT pressure assessment, soot estimate where available, exhaust flow/engine state, temperature and regeneration history. Separate actual restriction from unreliable pressure measurement. For applicable K18013154 one-box systems, after safe cooling and isolation inspect sensing-tube fitting leakage, condition including damaged/seized threads, and correct tightness using current torque/service instructions. A guided No Fault Found result does not complete these checks. For other layouts follow the current OEM sensing path; record actual findings.",
 firstResult:"Validated pressure and soot evidence indicates restriction",
 firstTitle:"Find the actual restriction or regeneration cause",
 first:"Use applicable DPF assessment and current soot-service limits. Determine why regeneration is incomplete or inhibited: inspect documented permission/heat-response evidence (AHI exhaust fuel delivery, air management, EGT and DOC performance as applicable) and actual restriction evidence. Distinguish soot loading from other restriction causes. Never command an unsafe regeneration; follow approved service disposition.",
 secondResult:"Pressure feedback or sensing-path discrepancy / unresolved",
 secondTitle:"Isolate DPF pressure feedback and sensing fittings",
 second:"Use current sensor/circuit evaluation to compare actual pressure and reported response. With exhaust safely cooled and isolated, inspect applicable tubes and ports for leakage, blockage, routing or condensate. In a matching K18013154 one-box system document fitting leaks, damaged/seized threads and specified tightness even after guided No Fault Found. No generic torque, pinout or direct pressure into the sensor. Isolate the actual failed boundary before repair.",
 repair:"Correct only the established DPF pressure-sensing, restriction or supported regeneration defect using current OEM service direction. Never bypass emissions controls, reset soot estimates without completed authorized service or force regeneration.",
 retestTitle:"Repeat the applicable DPF pressure and monitor assessment",
 retest:"Repeat the original failed pressure/soot or signal test under comparable authorized conditions. Record pressure response, relevant soot estimate, fitting integrity and completed original monitor/inhibit outcome; no reset or cleared code alone is a pass.",
 verify:"Verify the exact original fault independently with a fresh scan and completed applicable monitor. Reassess the other pressure or restriction code separately; keep unsafe or incomplete investigations open."
};
addProfile(dpfFunctionalCodes,dpfCommon,"soot",code=>code==="P245364"?"DPF pressure feedback plausibility":"DPF soot restriction",{P245364:{subsystem:"dpf_pressure_plausibility",verifyLabel:"DPF pressure-feedback monitor",confirmTitle:"Confirm DPF pressure feedback plausibility fault",checkTitle:"Compare DPF pressure feedback with actual restriction evidence",firstTitle:"Investigate actual restriction only after feedback is validated"}});
for(const code of dpfFunctionalCodes){
 const p=nextProfiles[code];
 p.category="Aftertreatment · DPF pressure / soot";
 p.routingVersion=1;
 p.steps=p.steps.map(s=>{
  const step={...s,aftertreatmentFocus:code};
  if(step.id==="functional_soot_compare"){
   step.transitions={...s.transitions,"PTT no fault found; pressure path still needs evaluation":"soot_second","No abnormality established":stop("Keep the original monitor open. Review actual pressure sensing path and applicable fitting checks; no fault found is not a completed diagnosis.")};
   step.choices=Object.keys(step.transitions);
  }
  return step;
 });
}

const pmTip=candidate("aftertreatment","pm_tip","pm_sensor_tip","PM sensor","PM sensor monitor",{
 confirmTitle:"Check PM sensor code and applicable software",
 confirm:"Save P1031-00 and related P24DA, supply, communication and DPF faults, including the Confirmed flag. Identify emissions and SCR layout. For vertical SCR common-rail US17+OBD16/18, review KC-274 before sensor replacement. Cool exhaust before handling.",
 checkTitle:"Review software status and PM sensor evidence",
 check:"For the applicable KC-274 configuration, check current applicability of PI0883 first; if not applicable, review FSB 284-067. Record EMS/ACM calibration, active and confirmed status, related faults and sensor readiness. If software is current or outside that scope, use the current PM sensor troubleshooting procedure. Resolve relevant supply or communication faults separately.",
 firstResult:"Applicable software correction required",firstTitle:"Complete the authorized software direction",
 first:"Confirm which authorized software correction is required, the affected module and programming prerequisites. Record the applicable direction and pre-programming status. Perform the actual programming once in the correction step with approved equipment and stable power.",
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
 check:"Check DEF level, frozen or contaminated fluid, visible leaks and applicable tank/pump/inlet screens and filters. Follow current OEM bulletin and campaign direction. Evaluate DEF quality and approved dosing quantity (PTT 2589-08-03-05 subsections 1–3 where applicable), including deposit inspection after safe isolation. If DEF checks fail, record the abnormal finding and isolate that boundary first. If DEF passes, evaluate NOx sensor condition, readiness and related faults before the applicable emissions/turbo-specific SCR assessment. Record relevant readings and the applicable test verdict. Transient ppm values alone do not establish catalyst efficiency.",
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
nextProfiles.P20EE00.routingVersion=13;

const guSource={sourceTitle:"Technician-supplied 2016 Mack GU EMS scan, 2026-12-10",sourceReference:"Case-derived definition; OEM procedure not independently verified.",applicability:"Confirm EMS, engine, emissions and installed configuration; report clock unreliable."};
addProfile(["P05E400"],{...brakeSource,...guSource,confirmTitle:"Identify park brake input circuit",confirm:"Chock wheels and secure vehicle before changing park brake state. Confirm EMS P05E400 definition and whether the installed input is hardwired or received over a network.",checkTitle:"Compare park brake state and scan input",check:"With vehicle secured, use the approved stationary application/release test. Record physical park brake state, source controller parameter and EMS received state. If hardwired, record signal voltage in both states at the documented test point.",firstResult:"Source input remains low or disagrees with brake state",firstTitle:"Isolate source switch or signal circuit",first:"Identify documented supply, return and signal. Check supply and return under applicable load and signal response in both states. Isolate power before resistance testing; never bypass brake interlocks.",secondResult:"Source state correct but EMS state incorrect",secondTitle:"Trace receiving input or message",second:"Confirm actual signal route and compare source and EMS values. For network input check message availability and configuration; for hardwired input check documented harness boundary.",repair:"Correct only proven source, wiring or receiving input defect.",retest:"Repeat secured stationary application/release comparison and fresh scan.",verify:"Verify park brake indication and applicable interlocks before return to service."},"parkBrakeLow","Park brake sensor/switch circuit low");
nextProfiles.P05E400.category="Electrical · park brake input";
addProfile(["P103C00"],{...scrEfficiency,...guSource,sourceUrl:"",confirmTitle:"Confirm SCR efficiency and inducement status",confirm:"Save current EMS scan. Record P103C00 and P20EE00 status, inducement warning and any remaining derate. Identify installed SCR system. Review P24F700 independently if present; do not assume a causal relationship.",checkTitle:"Review SCR monitor and inducement evidence",check:"Read SCR monitor completion and verdict, inlet/outlet NOx readiness, exhaust temperatures and DEF dosing evidence using the applicable OEM test. Record actual values and test conditions. Compare current P20EE00 status; do not calculate efficiency from transient readings.",firstResult:"SCR monitor failed or related efficiency fault remains",firstTitle:"Investigate SCR efficiency concern",first:"Use the applicable P20EE00 investigation; verify DEF quality and delivery, exhaust integrity, sensor readiness and monitor conditions. Retain independent inducement evidence.",secondResult:"SCR monitor passes but inducement remains",secondTitle:"Review remaining inducement conditions",second:"Record remaining active faults, monitor completion and inducement state. Consult current vehicle-specific recovery criteria; do not bypass or reset inducement as a substitute for repair.",repair:"Correct only the demonstrated underlying defect using authorized procedures.",retest:"Repeat the applicable SCR assessment and record fresh monitor verdict and inducement status.",verify:"Confirm applicable monitor completion and original complaint resolved; keep remaining inducement open."},"scrInducement","SCR catalyst efficiency inducement");
nextProfiles.P103C00.category="Aftertreatment · SCR inducement";
addProfile(["P113712"],{...loadProfile("oil thermostat solenoid","high_voltage","EMS"),...guSource,visual:"oil_thermostat_reference",confirmTitle:"Identify oil thermostat feed and driver circuit",confirm:"Secure truck and allow engine to cool. Confirm exact EMS short-to-battery definition and wiring diagram. Identify supply and control terminals and switching type; normal supply voltage is not a short.",checkTitle:"Measure isolated Y110 solenoid resistance",check:"For the confirmed 2016 Mack GU reference, switch power off, disconnect Y110 and verify absence of voltage. Measure resistance across component terminals 1 and 2; supplied Tech Tool target is 6.5–11.5 ohms. Record actual resistance and confirm applicable test conditions. Technician confirms schematic assignment: Y110 pin 2 fused supply, pin 1 ECM control. The supplied measurement table reverses these; confirm connector orientation before voltage tests.",firstResult:"Isolated resistance outside confirmed 6.5–11.5 ohm range",firstTitle:"Confirm abnormal solenoid resistance",first:"Repeat isolated measurement with meter lead compensation and confirmed test conditions. Follow the applicable component isolation and repair verification procedure; resistance alone does not establish a short to battery.",secondResult:"Isolated resistance within confirmed range",secondTitle:"Isolate unintended supply on the control circuit",second:"Reference identifies F43 15 A, EI/X11:21 and ECM EB:53. For this reference, Y110 pin 2 is fused supply through X11:21 and pin 1 is control to EB:53, as confirmed by technician and schematic. Confirm connector orientation and wiring before energized tests. Use approved isolation and voltage checks; never apply external power."},"oilThermostatHigh","Oil thermostat circuit short to battery");
nextProfiles.P113712.category="Electrical · oil thermostat";

const ahiFuel={
 system:"aftertreatment",subsystem:"ahi_fuel_supply",visual:"ahi_fuel_boundary",repairLabel:"AHI fuel delivery",verifyLabel:"AHI fuel supply operation",
 confirmTitle:"Confirm P20DC00 and AHI fuel architecture",confirm:"Save exact EMS status including OEM Confirmed flag, related fuel faults and event data. Identify installed AHI module, nozzle flow type and current procedure. Secure the truck, cool exhaust and follow fuel isolation. Inactive-only events do not authorize replacement; investigate a separate regeneration complaint independently.",
 initialFindings:{"Applicable definition and test procedure confirmed":"ahiFuel_compare","Inactive only; current repair conditions not established":stop("Preserve the scan and investigate the independent complaint; a historical AHI code alone does not justify replacement."),"Definition, configuration or safe setup uncertain":stop(missing)},
 checkTitle:"Check fuel supply before the AHI module",check:"Check tank fuel quantity/condition, approved filter type and service condition, supply-line restriction, leakage and air ingress. Inspect for contamination. Use the current approved low-pressure supply test at the documented point; record actual pressure and applicable limits. Only if supply passes, compare the issued AHI command and actual response under approved conditions. Reuse still-current equivalent same-case results as reference, not automatic proof. No opening pressurized lines.",
 firstResult:"Upstream fuel delivery or contamination abnormal",firstTitle:"Isolate upstream fuel supply",first:"Use the applicable supply procedure to localize filter restriction, incorrect seals, air ingress, contamination or delivery loss. Record the actual test/inspection and affected location; do not replace multiple parts from a code. If supply passes after further testing, record the passing result before evaluating AHI response.",
 secondResult:"Fuel supply acceptable; AHI command or response abnormal",secondTitle:"Isolate AHI fuel control",second:"Use the current approved AHI module/function test for the actual nozzle flow type and available command/response. Localize the failed module, fuel/air line or electrical boundary as indicated. Before concluding a module defect, evaluate upstream fuel and air supply contamination using current OEM direction. Do not substitute DEF tests or infer a stuck valve from a missing command.",
 extraCompareFindings:{"AHI command absent or test prerequisites unmet":stop("Establish why an authorized AHI command is unavailable; do not condemn the module."),"Supply criteria or response method unavailable":stop("Obtain the current applicable supply and response procedure before judging a module.")},
 repair:"Correct the documented fuel supply, contamination, AHI module or line/circuit defect once. Follow applicable cleaning, priming and leak checks. Use current OEM line reuse, handling and installation direction; do not replace unrelated parts.",
 retestTitle:"Repeat approved AHI fuel supply and response test",retest:"Repeat the failed test under comparable authorized conditions; record repeat fuel supply, actual commanded AHI response and original monitor outcome. Save fresh EMS status. Do not force a regeneration without the applicable safe service procedure.",
 verify:"Confirm the original AHI fault and independent complaint outcome under the applicable monitor conditions. Keep incomplete or recurring faults open; clearing codes is not proof of repair.",
 ...MACK_AHI_REFERENCE,sourceReference:"CBR-2157 p.3 lists exact P20DC00; evaluate fuel supply before current PTT module diagnostics. Not a VIN-specific fault tree."
};
const ahiPurge={...ahiFuel,subsystem:"ahi_air_purge",visual:"ahi_purge_boundary",repairLabel:"fuel air purge",verifyLabel:"fuel air purge operation",
 confirmTitle:"Identify exhaust fuel air purge valve",confirm:"Save exact EMS P24F700 active/Confirmed status, related faults and event data. Identify installed air purge and fuel dosing architecture; verify high/low-flow injector and current OEM test. Secure the truck, cool exhaust and follow approved pneumatic and fuel isolation. This is exhaust fuel dosing, not DEF dosing.",
 initialFindings:{"Applicable definition and test procedure confirmed":"ahiPurge_compare","Inactive only; current repair conditions not established":stop("Preserve the event. If regeneration is still unsuccessful, continue the applicable symptom/nozzle evaluation separately; do not condemn the purge valve from this history."),"Definition, configuration or safe setup uncertain":stop(missing)},
 checkTitle:"Compare purge command and actual response",check:"First inspect the applicable purge air line for moisture, oil, debris, restriction or leakage; confirm correct oil-coalescing air-dryer filter and approved air supply configuration. Check fuel aeration by an approved procedure if indicated. Measure purge air supply at the documented point using current criteria. An observed upstream defect can be investigated before commanding purge. If supply passes, confirm the stationary test prerequisites and actual issued command, then record response. No forced regeneration or disconnection under pressure.",
 firstResult:"Air supply absent or outside applicable criteria",firstTitle:"Isolate purge air supply restriction or loss",first:"Check applicable upstream air supply and regulation; localize restriction, leaks, oil/water or debris in the purge line. Verify the correct coalescing cartridge and regulator configuration. Safely depressurize before disconnection. Follow current service direction on any required maintenance; if supply passes after further tests, record the result before evaluating purge response.",
 secondResult:"Air supply acceptable but purge response abnormal",secondTitle:"Isolate purge valve and control boundary",second:"Use the actual authorized AHI module/purge test. Distinguish an issued command with abnormal response from an unissued command. Localize the AHI module, documented line/passage or electrical boundary. Check applicable upstream air and fuel contamination before concluding module failure. Identify correct nozzle flow type; no jumpering or pressure-line disconnection under load.",
 extraCompareFindings:{"Air supply contamination or restriction observed":"ahiPurge_first","Purge command absent or test prerequisites unmet":stop("Establish the OEM test prerequisites and reason the command is unavailable; do not condemn the valve."),"Pressure criterion or response method unavailable":stop("Obtain the applicable pressure criterion and authorized response test; no purge defect is established.")},
 repair:"Correct only the documented air supply, passage, module or control defect. Follow approved isolation and current cleaning, leak checks and installation direction; no automatic module or nozzle replacement.",
 retestTitle:"Repeat authorized fuel air purge functional test",retest:"Repeat the original applicable test at comparable conditions. Record actual air supply pressure, command and purge response, fresh EMS status and original monitor outcome. Do not force regeneration.",
 verify:"Verify original purge fault and complaint under the applicable completed monitor conditions; keep independent SCR, DPF and fuel faults open.",
 sourceReference:"CBR-2157 page 3 identifies P24F700 and the air supply/module boundaries. K17696792 gives scoped supplemental checks if guided diagnostics find no fault; not a VIN-specific repair procedure.",
 relatedSources:[{title:"K17696792 · P24F6-00/P24F7-00 supplemental purge-air checks",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225682-0001.pdf",scope:"Historical US14+OBD15 and newer, model year 2016 and newer; public 2022 copy, article last changed January 2019. Confirm actual build, nozzle flow type and current service direction.",note:"When applicable guided diagnostics find no fault, check actual air pressure, contamination/restriction, correct coalescing filter and fuel aeration. The article's 32 psi (221 kPa) is scoped to its documented test; never use as a universal limit."}]
};
addProfile(["P20DC00"],ahiFuel,"ahiFuel","Aftertreatment hydrocarbon injector fuel supply");
addProfile(["P24F700"],ahiPurge,"ahiPurge","Exhaust aftertreatment fuel air purge valve stuck closed");
// The opposite valve states share supply checks, not the functional verdict.
// Preserve the exact fault identity in each step and each fault-scoped record.
const ahiPurgeOpen={...ahiPurge,
 confirmTitle:"Confirm purge valve stuck-open concern",
 confirm:ahiPurge.confirm.replace("P24F700","P24F600")+" Review whether purge continues when the applicable procedure expects it to end.",
 checkTitle:"Inspect air supply and check purge shutoff",
 check:ahiPurge.check+" Record whether purge stops when commanded off; a loss of purge is not proof of stuck open.",
 secondTitle:"Localize unintended purge or nozzle fault",
 second:"Use the authorized AHI purge test for the installed equipment. Record the off command and actual continued purge or failed shutoff result. Separate module shutoff failure from a nozzle, delivery passage or control-circuit defect using the applicable procedure. Review upstream air and fuel contamination before module correction.",
 repair:ahiPurge.repair+" For a supported nozzle or line concern, follow current OEM nozzle and fuel/air line cleaning or replacement requirements. CBR-2157 identifies nozzle replacement and line cleaning as a scoped service direction; verify it applies.",
 retestTitle:"Verify purge occurs and shuts off correctly",
 retest:ahiPurge.retest+" Include commanded off and actual cessation of purge in the original applicable repeat result.",
 sourceReference:"CBR-2157 page 3 lists exact P24F600; evaluate air supply, nozzle and AHI module. K17696792 provides scoped supplemental checks; confirm current procedure."
};
const ahiInjectorOpen={...ahiFuel,
 subsystem:"ahi_injector_stuck_open",repairLabel:"AHI injector shutoff",verifyLabel:"injector shutoff",
 confirmTitle:"Confirm exhaust fuel injector stuck-open concern",
 confirm:ahiFuel.confirm.replace("P20DC00","P20CF7A")+" Check for signs of unintended exhaust fuel delivery. If fuel leakage, smoke or unsafe exhaust heat is suspected, stop functional testing and secure the vehicle.",
 checkTitle:"Inspect fuel supply and check injector shutoff",
 check:ahiFuel.check+" If safe under the current OEM test, record commanded off and actual unintended delivery or failed shutoff; do not infer leakage solely from the code.",
 secondTitle:"Localize unintended exhaust fuel delivery",
 second:"Use the authorized AHI function/shutoff test for the installed nozzle and module. Separate abnormal actual delivery with an off command from an upstream supply or control issue. Check the fuel/air line, module and circuit only as directed; evaluate air and fuel contamination before module replacement. Stop testing if uncontrolled fuel delivery is suspected.",
 retestTitle:"Repeat approved injector shutoff assessment",
 retest:ahiFuel.retest+" Record normal shutoff as well as commanded delivery; verify the original monitor.",
 sourceReference:"CBR-2157 page 3 lists exact P20CF7A; evaluate fuel supply and AHI module. Confirm exact current OEM shutoff assessment."
};
const ahiInjectorClosed={...ahiFuel,
 subsystem:"ahi_injector_stuck_closed",repairLabel:"AHI injector delivery",verifyLabel:"exhaust fuel injection",
 confirmTitle:"Confirm exhaust fuel injector stuck-closed concern",
 confirm:ahiFuel.confirm.replace("P20DC00","P20D000")+" Identify the actual seventh-injector assembly; confirm nozzle and module configuration.",
 checkTitle:"Inspect fuel supply and check commanded delivery",
 check:ahiFuel.check+" Record the issued delivery command and absent or insufficient response; an absent command is not a plugged injector.",
 secondTitle:"Localize missing exhaust fuel delivery",
 second:"Use the applicable AHI delivery test to distinguish the dosing module from a restricted fuel/air line, nozzle or control circuit. Record actual command, response and isolated boundary. Evaluate upstream air and fuel contamination before concluding module failure. Follow current nozzle/line service direction; no improvised spraying, no energized disconnection.",
 repair:ahiFuel.repair+" If the nozzle or delivery line is implicated, verify applicable nozzle and fuel/air line service requirements; CBR-2157 identifies scoped nozzle replacement and line cleaning direction.",
 retestTitle:"Repeat approved commanded delivery test",
 retest:ahiFuel.retest+" Verify actual commanded delivery and normal shutoff at the specified test conditions.",
 sourceReference:"CBR-2157 page 3 lists exact P20D000, module evaluation and nozzle/line service direction. Confirm current applicable nozzle and line procedure."
};
addProfile(["P24F600"],ahiPurgeOpen,"ahiPurge","Exhaust aftertreatment fuel air purge valve stuck open");
addProfile(["P20CF7A"],ahiInjectorOpen,"ahiFuel","Exhaust aftertreatment fuel injector A stuck open");
addProfile(["P20D000"],ahiInjectorClosed,"ahiFuel","Exhaust aftertreatment fuel injector A stuck closed");
for(const [code,prefix] of [["P20DC00","ahiFuel"],["P24F700","ahiPurge"],["P24F600","ahiPurge"],["P20CF7A","ahiFuel"],["P20D000","ahiFuel"]]){
 const p=nextProfiles[code],purge=prefix==="ahiPurge",nozzle=["P24F600","P20D000"].includes(code),variant=["P24F600","P20CF7A","P20D000"].includes(code);
 p.category=purge?"Aftertreatment · fuel air purge":variant?"Aftertreatment · AHI injector":"Aftertreatment · AHI fuel supply";
 p.steps=p.steps.map(s=>{
  const next={...s,ahiFocus:code,ahiFamily:prefix};
  if(code==="P20CF7A"&&s.id==="functional_ahiFuel_compare"){next.transitions={"Uncontrolled fuel delivery or unsafe exhaust condition":stop("Stop functional testing. Secure the truck and obtain the current authorized safe isolation and inspection procedure."),...s.transitions};next.choices=Object.keys(next.transitions);}
  if(s.id==="functional_"+prefix+"_second"){
   const transitions={...s.transitions};
   delete transitions["Defect identified by applicable tests"];
   next.transitions={"Localized line or circuit defect identified":prefix+"_isolate","AHI module defect confirmed; upstream air and fuel evaluated":prefix+"_isolate",...(nozzle?{"Nozzle defect confirmed; applicable line service reviewed":prefix+"_isolate"}:{}),...transitions};
   next.choices=Object.keys(next.transitions);
  }
  return next;
 });
 p.routingVersion=variant?10:purge?9:8;
}
const ahiPressure={...ahiFuel,...MACK_AHI_REFERENCE,
 subsystem:"ahi_pressure_feedback",visual:"ahi_pressure_feedback",repairLabel:"AHI pressure or feedback",verifyLabel:"AHI pressure feedback and original monitor",
 confirmTitle:"Identify AHI pressure sensor and test boundary",
 confirm:"Save exact EMS P20DE00 active/Confirmed status and event data; identify the installed AHI pressure sensor and current test procedure. Confirm safe isolation and the documented reference connection. This is exhaust fuel dosing, not DEF or engine rail pressure.",
 initialFindings:{"Applicable definition and test procedure confirmed":"ahiPressure_compare","Inactive only; current repair conditions not established":stop("Preserve the event and investigate any independent regeneration complaint."),"Definition, configuration or safe setup uncertain":stop(missing)},
 checkTitle:"Compare actual AHI pressure and reported feedback",
 check:"First check fuel condition and filters, air supply/coalescing filter, external leaks, contamination and damaged air/fuel lines. If safe under current PTT guidance, compare reported pressure with the approved equivalent reference during the specified operating/test condition. Record actual pressure, units, scan reading, command/operating state and applicable criteria. Do not assume the reference is fuel supply pressure; use the exact test point. Stop if uncontrolled fuel, unsafe heat or leakage is suspected.",
 firstResult:"Actual pressure or delivery abnormal with valid feedback",firstTitle:"Isolate actual AHI supply or delivery issue",
 first:"Use the current approved air/fuel supply and AHI delivery procedure to isolate the observed restriction, leakage, supply/regulator, nozzle or fuel/air line concern. If current procedure establishes an AHI module fault, document the actual module test and upstream air/fuel contamination review. If actual pressure instead meets criteria but feedback disagrees, record the independent comparison before testing the sensor.",
 secondResult:"Reported pressure disagrees with approved reference",secondTitle:"Isolate pressure-sensor feedback",
 second:"Confirm the installed sensor technology and current approved reference, supply/return, signal and connector tests. Distinguish sensor error from external wiring or controller input; do not infer sensor failure from low actual pressure or import DEF sensor specifications.",
 extraCompareFindings:{"Visible supply or delivery defect observed":"ahiPressure_first","Reference or test condition unavailable":stop("Obtain the applicable current reference/operating condition; do not guess pressure limits."),"Unsafe fuel delivery, heat or leakage":stop("Stop functional testing and follow the authorized safe isolation and inspection procedure.")},
 repair:"Correct only the documented air/fuel, nozzle/line, module or pressure feedback defect; record the actual repair. Verify current nozzle and line cleaning/reuse requirements and approved leak checks.",
 retestTitle:"Repeat actual and reported pressure comparison",
 retest:"Repeat the original applicable comparison at documented comparable conditions. Record independent reference and scan readings, command/operating state, current monitor verdict and fresh status. Do not force regeneration.",
 verify:"Verify the original pressure feedback/monitor and complaint after the repeat test. Keep separate circuit and delivery faults open.",
 sourceReference:"CBR-2157 page 3 directs P20DE00 to PTT diagnostics; pressure sensor, air supply and nozzle/air-fuel lines are candidates. The 2021 historical guide additionally lists fuel supply and AHI module. Use current service direction."
};
addProfile(["P20DE00"],ahiPressure,"ahiPressure","Exhaust aftertreatment fuel pressure sensor range/performance");
nextProfiles.P20DE00.category="Aftertreatment · AHI pressure feedback";
nextProfiles.P20DE00.routingVersion=10;
nextProfiles.P20DE00.steps=nextProfiles.P20DE00.steps.map(s=>{
 const n={...s,ahiPressureFocus:"P20DE00"};
 if(s.id==="functional_ahiPressure_first"){
  const transitions={"Supply, nozzle or line defect identified":"ahiPressure_isolate","AHI module defect confirmed; upstream air and fuel evaluated":"ahiPressure_isolate",...s.transitions};
  delete transitions["Defect identified by applicable tests"];
  n.transitions=transitions;n.choices=Object.keys(transitions);
 }
 return n;
});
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
addProfile(["PSID200FMI9"],{...network,confirmTitle:"Identify reporting ECU and EMS MID128 message path",confirm:"Save current full scan. Identify whether MID140, MID144, MID223 or MID216 reports PSID 200 FMI 9; confirm MID128 is the EMS source on this build. Identify exact message and actual bus/gateway before testing; MID alone does not prove J1939. Review power/reset faults and event timestamps.",sourceTitle:"Technician-supplied Mack GR PTT report, 2026-11-30",sourceReference:"MID144 PSID200 FMI9, data link MID128; exact bus and calibration require confirmation.",applicability:"Report-specific candidate; verify current vehicle topology and OEM procedure."},"network","Reporting controller to EMS data-link update");

const chuSource={sourceTitle:"Technician-supplied Mack CHU PTT report, 2026-12-01",sourceReference:"Historical inactive fault; exact procedure and configuration require OEM confirmation.",applicability:"2016 Mack CHU case evidence only; confirm installed configuration."};
// Reuse the existing dual-offline investigation stages only for engine ECU
// communication faults, never for a single missing reductant-quality sensor.
const dualOffline=nextProfiles.U010087;
const acmOfflineReference={title:"Mack K43056254 · ACM not visible in Tech Tool",url:"https://oemdtc.com/tsb/10134780/",scope:"Historical 2018 article for listed Mack chassis and emissions; only if ACM is actually offline.",note:"Confirm current module supply, ground, tool and data-link conditions before considering module replacement. Do not apply historical pinouts or programming steps universally."};
for(const [code,source] of [["U114600","ECM on engine subnet"],["U010000","EMS"]]){
 addProfile([code],{...network,...chuSource,
  relatedSources:[acmOfflineReference],
  confirmTitle:"Review ACM and "+source+" availability",confirmVisual:"ems_acm_availability",
  confirm:"Save the current full scan and event evidence. Check whether EMS and ACM respond independently, and whether other ECUs respond. Identify the actual network and gateway. A stored ACM-reported communication code does not prove the ACM is offline now.",
  initialFindings:{"Source offline or resetting":"network_first","Source online or event historical":"network_compare","Engine ECU and aftertreatment ECU both offline; other controllers respond":"network_shared_first","Several controllers do not respond or scan connection is uncertain":"network_compare","Unsafe to test":stop("Secure vehicle before testing.")},
  extraCompareFindings:dualOffline.extraCompareFindings,extraSteps:dualOffline.extraSteps,extraFirstFindings:dualOffline.extraFirstFindings,
  firstTitle:dualOffline.firstTitle,first:dualOffline.first,second:dualOffline.second,repair:dualOffline.repair,retest:dualOffline.retest,verify:dualOffline.verify
 },"network","ACM communication with "+source);
}
addProfile(["U02A200"],{...network,...chuSource,
 sourceTitle:"Mack GDC21-008 · reductant quality module communication",
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10194923-0001.pdf",
 sourceReference:"May 24, 2021; exact U02A2-00. Historical case definition remains case-derived; current OEM applicability is required.",
 applicability:chuSource.applicability+" GDC21-008 and GDC21-001 cover US13–US20 emissions; confirm actual system and current service direction.",
 relatedSources:[{title:"Mack GDC21-001 · ACM power and smart-sensor communication pattern",url:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10190010-0001.pdf",scope:"February 9, 2021; US13–US20. Applicable ACM power/ground and related smart-sensor pattern.",note:"When matching supply and sensor communication faults occur together, verify ACM loaded feeds, returns and battery condition before isolating an individual sensor. No module or sensor replacement is authorized by the code combination."}],
 confirmTitle:"Review ACM and reductant quality module availability",
 confirm:"Save full scan and compare event timestamps. Establish whether the ACM responds and whether only the reductant quality module or several ACM smart sensors are missing. Inspect documented connector retention, corrosion, backed-out terminals and harness damage using approved shutdown procedures. Confirm installed sensor, reporting ECU and current service information.",
 initialFindings:{"Source offline or resetting":"network_first","Source online or event historical":"network_compare","Several ACM smart sensors missing or ACM supply faults present":"network_first","Unsafe to test":stop("Secure vehicle before testing.")},
 check:"Compare ACM availability and reductant quality module status with other smart sensors. Review local supply and reset evidence, actual message path, and event timing. Check the applicable software configuration only after electrical and connector evidence.",
 firstTitle:"Prove ACM and reductant quality module supplies",
 first:"If ACM supply faults or several smart sensors are affected, first measure documented ACM feeds and loaded ground drops and verify battery condition. Then isolate the reductant quality module's own supply and return using the applicable diagram and approved tests. Do not assume a shared feed or apply external power.",
 second:"When applicable feeds and returns pass, isolate the actual smart-sensor communication path and connectors. Confirm current software and use authorized Tech Tool guided diagnostics. Do not substitute generic CAN termination or a sensor replacement for the correct test.",
 retest:"Repeat the failed electrical or message test. Save ACM and reductant quality module availability, other implicated smart-sensor status and a fresh scan. Confirm each fault independently."
},"network","ACM communication with reductant quality module");
addProfile(["U000188"],{...network,...chuSource,confirmTitle:"Inspect TGW backbone 2 communication status",confirm:"Save scan and identify affected controllers and actual backbone 2 topology. Check current bus-off status and related reset events; do not assume diagnostic connector represents this segment.",initialFindings:{"TGW or other source offline":"network_first","Controllers online or historical event":"network_compare","Unsafe to test":stop("Secure vehicle before testing.")}},"network","TGW backbone 2 bus off");
addProfile(["P113713"],{...loadProfile("oil thermostat solenoid","open","Engine controller"),...chuSource,visual:"oil_thermostat_reference",confirmTitle:"Inspect oil thermostat connector and harness",confirm:"Secure vehicle, switch off and allow engine to cool. Inspect connector and wiring for oil, loose terminals and damage. Reference circuit shown is from one documented 2016 vehicle; confirm applicability and test conditions before using terminal identifiers.",checkTitle:"Measure isolated solenoid resistance",check:"Disconnect solenoid with circuit de-energized and verify absence of voltage. Measure across component terminals 1 and 2 only if the reference configuration matches. Technician-supplied range: 6.5–11.5 ohms; confirm applicable test temperature and specification before judging. Record actual resistance.",firstResult:"Resistance outside confirmed range",firstTitle:"Confirm solenoid resistance defect",first:"Verify meter lead compensation, terminal contact, test temperature and applicable limit; repeat isolated measurement. Do not condemn the solenoid without confirming the result.",secondResult:"Resistance within confirmed range",secondTitle:"Check supply and control wiring",second:"For the confirmed reference circuit, check fuse F43 (15 A) and supply at solenoid terminal 2 under approved conditions. Isolate and de-energize before checking continuity from terminal 1 to engine controller EB:53. Confirm this pin assignment applies to the vehicle. Check connector X11 terminal 21 on supply path. Do not jumper the driver or apply external power.",initialFindings:{"Connector or harness concern found":"load_second","No visible defect":"load_compare","Unsafe to inspect":stop("Allow engine to cool and secure vehicle.")},retest:"Repeat the original failed measurement under confirmed conditions and verify commanded operation. Record fresh fault status."},"load","Oil thermostat circuit open");
addProfile(["B100213"],{...network,...chuSource,confirmTitle:"Inspect TGW2 GPS antenna and cable",confirm:"Inspect accessible antenna and cable for damage or loose connections with ignition off. Confirm antenna type and approved coax test before disconnecting or measuring.",checkTitle:"Compare GPS reception and antenna fault status",check:"Use approved TGW diagnostics to compare reception and antenna circuit status under suitable sky visibility. Do not apply external voltage or generic resistance limits to active antennas.",firstResult:"Antenna or cable defect suspected",firstTitle:"Isolate antenna and cable",first:"Use approved antenna/coax checks for the installed type. Inspect connectors and routing; do not short antenna bias supply.",secondResult:"Antenna path passes but TGW reports fault",secondTitle:"Check TGW antenna input",second:"Verify TGW supplies and approved antenna input diagnostics before considering module repair.",initialFindings:{"Visible antenna or cable concern":"network_first","No visible concern or historical event":"network_compare","Unsafe to inspect":stop("Secure vehicle before testing.")}},"network","TGW2 GPS antenna open");
addProfile(["SPN1043FMI2"],{...network,...chuSource,confirmTitle:"Review ABS internal sensor supply and related faults",confirm:"Save ABS scan and inspect accessible ABS power and return connections. Identify controller and internal sensor supply definition; do not assume an external 5 V circuit.",checkTitle:"Compare ABS supply status and documented feeds",check:"Review controller internal supply status and related sensor faults. Verify documented external feeds and returns under approved conditions.",firstResult:"External feed or return abnormal",secondResult:"External supplies pass but internal supply fault recurs",secondTitle:"Check controller-specific internal supply procedure",second:"Use the ABS manufacturer pinpoint procedure to distinguish internal supply and any documented external load. Do not probe unidentified internal circuits.",initialFindings:{"Power or ground concern":"network_first","No visible concern or historical event":"network_compare","Unsafe to inspect":stop("Secure vehicle before testing.")}},"network","ABS internal sensor voltage supply");
addProfile(["PSID230FMI5"],{...shutdown,...chuSource,confirmTitle:"Inspect VECU supply and shutdown history",confirm:"Save MID144 PSID230 FMI5 event and review battery isolation, key-off timing and related resets. Inspect accessible documented feeds and returns. FMI5 is not FMI9; confirm exact controller procedure.",initialFindings:{"Supply interruption or connector concern":"shutdown_first","No visible concern or historical event":"shutdown_compare","Unsafe to inspect":stop("Secure vehicle before testing.")}},"shutdown","VECU critical MSW or improper shutdown FMI5");

// KC-2116 rev 8, 5 July 2023, pages 3–4. Preserve the existing focused
// investigation and verification engine; outlet NOx is not interchangeable with inlet.
const outletNox={
 system:"aftertreatment",subsystem:"outlet_nox_sensor",visual:"outlet_nox_sensor",repairLabel:"outlet NOx",verifyLabel:"outlet NOx operation",
 sourceTitle:"Mack KC-2116 rev 8 · NOx sensor troubleshooting",
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2023/MC-10238787-0001.pdf#page=3",
 sourceReference:"July 5, 2023 public guide, pp. 3–4; distinguish internal sensor faults from potential sensor failure.",
 applicability:"Case-derived catalog definition retained. Historical guide covers US10+OBD13 and newer at publication; confirm current VIN, emissions, installed outlet sensor, software and OEM service direction.",
 confirmTitle:"Confirm outlet NOx sensor identity and current fault status",
 confirm:"Save the EMS scan, exact code, active status and OEM Confirmed flag. Identify the downstream NOx sensor (NOx2), emissions and current OEM procedure. Do not interchange inlet and outlet sensors or cut the integral harness. Do not interpret sensor readings before readiness.",
 checkTitle:"Review current OEM outlet NOx evaluation",
 check:"Review the current applicable KC-2116 category and status. Verify readiness and related supply or communication evidence. Use the documented test or service direction; do not infer a failed sensor from a historical code.",
 firstResult:"Applicable OEM internal-failure direction and active or confirmed status documented",
 firstTitle:"Confirm authorized outlet sensor correction",
 first:"Confirm the exact current outlet-sensor service instruction and applicable fault status. Only proceed with the authorized repair if those conditions are established. Do not replace the inlet sensor based on this fault.",
 secondResult:"External supply or communication defect indicated",
 secondTitle:"Isolate the documented external circuit",
 second:"Inspect the documented outlet connector and harness for heat, chafe, contamination and terminal damage. Use the applicable smart-sensor power, return and data-link procedure; localize the actual failed external boundary. Do not ohm-test internal sensing or heater elements, apply external power, or assume a generic bus termination value.",
 repair:"Correct the supported external circuit defect or carry out the current authorized outlet sensor repair. Record the affected assembly or localized external defect and the correction actually performed. Confirm required configuration or installation information.",
 retestTitle:"Repeat applicable outlet NOx evaluation",
 retest:"Repeat the original applicable OEM evaluation or the failed external-circuit check under the prescribed conditions. Record readiness and the original test outcome. A cleared or unready sensor is not a pass.",
 verify:"Confirm the original outlet fault is resolved with the prescribed completed verification. Record a fresh scan and original fault/complaint outcome. Keep other sensor, catalyst and communication faults independent."
};
addProfile(["P22FE00","P229E13","P220F93","P22A600","P22A313"],outletNox,"outletNox","Outlet NOx · internal-failure category");
addProfile(["P225E00"],{...outletNox,
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2023/MC-10238787-0001.pdf#page=4",
 confirmTitle:"Confirm outlet NOx signal performance concern",
 checkTitle:"Run the applicable OEM outlet NOx evaluation",
 check:"This is a potential sensor failure, not the internal-failure category. For the historical guide, OBD13–16 uses operation 2549-08-03-03; later systems require the currently applicable NOx conversion or exhaust aftertreatment system analysis operation 2589-08-03-18. Confirm available subtests, emissions, architecture, software and current OEM direction. Record actual outlet test verdict and sensor readiness. If the operation is unavailable or the historical no-test alternative appears applicable, obtain current OEM/eService direction; no automatic replacement from test unavailability.",
 firstResult:"Outlet NOx fails applicable evaluation; current repair direction confirmed",
 firstTitle:"Confirm outlet NOx evaluation failure",
 first:"Review the completed applicable test and current OEM repair direction. Only an applicable outlet-sensor failure supports outlet replacement. An inlet-only failure does not establish this fault's cause.",
 secondResult:"External supply or communication defect indicated",
 extraCompareFindings:{"Outlet evaluation passes or only inlet fails":stop("Preserve the outlet result and review the current fault conditions. Investigate inlet concerns independently; do not replace the outlet sensor from this result."),"Applicable evaluation unavailable":stop("Confirm the current VIN-specific OEM or eService direction. Do not infer sensor failure from an unavailable test.")}
},"outletNox","Outlet NOx · potential sensor failure");
for(const code of ["P22FE00","P229E13","P220F93","P22A600","P22A313","P225E00"]){
 const p=nextProfiles[code],potential=code==="P225E00";
 const prefix="outletNox_";
 // The compare stage already establishes the applicable sensor repair direction.
 // Do not repeat that decision in a redundant authorization step.
 p.steps=p.steps.filter(s=>s.id!=="functional_"+prefix+"first").map(s=>{
  const stage={...s,outletNoxFocus:code};
  if(s.id==="functional_"+prefix+"compare"){
   stage.instruction=potential?s.instruction+" Record current active/Confirmed status and any related power or communication concerns. Inactive-only records do not authorize replacement.":s.instruction+" If the current applicable OEM direction authorizes repair from active or Confirmed status, document that direction and actual scan status; an artificial internal-element test is not required.";
   stage.transitions={...s.transitions,[p.firstResult]:prefix+"isolate","Inactive only or current repair direction not established":stop("Record the current fault status and applicable OEM direction. Review intermittent conditions or contact OEM support; do not replace from an inactive-only event.")};
   stage.choices=Object.keys(stage.transitions);
  }
  return stage;
 });
 p.category="Aftertreatment · outlet NOx";
 p.routingVersion=8;
}
// Exact LR engine-protection and performance candidates. Historical service
// publications remain advisory until the current VIN-specific procedure is confirmed.
const overtemp=candidate("cooling","coolant_overtemperature","ect_reference_test","cooling system","coolant temperature",{
 sourceTitle:"Mack GDC18-058 · engine coolant overtemperature",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2020/MC-10173143-0001.pdf",
 sourceReference:"May 10, 2018; exact P0217-00. Multiple cooling-system causes are listed; the included thermostat repair instructions do not establish the failed component.",
 applicability:"Case-derived catalog definition retained. Historical US10–US20 emissions; confirm actual engine and current procedure.",
 confirmTitle:"Protect engine and confirm overtemperature event",
 confirm:"If temperature is unsafe or an active shutdown warning is present, stop safely and shut down as directed. Never open a hot pressurized system. Save the scan and event temperature. Confirm exact EMS code and applicable limits before running any test.",
 checkTitle:"Distinguish actual overheating from incorrect temperature feedback",
 check:"With engine safely cooled, compare indicated temperature against an approved reference and check actual cold coolant level. Review event load and cooling fan command. Use the applicable cooling-system procedure; never deliberately reproduce an unsafe overheating condition.",
 firstResult:"Actual overtemperature or cooling-system defect indicated",
 firstTitle:"Isolate the cooling-system cause",
 first:"When safe, inspect coolant loss, airflow and radiator condition; use current applicable tests for fan operation, thermostat, circulation and other cooling-system boundaries. Consider internal loss or combustion leakage only if evidence supports it. Do not replace a thermostat from this code alone.",
 secondResult:"Temperature feedback inconsistent with approved reference",
 secondTitle:"Isolate coolant temperature feedback",
 second:"Confirm installed sensor and diagram. Compare the documented signal and reference measurement using approved tests. Isolate and de-energize before an authorized resistance check; do not bridge terminals.",
 repair:"Correct only the established cooling or feedback defect. Follow applicable cooling-system filling, bleeding and leak checks.",
 retestTitle:"Verify cooling-system operation safely",
 retest:"Confirm stable temperature within current OEM criteria under authorized safe conditions, fan operation as applicable, no unexplained coolant loss and fresh scan. Stop if temperature becomes unsafe.",
 verify:"Verify original event and repair with current monitor criteria. Do not release an overheating vehicle."
});
addProfile(["P021700"],overtemp,"overtemp","Engine coolant overtemperature");
nextProfiles.P021700.category="Engine · cooling protection";
const offset3=candidate("fuel_supply","injector_offset","injector_balance_cylinder3","cylinder contribution","cylinder 3 injector learning",{
 sourceTitle:"Mack/Volvo K05491041 · injector offset learning",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2018/MC-10134786-9999.pdf",
 sourceReference:"2018 public copy, exact P02D1-00; historical software and cylinder-balance guidance.",
 applicability:"Case-derived catalog definition retained. Historical OBD16 non-common-rail MP7/MP8/MP10; confirm current injection architecture, software and OEM procedure. Do not apply its historical software direction to common rail.",
 confirmTitle:"Confirm cylinder 3 injector learning and architecture",
 confirm:"Save EMS scan, status, event data, injector-related codes and symptoms. Confirm exact cylinder numbering, fuel architecture and software. An offset at its learning limit is not proof of injector failure.",
 checkTitle:"Compare cylinder 3 learning and contribution",
 check:"Use applicable approved cylinder balancing and contribution tests. Record cylinder 3 and comparison cylinders, operating conditions, software and monitor status. For matching OBD16 non-common-rail configurations, review current software guidance before condemning an injector; historical K05491041 references PTT operation 2387-08-03-01.",
 firstResult:"Shared delivery, operating condition or applicable software concern established",
 firstTitle:"Resolve the supported prerequisite",
 first:"Check applicable fuel supply and operating conditions. If current OEM service direction confirms a software concern, use authorized programming and prescribed balance reset/test. Do not reset learning or program solely because a historical article exists.",
 secondResult:"Conditions valid; cylinder 3 contribution remains abnormal",
 secondTitle:"Isolate cylinder 3 contribution fault",
 second:"Follow current applicable contribution and mechanical/electrical pinpoint tests. Distinguish wiring, injector and cylinder mechanical causes. Never open pressurized lines or energize unknown injector circuits.",
 repair:"Correct the documented cause using approved repair and coding procedures.",
 retestTitle:"Repeat cylinder 3 learning and contribution evaluation",
 retest:"Repeat the applicable monitor and contribution test at valid conditions; record fresh cylinder 3 and comparison-cylinder results, software status and fresh scan.",
 verify:"Verify the original complaint and completed monitor; retain independent faults."
});
addProfile(["P02D100"],offset3,"offset3","Cylinder 3 injector offset learning maximum");
nextProfiles.P02D100.category="Engine · injector contribution";
const slowBoost={...turbo,
 sourceTitle:"Mack K86094641 · intermittent P226C slow response",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10210074-0001.pdf",
 sourceReference:"Public copy March 31, 2022; exact P226C-00 tag and historical software improvements. Not a full pinpoint procedure.",
 applicability:"Case-derived catalog definition retained. Historical US14+OBD13/15/16, commonly MY2015–2017; verify current VIN, engine, installed turbo architecture and software.",
 confirmTitle:"Identify slow boost response and applicable architecture",
 confirm:"Save exact P226C-00 scan, event conditions and related boost, EGR or sensor faults. Confirm installed turbo architecture and software. Review the historical K86094641 only if applicable. Do not infer actuator failure from slow boost response.",
 checkTitle:"Compare commanded and actual boost response",
 check:"Use current approved boost and actuator response tests under safe conditions. Record commanded and actual position, actual status/travel graph, boost response and original monitor data. If K04950238 applies, evaluate the Step Test graph, not the green test icon. A slow boost monitor may remain abnormal even if the actuator moves normally.",
 first:"Verify power, return, communication, current software direction and actual installed sweep. If current service information permits, compare an authorized isolated/unloaded actuator test to the installed response; distinguish actuator from turbo mechanism. Inspect applicable cooled assembly for coolant leakage and connector concerns. Never force vanes or apply external power.",
 second:"When position tracks but boost response is abnormal, use approved air-path, charge-air leak, exhaust restriction and pressure-feedback checks. Do not infer a failed turbo from this result alone."
};
addProfile(["P226C00"],slowBoost,"turbo","Turbo boost control slow response");
const turboExactCodes=["P004607","P226C00","U010C00","P006964"];
const vgtFunctionReference={title:"Mack/Volvo K04950238 · VGT function test (January 2022)",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10207633-0001.pdf",scope:"Historical applicable VGT, OBD13 MY2014 and newer; confirm current installed architecture and operation 2551-08-03-02.",note:"Interpret actual travel and status trace, not the completion icon. If the installed test fails, follow current OEM direction to distinguish unloaded actuator response from turbo mechanism; no universal travel or status limit."};
const vgtCoolantReference={title:"Mack/Volvo K21293000 · coolant cup-plug leakage",url:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10203969-0001.pdf",scope:"Applicable coolant-cooled assembly; confirm current procedure.",note:"Inspect the cooled assembly for coolant residue, actuator/connector contamination and fuse concerns. Confirm current complete-turbo versus actuator service direction from actual findings."};
const turboComm=candidate("network","turbo_actuator_communication","network_message","turbo communication","turbo actuator communication",{
 sourceTitle:"Group 28 Troubleshooting (2022) · U010C-00",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf#page=111",sourceReference:"Printed page 104 identifies missing VGTM communication on engine subnet; confirm architecture.",applicability:"Historical Mack Group 28 monitor reference; confirm engine subnet, ECU identity, actuator architecture and current VIN-specific procedure.",
 confirmTitle:"Identify actual turbo actuator communication path",confirm:"Secure truck; save exact reporting EMS DTC/status and full controller scan. Confirm installed actuator and network/interface on current diagrams. Check related subnet faults and applicable coolant leakage before energizing a contaminated circuit.",
 checkTitle:"Check turbo actuator availability and network scope",check:"Compare EMS and other relevant engine subnet device availability, exact actuator response and event record. Confirm actual power, wake and ground conditions. Missing data is not zero voltage. Do not infer a backbone CAN failure or use universal resistance values.",
 firstResult:"Turbo actuator offline or supply / return abnormal",firstTitle:"Isolate actuator power and connector boundary",first:"Use current diagrams and approved loaded power/return checks at documented points. Inspect fuse, terminals, harness, moisture/coolant and cooled cup-plug area when applicable. Prove feed/return or device boundary; do not fit repeated fuses or power a smart actuator externally.",
 secondResult:"Actuator supply valid; data interface abnormal",secondTitle:"Isolate the documented engine subnet branch",second:"Use applicable OEM interface checks and compare affected versus healthy devices. Isolate only as authorized and de-energize before resistance checks. Localize branch/connection or device issue; subnet type and termination are not universal.",
 repair:"Correct only proven supply, return, connector, branch or device issue using current service direction; verify required actuator setup/calibration.",
 retestTitle:"Repeat actuator availability and subnet check",retest:"Repeat original communication check under comparable approved conditions with loaded feeds and interface as applicable. Record actuator availability, valid data and original monitor result.",
 verify:"Save fresh scan and original complaint; verify applicable actuator setup and independent boost monitor separately."
});
addProfile(["U010C00"],turboComm,"turboComm","Turbo actuator lost communication");
const mapCorrelation=candidate("air_boost","map_baro_correlation","map_pressure_test","pressure-feedback","MAP/barometric pressure correlation",{
 sourceTitle:"Group 28 Troubleshooting (2022) · P0069-64",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf#page=156",sourceReference:"Printed page 149 identifies boost/reference pressure correlation and related monitor disables. Current limits required.",applicability:"Historical Mack Group 28 monitor reference; confirm exact sensor identity, pressure basis, engine/calibration and current procedure. No universal limits or pinouts.",
 confirmTitle:"Identify MAP and barometric pressure references",confirm:"Save EMS scan and condition when P0069-64 sets. Confirm actual sensors, installed pressure ports and applicable monitor. Review active MAP, reference supply, ambient pressure, EGR and turbo-control faults before interpreting pressure.",
 checkTitle:"Compare MAP with an approved pressure reference",check:"Use current authorized equal-pressure or other applicable comparison; engine-off atmospheric comparison only when prescribed. Record absolute MAP and applicable independent/barometric reference in matching units; account for test conditions and pressure basis. Distinguish real pressure difference from incorrect sensing.",
 firstResult:"Pressure feedback mismatch; sensing path concern",firstTitle:"Check sensing port and independent pressure",first:"Inspect cooled sensing port for obstruction, contamination and seal condition. Compare actual approved reference and scan values. Prove which sensor, path or physical condition differs; do not automatically choose MAP.",
 secondResult:"Feedback or circuit supply / signal implausible",secondTitle:"Check documented pressure sensor circuits",second:"Confirm actual powered sensor/interface and diagram. Measure documented reference supply, return and signal using current procedure. Inspect shared reference only when documented; never assume pinout or apply external voltage.",
 repair:"Correct only proven sensing-path, physical pressure, sensor or circuit issue; verify installation and applicable current calibration.",
 retestTitle:"Repeat the original pressure correlation test",retest:"Repeat approved comparison in matching absolute units under comparable conditions. Record actual reference, MAP and original monitor result; do not substitute a boost reading or guessed tolerance.",
 verify:"Save fresh exact DTC/monitor result and original symptom; keep independent pressure and boost faults open."
});
addProfile(["P006964"],mapCorrelation,"mapCorrelation","MAP/barometric pressure correlation");
for(const code of turboExactCodes){
 const p=nextProfiles[code],actuator=["P004607","P226C00"].includes(code),comm=code==="U010C00",prefix=actuator?"turbo":comm?"turboComm":"mapCorrelation";
 p.category=actuator?"Engine · boost control":comm?"Electrical · turbo actuator communication":"Engine · MAP pressure feedback";
 p.routingVersion=12;
 const compare=actuator?["Commanded actuator position","Actual actuator position","Boost reading","VGT actual travel / status trace or reason not tested","Applicable monitor / operating conditions"]:comm?["Actuator / other device availability","Documented supply / return result","Interface / event finding"]:["MAP absolute pressure","Barometric reference pressure","Reference method / conditions","Feedback / circuit observation"];
 const boundary=actuator?["Applicable boundary test / actual result","Confirmed defect / location","Installed vs unloaded test or documented reason not applicable","Coolant / software / current service direction"]:comm?["Applicable boundary test / actual result","Confirmed defect / location","Actual circuit or interface finding"]:["Applicable boundary test / actual result","Confirmed defect / location","Independent reference / circuit finding"];
 const repeat=actuator?["Commanded actuator position","Actual actuator position","Boost reading","VGT repeat travel / status trace","Original failed test / repeat result"]:comm?["Actuator availability / valid data","Repeat loaded supply / interface result","Original failed test / repeat result"]:["MAP absolute pressure","Barometric reference pressure","Repeat reference method / conditions","Original failed test / repeat result"];
 const evidence={confirm:["Exact reporting ECU / DTC and status","Installed architecture / current applicability"],compare,first:boundary,second:boundary,isolate:["Confirmed defect / location","Actual correction performed"],retest:repeat,verify:["Fresh exact DTC status / monitor result","Original complaint outcome"]};
 p.steps=p.steps.map(step=>{const phase=step.id.split("_").at(-1);return {...step,instruction:step.instruction+(actuator&&["compare","retest"].includes(phase)?" If the approved position graph does not report command, enter graph-only for commanded position and record actual position with units, trace/status and applicable criteria.":"") ,turboFocus:code,turboPrefix:prefix,turboEvidence:evidence[phase]};});
}

// Exact Mack KC-859 EMS monitor family. Each reference group and electrical
// direction is independent; the publication is not a VIN-specific wiring diagram.
const referenceExactCodes=["P064200","P064300","P065200","P222613","P222900"];
const referenceVoltageCodes=referenceExactCodes.slice(0,3);
const referenceScope="Mack KC-859, historical electrical system version 4 MY2013–2017, Group 28. Confirm VIN, installed engine, actual reference group/architecture, current diagram and authorized criteria. Historical monitor limits are not universal test specifications.";
const referenceUrl=page=>"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf#page="+page;
const referenceSupply=candidate("electrical","sensor_reference_voltage","reference_voltage_path","reference-voltage","sensor reference voltage",{
 applicability:referenceScope,confirmTitle:"Identify the exact reference supply group",
 confirm:"Save exact EMS code, current status and related engine sensor faults. Confirm installed ECU, reference group and current VIN-specific wiring and monitor procedure. Use the actual diagram to identify all connected devices, branches and return paths. A reference group label is not a pin number, voltage rating or universal list of sensors. Secure vehicle; do not use a test lamp, jumper battery power or an external source on a reference circuit.",
 checkTitle:"Measure reference supply against current criteria",
 check:"Check battery/ECU supply and return first. Using an approved high-impedance meter or authorized OEM monitor at the documented test point, record actual reference voltage and applicable lower/upper acceptable limits in volts; confirm key/load state and wiring. Separate a currently abnormal reference from a historical/intermittent event. Stop if unintended high voltage or overheating is suspected; follow current safe isolation only.",
 firstResult:"Measured reference abnormal in exact fault direction",firstTitle:"Localize affected reference branch and connected loads",
 first:"With the correct reference group diagram, inspect common harness, splice/connector and connected loads for chafe, moisture, terminal damage or unintended voltage. Isolate branches only by current OEM procedure, de-energizing as required before changes. Low: distinguish loaded supply pulled down by a sensor or wiring from source/return failure. High: isolate unintended supply or other documented cause without repeatedly energizing an unsafe circuit. Record actual before/after voltage and affected branch; a restored reading identifies a boundary, not automatically a bad sensor.",
 secondResult:"Reference currently within criteria; event or source concern remains",secondTitle:"Investigate source, return and intermittent reference event",
 second:"Compare recorded event with actual loaded source, return and approved ECU monitoring. Check related circuits only where the wiring diagram establishes connectivity. If an intermittent or internal/source issue persists, follow the current OEM fault trace; isolate wiring from controller only as authorized. Do not replace the ECU or sensor from the code or a normal unloaded voltage alone.",
 extraCompareFindings:{"No safe accessible point; current OEM source test required":"referenceSupply_second"},
 repair:"Correct only the proven wire, connector, connected load, supply/return or authorized module cause. Restore every isolated branch and all connections; perform required service/calibration with approved procedure. No substitute voltage or bypass.",
 retestTitle:"Repeat reference voltage under original conditions",
 retest:"With every affected branch reconnected, repeat the original authorized measurement at the documented point and operating condition. Record measured voltage, applicable current limits, loaded return/branch restoration and original monitor. If only an OEM source test is available, use its authorized numeric reading and current criterion. If a numeric reading cannot be established, retain verification open; never invent a measured value.",
 verify:"Save fresh exact DTC and monitor status, verify original complaint and affected sensor plausibility. Keep independent sensor or system faults open; a restored reference supply alone cannot confirm every other fault."
});
const baroCircuit=candidate("air_boost","barometric_pressure_circuit","baro_circuit_path","barometric-pressure circuit","barometric feedback circuit",{
 applicability:referenceScope+" Historical monitor is shown as internal to the ECU. Confirm actual architecture; do not assume an external sensor.",
 confirmTitle:"Identify actual barometric sensing architecture",
 confirm:"Save exact reporting EMS code/status and event data. Confirm whether the current barometric sensor is internal to the ECU or externally documented. Historical KC-859 shows ECU-internal sensing for these codes. Identify current service procedure and related supply/pressure feedback faults. Never open an ECU or probe internal sensing circuits.",
 checkTitle:"Compare reported barometric pressure with actual ambient",
 check:"Use an approved independent absolute ambient pressure reference at the vehicle and prescribed conditions; never substitute sea-level corrected weather pressure. Record reported BARO and actual reference with matching units/absolute basis, or document unavailable scan data and actual DTC status. Review loaded ECU supply/ground, installed sensor architecture and current OEM criteria before selecting a path.",
 firstResult:"Actual reference comparison or documented external boundary abnormal",firstTitle:"Check applicable power, return and sensing boundary",
 first:"Confirm independent pressure reference and sensing/vent path if the current OEM procedure permits external inspection. Test documented ECU power/ground under load; only if actual diagrams show a separate external sensor, check its approved supply, return and signal. An internal baro code does not establish a three-wire sensor fault. Prove a localized external defect before repair.",
 secondResult:"Internal sensor / monitor or unavailable feedback requires OEM test",secondTitle:"Isolate authorized ECU-level diagnostic boundary",
 second:"If internal sensing is documented or external tests pass, use the current OEM guided monitor, power/return and software/configuration checks. Record actual case-specific test findings and service direction. Never open, modify or inject voltage into the controller; do not infer ECU replacement from the code alone. A proven internal defect requires current authorized service direction.",
 repair:"Correct only a proven external power/return, wiring, sensing, or specifically authorized module issue. Complete applicable setup and calibration; don't replace an ECU based on pressure discrepancy alone.",
 retestTitle:"Repeat barometric feedback and original circuit monitor",
 retest:"Repeat the independent absolute ambient pressure comparison using matching units and approved conditions. Record reported pressure, actual reference, current allowable absolute difference in matching units, original monitor and repeat boundary result.",
 verify:"Save fresh exact DTC/monitor, original complaint and relevant pressure plausibility; preserve each independent MAP or boost fault."
});
const referenceDefinitions={
 P064200:{group:"A",direction:"low",page:178,printed:171},P064300:{group:"A",direction:"high",page:179,printed:172},P065200:{group:"B",direction:"low",page:179,printed:172},
 P222613:{group:"BARO",direction:"open",page:54,printed:47},P222900:{group:"BARO",direction:"high",page:54,printed:47}
};
for(const code of referenceExactCodes){
 const info=referenceDefinitions[code],supply=referenceVoltageCodes.includes(code),prefix=supply?"referenceSupply":"baroCircuit";
 const title=supply?"Sensor reference "+info.group+" circuit "+info.direction:"Barometric pressure circuit "+info.direction;
 const profile={...(supply?referenceSupply:baroCircuit),sourceTitle:"Mack KC-859 Group 28 · "+code.slice(0,5)+"-"+code.slice(5),sourceUrl:referenceUrl(info.page),sourceReference:"Printed page "+info.printed+" identifies exact EMS monitor. Current VIN-specific procedure required.",subsystem:supply?"sensor_reference_"+info.group.toLowerCase()+"_"+info.direction:"barometric_pressure_"+info.direction};
 if(supply)profile.confirm="Confirm reference "+info.group+" circuit "+info.direction+". "+profile.confirm;
 addProfile([code],profile,prefix,title);
 const p=nextProfiles[code];p.category=supply?"Electrical · sensor reference supply":"Engine · barometric feedback";p.routingVersion=12;
 const limits=["Measured reference voltage (V)","Applicable minimum (V)","Applicable maximum (V)"];
 const pressure=["Reported BARO absolute pressure","Independent ambient absolute pressure"];
 const evidence={
  confirm:["Exact reporting ECU / DTC and status","Installed architecture / current applicability"],
  compare:supply?[...limits,"Documented reference group / test point","Key state / loaded ECU supply and return","Related signal / event finding"]:[...pressure,"Installed sensor architecture / reference method","Loaded ECU supply / original circuit status"],
  first:supply?["Applicable boundary test / actual result","Confirmed defect / location","Before / after branch isolation or source measurement"]:["Applicable boundary test / actual result","Confirmed defect / location","Actual external boundary / independent reference finding"],
  second:supply?["Applicable boundary test / actual result","Confirmed defect / location","Actual loaded source / return or intermittent finding"]:["Applicable boundary test / actual result","Confirmed defect / location","Current authorized ECU-level test and finding"],
  isolate:["Confirmed defect / location","Actual correction performed"],
  retest:supply?[...limits,"Restored all branches / loaded test condition","Original failed test / repeat result"]:[...pressure,"Applicable absolute pressure difference limit","Reference method / repeat conditions","Original failed test / repeat result"],
  verify:["Fresh exact DTC status / monitor result","Original complaint outcome",...(supply?["Affected sensor plausibility / independent faults"]:[])]
 };
 p.steps=p.steps.map(step=>({...step,referenceFocus:code,referencePrefix:prefix,referenceGroup:info.group,referenceDirection:info.direction,referenceEvidence:evidence[step.id.split("_").at(-1)]}));
}
// Exact common-rail electrical review. A published test prerequisite is not a
// pinout, an electrical specification or proof of a failed metering element.
for(const [code,info] of Object.entries(FUEL_CIRCUIT_CODES)){
 const relief=info.channel==="ePRV",component=relief?"fuel pressure relief control":"fuel metering control "+info.channel;
 const title=component+" — "+(info.mode==="tag 14"?"published circuit code":info.mode);
 const p=candidate("fuel_supply","fuel_control_circuit_"+info.channel.toLowerCase()+"_"+info.mode.replace(" ",""),"fuel_electrical_boundary","fuel control",component,{
  sourceTitle:FUEL_LEAK_PREREQUISITE_REFERENCE.title,sourceUrl:FUEL_LEAK_PREREQUISITE_REFERENCE.url,applicability:FUEL_LEAK_PREREQUISITE_REFERENCE.scope,sourceReference:"Exact tags identify the metering DTCs; the article lists test prerequisites, not electrical pinpoint specifications.",
  confirmTitle:"Confirm exact common-rail control circuit",
  confirm:"Record exact reporting EMS, active status, current VIN/build and installed common-rail architecture. Confirm current OEM definition, circuit diagram, selected control channel and allowed test. "+(info.mode==="tag 14"?"The historical article gives the base definition and exact 14 tag, not the complete suffix wording. Confirm current suffix before diagnosing. ":"")+(relief?"Verify whether an ePRV is actually installed or an authorized prior conversion and configuration are present. Review current FSB 237-021 applicability. ":"")+"Secure the vehicle and follow electrical and fuel safety procedures. No external voltage, guessed pins or opening pressurized lines.",
  checkTitle:"Establish documented circuit and test availability",
  check:"Review related electrical DTCs, original event and current test permissions. Active listed faults may prevent the OEM leak test; do not infer a mechanical leak from an exception or bypass the prerequisite. Check the documented control architecture and accessible connector/harness, command state and supply/return using the authorized electrical procedure. "+(relief?"Confirm OEM service direction for actual hardware before choosing a path. ":"")+"Record actual test result and current criterion.",
  firstResult:relief?"Documented external defect or current authorized relief service direction":"Documented external circuit abnormal",
  firstTitle:relief?"Localize external defect or confirm relief service direction":"Isolate the documented external control circuit",
  first:(relief?"If current VIN-specific service direction applies, record exact eligibility, installed hardware and authorized repair direction; otherwise prove the actual external circuit defect. ":"Inspect actual documented "+info.channel+" channel and connector. ")+(info.mode==="high"?"Evaluate the actual high-circuit condition, including return/open behavior only as specified by current wiring. ":info.mode==="open"?"Evaluate actual open or high-resistance boundary with authorized isolated tests. ":"Use the exact verified suffix and current pinpoint procedure rather than assuming the failure mode. ")+"Record test points, command condition and measured electrical result against the current criterion. Test isolated wiring only as authorized.",
  secondResult:"External circuit passes; component or controller boundary unresolved",
  secondTitle:"Use current component and controller pinpoint test",
  second:"Verify the actual external feed, return and control path first. Use current approved component/interface or OEM monitor test. Record actual response and applicable criterion; do not apply external power, substitute components or condemn the ECU from the code alone. "+(relief?"If current service direction requires an approved ePRV remedy, establish actual scope and record the evidence. ":"")+"Keep the independent mechanical fuel complaint open.",
  repair:"Correct the proven electrical defect or confirmed current OEM service direction only. "+(relief?"Any authorized relief-valve hardware remedy must include its prescribed software/configuration and verification; no improvised bypass. ":"")+"Follow OEM isolation, installation and fuel cleanliness procedures.",
  retestTitle:"Repeat original control circuit and monitor",
  retest:"Repeat the original authorized electrical or service-direction test under comparable conditions. Record actual repeat result, corresponding current criterion, restored connections/configuration and original monitor. Enter pass only if the original applicable circuit test was actually completed and passed. Confirm actual test availability; do not claim a dye test was performed if it was not.",
  verify:"Save fresh exact DTC and monitor result, original complaint outcome and diagnostic-test availability. Record the actual fresh DTC status (inactive or absent only for verified repair) and completed original monitor verdict. A resolved control code does not prove the fuel system is leak-free; perform an independently indicated OEM leak or pressure test only when safe and permitted."
 });
 addProfile([code],p,"fuelCircuit",title);
 const plan=nextProfiles[code];plan.category="Engine · common-rail electrical control";plan.routingVersion=13;
 const evidence={confirm:["Exact ECU / DTC / current status","Installed channel / hardware and current definition"],compare:["Documented test point / operating state","Actual electrical test or authorized service finding","Current test criterion / leak-test availability"],first:["Applicable boundary test / actual result",(relief?"Confirmed defect or authorized service disposition":"Confirmed defect / location"),"Documented circuit result or current VIN-specific relief service direction"],second:["Applicable boundary test / actual result",(relief?"Confirmed defect or authorized service disposition":"Confirmed defect / location"),"Actual component or controller finding and external circuit result"],isolate:[(relief?"Confirmed defect or authorized service disposition":"Confirmed defect / location"),"Actual correction performed"],retest:["Original failed test / repeat result","Actual repeat electrical or service result / current criterion","Restored configuration / original monitor","Original circuit test verdict (pass / fail / not run)"],verify:["Fresh exact DTC status (inactive / absent / active / unknown)","Original monitor verdict (pass / fail / incomplete)","Original complaint outcome","Leak-test availability / independent fault disposition"]};
 plan.steps=plan.steps.map(step=>({...step,fuelCircuitFocus:code,fuelCircuitChannel:info.channel,fuelCircuitMode:info.mode,fuelCircuitEvidence:evidence[step.id.split("_").at(-1)]}));
}
// Mechanical/performance faults require their own actual pressure, leakage
// or pumping-contribution findings; a circuit pass alone is never enough.
for(const [code,info] of Object.entries(FUEL_MECHANICAL_CODES)){
 const crank=info.kind==="crank",leak=info.kind==="leak",meter=info.kind==="meter",ref=crank?MACK_COMMON_RAIL_REFERENCE:leak?FUEL_SMALL_LEAK_REFERENCE:FUEL_CAM_REFERENCE;
 const subject=crank?"cranking pressure":leak?"small leak monitor":"fuel metering channel "+info.channel;
 const baseline="Save exact EMS, event and current VIN/build; confirm common-rail architecture and current PTT procedure. Secure truck; never loosen pressurized fuel lines. ";
 const p=candidate("fuel_supply","fuel_"+info.kind+(meter?"_"+info.channel.toLowerCase():""),"fuel_mechanical_boundary",subject,subject,{
  sourceTitle:ref.title,sourceUrl:ref.url,applicability:ref.scope,sourceReference:"Historical manufacturer reference; current OEM procedure, authorization and actual evidence are necessary.",
  relatedSources:crank?[FUEL_SOFTWARE_REFERENCE,FUEL_LEAK_PREREQUISITE_REFERENCE]:leak?[FUEL_SOFTWARE_REFERENCE,FUEL_LEAK_PREREQUISITE_REFERENCE,MACK_COMMON_RAIL_REFERENCE,{title:"K01029637 · secondary filter lip seal",url:"https://static.nhtsa.gov/odi/tsbs/2018/MC-10153480-9999.pdf",scope:"Historical applicable common-rail listed fuel pressure-code combination, verify VIN and procedure.",note:"Inspect applicable vent filter and secondary seal only by current authorized direction."}]:[MACK_COMMON_RAIL_REFERENCE,FUEL_LEAK_PREREQUISITE_REFERENCE],
  confirmTitle:crank?"Confirm cranking-pressure fault and starting conditions":leak?"Confirm small-leak event and oil/fuel safety":"Confirm actual pumping channel "+info.channel+" and camshaft architecture",
  confirm:baseline+(crank?"Distinguish no crank from crank/no start. Record battery/starting speed, synchronization and enable status. Respect starting limits.":leak?"Check accessible external leakage, oil level and suspected fuel dilution before operating. If unsafe, stop operation and use current safe isolation; do not run a leaking engine. Check actual monitor/calibration scope.":("Confirm documented metering channel "+info.channel+", pumping-injector and assembled camshaft arrangement; do not map a channel to a cylinder by assumption. Review related electrical and pressure faults.")),
  checkTitle:crank?"Compare supply and cranking rail-pressure readings":leak?"Evaluate actual leak evidence and monitor applicability":"Compare supply, control and pumping contribution",
  check:crank?"Under the authorized crank conditions record actual low-side and current minimum; requested and actual rail pressure, current rail minimum and current tracking tolerance in matching units for each comparison. Record cranking speed, loaded voltage, synchronization, pressure basis and test point. If feedback is unavailable or implausible, use the authorized signal boundary; do not invent a reading.":leak?"Record independent evidence: cooled accessible external inspection, oil level/dilution assessment, related pressure faults, current calibration and actual leak-test permission. K90358413 calls for reviewing oil contamination and applicable vent/filter seal concerns; a later calibration may remove the monitor. Do not operate with suspected unsafe leakage or dilution.":"Use supported low-side supply, documented electrical control/feedback and the applicable OEM common-rail function test. Capture actual channel contribution, pressure response, command/status and current criterion. If PTT refuses a test, record the applicable electrical prerequisite; never infer a failed injector from the exception.",
  firstResult:crank?"Cranking rail pressure low and low-side supply below current minimum":leak?"Physical leakage, dilution or documented vent/filter concern":"Supply or documented electrical boundary abnormal",
  firstTitle:crank?"Localize low-side delivery and prime":leak?"Localize actual leakage or contamination":"Localize supply or documented electrical control",
  first:crank?"Follow current safe inspection and low-side test: fuel level and quality, filter/service condition, vent, restriction, air ingress, prime retention and loaded supply response. Prove the actual defect; a code alone does not condemn the pump.":leak?"Use only current permitted inspection and leak-test procedures. If unsafe external leakage or suspected dilution, isolate safely and do not run the engine. Assess actual oil/fuel evidence and applicable filter seal/vent; record localized source with authorized direction. The PTT dye test is not permitted if its applicable listed electrical prerequisites remain active.":"Check supply delivery, the documented selected channel circuit and command/feedback using the actual diagram and current OEM test. Confirm electrical and physical boundaries independently. No external power or improvised high-pressure tests.",
  secondResult:crank?"Cranking rail pressure low with low-side supply within criteria":leak?"No proven physical leak; current monitor or further leak evaluation needed":"Supply and electrical checks pass; pumping or mechanical concern remains",
  secondTitle:crank?"Isolate cranking pressure generation, feedback or leakage":leak?"Evaluate current calibration and authorized independent leak test":"Evaluate pumping contribution and assembled cam lobe",
  second:crank?"Confirm actual rail feedback and enable state. Use current OEM pressure generation, relief, metering and permitted leakage diagnostics. A blocked/implausible test is not a leak result. Do not use an unapproved mechanical rail gauge or loosen pressurized lines.":leak?"Check current VIN-specific software direction and actual monitor availability, but do not infer a repair from absent DTC. If safe and currently authorized, use independent leak evaluation and oil condition checks. Record actual result and criterion, or applicable current service disposition. If monitoring has been removed, physical leak assessment still must pass before verifying any repair.":"Use current authorized OEM pumping-injector test. Where applicable to actual assembled camshaft, review K88992892 and authorized lobe/rocker alignment inspection with trained personnel and safe isolation. Confirm actual lobe displacement or abnormal channel response; not every metering code is an injector or camshaft failure.",
  extraCompareFindings:crank?{"Pressure feedback unavailable or implausible; current sensor test needed":"fuelMechanical_second"}:undefined,
  repair:"Correct only the demonstrated cause or documented current authorized service direction. Use prescribed depressurization, electrical isolation, cleanliness and installation; do not bypass pressure control or alter calibration without OEM authority. "+(leak?"If dilution is established, follow current instruction for contaminated oil and resulting damage assessment. Do not operate until safe. ":""),
  retestTitle:crank?"Repeat original cranking pressure test":leak?"Repeat authorized independent leak and safety evaluation":"Repeat original pumping contribution and pressure test",
  retest:crank?"Repeat actual supply and rail readings under comparable authorized crank conditions. Record requested, actual, applicable minima and tracking tolerance, voltage/speed and enable. Verify the original pressure-test verdict.":leak?"Repeat the authorized independent physical leak evaluation and current oil/fuel safety assessment. Record actual test, observations, criterion and verdict. A removed monitor or code clear does not prove leak-free condition. If the required physical assessment cannot be completed, verification remains open.":"Repeat the applicable actual channel contribution and rail-pressure/functional test under comparable conditions, record current criterion and actual result. A completed routine without actual passing evidence is not a verdict.",
  verify:"Record fresh exact DTC status and original test outcome, complaint and any independent faults. "+(leak?"If the original monitor is removed by a documented applicable OEM calibration, record that disposition explicitly instead of claiming a monitor pass; a completed passing independent physical assessment and safe oil/fuel condition remain mandatory. ":"")+"No shared automatic verification."
 });
 addProfile([code],p,"fuelMechanical",subject);
 const plan=nextProfiles[code];plan.category="Engine · common-rail "+subject;plan.routingVersion=14;
 const pressure=["Actual low-side fuel pressure","Applicable low-side minimum","Requested rail pressure","Actual rail pressure","Applicable rail minimum","Applicable rail tracking tolerance","Cranking speed / loaded voltage / enable / test point"];
 const evidence={confirm:["Exact ECU / code / status / event","Current VIN architecture / procedure / safety condition"],compare:crank?pressure:leak?["External leak / oil level and dilution observations","Current calibration / monitor status","Related pressure faults / test permission / actual finding"]:["Actual low-side delivery / current criterion","Documented electrical result / actual channel response","Applicable pumping contribution / pressure result / criterion"],first:["Applicable boundary test / actual result","Confirmed defect / location","Documented actual measurement or inspection / current criterion"],second:["Applicable boundary test / actual result",leak?"Confirmed defect or authorized service disposition":"Confirmed defect / location","Actual independent test / current criterion / service evidence"],isolate:[leak?"Confirmed defect or authorized service disposition":"Confirmed defect / location","Actual correction performed"],retest:[...(crank?pressure:leak?["Independent physical leak test / actual result / criterion","Oil / fuel safety reassessment and current monitor status","Oil / fuel safety verdict (safe / unsafe / unresolved)"]:["Actual repeat pumping contribution / pressure result and criterion","Restored layout and comparable test conditions"]),"Original independent test verdict (pass / fail / not run)"],verify:["Fresh exact DTC status (inactive / absent / active / unknown)","Original monitor disposition (pass / fail / incomplete / removed by OEM)","Original complaint outcome / independent fault disposition",...(leak?["Documented current monitor or OEM removal applicability / physical leak and oil safety result","OEM monitor removal verified (yes / no / not applicable)"]:[])]};
 plan.steps=plan.steps.map(step=>({...step,fuelMechanicalFocus:code,fuelMechanicalKind:info.kind,fuelMechanicalChannel:info.channel||"",fuelMechanicalEvidence:evidence[step.id.split("_").at(-1)]}));
}
// Published Mack dual-input park-brake monitor. This is not the service
// brake pedal circuit or a universal VECU terminal assignment.
const parkBrakeDual={...brakeSource,
 subsystem:"park_brake_dual_input",visual:"park_brake_dual_input",repairLabel:"park-brake input",verifyLabel:"park-brake input agreement",
 sourceTitle:"Mack CBR-2140 · P05E6-62 park-brake comparison",
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10227186-0001.pdf",
 sourceReference:"November 2022 public copy, pp. 1–2; exact P05E662. VECU generates the comparison fault; EMS broadcasts it. Historical US21+OBD21 dual-input configuration.",
 applicability:"Case-derived catalog definition retained. Verify US21+OBD21 dual-input configuration, installed VECU and current VIN-specific schematic and procedure before using the historical circuit information. Other architectures require their own authorized procedure.",
 confirmTitle:"Confirm dual park-brake inputs and secure vehicle",
 confirm:"Chock wheels and secure the vehicle against movement before releasing the parking brake. Confirm current EMS scan, actual VECU, emissions, pneumatic configuration and both documented park-brake inputs. The historical CBR identifies a VECU-generated comparison event reported by EMS; do not assume the EMS is the failed controller. Do not use service-brake pedal state as a substitute.",
 initialFindings:{"Applicable dual-input architecture and safe setup confirmed":"parkBrakeDual_compare","Different or uncertain configuration":stop("Obtain the current VIN-specific park-brake procedure; do not apply the historical dual-input circuit to a different architecture."),"Vehicle cannot be secured":stop("Do not release the park brake or proceed with testing until the vehicle is secured.")},
 checkTitle:"Compare both park-brake inputs at VECU",
 check:"Under authorized stationary conditions, record actual parking-brake state, the switch input, pressure-sensor voltage and actual air pressure with brakes applied and released. Observe whether both VECU inputs change and agree within the applicable monitor conditions; compare the EMS-reported state. Use the current OEM limits, not a guessed delay or voltage threshold.",
 firstResult:"Switch or diode path abnormal",
 firstTitle:"Isolate park-brake switch and diode path",
 first:"Use the confirmed schematic to identify the switch and diode circuit. With circuit power isolated and absence of voltage verified, check the documented continuity in both brake states and diode function in both polarities. The historical article identifies a grounded switch path when applied and open when released; verify the current configuration. Do not jumper interlocks.",
 secondResult:"Pressure sensor supply, return or signal abnormal",
 secondTitle:"Isolate pressure-sensor circuit and actual pressure",
 second:"Identify the documented sensor feed, return and signal. Compare measured supply and return and sensor output with actual pneumatic pressure using the applicable OEM pressure/voltage relationship. Distinguish a wiring fault, sensor response fault and pneumatic pressure fault. Do not open a pressurized circuit or apply external power.",
 extraCompareFindings:{"Both inputs agree locally but EMS state or fault remains abnormal":stop("Record VECU and EMS state and event timing. Review the applicable current monitor, software and message path; do not condemn either input or clear the fault based on this observation."),"Both inputs agree and original fault not reproduced":stop("Preserve the event evidence and review intermittent conditions with current OEM guidance; no component defect established.")},
 repair:"Repair the proven switch/diode, pressure-sensor circuit, pneumatic or receiving-side defect only under the applicable procedure. Never bypass parking-brake or transmission interlocks.",
 retestTitle:"Repeat both park-brake state transitions",
 retest:"With the vehicle still secured, repeat authorized applied/released checks of both VECU inputs and the EMS-reported state. Record actual pressure, signal values, agreement and fresh fault status. Confirm relevant interlock operation safely.",
 verify:"Verify the original comparison event and all applicable parking-brake indications and interlocks. Do not release a vehicle with unresolved brake safety concerns."
};
addProfile(["P05E662"],parkBrakeDual,"parkBrakeDual","Parking brake dual-input comparison failure");
nextProfiles.P05E662.category="Electrical · park-brake input comparison";
// PM sensor regeneration is not a DPF service regeneration. Reuse the
// existing PM visual, focused repair/retest sequence and source panel.
const pmRegen={...pmTip,subsystem:"pm_sensor_regeneration",
 sourceTitle:"Mack/Volvo PM sensor troubleshooting guide · P24D1-00",
 sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10208579-0001.pdf#page=2",
 sourceReference:"February 28, 2022 public guide, exact P24D100 on page 2; page 3 distinguishes external power, communication and DPF faults.",
 applicability:"Case-derived catalog definition retained. Historical US14+OBD16 and newer guide; verify current VIN/build, emissions, sensor identity and current OEM service direction.",
 relatedSources:[{title:"Mack M-284-069 · PM sensor contamination and exhaust water management",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10210057-0001.pdf#page=2",scope:"November 2021 revision, one-box Mack EATS built January 1, 2017 through February 1, 2020; excludes underslung exhausts and customer-modified exhaust layouts.",note:"Confirm actual build, layout and installed pipe/clamp revision before applying current service direction. Improved hardware may already be installed; do not automatically order another flex pipe or clamp."}],
 confirmTitle:"Identify PM sensor regeneration fault",
 confirm:"Save the exact P24D1-00 readout, active and OEM Confirmed status, related codes and event data. Confirm the downstream PM sensor, emissions and current service information. This fault concerns the PM sensor's own regeneration; it does not establish that the DPF needs a forced regeneration. Let exhaust cool before inspection.",
 checkTitle:"Review PM sensor status and applicable contamination history",
 check:"Review current OEM PM sensor diagnostic category, calibration, readiness and applicable fault status. The historical guide lists P24D1-00 among sensor replacement candidates when active or confirmed. Check for related supply or communication concerns and applicable contamination bulletin scope before selecting a repair. A historical inactive code alone is not a replacement decision.",
 firstResult:"Current applicable sensor repair direction and active or Confirmed status documented",
 firstTitle:"Confirm authorized PM sensor repair",
 first:"Confirm that current sensor repair direction applies to the actual fault status. Record the relevant external circuit and contamination review outcome (or why not applicable). Do not replace the sensor here; carry out an authorized correction in the correction step.",
 secondResult:"External supply or communication defect indicated",
 secondTitle:"Isolate documented smart-sensor external circuits",
 second:"Follow the applicable external supply, return and data interface procedure for the actual sensor. Record related fault evidence. Do not probe internal sensing/heater elements, apply external power or assume a universal pinout. A separate DPF efficiency fault needs its own investigation.",
 extraCompareFindings:{"Repeat failures or applicable exhaust contamination concern":"pmRegen_contamination","Inactive only; current repair conditions not established":stop("Preserve event data; follow current OEM fault-status and monitor guidance. No component replacement is justified solely by this historical code.")},
 extraSteps:[stage("pmRegen_contamination","Review exhaust contamination and pipe configuration","With exhaust cooled and the vehicle secured, confirm actual one-box build dates, exhaust routing, modifications and existing pipe/clamp configuration. Historical M-284-069 addresses applicable P24D1/P24DA contamination; use current OEM inspection and repair instructions to identify water-management hardware. Improved parts may already be fitted. Do not assume sensor contamination, order a kit, or apply this bulletin to excluded layouts.","pm_sensor_tip",{"Applicable contamination defect and current repair direction established":"pmRegen_isolate","No contamination defect established or article not applicable":"pmRegen_compare","Inspection or applicability incomplete":stop("Document the configuration and current OEM findings before selecting a repair.")},{optional:true})],
 repair:"Correct the documented external circuit or contamination defect, or complete the current authorized PM sensor repair. Follow applicable installation and exhaust leak checks; preserve the original findings.",
 retest:"Repeat the applicable PM sensor evaluation. Record sensor readiness, completed monitor, fresh exact fault status and any unresolved related faults. Do not force a DPF regeneration solely for P24D1-00.",
 verify:"Verify the original PM sensor concern and applicable completed monitor. Keep independent DPF, SCR, supply and data-link faults open until individually verified."
};
addProfile(["P24D100"],pmRegen,"pmRegen","PM sensor regeneration incomplete");
nextProfiles.P24D100.category="Aftertreatment · PM sensor";
const unverifiedLegacyCodes=new Set(["P226E00","P149600","P102A00","P020100","P026300","P004600","P204B00","P20AA00","P208000","SPN4364FMI18"]);
const profiles={
 P203F00:{system:"aftertreatment",subsystem:"def_level",steps:level,title:"DEF level low",sourceTitle:"Mack CBR 2107-22 (January 2026)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2026/MC-11028032-0001.pdf",sourceReference:"P203F00 is not a standalone sensor replacement trigger.",applicability:"2017–2024 Mack, US17+OBD16 to US22+OBD2023; excludes AN(4) and PR(4). Confirm current build and procedure."},
 P114500:{system:"aftertreatment",subsystem:"def_level",steps:level,title:"DEF level moderately low",sourceTitle:"Group 28 Troubleshooting — published reference",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf",sourceReference:"P114500 level-monitor definition, printed page 111. Do not borrow calibration limits or the P203F00 bulletin scope.",applicability:"Verify exact engine/calibration. This reference does not establish Mack VIN-specific applicability."},
 P056200:{system:"electrical",subsystem:"ecu_supply",steps:power,title:"ECU battery potential below range",sourceTitle:"Mack GDC21-001 (February 2021)",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10190010-0001.pdf",sourceReference:"ACM power/ground and battery condition may explain related sensor communication faults.",applicability:"Historical US13–US20 scope and ACM-related pattern only. Confirm reporting controller; do not apply ACM-specific procedure to other ECUs."},
 P117900:{system:"electrical",subsystem:"pto_start_inhibit",steps:pto,title:"Starter inhibited — PTO active",sourceTitle:"Group 28 Troubleshooting — published reference",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf",sourceReference:"P117900 PTO-related starter deactivation, printed page 117.",applicability:"Confirm the actual chassis, PTO equipment, interlock logic and current service procedure."}
};
// GU field-report refinements: retain existing focused step IDs and source status.
 // A missing command, invalid monitor or historical event is not a failed component.
const guRefinements={
 P113712:{prefix:"oilThermostatHigh",
  confirm:"Secure truck and allow engine to cool. Save exact EMS status and event conditions. Identify the installed Y110 circuit and confirm the current short-to-battery procedure, connector orientation and switching type. Resolve the conflicting reference terminal table before any energized test; normal supply voltage is not a short.",
  check:"With the applicable Y110 reference confirmed, switch power off, disconnect Y110 and verify absence of voltage. Measure component terminals 1 and 2. The supplied Tech Tool range is 6.5–11.5 ohms for the confirmed reference only; record actual resistance and test temperature. The technician-confirmed schematic identifies pin 2 as fused supply and pin 1 as ECM control; the supplied measurement table reverses these. Do not use terminal identifiers until the installed connector view is confirmed.",
  first:"Repeat isolated resistance with meter lead compensation, terminal contact and confirmed test temperature. An abnormal coil reading is not proof of a short to battery. Establish the applicable fault-specific cause before recording a defect; if coil resistance passes on repeat, continue the documented control-circuit investigation.",
  second:"With the installed diagram and connector orientation confirmed, compare battery, supply and control voltage in the OEM-prescribed key, command and connector states. The technician reference identifies F43 15 A, X11/EI:21, Y110 pin 2 supply and pin 1 control to EB:53. Normal feed voltage or an expected driver state is not proof of a short. Use the approved isolation sequence to distinguish harness from driver; never apply external power.",
  repair:"Correct only a proven oil thermostat solenoid, connector, harness or documented control defect. Preserve the actual failed short-to-battery test, not just an out-of-range coil reading.",
  retestTitle:"Repeat short-to-battery test and commanded operation",
  retest:"Repeat the original failed electrical check in comparable documented connector, key and command states. Confirm commanded operation and fresh EMS fault status; a normal resistance reading alone cannot verify the repair.",
  verify:"Confirm the original short-to-battery condition is resolved under the applicable fault-setting conditions, including commanded operation and fresh scan. Keep an incomplete or intermittent investigation open.",
  extraCompareFindings:{"Reference, connector orientation or test conditions not confirmed":stop("Confirm the installed diagram, connector orientation and applicable test conditions before judging resistance or probing terminals.")}},
 P05E400:{prefix:"parkBrakeLow",
  confirm:"Chock wheels and secure vehicle before changing park brake state. Save EMS status and any brake or interlock complaint. Confirm the exact P05E400 definition and whether the installed input is hardwired or received over a network. Do not road-test with an unresolved brake defect.",
  check:"With vehicle secured, use the approved stationary application/release test. Compare physical park brake state, the source controller parameter and EMS received state in both positions. If hardwired, record signal voltage at the documented point in each state. A low signal is not automatically incorrect for every design.",
  retestTitle:"Repeat secured park brake state comparison",
  extraCompareFindings:{"Input architecture or expected state unavailable":stop("Identify the source controller or hardwired circuit and applicable expected states before probing or judging the switch."),"Both states agree; historical event not reproduced":stop("Preserve event evidence and investigate any independent brake complaint. Do not bypass interlocks or declare a component repair.")}},
 P20EE00:{prefix:"scrEfficiency",
  confirm:"Save the full scan, event conditions and active/confirmed status. Identify EATS layout, emissions generation and build date; model year alone is not procedure applicability. The cited US17–US20, OBD2019+ and 2018–2020 one-box references are restricted to their documented scope. Obtain the current applicable SCR test before judging conversion. Address relevant upstream EGR, fuel/AHI, turbo, DPF, temperature, DEF and NOx concerns where supported. Secure vehicle; no forced regeneration or emissions bypass.",
  extraCompareFindings:{"Applicable SCR monitor incomplete or test conditions invalid":stop("Complete the applicable SCR assessment under its required conditions. Transient NOx readings or a cleared fault do not establish conversion."),"Applicable SCR procedure or emissions scope uncertain":stop("Confirm engine, emissions, build and current applicable procedure; do not apply a newer bulletin to an unsupported configuration.")}},
 P103C00:{prefix:"scrInducement",
  repairLabel:"inducement-related",verifyLabel:"SCR inducement status",
  confirm:"Save the current EMS scan, P103C00 and P20EE00 status, warning and derate. Confirm installed SCR system and current applicable inducement procedure. Review related efficiency first when both EMS faults are current; investigate purge separately. Do not assume causation.",
  second:"If the applicable SCR monitor passes but inducement remains, record current active faults, monitor completion, warning/derate and authorized recovery prerequisites. Consult vehicle-specific recovery criteria. Do not bypass inducement or replace a component solely because recovery is pending.",
  retestTitle:"Recheck SCR monitor and inducement status independently",
  extraCompareFindings:{"SCR monitor incomplete or inducement criteria unavailable":stop("Obtain the applicable monitor and inducement recovery criteria. Keep this fault open until both conditions can be assessed."),"Related efficiency review incomplete":stop("Continue the related P20EE00 investigation where applicable; preserve this inducement fault independently.")}},
 P114000:{prefix:"vcb",
  confirm:"Save exact EMS status, oil temperature at engine-brake request and actual braking complaint. The cited Mack K51504202 article concerns inactive P1140-00 only. Confirm its current applicability before treating the event as informational; active faults or independent complaints require the applicable separate diagnosis.",
  check:"Review saved event data, current oil temperature plausibility and engine-brake request/enable status. Confirm the applicable temperature criterion rather than guessing a threshold. Do not provoke cold engine braking. Evaluate only under approved normal operating conditions.",
  extraCompareFindings:{"Active fault or independent braking complaint; procedure unavailable":stop("Obtain the applicable engine-brake procedure. The inactive informational article does not establish a diagnosis for an active fault or independent complaint."),"Inactive informational applicability not confirmed":stop("Record event conditions and confirm the article applies before concluding that no repair is indicated.")}}
};
for(const [code,refinement] of Object.entries(guRefinements)){
 const {prefix,...changes}=refinement,p=nextProfiles[code];
 const updated={...p,...changes,extraCompareFindings:{...p.extraCompareFindings,...changes.extraCompareFindings},routingVersion:p.routingVersion+1};
 nextProfiles[code]={...updated,steps:focused(prefix,updated)};
}

// Exact SCR inducement and DPF soot paths reuse the focused engine and
// keep the fault-specific evidence distinct from related reference findings.
{
 const p=nextProfiles.P103C00;
 p.relatedSources=[{title:"Mack SCR troubleshooting guide · P103C-00",url:"https://static.nhtsa.gov/odi/tsbs/2023/MC-10238786-0001.pdf#page=15",scope:"Historical published guide includes exact P103C-00 in SCR/NOx investigations. Confirm actual VIN, emissions and current recovery requirements.",note:"Supports preliminary DEF/NOx/SCR investigation; does not establish a complete inducement recovery procedure."}];
 p.steps=p.steps.map(s=>{
  const next={...s,aftertreatmentFocus:"P103C00"};
  if(s.id==="functional_scrInducement_compare")next.instruction+=" Record the actual current warning/derate and related SCR finding or applicable completed verdict. Use same-case SCR results as reference if still applicable; do not repeat a valid test merely because another fault is attached.";
  if(s.id==="functional_scrInducement_first")next.instruction+=" If the underlying SCR investigation already established a cause, reference its actual test and correction rather than repeating a completed repair. Keep the inducement result separate.";
  if(s.id==="functional_scrInducement_second"){
   next.instruction+=" If the authorized recovery procedure completes without a component defect, record the actual recovery result separately from a repair.";
   next.transitions={...s.transitions,"Normal operating condition confirmed; no defect found":"scrInducement_retest","Recovery pending or criteria not met":stop("Keep inducement open; follow the current applicable recovery procedure. Do not bypass or clear as proof.")};
   next.choices=Object.keys(next.transitions);
  }
  if(s.id==="functional_scrInducement_isolate")next.instruction+=" Document the actual underlying correction, including a same-case supported repair already completed; do not repeat a component replacement.";
  if(s.id==="functional_scrInducement_verify")next.instruction+=" Record a fresh scan and warning/derate outcome. Authorized recovery without a component defect is not a component repair.";
  return next;
 });
 p.routingVersion=9;
 const sootPlan=nextProfiles.P24A400;
 sootPlan.steps=sootPlan.steps.map(s=>({...s,aftertreatmentFocus:"P24A400"}));
 sootPlan.routingVersion=10;
}
// Preserve the existing PM routes and bulletin stages. A software action,
 // current OEM sensor direction, external circuit failure and contamination
 // finding are distinct boundaries; none implies a DPF service regeneration.
for(const [code,prefix] of [["P103100","pmTip"],["P24D100","pmRegen"]]){
 const p=nextProfiles[code];
 p.steps=p.steps.map(s=>{
  const next={...s,pmFocus:code};
  if(s.id==="functional_"+prefix+"_isolate")next.title="Carry out supported PM sensor correction";
  if(s.id==="functional_"+prefix+"_retest")next.instruction+=" Record the applicable completed PM monitor and actual repeat result, not just a cleared DTC.";
  return next;
 });
 p.routingVersion++;
}
// Case-derived catalog definitions share one review-only stage. A scan does
// not establish the current vehicle's procedure or authorize a repair.
// Volvo report-derived entries: safe evidence collection, not new OEM fault
// trees. Reuse definition-review and the existing complaint-driven workflows.
const volvoPreliminaryReview={
 B106287:"Save the VMCU scan and bunk-equipment complaint, if any. Record whether the relevant device responds, key state and power-event history. Identify actual installed equipment and use its current diagram before any electrical test.",
 U101188:"Save REM communication availability, event data and exact installed network architecture. This report identifies BroadR-Reach Ethernet; do not transfer CAN resistance or termination specifications to Ethernet.",
 U003788:"Save LECM communication availability and which cab devices respond; capture key state and the full network scan. Use the exact cab network diagram; do not infer shared topology with another bus-off code.",
 C101F08:"With vehicle secured, record the actual hand-control request and corresponding APM live data using approved stationary checks. Identify the installed control and communication path; do not bypass braking or parking interlocks.",
 C103008:"With vehicle secured, record trailer hand-control request and corresponding APM data where safely available. Confirm actual installed trailer-control architecture and use authorized braking-system checks; never bypass an interlock.",
 U014087:"Record whether VMCU responds independently and whether APM receives its documented messages. Save the current scan and voltage-event history; do not infer a failed VMCU or common feed.",
 U100986:"Record actual selector, neutral and propulsion authorization states with the vehicle secured and only approved stationary observations. Compare source and APM-received data where available; do not assume a transmission failure or bypass shift/brake interlocks.",
 U114187:"Capture CCIOM and LIN11 device availability using current service information. Identify the exact installed LIN branch and documented test method before electrical testing; do not apply J1939 termination rules to LIN.",
 P229E21:"Confirm the ECM reporting identity, exact NOx2 sensor position and suffix in current service information. Capture existing NOx readiness, temperature, supply/communication faults and live readings under documented conditions. Do not replace or swap sensors or infer a sensor limit from another code."
};
export function getCaseDefinitionReviewGuidance(fault={},manufacturer=""){
 const code=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 const make=/^volvo(?: trucks)?$/i.test(String(manufacturer).trim())?"Volvo":/\bmack\b/i.test(manufacturer)&&!/\bvolvo\b/i.test(manufacturer)?"Mack":"";
 if(!make)return null;
 const caseDefinition=oemCatalog.records.find(row=>row.manufacturer===make&&row.code===code&&(row.guidance_state==="definition-review"||make==="Mack"&&code==="U010000"&&mackProcedureController(fault).controller==="TCM"));
 if(!caseDefinition)return null;
 const reason="Exact vehicle-specific procedure is not yet verified. Preserve the current scan and use the appropriate complaint workflow for independent diagnosis. No repair authorization from this definition.";
 const review=make==="Mack"&&code==="U010000"&&mackProcedureController(fault).controller==="TCM"?MACK_PRELIMINARY_REVIEW.U103A00:make==="Mack"&&Object.hasOwn(MACK_PRELIMINARY_REVIEW,code)?MACK_PRELIMINARY_REVIEW[code]:make==="Volvo"&&Object.hasOwn(volvoPreliminaryReview,code)?{title:"Capture "+caseDefinition.controller+" evidence",instruction:volvoPreliminaryReview[code]}:null;
 const observation=(oemCatalog.technician_observations||[]).find(o=>o.manufacturer===make&&o.controller===caseDefinition.controller&&o.codes.includes(code)&&(!String(fault.controller||"").trim()||String(fault.controller).trim().toUpperCase()===o.controller));
 const reportContext=make==="Volvo"?"The recorded candidate reporting controller is "+caseDefinition.controller+". Confirm the actual ECU and build; the source scan was incidental, not a diagnosed failure. Preserve present versus historical/healed status and event conditions; do not assume the report's status is current. ":"";
 return {title:"Review "+code+" · "+caseDefinition.description,category:"Fault definition review",faultGuidance:true,routingVersion:1,caution:reason,steps:[stage("legacy_definition",review?.title||"Confirm report-derived fault identity","Confirm the reporting controller, exact code and suffix, current status, VIN/build configuration and applicable authorized OEM definition and procedure. "+reportContext+(observation?observation.preliminaryReview+" ":"")+(review?review.instruction+" ":"")+"Record observed data and source. Do not infer wiring, specifications or a failed component from the report.","legacy_definition_review",{"Definition or applicable procedure not confirmed":stop(reason),"Definition and source recorded for technical review":stop(reason)})]};
}
export function getMackFunctionalFaultGuidance(fault={},manufacturer=""){
 const code=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 const ahi=ahiFunctionalCodes.includes(code),dpf=dpfFunctionalCodes.includes(code),exactEgr=egrExactCodes.includes(code),exactBoost=boostExactCodes.includes(code),exactTurbo=turboExactCodes.includes(code),exactReference=referenceExactCodes.includes(code),exactFuelCircuit=Object.hasOwn(FUEL_CIRCUIT_CODES,code),exactFuelMechanical=Object.hasOwn(FUEL_MECHANICAL_CODES,code),make=ahiMake(manufacturer),sharedPressure=COMMON_RAIL_PRESSURE_CODES.includes(code)&&code!=="P016F00";
 if(sharedPressure&&(!make||fuelSystemControllerScope(fault,make).status==="conflict"))return null;
 if((exactEgr||exactBoost||exactTurbo)&&(!make||mackProcedureController(fault).status==="conflict"))return null;
 if((exactFuelCircuit||exactFuelMechanical)&&(!make||fuelSystemControllerScope(fault,make).status==="conflict"))return null;
 if(exactReference&&(make!=="mack"||mackProcedureController(fault).status==="conflict"))return null;
 if(exactTurbo&&make==="volvo"&&["U010C00","P006964"].includes(code))return null;
 if(ahi&&(!make||ahiControllerScope(fault,make).status==="conflict"))return null;
 if(dpf&&(!make||dpfControllerScope(fault,make).status==="conflict"))return null;
 if(!/\bmack\b/i.test(manufacturer)&&!(/\bvolvo\b/i.test(manufacturer)&&["P040100","P0401"].includes(code))&&!((ahi||dpf||exactEgr||exactBoost||exactTurbo||exactFuelCircuit||exactFuelMechanical||sharedPressure)&&make==="volvo"))return null;
 const review=getCaseDefinitionReviewGuidance(fault,manufacturer);
 if(review)return review;
 if(unverifiedLegacyCodes.has(code)&&/\bmack\b/i.test(manufacturer))return {title:"Research "+code+" · exact Mack definition unverified",category:"Fault definition review",faultGuidance:true,routingVersion:10,caution:"Do not use the previous prototype description or component replacement advice. Continue independent symptom diagnosis if needed.",steps:[stage("legacy_definition","Capture the exact OEM definition","Save the scan, controller, engine and emissions. Obtain the exact current OEM code definition; enter the source and definition in notes. Use the original complaint workflow for safe independent diagnosis.","legacy_definition_review",{"Exact definition still unavailable":stop("Exact code definition is not verified. Return to the original case for symptom diagnosis; do not choose parts from the old prototype."),"OEM definition obtained; record for review":stop("Save the definition and source in notes. Return to the original case for the applicable diagnosis; this unverified plan cannot authorize a component repair.")})]};
 if(Object.hasOwn(thermalProfiles,code)&&(!/^mack(?: trucks)?$/i.test(String(manufacturer).trim())||mackProcedureController(fault).status==="conflict"))return null;
 const p=profiles[code]||nextProfiles[code];
 if(!p||classifyFaultGuidanceSystem(fault,manufacturer).conflict)return null;
 const plan={...p,title:"Diagnose "+code+" · "+p.title,category:p.category||({def_level:"Aftertreatment · DEF level",ecu_supply:"Electrical · ECU supply",pto_start_inhibit:"Starting system · PTO inhibit"})[p.subsystem],faultGuidance:true,routingVersion:p.routingVersion||6,caution:"Confirm vehicle-specific service information and safe test conditions. Conceptual illustrations are not exact pinouts or specifications.",steps:p.steps.map(s=>({...s,choices:[...s.choices],transitions:{...s.transitions},...(ahi?{ahiFunctionalMake:make}:{}),...(dpf?{dpfFunctionalMake:make}:{}),...(exactEgr?{egrMake:make}:{}),...(exactBoost?{boostMake:make}:{}),...(exactTurbo?{turboMake:make}:{}),...(exactReference?{referenceMake:make}:{}),...(exactFuelCircuit?{fuelCircuitMake:make}:{}),...(exactFuelMechanical?{fuelMechanicalMake:make}:{}),...(sharedPressure?{commonRailMake:make,commonRailCode:code}:{})}))};
 if(sharedPressure){plan.commonRailMake=make;if(make==="volvo"){Object.assign(plan,{sourceTitle:VOLVO_COMMON_RAIL_REFERENCE.title,sourceUrl:VOLVO_COMMON_RAIL_REFERENCE.url,sourceReference:"Volvo June 2022 K40914241; confirm exact current PTT and engine architecture.",applicability:VOLVO_COMMON_RAIL_REFERENCE.scope,relatedSources:code==="P008A00"?[]:code==="P228F00"?[VOLVO_FILTER_SEAL_REFERENCE,FUEL_LEAK_PREREQUISITE_REFERENCE]:[FUEL_LEAK_PREREQUISITE_REFERENCE]});if(typeof plan.confirm==="string")plan.confirm=plan.confirm.replaceAll("MP7/MP8","D11/D13");plan.steps=plan.steps.map(step=>({...step,instruction:step.instruction.replaceAll("MP7/MP8","D11/D13")+(step.id.endsWith("_retest")?" Record actual pressure and use the reading limit panel to confirm applicable low-side limits. For rail pressure enter same-condition readings and current tracking tolerance; record original pressure test verdict as pass only after completing the applicable repeat test.":step.id.endsWith("_verify")?" Record fresh exact DTC status as inactive and original monitor verdict as pass only after verification.":"")}));}}
 if(exactFuelCircuit&&code==="P009B13"){const ref=fuelReliefReference(make);Object.assign(plan,{sourceTitle:ref.title,sourceUrl:ref.url,applicability:ref.scope,sourceReference:"Historical relief service direction; confirm actual current scope and repair authority.",relatedSources:[FUEL_LEAK_PREREQUISITE_REFERENCE]});}
 if(exactTurbo){
  if(code==="P226C00"&&make==="volvo"){
   Object.assign(plan,{sourceTitle:"Volvo K27690302 · intermittent P226C slow response",sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10209846-0001.pdf",applicability:"Historical Volvo US14+OBD13/15/16, commonly MY2015–2017; confirm current build, installed architecture and calibration."});
   plan.steps=plan.steps.map(s=>({...s,instruction:s.instruction.replaceAll("K86094641","K27690302")}));
  }
  plan.relatedSources=code==="P004607"?[vgtFunctionReference]:code==="P226C00"?[vgtFunctionReference,vgtCoolantReference]:code==="U010C00"?[vgtCoolantReference]:[];
 }
 if(exactBoost)plan.relatedSources=code==="P029900"?[lowBoostSoftware,upstreamDpfReference,make==="mack"?mackCacReference:volvoCacReference]:[];
 if(exactEgr)plan.relatedSources=code==="P040100"?[egrTempReference,egrSoftwareReference]:make==="mack"?[egrMackExcessReference]:[];
 if(dpf)plan.relatedSources=make==="mack"&&code==="P246300"?dpfRelatedMack:[];
 if(ahi&&make==="volvo"){
  // Shared result/evidence engine, not a copy of the Mack source or service directions.
  const scope={
   P20DC00:"Start with the fuel supply; if it passes, use current AHI guided diagnostics.",
   P24F700:"Review purge air supply, module and fuel/air lines.",
   P24F600:"Review purge air supply, module and the Volvo nozzle/line service direction.",
   P20CF7A:"Review fuel supply and module; establish actual shutoff failure safely.",
   P20D000:"Review module evaluation and Volvo nozzle/line service direction.",
   P20DE00:"Use current PTT diagnostics for reported pressure; the Volvo guide lists pressure sensor, air supply and nozzle/line candidates."
  };
  Object.assign(plan,VOLVO_AHI_REFERENCE,{sourceReference:"Volvo July 2022 AHI guide, pp. 2–3, exact "+code+". "+scope[code],relatedSources:[],routingVersion:12});
  const volvoText=value=>value.replace(/CBR-2157 identifies/g,"The historical Volvo AHI guide identifies").replace("Follow current nozzle/line service direction","Follow current Volvo nozzle/line service direction");
  for(const key of ["repair","second"])if(typeof plan[key]==="string")plan[key]=volvoText(plan[key]);
  plan.steps=plan.steps.map(s=>({...s,instruction:volvoText(s.instruction)+(s.id.endsWith("_second")&&code!=="P20DE00"?" The historical Volvo guide references PTT 2545-08-03-02 option D for module evaluation; confirm the current VIN-specific operation before use.":"")}));
 }
 return plan;
}
export function functionalFaultRecommendation(record,steps,step,choice){
 const entries=record.entries||{},key=step.choices.find(x=>norm(x)===norm(choice)),route=key?step.transitions?.[key]:null;
 const hold=reason=>({stepId:step.id,state:"hold",reason,action:reason});
 if(!route||typeof route==="object")return hold(route?.hold||missing);
 if(step.commonRailCode&&record.vehicle?.make&&ahiMake(record.vehicle.make)!==step.commonRailMake)return hold("Reopen the fuel-pressure fault using the current vehicle make.");
 if(step.commonRailCode&&step.commonRailMake==="volvo"){const make=ahiMake(record.vehicle?.make),scan=currentScanFaults(record).filter(f=>String(f.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"")===step.commonRailCode),active=record.activeFaultId?scan.find(f=>f.id===record.activeFaultId):scan.length===1?scan[0]:null;if(make!==step.commonRailMake||(active&&fuelSystemControllerScope(active,make).status==="conflict"))return hold("Reconcile the actual reporting EMS and vehicle make before applying the fuel-pressure procedure.");
  const evidence=id=>entries[id]?.measurements?.mackTestEvidence?.values||{},has=x=>typeof x==="string"&&!!x.trim(),prefix=step.id.replace(/_[^_]+$/,""),isolate=evidence(prefix+"_isolate");
  if(route.endsWith("_retest")&&step.id.endsWith("_isolate")&&(!has(isolate["Confirmed defect / location"])||!has(isolate["Actual correction performed"])))return hold("Record the supported defect and actual correction before repeat testing.");
  if(step.id.endsWith("_retest")&&route.endsWith("_verify")&&!volvoPressureRetestComplete(step.commonRailCode,entries[step.id]?.measurements))return hold("Record comparable actual readings, the confirmed applicable low-side pressure limit and any required rail tracking tolerance, plus completed original pressure test verdict.");
  if(route==="review-repair"||route==="review-condition"){const fresh=evidence(step.id);if(!volvoPressureRetestComplete(step.commonRailCode,entries[prefix+"_retest"]?.measurements)||!has(isolate["Confirmed defect / location"])||!has(isolate["Actual correction performed"])||norm(fresh["Fresh exact DTC status"])!=="inactive"||norm(fresh["Original monitor verdict"])!=="pass")return hold("Document the correction, repeat pressure evidence and fresh inactive DTC / completed original monitor before closure.");}
 }

 // Exact EGR and boost monitor paths use the existing focused steps but require the
 // current test scope, actual flow/feedback evidence and chronological retest.
 if(step.egrFocus||step.boostFocus||step.turboFocus||step.referenceFocus||step.fuelCircuitFocus||step.fuelMechanicalFocus){
  const isBoost=Boolean(step.boostFocus),isTurbo=Boolean(step.turboFocus),isReference=Boolean(step.referenceFocus),isFuelCircuit=Boolean(step.fuelCircuitFocus),isFuelMechanical=Boolean(step.fuelMechanicalFocus),focus=step.boostFocus||step.egrFocus||step.turboFocus||step.referenceFocus||step.fuelCircuitFocus||step.fuelMechanicalFocus,prefix=isFuelMechanical?"fuelMechanical_":isFuelCircuit?"fuelCircuit_":isReference?step.referencePrefix+"_":isTurbo?step.turboPrefix+"_":isBoost?"boost_":"egr_";
  const make=ahiMake(record.vehicle?.make),scan=currentScanFaults(record).filter(f=>String(f.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"")===focus);
  const active=record.activeFaultId?scan.find(f=>f.id===record.activeFaultId):scan.length===1?scan[0]:null;
  const id=phase=>"functional_"+prefix+phase,saved=phase=>entries[id(phase)]||{},time=phase=>recordedEvidenceTime(saved(phase));
  if(!make||make!==(step.boostMake||step.egrMake||step.turboMake||step.referenceMake||step.fuelCircuitMake||step.fuelMechanicalMake)||(active&&((isFuelCircuit||isFuelMechanical)?fuelSystemControllerScope(active,make):mackProcedureController(active)).status==="conflict"))return {stepId:id("confirm"),state:"hold",reason:"Reconcile reporting engine ECU and vehicle make.",action:"Confirm the exact code, actual reporting ECU and current vehicle-specific procedure."};
  const has=x=>typeof x==="string"&&!!x.trim();
  const selected=phase=>steps.find(s=>s.id===id(phase))?.transitions?.[saved(phase).choice];
  const complete=(phase,labels=steps.find(s=>s.id===id(phase))?.[isFuelMechanical?"fuelMechanicalEvidence":isFuelCircuit?"fuelCircuitEvidence":isReference?"referenceEvidence":isTurbo?"turboEvidence":isBoost?"boostEvidence":"egrEvidence"]||[])=>{const e=saved(phase),m=e.measurements?.mackTestEvidence;return !e.skipped&&Number.isFinite(time(phase))&&has(m?.condition)&&has(m?.specification)&&labels.every(label=>has(m?.values?.[label]));};
  const confirmed=complete("confirm")&&selected("confirm")===prefix+"compare";
  const baseline=confirmed&&complete("compare")&&time("compare")>=time("confirm")&&(!(isTurbo||isReference)||!guMeasurementConflict(id("compare"),saved("compare").choice,saved("compare").measurements));
  const pressurePair=phase=>{
   const v=saved(phase).measurements?.mackTestEvidence?.values||{},parse=x=>/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*(kpa|psi|bar|mpa)$/i.exec(String(x||"").trim());
   const a=parse(v["Actual boost pressure"]),b=parse(v["Estimated boost pressure"]),basis=String(v["Pressure basis for both readings"]||"").trim().toLowerCase();
   return a&&b&&a[2].toLowerCase()===b[2].toLowerCase()&&["absolute","gauge"].includes(basis)&&Number.isFinite(Number(a[1]))&&Number.isFinite(Number(b[1]))&&(basis!=="absolute"||(Number(a[1])>=0&&Number(b[1])>=0))?Number(a[1])-Number(b[1]):null;
  };
  const comparableMap=phase=>{
   const v=saved(phase).measurements?.mackTestEvidence?.values||{},parse=x=>/^(\d+(?:\.\d+)?)\s*(kpa|psi|bar|mpa)$/i.exec(String(x||"").trim()),a=parse(v["MAP absolute pressure"]),b=parse(v["Barometric reference pressure"]);
   return a&&b&&a[2].toLowerCase()===b[2].toLowerCase()?Math.abs(Number(a[1])-Number(b[1])):null;
  };
  const actuatorPair=phase=>{
   const v=saved(phase).measurements?.mackTestEvidence?.values||{},parse=x=>/^(\d+(?:\.\d+)?)\s*(%|deg)$/i.exec(String(x||"").trim()),a=parse(v["Commanded actuator position"]),b=parse(v["Actual actuator position"]);
   if(!b||(b[2]==="%"&&Number(b[1])>100))return false;
   if(String(v["Commanded actuator position"]||"").trim().toLowerCase()==="graph-only")return true; // Actual travel, status trace and current criteria are still required.
   return Boolean(a&&a[2].toLowerCase()===b[2].toLowerCase()&&(a[2]!=="%"||Number(a[1])<=100));
  };
  const exactActuator=isTurbo&&step.turboPrefix==="turbo",exactMap=isTurbo&&step.turboPrefix==="mapCorrelation";
  const exactSupply=isReference&&step.referencePrefix==="referenceSupply",exactBaro=isReference&&step.referencePrefix==="baroCircuit";
  const voltageResult=phase=>{
   const v=saved(phase).measurements?.mackTestEvidence?.values||{},parse=x=>{const m=/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*v?$/i.exec(String(x||"").trim());return m&&Number.isFinite(Number(m[1]))?Number(m[1]):null;},actual=parse(v["Measured reference voltage (V)"]),lo=parse(v["Applicable minimum (V)"]),hi=parse(v["Applicable maximum (V)"]);
   return actual!==null&&lo!==null&&hi!==null&&lo<=hi?(actual<lo?"low":actual>hi?"high":"within"):null;
  };
  const baroPair=phase=>{
   const v=saved(phase).measurements?.mackTestEvidence?.values||{},parse=x=>/^(\d+(?:\.\d+)?)\s*(kpa|psi|bar|mpa)$/i.exec(String(x||"").trim()),a=parse(v["Reported BARO absolute pressure"]),b=parse(v["Independent ambient absolute pressure"]);
   const valid=Boolean(a&&b&&a[2].toLowerCase()===b[2].toLowerCase()&&Number(a[1])>0&&Number(b[1])>0); if(!valid||phase!=="retest")return valid; const limit=parse(v["Applicable absolute pressure difference limit"]);return Boolean(limit&&limit[2].toLowerCase()===a[2].toLowerCase()&&Math.abs(Number(a[1])-Number(b[1]))<=Number(limit[1]));
  };
  const referenceFirstValid=(!exactSupply||voltageResult("compare")===step.referenceDirection)&&(!exactBaro||baroPair("compare"));
  const referenceSecondValid=!exactSupply||voltageResult("compare")==="within"||saved("compare").choice==="No safe accessible point; current OEM source test required";
  const referenceRepeatValid=(!exactSupply||voltageResult("retest")==="within")&&(!exactBaro||baroPair("retest"));

  const delta=isBoost?pressurePair("compare"):null;
  const directionMatches=!isBoost||(delta!==null&&(focus==="P029900"?delta<0:delta>0));
  const firstComparisonValid=referenceFirstValid&&(!exactMap||(comparableMap("compare")!==null&&comparableMap("compare")>0));
  const firstActuatorValid=!exactActuator||saved("compare").choice==="Supply, communication, coolant or documented software concern needs investigation"||actuatorPair("compare");
  const crank=isFuelMechanical&&step.fuelMechanicalKind==="crank",smallLeak=isFuelMechanical&&step.fuelMechanicalKind==="leak";
  const crankReadings=phase=>{
   const v=saved(phase).measurements?.mackTestEvidence?.values||{},parse=x=>{const m=/^(\d+(?:\.\d+)?)\s*(kpa|psi|bar|mpa)$/i.exec(String(x||"").trim());return m&&Number.isFinite(Number(m[1]))?{n:Number(m[1]),u:m[2].toLowerCase()}:null;};
   const low=parse(v["Actual low-side fuel pressure"]),lowMin=parse(v["Applicable low-side minimum"]),requested=parse(v["Requested rail pressure"]),actual=parse(v["Actual rail pressure"]),railMin=parse(v["Applicable rail minimum"]),tracking=parse(v["Applicable rail tracking tolerance"]);
   return low&&lowMin&&requested&&actual&&railMin&&tracking&&low.u===lowMin.u&&requested.u===actual.u&&actual.u===railMin.u&&railMin.u===tracking.u&&lowMin.n>0&&railMin.n>0&&requested.n>=railMin.n?{low:low.n>=lowMin.n,rail:actual.n>=railMin.n,tracking:Math.abs(requested.n-actual.n)<=tracking.n}:null;
  };
  const crankBefore=crankReadings("compare"),crankAfter=crankReadings("retest");
  const crankFirstValid=!crank||Boolean(crankBefore&&!crankBefore.low&&!crankBefore.rail);
  const crankSecondValid=!crank||saved("compare").choice==="Pressure feedback unavailable or implausible; current sensor test needed"||Boolean(crankBefore&&crankBefore.low&&!crankBefore.rail);
  const crankRepeatValid=!crank||Boolean(crankAfter&&crankAfter.low&&crankAfter.rail&&crankAfter.tracking);
  const mechanicalRepeatValid=!isFuelMechanical||(crankRepeatValid&&(!smallLeak||norm(saved("retest").measurements?.mackTestEvidence?.values?.["Oil / fuel safety verdict (safe / unsafe / unresolved)"])==="safe")&&norm(saved("retest").measurements?.mackTestEvidence?.values?.["Original independent test verdict (pass / fail / not run)"])==="pass");
  const mechanicalMonitor=norm(saved("verify").measurements?.mackTestEvidence?.values?.["Original monitor disposition (pass / fail / incomplete / removed by OEM)"]);
  const mechanicalVerifyValid=!isFuelMechanical||(["inactive","absent"].includes(norm(saved("verify").measurements?.mackTestEvidence?.values?.["Fresh exact DTC status (inactive / absent / active / unknown)"]))&&(mechanicalMonitor==="pass"||(smallLeak&&mechanicalMonitor==="removed by oem"&&norm(saved("verify").measurements?.mackTestEvidence?.values?.["OEM monitor removal verified (yes / no / not applicable)"])==="yes"&&norm(saved("verify").measurements?.mackTestEvidence?.values?.["Fresh exact DTC status (inactive / absent / active / unknown)"])==="absent")));
  const first=baseline&&crankFirstValid&&directionMatches&&firstComparisonValid&&firstActuatorValid&&selected("compare")===prefix+"first",second=baseline&&crankSecondValid&&referenceSecondValid&&(!exactActuator||actuatorPair("compare"))&&selected("compare")===prefix+"second";
  const firstPass=first&&selected("first")===prefix+"second"&&complete("first",["Applicable boundary test / actual result"])&&time("first")>=time("compare");
  const firstDefect=first&&selected("first")===prefix+"isolate"&&complete("first")&&time("first")>=time("compare");
  const secondDefect=(second||firstPass)&&selected("second")===prefix+"isolate"&&complete("second")&&time("second")>=Math.max(time("compare"),firstPass?time("first"):-Infinity);
  const defect=firstDefect||secondDefect;
  const corrected=defect&&selected("isolate")===prefix+"retest"&&complete("isolate")&&time("isolate")>=Math.max(firstDefect?time("first"):-Infinity,secondDefect?time("second"):-Infinity);
  const fuelRepeatValid=!isFuelCircuit||norm(saved("retest").measurements?.mackTestEvidence?.values?.["Original circuit test verdict (pass / fail / not run)"])==="pass";
  const fuelVerifyValid=!isFuelCircuit||(["inactive","absent"].includes(norm(saved("verify").measurements?.mackTestEvidence?.values?.["Fresh exact DTC status (inactive / absent / active / unknown)"]))&&norm(saved("verify").measurements?.mackTestEvidence?.values?.["Original monitor verdict (pass / fail / incomplete)"])==="pass");
  const repeated=corrected&&mechanicalRepeatValid&&fuelRepeatValid&&referenceRepeatValid&&(!isBoost||pressurePair("retest")!==null)&&(!exactActuator||actuatorPair("retest"))&&(!exactMap||comparableMap("retest")!==null)&&selected("retest")===prefix+"verify"&&complete("retest")&&time("retest")>=time("isolate");
  if(step.id===id("confirm")&&route===prefix+"compare"&&!confirmed)return hold("Record the exact reporting ECU, installed architecture, current applicable procedure and test conditions.");
  if(step.id===id("compare")&&[prefix+"first",prefix+"second"].includes(route)&&!baseline)return hold(isFuelMechanical?"Record the original applicable pressure, physical leak or contribution assessment, test condition and current criteria.":isFuelCircuit?"Record actual documented channel, test result, applicable criterion and test availability.":isReference?"Record actual reference supply or pressure observation, current criteria, test point and conditions.":isTurbo?"Record exact scope, actual test observations, applicable conditions and reference.":isBoost?"Record actual and estimated pressure, common basis, load/monitor and feedback findings, and current reference.":"Record actual valve, differential pressure, temperature and turbo/flow test response under comparable approved conditions and the applicable reference.");
  if(crank&&step.id===id("compare")&&route===prefix+"first"&&!crankFirstValid)return hold("Record actual numeric supply and rail readings, current minima and requested rail pressure in matching units; both pressures must be below applicable minima for this branch.");
  if(crank&&step.id===id("compare")&&route===prefix+"second"&&!crankSecondValid)return hold("Record actual low-side pressure meeting current minimum and low rail pressure, or select unavailable/implausible feedback for an authorized sensor test.");
  if(isFuelMechanical&&route===prefix+"verify"&&!mechanicalRepeatValid)return hold("Record the actual original independent test as completed and passing; a blocked or not-run test is not proof. Cranking faults also require repeat numeric supply and rail pressure meeting current criteria.");
  if(isFuelMechanical&&route==="review-repair"&&!mechanicalVerifyValid)return hold("Record fresh inactive or absent exact DTC and completed monitor pass. Only the small-leak path allows documented OEM removal of its monitor, with independent physical leak and safety evidence still required.");
  if(isBoost&&step.id===id("compare")&&route===prefix+"first"&&!directionMatches)return hold("Enter comparable numeric actual and estimated pressures with matching units, and identify both as absolute or gauge. Reconcile the direction of the actual deviation with this exact underboost or overboost fault.");
  if(isReference&&step.id===id("compare")&&route===prefix+"first"&&!referenceFirstValid)return hold(exactSupply?"Record actual measured reference voltage and current applicable lower and upper limits in volts. Reconcile low/high direction with this exact DTC.":"Record actual reported BARO and independent ambient absolute pressure in matching units before selecting the comparison boundary.");
  if(isReference&&step.id===id("compare")&&route===prefix+"second"&&!referenceSecondValid)return hold("The measured reference must be within the current entered criteria, or select the authorized inaccessible-point source investigation.");
  if(isReference&&route===prefix+"verify"&&!referenceRepeatValid)return hold(exactSupply?"Repeat the documented loaded measurement with all branches restored; record actual voltage and applicable lower/upper limits, within criteria before release.":"Record both repeat absolute pressure values in matching units with the original monitor result.");
  if(step.id===id("compare")&&route===prefix+"first"&&(!firstComparisonValid||!firstActuatorValid))return hold("Record comparable numeric actual and reference readings with the same units; if safe testing is blocked, select the documented supply, communication or feedback investigation.");
  if(step.id===id("compare")&&route===prefix+"second"&&exactActuator&&!actuatorPair("compare"))return hold("Record numeric commanded and actual position in matching units, or graph-only with measured actual travel and the applicable graph/status criteria, before judging actuator response.");
  if(step.id===id("first")&&route===prefix+"second"&&!firstPass)return hold("Record the actual first-boundary test before switching to feedback.");
  if(route===prefix+"isolate"&&!defect)return hold("Document the applicable localized defect and test result before correction.");
  if(route===prefix+"retest"&&!corrected)return hold("Record the supported cause and actual correction before repeating the test.");
  if(isFuelCircuit&&route===prefix+"verify"&&!fuelRepeatValid)return hold("The original applicable circuit test must actually have run and passed. A PTT exception, incomplete test or unavailable reading is not a passing result.");
  if(isFuelCircuit&&route==="review-repair"&&!fuelVerifyValid)return hold("Record actual inactive or absent exact DTC and a completed passing original monitor. Keep independent leak/pressure complaints open.");
  if(route===prefix+"verify"&&!repeated)return hold("Record the original repeat test and actual readings after the documented correction.");
  if(route==="review-repair"&&(!repeated||!complete("verify")||time("verify")<time("retest")))return hold("Record current original-monitor result, fresh exact DTC status and complaint after the repeat assessment.");
  if(route==="review-condition")return hold("No documented repair is established. Keep the event available for independent diagnosis.");
 }
 // Thermal paths require a measured boundary, a supported correction, and
 // chronological original-condition verification. Historical status and an
 // attached pressure fault cannot substitute for this fault's own findings.
 if(step.thermalCode){
  const prefix=step.id.slice(0,step.id.lastIndexOf("_")),find=phase=>steps.find(s=>s.id===prefix+"_"+phase);
  const saved=phase=>entries[find(phase)?.id]||{},time=phase=>recordedEvidenceTime(saved(phase));
  const hasText=x=>typeof x==="string"&&Boolean(x.trim());
  const complete=phase=>{
   const stage=find(phase),e=saved(phase),m=e.measurements?.mackTestEvidence;
   return !!stage&&!e.skipped&&Number.isFinite(time(phase))&&hasText(m?.condition)&&hasText(m?.specification)&&stage.thermalEvidence.every(label=>hasText(m?.values?.[label]));
  };
  const confirmed=!saved("confirm").skipped&&saved("confirm").choice==="Applicable definition and test procedure confirmed"&&Number.isFinite(time("confirm"));
  const compareRoute=find("compare")?.transitions?.[saved("compare").choice];
  const first=prefix.replace(/^functional_/,"")+"_first",second=prefix.replace(/^functional_/,"")+"_second";
  const selected=compareRoute===first?"first":compareRoute===second?"second":"";
  const firstEntry=saved("first"),firstMeasurement=firstEntry.measurements?.mackTestEvidence;
  const firstBoundaryComplete=!firstEntry.skipped&&Number.isFinite(time("first"))&&hasText(firstMeasurement?.condition)&&hasText(firstMeasurement?.specification)&&hasText(firstMeasurement?.values?.[find("first").thermalEvidence[0]]);
  const contrast=selected==="first"&&find("first")?.transitions?.[saved("first").choice]===second&&firstBoundaryComplete&&time("first")>=time("compare")?"second":selected;
  const baseline=confirmed&&complete("compare")&&time("compare")>=time("confirm")&&!!selected;
  const branch=baseline&&!!contrast&&complete(contrast)&&time(contrast)>=time("compare")&&(contrast!=="second"||selected!=="first"||time("second")>=time("first"))&&saved(contrast).choice==="Defect identified by applicable tests";
  const corrected=branch&&complete("isolate")&&saved("isolate").choice==="Defect confirmed and corrected"&&time("isolate")>=time(contrast);
  const repeated=corrected&&complete("retest")&&saved("retest").choice==="Original condition meets applicable criteria"&&time("retest")>=time("isolate");
  // A hold on a selected finding names the evidence needed; ordinary
  // unresolved and incomplete observations continue to use existing holds.
  if(step.id===find("compare").id&&[first,second].includes(route)&&!baseline)return hold("Record the actual baseline readings, comparable test conditions and applicable procedure before choosing a thermal or delivery branch.");
  if(route===prefix.replace(/^functional_/,"")+"_isolate"&&!branch)return hold("Document the selected boundary test, applicable procedure, conditions and localized defect before correction.");
  if(step.id===find("first").id&&route===second&&(!baseline||!firstBoundaryComplete||time("first")<time("compare")))return hold("Record the applicable first-boundary test and its result before switching to the other boundary.");
  if(route===prefix.replace(/^functional_/,"")+"_retest"&&!corrected)return hold("Record the supported defect and actual correction with applicable test conditions and procedure.");
  if(route===prefix.replace(/^functional_/,"")+"_verify"&&!repeated)return hold("Record the original fault-specific repeat readings and test conditions after the documented correction.");
  if(route==="review-repair"&&(!repeated||!complete("verify")||time("verify")<time("retest")))return hold("Record a fresh scan and original fault outcome after the documented repeat test; a cleared code alone is not verification.");
  if(route==="review-condition")return hold("No documented repair is established. Preserve the historical fault for independent review.");
 }
 // Actual-level workflows distinguish a normal refill from a diagnosed
 // defect. No additional blanket hold: only require evidence at the decision
 // that relies on it; preserve already-recorded measurements.
 if(step.id.startsWith("functional_level_")){
  const saved=phase=>entries["functional_level_"+phase]||{},time=phase=>recordedEvidenceTime(saved(phase));
  const complete=(phase,labels)=>{
   const e=saved(phase),m=e.measurements?.mackTestEvidence;
   const has=value=>typeof value==="string"&&Boolean(value.trim());
   return !e.skipped&&Number.isFinite(time(phase))&&has(m?.condition)&&has(m?.specification)&&labels.every(label=>has(m?.values?.[label]));
  };
  const choiceIs=(phase,answer)=>saved(phase).choice===answer;
  const readings=["Actual DEF quantity / level","Reported DEF level"];
  const proven=choiceIs("confirm","Definition and level-check procedure confirmed")&&!saved("confirm").skipped&&Number.isFinite(time("confirm"));
  const comparison=proven&&complete("compare",readings)&&time("compare")>=time("confirm");
  const actualLow=comparison&&choiceIs("compare","Actual level low and reported level agrees");
  const feedback=comparison&&choiceIs("compare","Actual level adequate but reported level low or invalid");
  const fillInspection=actualLow&&complete("fill",["DEF quantity restored / final level","Leak / abnormal consumption inspection"])&&time("fill")>=time("compare");
  const normal=fillInspection&&choiceIs("fill","Normal low quantity corrected; no leak found");
  const loss=actualLow&&complete("fill",["Leak / abnormal consumption inspection"])&&choiceIs("fill","Leak or abnormal consumption confirmed")&&time("fill")>=time("compare");
  const testedFeedback=feedback&&complete("feedback",["Level feedback test result","Confirmed defect / location"])&&choiceIs("feedback","Defect identified by applicable tests")&&time("feedback")>=time("compare");
  const defect=loss||testedFeedback;
  const repaired=defect&&complete("isolate",["Confirmed defect / location","Actual correction performed"])&&choiceIs("isolate","Defect confirmed and corrected")&&time("isolate")>=Math.max(loss?time("fill"):-Infinity,testedFeedback?time("feedback"):-Infinity);
  const repeat=(normal||repaired)&&complete("retest",[...readings,"Original warning / monitor observation"])&&choiceIs("retest","Level agrees and original warning condition resolved")&&time("retest")>=Math.max(normal?time("fill"):-Infinity,repaired?time("isolate"):-Infinity);
  if(step.id==="functional_level_compare"&&["level_fill","level_feedback"].includes(route)&&!comparison)return hold("Record the actual quantity, reported level, comparable conditions and applicable level-check procedure before choosing a branch.");
  if(route==="level_isolate"&&!defect)return hold("Record the observed loss or test-supported feedback defect and applicable procedure before correction.");
  if(route==="level_retest"&&!(normal||repaired))return hold("Record the refill and leak inspection, or the localized defect and actual correction, before retesting.");
  if(route==="level_verify"&&!repeat)return hold("Record both repeat level readings and the original warning/monitor response after the refill or correction.");
  if(route==="review-repair"||route==="review-condition"){
   if(!repeat||(route==="review-repair"?!repaired:!normal)||!complete("verify",["Fresh scan / monitor status","Original warning / level indication"])||time("verify")<time("retest"))return hold("Document the original comparison, actual refill or supported correction, repeat readings and fresh warning/scan evidence before closing.");
  }
 }
 // Inducement is a condition, not a replacement instruction. DPF soot
 // evidence is meaningful only after validating the pressure sensing boundary.
 if(["P103C00","P24A400",...dpfFunctionalCodes].includes(step.aftertreatmentFocus)){
  const induce=step.aftertreatmentFocus==="P103C00",dpf=dpfFunctionalCodes.includes(step.aftertreatmentFocus),prefix=induce?"scrInducement_":"soot_";
  const id=phase=>"functional_"+prefix+phase,saved=phase=>entries[id(phase)]||{},time=phase=>recordedEvidenceTime(saved(phase));
  const has=value=>typeof value==="string"&&Boolean(value.trim());
  const value=(phase,label)=>has(saved(phase).measurements?.mackTestEvidence?.values?.[label]);
  const complete=(phase,labels=[])=>!saved(phase).skipped&&Number.isFinite(time(phase))&&labels.every(label=>value(phase,label));
  const measured=(phase,labels=[])=>complete(phase,labels)&&has(saved(phase).measurements?.mackTestEvidence?.condition)&&has(saved(phase).measurements?.mackTestEvidence?.specification);
  const selected=phase=>steps.find(s=>s.id===id(phase))?.transitions?.[saved(phase).choice];
  const confirmFields=["Exact reporting ECU / DTC and status","Installed EATS layout / actual applicability"];
  if(dpf){
   const scope=ahiMake(record.vehicle?.make),scan=currentScanFaults(record).filter(f=>String(f.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"")===step.aftertreatmentFocus);
   const active=record.activeFaultId?scan.find(f=>f.id===record.activeFaultId):scan.length===1?scan[0]:null;
   if(!scope||step.dpfFunctionalMake!==scope||(active&&dpfControllerScope(active,scope).status==="conflict"))return {stepId:id("confirm"),state:"hold",reason:"Current reporting controller or make needs reconciliation.",action:"Confirm actual reporting ECU, installed system and current procedure before continuing this exact fault path."};
  }
  const confirmed=saved("confirm").choice==="Applicable definition and test procedure confirmed"&&(dpf?measured("confirm",confirmFields):complete("confirm"));
  if(dpf&&step.id===id("confirm")&&route===prefix+"compare"&&!confirmed)return hold("Record the exact reporting ECU, fault status, installed EATS layout, current applicable procedure and test condition.");
  const compare=confirmed&&complete("compare")&&time("compare")>=time("confirm");
  const dp=["Estimated soot load","DPF differential pressure","Exhaust flow / engine state","Pressure feedback / sensing passage finding",...(dpf?["Applicable fitting / tube findings"]:[])];
  const first=compare&&selected("compare")===prefix+"first"&&(induce?value("compare","Inducement status")&&["SCR monitor status / verdict","Related SCR fault / monitor finding"].some(label=>value("compare",label)):measured("compare",dp));
  const second=compare&&selected("compare")===prefix+"second"&&(induce?measured("compare",["SCR monitor status / verdict","Inducement status"]):measured("compare",dpf?["Pressure feedback / sensing passage finding"]:[])&&["Estimated soot load","DPF differential pressure","Pressure feedback / sensing passage finding"].some(label=>value("compare",label)));
  const boundary=["Applicable investigation / actual result","Supported cause / location"];
  const firstPass=first&&selected("first")===prefix+"second"&&measured("first",[boundary[0]])&&time("first")>=time("compare");
  const firstDefect=first&&selected("first")===prefix+"isolate"&&measured("first",boundary)&&time("first")>=time("compare");
  const secondCurrent=(second||firstPass)&&time("second")>=Math.max(time("compare"),firstPass?time("first"):-Infinity);
  const secondDefect=secondCurrent&&selected("second")===prefix+"isolate"&&measured("second",[...boundary,...(dpf?["Applicable fitting / tube findings"]:[])]);
  const normal=induce&&secondCurrent&&selected("second")===prefix+"retest"&&saved("second").choice==="Normal operating condition confirmed; no defect found"&&measured("second",["Applicable investigation / actual result","Authorized recovery completed / observed outcome"]);
  const defect=firstDefect||secondDefect;
  const corrected=defect&&selected("isolate")===prefix+"retest"&&complete("isolate",["Supported cause / location","Actual correction performed"])&&time("isolate")>=Math.max(firstDefect?time("first"):-Infinity,secondDefect?time("second"):-Infinity);
  const repeated=(corrected||normal)&&selected("retest")===prefix+"verify"&&measured("retest",induce?["Repeat SCR monitor verdict","Authorized recovery criteria / completion","Inducement warning / derate result"]:[...(step.aftertreatmentFocus==="P245364"?[]:["Estimated soot load"]),"DPF differential pressure","Original monitor / inhibit outcome",...(dpf?["Repeat original pressure / sensing-path result"]:[])])&&time("retest")>=Math.max(corrected?time("isolate"):-Infinity,normal?time("second"):-Infinity);
  if(step.id===id("compare")&&route===prefix+"first"&&!first)return hold(induce?"Record the current inducement warning and actual related SCR fault or monitor finding.":"Record soot load, differential pressure, engine/flow conditions and validated pressure-sensing evidence against the applicable procedure.");
  if(step.id===id("compare")&&route===prefix+"second"&&!second)return hold(induce?"Record the applicable completed SCR verdict, remaining inducement status and test reference.":"Record the inconsistent pressure, soot or sensing-passage finding and applicable test conditions.");
  if(step.id===id("first")&&route===prefix+"second"&&!firstPass)return hold("Record the actual applicable first-boundary result before evaluating the other boundary.");
  if(route===prefix+"isolate"&&!defect)return hold(dpf?"Record the applicable investigation, localized defect and actual fitting/sensing-path findings for the pressure boundary. Use current OEM procedure for other layouts.":"Record the applicable investigation result and supported cause before correction.");
  if(route===prefix+"retest"&&!(corrected||normal))return hold("Record the supported actual correction or, for inducement, completed authorized recovery without component failure.");
  if(route===prefix+"verify"&&!repeated)return hold("Record the original repeat assessment and actual monitor/recovery outcome after the correction.");
  if(route==="review-repair"||route==="review-condition"){
   const eligible=route==="review-repair"?corrected:normal;
   if(!eligible||!repeated||!complete("verify",["Fresh scan / original fault status","Original complaint / monitor outcome"])||time("verify")<time("retest"))return hold("Record the fresh scan and original complaint/monitor outcome after the current documented repeat assessment.");
  }
 }
 // P20DE00: pressure feedback and actual delivery are distinct boundaries.
 if(step.ahiPressureFocus==="P20DE00"){
  const prefix="ahiPressure_",id=phase=>"functional_"+prefix+phase,entry=phase=>entries[id(phase)]||{},time=phase=>entry(phase).skipped?NaN:recordedEvidenceTime(entry(phase));
  const has=v=>typeof v==="string"&&Boolean(v.trim()),value=(phase,label)=>has(entry(phase).measurements?.mackTestEvidence?.values?.[label]);
  const complete=(phase,labels=[])=>Number.isFinite(time(phase))&&labels.every(label=>value(phase,label));
  const measured=(phase,labels=[])=>complete(phase,labels)&&has(entry(phase).measurements?.mackTestEvidence?.condition)&&has(entry(phase).measurements?.mackTestEvidence?.specification);
  const selected=phase=>steps.find(s=>s.id===id(phase))?.transitions?.[entry(phase).choice];
  const comparison=["Approved actual pressure reference / units","Reported pressure / units","Command / operating state"];
  const current=complete("confirm")&&entry("confirm").choice==="Applicable definition and test procedure confirmed"&&complete("compare",["Active / OEM Confirmed status"])&&time("compare")>=time("confirm");
  const first=current&&selected("compare")===prefix+"first"&&(entry("compare").choice==="Visible supply or delivery defect observed"?value("compare","Physical supply / delivery inspection finding"):measured("compare",comparison));
  const second=current&&selected("compare")===prefix+"second"&&measured("compare",comparison);
  const firstPass=first&&selected("first")===prefix+"second"&&measured("first",[...comparison,"Applicable boundary test / actual result"])&&time("first")>=time("compare");
  const module=entry("first").choice==="AHI module defect confirmed; upstream air and fuel evaluated";
  const firstDefect=first&&selected("first")===prefix+"isolate"&&complete("first",["Applicable boundary test / actual result","Confirmed defect / location"])&&(!module||measured("first",["Upstream air / fuel contamination review"]))&&time("first")>=time("compare");
  const secondDefect=(second||firstPass)&&selected("second")===prefix+"isolate"&&measured("second",["Applicable feedback or circuit test / actual result","Confirmed defect / location"])&&time("second")>=Math.max(time("compare"),firstPass?time("first"):-Infinity);
  const chronology=Math.max(-Infinity,...["confirm","compare","first","second"].map(time).filter(Number.isFinite));
  const corrected=(firstDefect||secondDefect)&&selected("isolate")===prefix+"retest"&&complete("isolate",["Supported cause / location","Actual correction performed"])&&time("isolate")>=chronology;
  const repeated=corrected&&selected("retest")===prefix+"verify"&&measured("retest",[...comparison,"Original monitor / verdict","Fresh EMS status"])&&time("retest")>=time("isolate");
  if(step.id===id("compare")&&route===prefix+"first"&&!first)return hold("Record the current exact fault and actual observed physical defect, or valid pressure comparison and conditions.");
  if(step.id===id("compare")&&route===prefix+"second"&&!second)return hold("Record actual and reported pressure at the equivalent approved reference condition before feedback isolation.");
  if(step.id===id("first")&&route===prefix+"second"&&!firstPass)return hold("Record the actual passing physical boundary test, pressure reference and disagreement with scan feedback.");
  if(route===prefix+"isolate"&&!(step.id===id("first")?firstDefect:secondDefect))return hold("Record the applicable localized test and defect; review upstream air and fuel before module correction.");
  if(route===prefix+"retest"&&!corrected)return hold("Record current supported cause and actual correction.");
  if(route===prefix+"verify"&&!repeated)return hold("Record a valid repeat actual versus reported pressure, original monitor and fresh status.");
  if(route==="review-repair"&&(!repeated||!complete("verify",["Fresh scan / original fault status","Original complaint / monitor outcome"])||time("verify")<time("retest")))return hold("Record fresh scan and original fault outcome after the current repeat assessment.");
  if(route==="review-condition")return hold("No supported correction is established; preserve the event and investigate any independent complaint.");
 }
 // Exact AHI paths share evidence chronology, but fuel supply and purge
 // air have independent observations. A failed basic check can safely direct
 // investigation before a purge command without authorizing part replacement.
 if(["P20DC00","P24F700","P24F600","P20CF7A","P20D000"].includes(step.ahiFocus)){
  const purge=["P24F600","P24F700"].includes(step.ahiFocus),prefix=purge?"ahiPurge_":"ahiFuel_",variant=["P24F600","P20CF7A","P20D000"].includes(step.ahiFocus);
  const id=phase=>"functional_"+prefix+phase,saved=phase=>entries[id(phase)]||{},time=phase=>recordedEvidenceTime(saved(phase));
  const has=v=>typeof v==="string"&&Boolean(v.trim());
  const value=(phase,label)=>has(saved(phase).measurements?.mackTestEvidence?.values?.[label]);
  const complete=(phase,labels=[])=>!saved(phase).skipped&&Number.isFinite(time(phase))&&labels.every(label=>value(phase,label));
  const measured=(phase,labels=[])=>complete(phase,labels)&&has(saved(phase).measurements?.mackTestEvidence?.condition)&&has(saved(phase).measurements?.mackTestEvidence?.specification);
  const selected=phase=>steps.find(s=>s.id===id(phase))?.transitions?.[saved(phase).choice];
  const consistent=phase=>!guMeasurementConflict(id(phase),saved(phase).choice,saved(phase).measurements);
  const pressure=purge?"Documented air supply pressure / applicable limit":"Actual fuel supply pressure / applicable limit";
  const inspection=purge?"Air line / coalescing filter finding":"Fuel contamination / filter condition";
  const response=purge?["Purge command","Purge response / feedback","Test prerequisites / command issued"]:["AHI command and actual response","Test prerequisites / command issued"];
  const current=complete("confirm")&&saved("confirm").choice==="Applicable definition and test procedure confirmed"&&complete("compare",["Active / OEM Confirmed status"])&&time("compare")>=time("confirm")&&consistent("compare");
  // The direct upstream path requires an actual abnormal observation or
  // pressure measurement; no unnecessary demand for a functional command.
  const first=current&&selected("compare")===prefix+"first"&&(purge?(saved("compare").choice==="Air supply contamination or restriction observed"?value("compare",inspection):measured("compare",[pressure])):value("compare",inspection)||measured("compare",[pressure]));
  const second=current&&selected("compare")===prefix+"second"&&measured("compare",[pressure,inspection,...response,...(variant?["Expected valve state / actual delivery or shutoff"]:[])]);
  const firstPass=first&&selected("first")===prefix+"second"&&measured("first",[pressure,inspection,"Applicable boundary test / actual result"])&&time("first")>=time("compare")&&consistent("first");
  const firstDefect=first&&selected("first")===prefix+"isolate"&&complete("first",["Applicable boundary test / actual result","Confirmed defect / location"])&&time("first")>=time("compare");
  const module=saved("second").choice==="AHI module defect confirmed; upstream air and fuel evaluated",nozzle=saved("second").choice==="Nozzle defect confirmed; applicable line service reviewed";
  const secondDefect=(second||firstPass)&&selected("second")===prefix+"isolate"&&measured("second",["Applicable boundary test / actual result","Confirmed defect / location"])&&(!module||value("second","Upstream air / fuel contamination review"))&&(!nozzle||value("second","Nozzle test / applicable fuel-air line service"))&&(!variant||value("second","Expected valve state / actual delivery or shutoff"))&&(!firstPass||value("second","Command issued / abnormal response"))&&time("second")>=Math.max(time("compare"),firstPass?time("first"):-Infinity);
  const defect=firstDefect||secondDefect;
  const corrected=defect&&selected("isolate")===prefix+"retest"&&complete("isolate",["Supported cause / location","Actual correction performed"])&&time("isolate")>=Math.max(firstDefect?time("first"):-Infinity,secondDefect?time("second"):-Infinity);
  const repeated=corrected&&selected("retest")===prefix+"verify"&&measured("retest",purge?["Repeat purge command and response",pressure,"Fresh EMS status","Original monitor / verdict"]:["Repeat fuel supply reading","Repeat AHI response","Fresh EMS status / monitor"])&&(!variant||value("retest","Repeat expected valve state / actual response"))&&consistent("retest")&&time("retest")>=time("isolate");
  if(step.id===id("compare")&&route===prefix+"first"&&!first)return hold("Record current exact fault status and the actual abnormal supply check or observed upstream defect.");
  if(step.id===id("compare")&&route===prefix+"second"&&!second)return hold("Record the applicable passing supply test, inspection, issued command and abnormal response under documented test conditions.");
  if(step.id===id("first")&&route===prefix+"second"&&!firstPass)return hold("Record the actual passing supply check and inspection result before moving to the AHI test.");
  if(route===prefix+"isolate"&&!defect)return hold(module?"Record the actual AHI module test, localized defect and upstream air/fuel contamination review before module correction.":nozzle?"Record the actual nozzle test, localized defect and applicable fuel/air line service before correction.":"Record the actual applicable boundary test and localized defect before correction.");
  if(route===prefix+"retest"&&!corrected)return hold("Record the supported cause and actual correction performed before retesting.");
  if(route===prefix+"verify"&&!repeated)return hold("Record the repeat supply and actual AHI command/response, fresh status and original monitor result against applicable criteria.");
  if(route==="review-repair"&&(!repeated||!complete("verify",["Fresh scan / original fault status","Original complaint / monitor outcome"])||time("verify")<time("retest")))return hold("Record the fresh scan and original complaint/monitor outcome after the current repeat test.");
  if(route==="review-condition")return hold("No supported correction is established; preserve the event and investigate any independent complaint.");
 }
 // EGT plausibility uses the existing structured temperature panel.
 // Actual software and physical findings are separate; the historical
 // non-confirmed software event can never mark a component repair verified.
 if(step.egtFocus==="P208064"){
  const prefix="egt_",id=phase=>"functional_"+prefix+phase,saved=phase=>entries[id(phase)]||{},time=phase=>recordedEvidenceTime(saved(phase));
  const has=v=>typeof v==="string"&&Boolean(v.trim());
  const value=(phase,label)=>has(saved(phase).measurements?.mackTestEvidence?.values?.[label]);
  const complete=(phase,labels=[])=>!saved(phase).skipped&&Number.isFinite(time(phase))&&labels.every(label=>value(phase,label));
  const measured=(phase,labels=[])=>complete(phase,labels)&&has(saved(phase).measurements?.mackTestEvidence?.condition)&&has(saved(phase).measurements?.mackTestEvidence?.specification);
  const temperatures=phase=>{
   const t=saved(phase).measurements?.temperatureComparison;
   return !!t&&["C","F"].includes(t.unit)&&Number.isFinite(t.sensor1)&&has(t.referenceCondition)&&(Number.isFinite(t.ambient)||(Number.isFinite(t.comparison)&&has(t.comparisonSensor)));
  };
  const selected=phase=>steps.find(s=>s.id===id(phase))?.transitions?.[saved(phase).choice];
  const current=complete("confirm")&&saved("confirm").choice==="Applicable definition and test procedure confirmed"&&complete("compare",["Active / OEM Confirmed status"])&&time("compare")>=time("confirm");
  const direction=complete("compare",["Current calibration / applicability","Current applicable EGT direction"]);
  const software=current&&direction&&selected("compare")===prefix+"first";
  const physical=current&&selected("compare")===prefix+"second"&&(temperatures("compare")||value("compare","Current applicable EGT direction"));
  const noRepair=current&&direction&&selected("compare")===prefix+"condition";
  const first=software&&selected("first")===prefix+"isolate"&&complete("first",["Review / programming prerequisite outcome","Authorized correction / affected calibration"])&&time("first")>=time("compare");
  const pass=software&&selected("first")===prefix+"second"&&complete("first",["Review / programming prerequisite outcome"])&&time("first")>=time("compare");
  const physicalCurrent=(physical||pass)&&selected("second")===prefix+"isolate"&&time("second")>=Math.max(time("compare"),pass?time("first"):-Infinity);
  const observed=value("second","Installation / exhaust / harness finding");
  const electrical=value("second","Applicable sensor or circuit test result")&&measured("second");
  const localized=physicalCurrent&&complete("second",["Supported cause / location"])&&(observed||electrical);
  const normal=noRepair&&selected("condition")===prefix+"retest"&&complete("condition",["Current OEM no-repair disposition / status","Independent complaint / remaining faults"])&&time("condition")>=time("compare");
  const corrected=(first||localized)&&selected("isolate")===prefix+"retest"&&complete("isolate",["Supported cause / location","Actual correction performed"])&&time("isolate")>=Math.max(first?time("first"):-Infinity,localized?time("second"):-Infinity);
  const repeated=(corrected||normal)&&selected("retest")===prefix+"verify"&&complete("retest",["Fresh fault status","Original EGT assessment / verdict"])&&(!localized||temperatures("retest"))&&time("retest")>=Math.max(corrected?time("isolate"):-Infinity,normal?time("condition"):-Infinity);
  if(step.id===id("compare")&&route===prefix+"first"&&!software)return hold("Record current exact fault status, applicable software direction and affected calibration.");
  if(step.id===id("compare")&&route===prefix+"second"&&!physical)return hold("Record current fault status and either the applicable confirmed-fault service direction or actual temperatures with reference conditions.");
  if(step.id===id("compare")&&route===prefix+"condition"&&!noRepair)return hold("Record current calibration, non-confirmed status and the applicable current no-repair direction.");
  if(step.id===id("first")&&route===prefix+"second"&&!pass)return hold("Record the software review result before moving to physical diagnosis.");
  if(route===prefix+"isolate"&&!(first||localized))return hold("Record the actual authorized software direction or localized physical defect before correction.");
  if(route===prefix+"retest"&&!(corrected||normal))return hold("Record the supported actual correction or documented applicable no-repair disposition.");
  if(route===prefix+"verify"&&!repeated)return hold(localized?"Record the repeat temperatures at the documented reference condition, fresh fault status and original test verdict.":"Record the current OEM-directed evaluation and fresh fault status.");
  if(route==="review-repair"||route==="review-condition"){
   if(!(route==="review-repair"?corrected:normal)||!repeated||!complete("verify",["Fresh scan / original fault status","Original complaint / monitor outcome"])||time("verify")<time("retest"))return hold("Record the fresh scan and original fault outcome after the current evaluation. No-repair disposition is not a component repair.");
  }
 }
 // PM sensor monitor: document the selected direction, not a guessed
 // internal resistance test. A conditional inspection is safe to enter
 // without a confirmed defect; it cannot authorize repair on its own.
 if(step.pmFocus){
  const tip=step.pmFocus==="P103100",prefix=tip?"pmTip_":"pmRegen_";
  const id=phase=>"functional_"+prefix+phase,saved=phase=>entries[id(phase)]||{},time=phase=>recordedEvidenceTime(saved(phase));
  const has=v=>typeof v==="string"&&Boolean(v.trim());
  const value=(phase,label)=>has(saved(phase).measurements?.mackTestEvidence?.values?.[label]);
  const complete=(phase,labels=[])=>!saved(phase).skipped&&Number.isFinite(time(phase))&&labels.every(label=>value(phase,label));
  const measured=(phase,labels=[])=>complete(phase,labels)&&has(saved(phase).measurements?.mackTestEvidence?.condition)&&has(saved(phase).measurements?.mackTestEvidence?.specification);
  const selected=phase=>steps.find(s=>s.id===id(phase))?.transitions?.[saved(phase).choice];
  const confirmed=complete("confirm")&&saved("confirm").choice==="Applicable definition and test procedure confirmed";
  const baseline=confirmed&&complete("compare",["Active / Confirmed PM DTC"])&&time("compare")>=time("confirm");
  const first=baseline&&selected("compare")===prefix+"first"&&(tip?complete("compare",["Applicable campaign / bulletin status"])&&["EMS calibration","ACM calibration"].some(l=>value("compare",l)):complete("compare",["Current applicable service direction"]));
  const second=baseline&&selected("compare")===prefix+"second"&&complete("compare",[tip?"Related codes / sensor readiness":"Related power / communication faults"]);
  const branchPass=first&&selected("first")===prefix+"second"&&complete("first",["Review / prerequisite outcome"])&&time("first")>=time("compare");
  const firstDefect=first&&selected("first")===prefix+"isolate"&&complete("first",["Review / prerequisite outcome","Authorized correction / affected module or sensor"])&&time("first")>=time("compare");
  const extCurrent=(second||branchPass)&&time("second")>=Math.max(time("compare"),branchPass?time("first"):-Infinity)&&selected("second")===prefix+"isolate";
  const extReading=["Documented supply reading","Return reading","Actual interface check","Installation / harness finding"].some(l=>value("second",l));
  const sensorDirection=tip&&complete("second",["Current applicable sensor repair direction","Confirmed defect / location"])&&value("compare","Applicable campaign / bulletin status");
  const external=extCurrent&&(sensorDirection||(extReading&&measured("second",["Confirmed defect / location"])));
  const contam=!tip&&baseline&&selected("compare")===prefix+"contamination"&&selected("contamination")===prefix+"isolate"&&complete("contamination",["Actual build date / one-box EATS","Exhaust routing / modifications","Existing pipe / clamp configuration","Contamination inspection result","Current applicable service direction"])&&time("contamination")>=time("compare");
  const defect=firstDefect||external||contam;
  const corrected=defect&&selected("isolate")===prefix+"retest"&&complete("isolate",["Supported cause / affected assembly","Actual correction performed"])&&time("isolate")>=Math.max(firstDefect?time("first"):-Infinity,external?time("second"):-Infinity,contam?time("contamination"):-Infinity);
  const repeated=corrected&&selected("retest")===prefix+"verify"&&measured("retest",["Fresh PM fault status","Sensor readiness","Monitor completion"])&&time("retest")>=time("isolate");
  if(step.id===id("compare")&&route===prefix+"first"&&!first)return hold(tip?"Record the active/Confirmed fault status, applicable software direction and affected calibration.":"Record the active/Confirmed fault status and current applicable sensor repair direction.");
  if(step.id===id("compare")&&route===prefix+"second"&&!second)return hold("Record current PM status and the actual related sensor or circuit concern before selecting this path.");
  if(step.id===id("first")&&route===prefix+"second"&&!branchPass)return hold("Record the result of the first-boundary review before moving to the external checks.");
  if(route===prefix+"isolate"&&!defect)return hold("Record the supported current service direction, actual localized defect or applicable contamination inspection before correction.");
  if(route===prefix+"retest"&&!corrected)return hold("Record the actual authorized correction and affected assembly before retesting.");
  if(route===prefix+"verify"&&!repeated)return hold("Record fresh PM status, sensor readiness and completed original PM monitor after correction, with applicable test conditions.");
  if(route==="review-repair"&&(!repeated||!complete("verify",["Fresh scan / original fault status","Original complaint / monitor outcome"])||time("verify")<time("retest")))return hold("Record the fresh scan and original PM concern after the current repeat assessment.");
  if(route==="review-condition")return hold("No supported correction is documented; preserve the historical fault for review.");
 }
 // Exact NOx2: current OEM internal-failure direction and a measured
 // performance or external-circuit failure are different evidence paths.
 if(step.outletNoxFocus){
  const prefix="outletNox_",saved=phase=>entries["functional_"+prefix+phase]||{},time=phase=>recordedEvidenceTime(saved(phase));
  const has=value=>typeof value==="string"&&Boolean(value.trim());
  const value=(phase,label)=>has(saved(phase).measurements?.mackTestEvidence?.values?.[label]);
  const complete=(phase,labels=[])=>!saved(phase).skipped&&Number.isFinite(time(phase))&&labels.every(label=>value(phase,label));
  const measured=(phase,labels=[])=>complete(phase,labels)&&has(saved(phase).measurements?.mackTestEvidence?.condition)&&has(saved(phase).measurements?.mackTestEvidence?.specification);
  const selected=phase=>steps.find(s=>s.id==="functional_"+prefix+phase)?.transitions?.[saved(phase).choice];
  const confirmed=saved("confirm").choice==="Applicable definition and test procedure confirmed"&&complete("confirm");
  const currentCompare=confirmed&&complete("compare")&&time("compare")>=time("confirm");
  const potential=step.outletNoxFocus==="P225E00";
  const direction=["Applicable operation / service direction","Active / OEM Confirmed status"];
  const sensor=currentCompare&&selected("compare")===prefix+"isolate"&&complete("compare",potential?[...direction,"NOx2 readiness / test conditions","Outlet evaluation verdict"]:direction);
  const external=currentCompare&&selected("compare")===prefix+"second"&&complete("compare",["Related supply / communication evidence"]);
  const externalReading=["Documented supply / return reading","Outlet sensor communication","Applicable network check"].some(label=>value("second",label));
  const localized=external&&selected("second")===prefix+"isolate"&&time("second")>=time("compare")&&externalReading&&measured("second",["Confirmed defect / location"]);
  const repairBoundary=sensor||localized;
  const corrected=repairBoundary&&selected("isolate")===prefix+"retest"&&complete("isolate",["Confirmed cause / affected assembly","Actual correction performed"])&&time("isolate")>=Math.max(sensor?time("compare"):-Infinity,localized?time("second"):-Infinity);
  const repeated=corrected&&selected("retest")===prefix+"verify"&&measured("retest",["Outlet readiness","Repeat outlet evaluation / fault status"])&&time("retest")>=time("isolate");
  if(step.id==="functional_"+prefix+"compare"&&route===prefix+"isolate"&&!sensor)return hold(potential?"Record the actual outlet test verdict, readiness, current fault status and applicable service direction.":"Record current active or Confirmed status and the applicable OEM internal-failure direction.");
  if(route===prefix+"second"&&!external)return hold("Record the related supply or communication observation that directs the external circuit check.");
  if(route===prefix+"isolate"&&!repairBoundary)return hold("Record the actual failed external test, applicable conditions/reference and localized defect.");
  if(route===prefix+"retest"&&!corrected)return hold("Record the authorized sensor correction or supported external defect and actual repair.");
  if(route===prefix+"verify"&&!repeated)return hold("Record the repeat original check and outlet readiness under applicable conditions after the documented correction.");
  if(route==="review-repair"&&(!repeated||!complete("verify",["Fresh scan / original fault status","Completed verification / complaint outcome"])||time("verify")<time("retest")))return hold("Record fresh scan and completed original fault verification after the repeat test.");
  if(route==="review-condition")return hold("No supported repair is documented. Preserve the event and related faults for review.");
 }
 // SCR efficiency: the first abnormal boundary determines the next test.
 // Do not demand an SCR monitor result before an abnormal DEF supply is fixed.
 if(step.id.startsWith("functional_scrEfficiency_")){
  const prefix="scrEfficiency_",saved=phase=>entries["functional_"+prefix+phase]||{},time=phase=>recordedEvidenceTime(saved(phase));
  const answer=(phase,value)=>saved(phase).choice===value;
  const has=value=>typeof value==="string"&&Boolean(value.trim());
  const value=(phase,label)=>has(saved(phase).measurements?.mackTestEvidence?.values?.[label]);
  const complete=(phase,labels=[])=>{
   const e=saved(phase),m=e.measurements?.mackTestEvidence;
   return !e.skipped&&Number.isFinite(time(phase))&&has(m?.condition)&&has(m?.specification)&&labels.every(label=>value(phase,label));
  };
  const selected=phase=>steps.find(s=>s.id==="functional_"+prefix+phase)?.transitions?.[saved(phase).choice];
  const confirmed=answer("confirm","Applicable definition and test procedure confirmed")&&!saved("confirm").skipped&&Number.isFinite(time("confirm"));
  const delivery=["DEF quality / concentration","Commanded dosing / actual approved delivery result"];
  const defFinding=[...delivery,"Deposit / leak inspection"].some(label=>value("compare",label));
  const noxFinding=["SCR monitor status / verdict","NOx readiness / stability"].some(label=>value("compare",label));
  const baseline=confirmed&&complete("compare")&&time("compare")>=time("confirm");
  const first=baseline&&selected("compare")===prefix+"first"&&defFinding;
  const second=baseline&&selected("compare")===prefix+"second"&&delivery.every(label=>value("compare",label))&&noxFinding;
  const boundary=["Applicable boundary test / actual result","Confirmed defect / location"];
  const firstPass=first&&selected("first")===prefix+"second"&&complete("first",[boundary[0]])&&time("first")>=time("compare");
  const firstDefect=first&&selected("first")===prefix+"isolate"&&complete("first",boundary)&&time("first")>=time("compare");
  const secondDefect=(second||firstPass)&&selected("second")===prefix+"isolate"&&complete("second",boundary)&&time("second")>=Math.max(time("compare"),firstPass?time("first"):-Infinity);
  const defect=firstDefect||secondDefect;
  const repaired=defect&&selected("isolate")===prefix+"retest"&&complete("isolate",["Confirmed defect / location","Actual correction performed"])&&time("isolate")>=Math.max(firstDefect?time("first"):-Infinity,secondDefect?time("second"):-Infinity);
  const repeated=repaired&&selected("retest")===prefix+"verify"&&complete("retest",["Original failed test / repeat result","SCR monitor status / verdict"])&&time("retest")>=time("isolate");
  if(step.id==="functional_"+prefix+"compare"&&route===prefix+"first"&&!first)return hold("Record the abnormal DEF quality, delivery or deposit/leak finding and applicable test reference.");
  if(step.id==="functional_"+prefix+"compare"&&route===prefix+"second"&&!second)return hold("Record DEF quality and delivery results, the observed NOx or SCR concern and applicable test reference.");
  if(step.id==="functional_"+prefix+"first"&&route===prefix+"second"&&!firstPass)return hold("Record the actual DEF boundary test and its passing result before moving to NOx/SCR assessment.");
  if(route===prefix+"isolate"&&!defect)return hold("Record the actual boundary test and localized defect before correction.");
  if(route===prefix+"retest"&&!repaired)return hold("Record the supported defect and actual correction before retesting.");
  if(route===prefix+"verify"&&!repeated)return hold("Record the original repeat test and applicable SCR verdict after correction.");
  if(route==="review-repair"&&(!repeated||!complete("verify",["Fresh scan / monitor status","Original complaint / inducement status"])||time("verify")<time("retest")))return hold("Record the fresh scan and original complaint/inducement status after the repeat assessment.");
  if(route==="review-condition")return hold("No supported correction is documented; retain the historical event for review.");
 }
 const conflict=guMeasurementConflict(step.id,key,entries[step.id]?.measurements);
 if(conflict)return hold(conflict);
 const entry=id=>entries["functional_"+id]||{};
 const picked=(id,answer)=>norm(entry(id).choice)===norm(answer);
 const correctionIDs=steps.filter(s=>s.choices.includes("Defect confirmed and corrected")).map(s=>s.id.replace(/^functional_/,""));
 let corrected=correctionIDs.some(id=>picked(id,"Defect confirmed and corrected"));
 let normalCorrection=picked("level_fill","Normal low quantity corrected; no leak found")||picked("pto_release","PTO inactive and normal start restored")||steps.some(s=>picked(s.id.replace(/^functional_/,""),"Normal operating condition confirmed; no defect found"));
 let retest=step.id.includes("level_")?picked("level_retest","Level agrees and original warning condition resolved"):step.id.includes("ecu_")?picked("ecu_retest","Original voltage fault corrected; loaded tests pass"):step.id.includes("pto_")?picked("pto_retest","PTO status correct and normal start restored"):steps.some(s=>s.id.endsWith("_retest")&&picked(s.id.replace(/^functional_/,""),"Original condition meets applicable criteria"));
 // New focused plans must use results from the current diagnostic attempt.
 if(steps.some(s=>s.choices.includes("Original condition meets applicable criteria"))){
  const time=recordedEvidenceTime;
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
  // Recheck the scoped saved retest at verification, not just when it is entered.
  const repeat=steps.find(s=>s.id===step.id.replace(/_verify$/,"_retest"));
  if(repeat){
   const saved=entries[repeat.id]||{},conflict=guMeasurementConflict(repeat.id,saved.choice,saved.measurements);
   if(conflict)return {stepId:repeat.id,state:"hold",reason:"Recorded retest conflicts with the selected pass.",action:conflict};
  }
  if(!retest||(route==="review-repair"?!corrected:!normalCorrection))return hold("Record the supported correction and successful repeat test before closing.");
  return {stepId:step.id,state:"review",verificationEligible:route==="review-repair",reason:route==="review-repair"?"Repair and retest documented.":"Normal operating condition restored; no component failure proven.",action:route==="review-repair"?"Record cause, repair and before/after evidence.":"Record the resolved condition without marking a component repair verified."};
 }
 if(route.endsWith("_verify")&&!corrected&&!normalCorrection)return hold("No correction has been recorded. Establish the cause or normal operating condition before verification.");
 const target=steps.find(s=>s.id==="functional_"+route);
 return target?{stepId:target.id,state:"next",reason:"Recorded observation directs the next focused test.",action:target.instruction}:hold("The next applicable test is unavailable.");
}

