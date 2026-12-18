import {electricalMeasurementDirection} from "./electrical-measurement-evidence.js";
// Shared explicit controller availability language; not a causal diagnosis.
export function hasControllerAvailabilityComplaint(value=""){
 const text=String(value||"").toLowerCase();
 return /\b(?:vecu|tcm|ems|ecm|acm|abs|vehicle electronic unit|transmission control module)\s+(?:is\s+)?missing from (?:the\s+)?(?:product data|product|controller scan)\b/.test(text)
  || /\b(?:modules?|controllers?|ems|ecm|ecu|acm|vecu|tcm|abs)\b(?:[\s,\/&+-]+(?:and|is|are|both|go|goes|went|drop|drops|dropped|the|ems|ecm|ecu|acm|vecu|tcm|abs|modules?|controllers?))*\s+(?:offline|not responding|not communicating|no communication)\b/.test(text)
  || /\b(?:no communication|cannot communicate|can't communicate|unable to communicate|lost communication)\s+(?:with|to)\s+(?:the\s+)?(?:ems|ecm|ecu|acm|vecu|tcm|abs|modules?|controllers?)\b/.test(text);
}
// Explicit starter engagement/speed failure is distinct from an engine that cranks normally.
export function hasAbnormalCrankingComplaint(value=""){
 const text=String(value||"").toLowerCase();
 return /\b(?:no[ -]?crank|slow crank(?:ing)?|(?:will not|won't|does not|doesn't) crank|cranks? slowly|turns? over slowly|no starter engagement|starter (?:will not|won't|does not|doesn't) engage)\b/.test(text);
}
// Explicit symptom classification, shared with DCC. No component diagnosis.
export function hasNeutralShiftComplaint(value=""){
 const text=String(value||"").toLowerCase().replace(/[’]/g,"'");
 return /\b(?:stuck|locked|trapped) in neutral\b|\b(?:will not|won't|cannot|can't|does not|doesn't) (?:shift|come|get|go) out of neutral\b|\b(?:will not|won't|cannot|can't|does not|doesn't) (?:engage|select|go into) (?:a )?(?:drive|reverse|gear)\b|\bno gear engagement\b/.test(text);
}
export function hasRadarShiftComplaint(value=""){
 const text=String(value||"");
 return hasNeutralShiftComplaint(text)&&/\b(?:front|forward) radar\b/i.test(text)&&/\b(?:plugged|unplugged|connected|disconnected|connection|connecting|disconnecting)\b/i.test(text);
}
// Recognize named links without treating every data-link complaint as CAN.
export function hasDataLinkComplaint(value=""){
 const text=String(value||"").toLowerCase();
 return /\b(?:j\s*1939|j\s*1587|j\s*1708|j\s*2284|iso\s*14229|dl[1245])\b|\bcan\s*(?:bus|network|high|low|h|l)\b|\bdata[ -]?link\b|\bnetwork (?:communication|dropout|drops? out|fault)\b|\bcommunication (?:loss|dropout|fault)\b/.test(text);
}
// Complaint-first WiringHound workflow selection.
// Rules identify a useful starting path; they do not diagnose the vehicle.
export function classifyComplaint(complaint="") {
  const text=String(complaint||"").toLowerCase();
  const matches=(pattern)=>pattern.test(text);
  if(matches(/(complete|total|entire|whole|intermittent|momentary|random|sudden).{0,45}(power|electrical|voltage).{0,35}(loss|drop|cut|shut|dead|gone)|((power|electrical).{0,25}(loss|drop|cut.?out|shut.?off|goes? dead|goes? out))|(truck|vehicle|cab).{0,30}(goes? dead|loses? all power|power cuts out|shuts? off completely)/))
    return {id:"power_loss",label:"Complete / intermittent vehicle power loss",reason:"The complaint describes a broad or intermittent loss of vehicle electrical power."};
  if(hasAbnormalCrankingComplaint(text)) return {id:"starting_system",label:"Starting system",reason:"Starter engagement or cranking speed is reported abnormal. Establish the start request and required controller availability before isolating the circuit."};
  if(hasRadarShiftComplaint(text)) return {id:"j1939_network",label:"Data link / controller communication",reason:"Gear engagement reportedly changes with forward radar connection. Confirm controller availability, shift authorization and actual network; verify power, grounds and the implicated branch using approved stationary tests. Do not infer a failed radar."};
  if(hasControllerAvailabilityComplaint(text)) return {id:"j1939_network",label:"Data link / controller communication",reason:"A controller is reported unavailable or missing from a readout. Confirm actual availability and expected configuration; check documented power, return, wake-up and network if it is offline. A data mismatch alone is not proof of a failed module."};
  if(matches(/\bstarter\b|\bno[ -]?start\b|\bwill not start\b|\bwon\x27t start\b/)) return {id:"starting_system",label:"Starting system",reason:"Distinguish starter engagement, cranking speed and engine no-start."};
  if(!hasControllerAvailabilityComplaint(text)&&!matches(/multiple controllers|several controllers|entire network|whole network/)&&matches(/(?:smart sensor|nox sensor|particulate matter sensor|pm sensor|intelligent sensor).{0,45}(?:communication|offline|data.?link|power supply|electrical|circuit|not responding)|(?:communication|offline|data.?link|power supply|electrical).{0,45}(?:smart sensor|nox sensor|particulate matter sensor|pm sensor)/))return {id:"smart_sensor",label:"Smart sensor / electronics",reason:"Confirm the integrated sensor, documented power/return and actual communication architecture before testing."};
  if(!hasControllerAvailabilityComplaint(text)&&!matches(/multiple controllers|several controllers|entire network|whole network/)&&matches(/(?:vgt|turbo(?:charger)? actuator|def dos(?:er|ing valve)|reductant dosing valve|electronic actuator).{0,55}(?:circuit|electrical|control|command|response|communication|not responding|open|short)|(?:circuit|electrical|control|command|response|communication|open|short).{0,55}(?:vgt|turbo(?:charger)? actuator|def dos(?:er|ing valve)|reductant dosing valve|electronic actuator)/))return {id:"electronic_actuator",label:"Electronic actuator / dosing control",reason:"Identify the actual actuator and distinguish the documented electrical control from mechanical or fluid response."};
  if(hasControllerAvailabilityComplaint(text)||hasDataLinkComplaint(text))
    return {id:"j1939_network",label:"Data link / controller communication",reason:"The complaint mentions data-link communication or controller availability."};
  if(matches(/(?:sensor|transducer).{0,45}(?:circuit|reference|signal|voltage|ground|open|short)|(?:reference voltage|sensor ground|sensor signal|sensor circuit)/)) return {id:"sensor_circuit",label:"Sensor circuit",reason:"Identify sensor architecture, then test supply, return and signal without guessing pinouts."};
  // Dashboard warning lamps are not evidence of an exterior lighting circuit fault.
  const lightingText=text.replace(/\b(?:check engine|engine warning|warning|malfunction indicator|abs|def|dpf|stop engine|dash warning|dashboard warning)\s+(?:lights?|lamps?)\b/g,"");
  if(/\b(?:head[ -]?(?:lights?|lamps?)|tail[ -]?(?:lights?|lamps?)|brake (?:lights?|lamps?)|stop (?:lights?|lamps?)|marker (?:lights?|lamps?)|clearance (?:lights?|lamps?)|turn signals?|reverse (?:lights?|lamps?)|lighting|lights?|lamps?)\b/.test(lightingText))
    return {id:"light_inop",label:"Lighting circuit",reason:"The complaint identifies an inoperative or intermittent lighting function."};
  if(matches(/\b(?:intermittent|sporadic|random|vibration|wiggle)\b/)&&matches(/\b(?:harness|connector|wiring|circuit|electrical)\b/))return {id:"intermittent",label:"Intermittent electrical circuit fault",reason:"Capture the original event and compare circuit boundaries before disturbing wiring."};
  if(matches(/no.?crank|will not crank|won't crank|no.?start|will not start|won't start|starter|charging|alternator|battery|low voltage|voltage drop|power feed|ground/))
    return {id:"general_electrical",label:"General electrical / starting / charging",reason:"The complaint points to a power supply, starting, charging or general electrical concern."};
  return {id:"general_electrical",label:"General electrical investigation",reason:"No specific subsystem was identified; begin by defining the affected function and establishing a safe electrical baseline."};
}

export const POWER_LOSS_CORRECTED="Confirmed defect repaired; ready for repeat test";
export const powerLossSteps = [
 {id:"scope",title:"Define exactly what loses power",kicker:"01 // scope the event",copy:"Separate a true loss of all vehicle electrical power from an engine stall, a cab reset or a single system going offline. Establish what stays alive and what returns when power comes back.",condition:"Capture the exact operating condition",test:"Dash / cab / exterior lamps / engine / starter / accessories during the event",choices:["All vehicle electrical power is lost","Cab and dash go dark or reboot; some chassis power remains","Engine shuts off but cab and accessories stay powered","No crank; cab and accessories remain powered","Only one system or branch loses power","Could not reproduce the event"],prompt:"Record what shuts off, what remains powered, whether the dash resets, whether the engine stops, key position, road/vibration/temperature conditions and how power returns."},
 {id:"battery_baseline",title:"Capture battery voltage at the posts",kicker:"02 // source baseline",copy:"Measure directly on the battery lead posts—not the cable clamps. Record the bank voltage at rest and during the operating condition that causes the failure. If safe and practical, capture the reading during the dropout.",condition:"DC volts // state the key / engine / load condition",test:"Battery bank voltage directly across the lead posts",choices:["Battery-post voltage collapses during the event","Battery-post voltage stays stable during the event","Voltage is low before the event","Event not reproduced / no event reading","Battery bank configuration or test condition unclear"],prompt:"Record exact voltage, battery arrangement, test points on the lead posts, load/key state and whether the meter captured the actual dropout. Use OEM battery and charging specifications."},
 {id:"battery_connections",title:"Check battery posts, interconnects and main cables",kicker:"03 // high-current connections",copy:"Inspect battery posts, clamp contact, series/parallel interconnects, positive cables and negative cables. Perform voltage-drop checks across suspect connections under an appropriate load; visual tightness alone does not prove a good connection.",condition:"Loaded voltage-drop test // OEM-approved conditions",test:"Post-to-clamp, battery interconnects and main positive / negative cable connections",choices:["Excessive drop across a battery connection","Connection is loose, damaged, hot or corroded","Connection checks are within applicable limits","Intermittent change reproduced while monitoring","Not tested / result uncertain"],prompt:"Record each connection tested, exact meter points, load condition, voltage drop and physical evidence. Do not loosen high-current connections while energized."},
 {id:"main_disconnect",title:"Verify the master disconnect / battery switch path",kicker:"04 // main isolation point",copy:"If equipped, identify the actual battery disconnect or master switch and its circuit layout. Verify supply on both sides and voltage drop across the closed switch under the failure condition. Do not bypass or bridge the switch.",condition:"OEM-approved loaded voltage test",test:"Disconnect switch input, output and switch voltage drop",choices:["Power is present at input but lost at output","Excessive drop across closed switch","Power is lost upstream of the switch","Switch path remains stable during event","Vehicle has no separate master disconnect / not applicable"],prompt:"Record switch type/location, input and output voltage, voltage drop, load condition and whether the event was present."},
 {id:"main_distribution",title:"Trace the main power distribution feed",kicker:"05 // primary distribution",copy:"Use the exact vehicle wiring diagram to identify main fuses, fusible links, power distribution modules and primary feed junctions. Check both sides under the same conditions and look for a feed that disappears during the event.",condition:"Loaded DC-voltage checks at documented OEM test points",test:"Battery feed through main protection and primary distribution",choices:["Feed disappears before main protection","Power at protection input; missing at output","Power is lost between protection and distribution point","Main distribution feed remains stable","Not isolated / diagram or test point unavailable"],prompt:"Record fuse/link identifiers and ratings, connector/pin locations, input/output readings, load condition and what remains powered."},
 {id:"grounds",title:"Verify primary battery, frame, engine and cab grounds",kicker:"06 // return path",copy:"Identify the vehicle's actual ground architecture. Measure voltage drop across battery-negative connections and the engine, frame and cab ground paths under an appropriate load. Do not rely on an unloaded resistance check alone.",condition:"Loaded voltage-drop test // OEM limits",test:"Battery negative to engine / frame / cab ground points",choices:["Excessive drop on primary negative path","Engine ground path abnormal","Cab / body ground path abnormal","Ground paths remain within applicable limits","Not tested / ground architecture unclear"],prompt:"Record each ground path, exact meter points, load condition, voltage drop and physical evidence."},
 {id:"ignition_feed",title:"Check ignition / run power and wake-up feeds",kicker:"07 // switched power",copy:"If the battery and primary feeds remain stable, identify the ignition/run relay, switched feeds and controller wake-up circuits from the wiring diagram. Monitor the relevant input and output through the dropout.",condition:"Key state and commanded circuit state",test:"Ignition switch / relay control and output / cab power feed",choices:["Ignition or run command disappears","Relay control remains; relay output drops","Relay output remains; downstream feed drops","Switched feeds remain stable during event","Control strategy or test point not established"],prompt:"Record relay or controller identification, terminal/pin references, command state, input/output voltage and event timing."},
 {id:"intermittent_localization",title:"Reproduce and localize the intermittent dropout",kicker:"08 // capture the failure",copy:"Choose a safe monitoring point upstream and downstream of the suspected boundary. Reproduce only under safe shop conditions; inspect harness routing, connectors, junctions and prior repairs. Change one variable at a time.",condition:"Monitor DC voltage through the actual failure condition",test:"Known-good source and downstream feed while checking accessible connections / harness",choices:["Dropout localized to a repeatable connection or segment","Dropout follows vibration or harness movement","Dropout follows heat, cold or moisture","No dropout reproduced during monitoring","Multiple boundaries remain possible"],prompt:"Record monitor points, meter/logger behavior, conditions that trigger the event, exact location and repeatability. Do not infer a failed component from a single coincidental change."},
 {id:"verify",title:"Document the cause, repair and verification",kicker:"09 // prove the repair",copy:"Record the physical defect and repair separately from the suspected cause. Repeat the original operating conditions and monitor the same power points to verify that the complete-power-loss complaint no longer occurs.",condition:"Repeat original complaint conditions",test:"Battery source, primary distribution, affected circuits and vehicle operation",choices:["Repair verified; original dropout no longer occurs","Repair complete; verification still pending","Cause remains unconfirmed","Could not reproduce original complaint"],prompt:"Record root cause, repair, before/after measurements, original conditions repeated, monitoring duration and remaining faults."}
].map(step=>["scope","verify"].includes(step.id)?step:{...step,choices:[...step.choices,POWER_LOSS_CORRECTED],prompt:step.prompt+" If a defect is confirmed and repaired, document the exact failed boundary and correction before selecting the repair observation."});

const stage=(id,title,copy,choices,targets)=>({id,title,kicker:"STARTING SYSTEM",copy,condition:"Vehicle secured; OEM-approved test conditions",test:title,prompt:copy,choices,targets});
export const startingSteps=[
 stage("start_symptom","What happens when you request a start?","Secure the truck, apply parking brake and confirm neutral.",["No starter engagement","Starter clicks","Slow crank","Normal crank but no start","Dash resets or loses power","Unable to reproduce"],["start_request","start_battery","start_battery","dcc","power_loss","hold"]),
 stage("start_request","Check start request and enable","Using scan data where supported or a documented alternate test, check start request, neutral status and starter enable during the attempt. First establish whether the required controllers respond. Do not bypass interlocks.",["Start request absent","Start request present; enable denied","Start request and enable present","Unable to establish","Required controller offline / scan communication unavailable","Request or enable defect confirmed and repaired; starting restored"],["hold","hold","start_battery","hold","hold","start_verify"]),
 stage("start_battery","Measure battery voltage during attempted crank","Measure directly across battery bank posts in DC volts. Compare with applicable loaded OEM limits; no engagement is not a loaded battery test.",["Voltage within limits under load","Voltage below limits under load","No starter load occurred","Unable to test"],["start_drop","start_battery_isolate","start_control","hold"]),
 stage("start_battery_isolate","Isolate battery condition","Use an approved battery test for the actual bank configuration; distinguish weak batteries from excessive starter current.",["Battery defect confirmed and repaired","Battery condition acceptable","Unable to isolate"],["start_verify","start_drop","hold"]),
 stage("start_control","Check starter control signal","Identify the documented starter control test point and expected signal type. Check the actual command during attempted start. Do not bridge terminals.",["Control signal present","Control signal absent","Unable to test","Control circuit defect confirmed and repaired; starting restored"],["start_drop","hold","hold","start_verify"]),
 stage("start_drop","Check starter supply and return paths","Under an approved load, measure positive and negative path voltage drop separately using documented accessible points. If the starter does not draw current, use a vehicle-specific authorized alternative loaded test if available; a near-zero unloaded drop is not proof of circuit integrity.",["Excessive drop isolated and repaired","Both paths within limits under load","No load or uncertain result"],["start_verify","start_motor","hold"]),
 stage("start_motor","Evaluate starter and mechanical load","With supply and control established, use OEM starter current and mechanical rotation checks. Isolate power before mechanical inspection.",["Defect confirmed and repaired","Cause not confirmed"],["start_verify","hold"]),
 stage("start_verify","Verify the repair","Repeat the original starting conditions and record the physical cause, repair and before/after findings.",["Original symptom resolved","Symptom remains","Verification pending"],["review","start_symptom","hold"])
];
// Use the shared confirmed-limit evaluator, never infer a pass or part failure.
function specialistConflict(record,workflow,steps,ids){
 for(const id of ids){
  const step=steps.find(x=>x.id===id),entry=record.entries?.[id];
  if(!step||!entry||entry.skipped)continue;
  const direction=electricalMeasurementDirection(workflow,step,entry.choice,entry.measurements?.electricalEvidence);
  if(direction)return {stepId:id,state:"hold",...direction};
 }
 return null;
}
export function startingRecommendation(record,steps=startingSteps){
 const s=steps[record.currentStep||0]||steps[0],entry=record.entries?.[s.id],choice=entry?.skipped?"":entry?.choice;
 const target=s.targets[s.choices.indexOf(choice)];
 const conflict=specialistConflict(record,"starting_system",steps,[s.id,...(target==="review"?["start_battery","start_battery_isolate","start_control","start_drop"]:[])]);

 if(conflict)return conflict;
 const actions={dcc:"Engine cranks normally: open DCC for engine no-start diagnosis.",power_loss:"Open a complete power-loss investigation; do not continue starter testing until supply is stable.",hold:"Clarify the recorded result or use the applicable OEM procedure before proceeding."};
 const focusedHolds={
  start_request:{
   "Start request absent":"Compare the physical start-switch or documented request-source state with the receiving controller input during the attempt. Trace the applicable input feed, return or message; identify the exact boundary that loses the request. Do not bypass interlocks.",
   "Start request present; enable denied":"Read the actual denied enable or inhibit reason. Compare the documented neutral, clutch, brake, immobilizer or other applicable enable inputs with their physical states. Investigate the mismatched input or applicable authorization condition; do not bypass interlocks.",
   "Required controller offline / scan communication unavailable":"Identify which required controllers respond and verify the diagnostic tool connection. If a required controller is offline, use the existing J1939 / network workflow to establish its documented supply, grounds and wake-up before network isolation. If scan access alone is unavailable, obtain an approved alternate start-request test. Do not assume start request is absent.",
   "Unable to establish":"Separate unavailable scan data from an actual absent request or denied enable. Confirm required controller availability and applicable service information; use the authorized alternate start-request test where available."
  },
  start_control:{
   "Control signal absent":"Compare the authorized start request with the documented controller or relay command and its output under the same attempt. Trace the actual control circuit, feeds and returns; do not bridge terminals or condemn the starter.",
   "Unable to test":"Identify the actual starter control architecture and approved measurement method. Do not assume a voltage-switched terminal or treat an unmeasured signal as absent."
  },
  start_drop:{"No load or uncertain result":"A near-zero voltage drop without current does not establish circuit integrity. Use an applicable OEM-approved alternate loaded supply and return test if available. Record the load and separate path readings; otherwise obtain the procedure before judging the starter."},
  start_battery:{"Unable to test":"Measure at the battery bank posts using the approved test conditions. If the starter never engages, use the no-load observation rather than recording a loaded battery pass."},
  start_battery_isolate:{"Unable to isolate":"Use the approved battery-bank test and compare starter demand if applicable. Separate battery condition from excessive current; do not replace batteries on an inconclusive reading."},
  start_motor:{"Cause not confirmed":"Use applicable starter current, control and mechanical-load evidence. Verify the approved supply/return loaded checks and command before considering starter or mechanical defects; do not replace a part on suspicion."},
  start_verify:{"Verification pending":"Repeat the original start conditions and record actual cranking behavior, the proven repair and applicable before/after measurements."}
 };
 if(target==="hold"&&focusedHolds[s.id]?.[choice])return {stepId:s.id,state:"hold",reason:choice,action:focusedHolds[s.id][choice]};
 if(target==="review"){
  // A success selection is not proof of correction. Require a current, explicit
  // repair finding from this starting-system investigation before review.
  const entries=record.entries||{};
  const repairStages={
   start_request:"Request or enable defect confirmed and repaired; starting restored",
   start_battery_isolate:"Battery defect confirmed and repaired",
   start_control:"Control circuit defect confirmed and repaired; starting restored",
   start_drop:"Excessive drop isolated and repaired",
   start_motor:"Defect confirmed and repaired"
  };
  const time=e=>Date.parse(e?.updatedAt||e?.recordedAt||"");
  const repairs=Object.entries(repairStages).filter(([id,expected])=>{
   const finding=entries[id];return finding&&!finding.skipped&&finding.choice===expected&&Number.isFinite(time(finding));
  }).sort((a,b)=>time(entries[b[0]])-time(entries[a[0]]));
  if(!repairs.length)return {stepId:s.id,state:"hold",reason:"A confirmed starting-system defect and correction have not been documented.",action:"Return to the actual failed test using test history. Record the supported defect and correction in its corresponding stage, then repeat the original starting conditions. Do not select a repair path merely to close the case."};
  const [repairId]=repairs[0],correctedAt=time(entries[repairId]),verifiedAt=time(entry);
  if(!Number.isFinite(verifiedAt)||verifiedAt<correctedAt)return {stepId:s.id,state:"hold",reason:"Verification must follow the recorded correction.",action:"Repeat the original starting conditions after the repair and record a fresh verification observation."};
  // A subsequent non-success observation means the repair may not have resolved
  // the original concern. Earlier failed tests remain historical evidence.
  const subsequent=steps.filter(x=>x.id!==s.id).filter(x=>{
   const finding=entries[x.id];return finding&&!finding.skipped&&finding.choice&&Number.isFinite(time(finding))&&time(finding)>correctedAt&&x.targets?.[x.choices?.indexOf(finding.choice)]==="hold";
  }).sort((a,b)=>time(entries[b.id])-time(entries[a.id]))[0];
  if(subsequent)return {stepId:subsequent.id,state:"hold",reason:"A later starting-system finding remains unresolved after the recorded correction.",action:"Review the later finding using the applicable OEM procedure. Resolve it and repeat the original starting conditions before verification."};
  return {stepId:s.id,state:"review",reason:"A recorded correction and subsequent verification observation are present.",action:"Document the physical cause, repair and before/after evidence; confirm the original starting conditions were repeated."};
 }
 const next=steps.find(x=>x.id===target);
 return next?{stepId:next.id,state:"next",reason:choice,action:next.copy}:{stepId:s.id,state:"hold",reason:choice||"Select the actual observation.",action:actions[target]||"Record what happened."};
}

export const sensorSteps=[
 stage("sensor_identity","Identify the sensor and circuit type","Use the exact wiring diagram and component procedure. Identify supply, return, signal and operating principle; do not assume a three-wire analog sensor.",["Powered analog sensor confirmed","Other sensor architecture","Circuit type unknown"],["sensor_supply","hold","hold"]),
 stage("sensor_supply","Check sensor supply and return","Compare supply to its documented return with the sensor connected where specified. Verify return integrity separately using the applicable method. If several sensors are affected, confirm actual shared topology first. Never apply battery voltage to a reference circuit.",["Supply and return meet OEM criteria","Supply or return abnormal","Test incomplete","Supply abnormal; return meets criteria","Return abnormal; supply source not yet established","Multiple affected sensors; documented shared reference or return abnormal"],["sensor_signal","sensor_supply_isolate","hold","sensor_supply_isolate","sensor_supply_isolate","sensor_supply_isolate"]),
 stage("sensor_supply_isolate","Isolate the supply or return fault","Compare source and affected points using the diagram. Separate supply, return and branch loading; disconnect only as the OEM procedure directs. A recovered reference does not alone prove the disconnected sensor failed.",["Defect corrected","Cause not isolated","Procedure unavailable","Reference recovers after approved branch isolation; cause not confirmed","Source meets criteria; affected branch remains abnormal","Source abnormal with authorized branches isolated"],["sensor_supply","hold","hold","hold","hold","hold"]),
 stage("sensor_signal","Compare signal and scan data","Compare the sensor-end signal, receiving-controller signal and scan data at the same known input and reference. Use the applicable transfer function; do not force an unsafe input.",["Signal and data meet OEM criteria","Signal or data abnormal","Test incomplete","Sensor-end signal abnormal with supply and return verified","Sensor-end signal meets criteria; controller-end signal differs","Both signal points meet criteria; scan value disagrees"],["sensor_review","sensor_signal_isolate","hold","sensor_signal_isolate","sensor_signal_isolate","sensor_signal_isolate"]),
 stage("sensor_signal_isolate","Isolate signal discrepancy","Repeat the comparison at documented points under the same input and reference. Establish whether the discrepancy originates at the sensor, signal path or receiving data; use the applicable component test before replacement.",["Defect corrected","Cause not isolated","Procedure unavailable"],["sensor_signal","hold","hold"]),
 stage("sensor_review","Recheck original symptom","Repeat the original test and fault scan. Document a confirmed defect and repair, or retain an unresolved case.",["Repair verified under original conditions","Symptom remains","No confirmed cause or repair"],["review","sensor_identity","hold"])
].map(s=>({...s,kicker:"SENSOR CIRCUIT"}));
export function sensorRecommendation(record,steps=sensorSteps,workflow="sensor_circuit"){
 const s=steps[record.currentStep||0]||steps[0],entry=record.entries?.[s.id],choice=entry?.skipped?"":entry?.choice;
 const target=s.targets[s.choices.indexOf(choice)];
 const conflict=specialistConflict(record,workflow,steps,[s.id,...(target==="review"?(workflow==="smart_sensor"?["smart_supply"]:["sensor_supply","sensor_signal"]):[])]);
 if(conflict)return conflict;
 if(workflow==="sensor_circuit"){
  const entries=record.entries||{},chosen=id=>entries[id]&&!entries[id].skipped?entries[id].choice:"";
  const time=id=>Date.parse(entries[id]?.updatedAt||entries[id]?.recordedAt||"");
  const newer=(a,b)=>Number.isFinite(time(a))&&Number.isFinite(time(b))&&time(a)>time(b);
  const at=(id,reason,action)=>({stepId:id,state:"hold",reason,action});
  const supplyActions={
   "Supply abnormal; return meets criteria":"Compare the documented source output and affected sensor supply under the same approved connected conditions. Divide the supply branch at documented junctions; distinguish wiring loss from a loaded-down reference.",
   "Return abnormal; supply source not yet established":"Establish the documented return to its source using the applicable loaded or other OEM return test. Compare supply at its source and at the sensor using the correct reference; a shifted return can distort supply and signal readings.",
   "Multiple affected sensors; documented shared reference or return abnormal":"Map only the documented common reference or return and affected branches. Compare a known-good branch if applicable, then isolate one authorized branch at a time. Do not assume all sensors share the same feed or replace multiple sensors."
  };
  const signalActions={
   "Sensor-end signal abnormal with supply and return verified":"Verify the actual physical input against the specified transfer function. Distinguish incorrect physical input, sensor output and circuit loading using the applicable component procedure.",
   "Sensor-end signal meets criteria; controller-end signal differs":"Compare both documented signal points to the appropriate verified reference under the same input. Isolate the signal wire, terminals and connectors before judging the controller.",
   "Both signal points meet criteria; scan value disagrees":"Confirm parameter identity, units, scaling and applicable controller input procedure. Check receiving-controller supply, return and configuration as indicated; a scan disagreement alone does not prove a failed controller."
  };
  if(target==="sensor_supply_isolate"&&supplyActions[choice])return {stepId:target,state:"next",reason:choice,action:supplyActions[choice]};
  if(target==="sensor_signal_isolate"&&signalActions[choice])return {stepId:target,state:"next",reason:choice,action:signalActions[choice]};
  if(s.id==="sensor_supply_isolate"&&(target==="hold"||!choice)){
   const action={
    "Reference recovers after approved branch isolation; cause not confirmed":"Localize the recovered branch using its diagram. Separate component loading, connector damage and wiring cross-contact with the authorized isolation tests; a recovered reference alone does not identify the failed part.",
    "Source meets criteria; affected branch remains abnormal":"Divide the affected reference or return path at documented boundaries and repeat comparable measurements. Inspect terminal fit and wiring; do not replace the source controller.",
    "Source abnormal with authorized branches isolated":"Verify source controller feeds, returns, test conditions and all applicable branches. Follow the OEM source-output test before considering controller failure.",
    "Cause not isolated":supplyActions[chosen("sensor_supply")]
   }[choice||"Cause not isolated"];
   if(action)return at(s.id,choice,action);
  }
  if(s.id==="sensor_signal_isolate"&&(!choice||choice==="Cause not isolated")&&signalActions[chosen("sensor_signal")])return at(s.id,choice,signalActions[chosen("sensor_signal")]);
  if(target==="review"){
   if(chosen("sensor_supply")!=="Supply and return meet OEM criteria"||newer("sensor_supply_isolate","sensor_supply")||newer("sensor_identity","sensor_supply"))return at("sensor_supply","Current supply and return verification is missing or stale.","Repeat the applicable connected supply and return checks after correction or changed circuit identity.");
   if(chosen("sensor_signal")!=="Signal and data meet OEM criteria"||newer("sensor_signal_isolate","sensor_signal")||newer("sensor_supply","sensor_signal"))return at("sensor_signal","Current signal and receiving-data verification is missing or stale.","Repeat the original signal and scan comparison under the same known input after the supply/return or signal correction.");
  }
 }
 const next=steps.find(x=>x.id===target);
 if(target==="review")return {stepId:s.id,state:"review",reason:"Verification observation recorded.",action:"Document the confirmed cause, repair and before/after evidence."};
 if(next)return {stepId:next.id,state:"next",reason:choice,action:next.copy};
 return {stepId:s.id,state:"hold",reason:choice||"Select the actual observation.",action:s.id==="sensor_identity"?"Obtain the architecture-specific OEM sensor procedure; analog voltage checks are not universal.":"Complete the applicable OEM test or isolate the remaining cause before continuing."};
}

export const smartSensorSteps=[
 stage("smart_identity","Identify smart sensor and applicable procedure","Save exact fault, reporting controller, sensor identity, software and status. Confirm the integrated electronics, supply and return architecture, actual data interface and applicable service procedure. Do not infer pinout, protocol or internal resistance.",["Smart sensor and applicable test procedure confirmed","Architecture or procedure unknown"],["smart_supply","hold"]),
 stage("smart_supply","Check documented smart-sensor power and return","Secure the vehicle and cool hot exhaust before access. Use approved breakout methods at documented points under specified conditions. Confirm supply and return with the applicable loaded test. Do not apply external power or probe internal sensor elements.",["Supply and return meet OEM criteria","Supply or return abnormal","Test incomplete"],["smart_communication","smart_supply_isolate","hold"]),
 stage("smart_supply_isolate","Isolate the power or return defect","Follow the actual circuit diagram. Inspect connectors, protection, wake-up and shared supply/return paths only where applicable. Correct the proven external defect; do not cut the integral sensor harness.",["External supply or return defect corrected","Cause not isolated","Procedure unavailable"],["smart_supply","hold","hold"]),
 stage("smart_communication","Check sensor communication and readiness","Use the applicable scan tool and documented interface. Record sensor identity, current communication/status, readiness and related codes. Confirm whether the device uses a network or another interface before any electrical signal test. Do not use generic CAN resistance limits on an unknown interface.",["Communication or readiness abnormal","Communication and readiness meet applicable criteria; sensor fault persists","Communication and readiness meet criteria; original symptom resolved","Test incomplete"],["smart_link_isolate","smart_internal","smart_verify","hold"]),
 stage("smart_link_isolate","Isolate documented communication boundary","Check connector condition, source/receiver status and applicable external interface tests using the actual topology and approved isolation procedure. Do not disconnect energized equipment, guess terminating resistance, or substitute an internal sensor test.",["External interface defect corrected","Cause not isolated","Interface or procedure uncertain"],["smart_communication","hold","hold"]),
 stage("smart_internal","Review device-specific fault and service direction","Check exact code subtype, active/confirmed status, current software, installation and any applicable OEM internal-failure procedure. Communication and power passing alone do not prove the device failed. Do not swap inlet/outlet NOx sensors or probe internal sensing elements.",["Supported defect corrected using current OEM procedure","No device defect established or procedure unavailable","Related system fault requires separate diagnosis"],["smart_communication","hold","hold"]),
 stage("smart_verify","Repeat original smart-sensor checks","Recheck the original symptom, power and return as applicable, communication, readiness, exact fault status and completed monitor under approved conditions. Save fresh evidence. A cleared scan or incomplete monitor is not verification.",["Repair verified under original conditions","Symptom remains or fault returns","Monitor or repair verification incomplete"],["review","smart_identity","hold"])
].map(s=>({...s,kicker:"SMART SENSOR"}));
export function smartSensorRecommendation(record,steps=smartSensorSteps){
 const result=sensorRecommendation(record,steps,"smart_sensor");
 if(result.state==="review"){
  const entries=record.entries||{};
  const chosen=id=>entries[id]&&!entries[id].skipped?entries[id].choice:"";
  const time=id=>Date.parse(entries[id]?.updatedAt||entries[id]?.recordedAt||"");
  const dated=id=>Number.isFinite(time(id));
  const at=(id,reason,action)=>({stepId:id,state:"hold",reason,action});
  if(chosen("smart_identity")!=="Smart sensor and applicable test procedure confirmed"||!dated("smart_identity"))return at("smart_identity","Current smart-sensor identity and procedure are not established.","Confirm the actual installed sensor, interface and applicable service procedure.");
  const corrections={
   smart_supply_isolate:"External supply or return defect corrected",
   smart_link_isolate:"External interface defect corrected",
   smart_internal:"Supported defect corrected using current OEM procedure"
  };
  const corrected=Object.entries(corrections).filter(([id,choice])=>chosen(id)===choice&&dated(id)&&time(id)>=time("smart_identity")).map(([id])=>id);
  if(!corrected.length)return at("smart_verify","No supported correction is recorded for this sensor investigation.","Return to the actual failed test, document the confirmed defect and correction, then repeat the applicable tests. A cleared fault or passing snapshot is not a repair.");
  const latestCorrection=Math.max(...corrected.map(time));
  if(chosen("smart_supply")!=="Supply and return meet OEM criteria"||!dated("smart_supply")||time("smart_supply")<latestCorrection)return at("smart_supply","Current power and return evidence is missing or predates the correction.","Repeat the documented connected power and return tests after the correction.");
  if(chosen("smart_communication")!=="Communication and readiness meet criteria; original symptom resolved"||!dated("smart_communication")||time("smart_communication")<time("smart_supply"))return at("smart_communication","Current communication and readiness evidence is missing or stale.","Repeat the applicable interface, readiness and original symptom checks after establishing power and return.");
  if(!dated("smart_verify")||time("smart_verify")<time("smart_communication"))return at("smart_verify","Verification must follow the current test evidence.","Repeat the original conditions and record fresh verification with completed applicable monitors.");
  for(const id of Object.keys(corrections)){
   if(entries[id]&&!entries[id].skipped&&dated(id)&&time(id)>latestCorrection&&chosen(id)!==corrections[id])return at(id,"A later isolation finding remains unresolved.","Resolve the documented finding before verifying the original complaint.");
  }
 }
 return result;
}

export const actuatorSteps=[
 stage("actuator_identity","Identify actuator and actual control architecture","Save the exact code, controller, event data and related supply, sensor or network faults. Identify the actual VGT actuator or dosing valve, operating principle and current OEM procedure. Secure the truck, cool hot components and follow applicable pressure isolation. Do not force movement, apply external power or bypass emissions controls.",["Integrated electronic actuator and procedure confirmed","Direct-controlled actuator and procedure confirmed","Architecture or procedure unknown"],["actuator_integrated","actuator_direct","hold"]),
 stage("actuator_integrated","Check integrated actuator power, return and interface","Use approved breakout equipment at documented points and conditions. Record supply, return, command availability and interface status. Establish the actual protocol before testing; no generic CAN resistance or internal motor resistance. Do not energize a disconnected actuator.",["Power, return and interface meet applicable criteria","External power, return or interface abnormal","Test incomplete"],["actuator_response","actuator_external_isolate","hold"]),
 stage("actuator_direct","Check documented direct-control circuit","Identify the actual driver type, supply, return and command method. Use the specified loaded voltage or waveform test. Only for a confirmed passive coil, perform an OEM-specified isolated resistance check after safe de-energization. Never jumper a driver, apply battery voltage or use resistance on an energized circuit.",["Direct-control circuit meets applicable criteria","External circuit or driver command abnormal","Isolated component test abnormal","Test incomplete"],["actuator_response","actuator_external_isolate","actuator_component","hold"]),
 stage("actuator_external_isolate","Isolate the external electrical fault","Trace the specific failed check using the actual diagram. Verify protection, terminals, supply/return, enable and command or interface as applicable. Prove the external defect before repair; never infer a failed ECU from an output reading alone.",["External defect corrected","Cause not isolated","Procedure unavailable"],["repeat_electrical","hold","hold"]),
 stage("actuator_response","Compare authorized command with actual response","Use only the applicable OEM functional test and required safe conditions. For VGT record command, actual position and applicable boost response. For dosing record command and approved delivery-test evidence; do not equate electrical command with fluid delivery. No forced regeneration, unapproved sweeps or manual forcing.",["Command and applicable actual response meet criteria; original concern resolved","Command present; actual response abnormal","Command or enable missing","Test incomplete"],["actuator_verify","actuator_component","repeat_electrical","hold"]),
 stage("actuator_component","Separate actuator failure from mechanical or fluid-path fault","Follow the applicable OEM component and mechanical or delivery test. For VGT distinguish actuator, linkage, vane mechanism and air-path feedback without forcing vanes or adjusting stops. For dosing use approved depressurization, fluid delivery and valve tests; never open a hot or pressurized system. Correct only the demonstrated cause, including required installation or calibration.",["Supported defect corrected using current OEM procedure","Cause remains unresolved","Required procedure unavailable"],["repeat_electrical","hold","hold"]),
 stage("actuator_verify","Repeat original actuator checks and verify","Repeat the original electrical and authorized functional checks at comparable approved conditions. Save actual command and response, completed monitor and fresh scan. Confirm original complaint; do not infer a repair from a cleared code or incomplete monitor.",["Repair verified under original conditions","Symptom remains or fault returns","Verification incomplete"],["review","actuator_identity","hold"])
].map(s=>({...s,kicker:"ELECTRONIC ACTUATOR"}));
const actuatorCorrections={
 actuator_external_isolate:"External defect corrected",
 actuator_component:"Supported defect corrected using current OEM procedure"
};
export function actuatorRecommendation(record,steps=actuatorSteps){
 const s=steps[record.currentStep||0]||steps[0],entries=record.entries||{};
 const chosen=id=>entries[id]&&!entries[id].skipped?entries[id].choice:"";
 const choice=chosen(s.id);
 const integrated=chosen("actuator_identity")===actuatorSteps[0].choices[0],direct=chosen("actuator_identity")===actuatorSteps[0].choices[1];
 let target=s.targets[s.choices.indexOf(choice)];
 const hold=(reason)=>({stepId:s.id,state:"hold",reason,action:"Complete the documented applicable test and record the observed result."});
 if(s.id!=="actuator_identity"&&!integrated&&!direct)return hold("Actuator architecture is not established.");
 if((s.id==="actuator_integrated"&&!integrated)||(s.id==="actuator_direct"&&!direct))return hold("This test does not match the confirmed actuator architecture.");
 const boundary=integrated?"actuator_integrated":"actuator_direct";
 const conflict=specialistConflict(record,"electronic_actuator",steps,[s.id,...(s.id==="actuator_response"||target==="review"?[boundary]:[])]);
 if(conflict)return conflict;
 const electricalPass=integrated?chosen("actuator_integrated")===actuatorSteps[1].choices[0]:chosen("actuator_direct")===actuatorSteps[2].choices[0];
 if(s.id==="actuator_response"&&!electricalPass)return hold("Applicable electrical checks are incomplete.");
 if(target==="repeat_electrical")target=integrated?"actuator_integrated":"actuator_direct";
 if(target==="review"){
  const time=id=>Date.parse(entries[id]?.updatedAt||entries[id]?.recordedAt||"");
  const dated=id=>Number.isFinite(time(id));
  const at=(id,reason,action)=>({stepId:id,state:"hold",reason,action});
  if(!dated("actuator_identity"))return at("actuator_identity","Current actuator architecture and procedure are not documented.","Confirm the actual actuator and applicable service procedure.");
  const repairs=Object.entries(actuatorCorrections).filter(([id,expected])=>chosen(id)===expected&&dated(id)&&time(id)>=time("actuator_identity")).map(([id])=>id);
  if(!repairs.length)return at(s.id,"A supported actuator or external-circuit correction is not documented.","Record the actual defect and supported correction at its existing isolation stage, then repeat the original electrical and functional tests. A passing command alone is not a repair.");
  const repairedAt=Math.max(...repairs.map(time));
  if(!electricalPass||!dated(boundary)||time(boundary)<repairedAt)return at(boundary,"Applicable electrical evidence is missing or predates the correction.","Repeat the electrical checks for the confirmed actuator architecture after correction.");
  if(chosen("actuator_response")!==actuatorSteps[4].choices[0]||!dated("actuator_response")||time("actuator_response")<time(boundary))return at("actuator_response","Current command and actual-response evidence is missing or stale.","Repeat the applicable OEM functional test and confirm the actual response, not command alone.");
  if(!dated(s.id)||time(s.id)<time("actuator_response"))return at(s.id,"Verification must follow the current electrical and functional evidence.","Repeat the original conditions and record fresh verification with the applicable monitor completed.");
  for(const id of Object.keys(actuatorCorrections)){
   if(chosen(id)&&dated(id)&&time(id)>repairedAt&&chosen(id)!==actuatorCorrections[id])return at(id,"A later actuator isolation finding remains unresolved.","Resolve the actual finding before verifying the original complaint.");
  }
  return {stepId:s.id,state:"review",reason:"Recorded correction and current actuator checks verified.",action:"Document cause, repair and before/after evidence."};
 }
 const next=steps.find(x=>x.id===target);
 return next?{stepId:next.id,state:"next",reason:choice,action:next.copy}:hold(choice||"Select the actual observation.");
}

 // A changed architecture or a fresh failed test must not reuse stale downstream
 // passing observations. Preserve readings and notes as historical evidence.
export function invalidateActuatorObservations(record,stageId,choice){
 const entries=record.entries||{};
 let clear=[];
 if(stageId==="actuator_identity")clear=["actuator_integrated","actuator_direct","actuator_external_isolate","actuator_response","actuator_component","actuator_verify"];
 if(["actuator_integrated","actuator_direct"].includes(stageId))clear=["actuator_external_isolate","actuator_response","actuator_component","actuator_verify"];
 if(stageId==="actuator_response")clear=["actuator_component","actuator_verify"];
 if(["actuator_component","actuator_external_isolate"].includes(stageId)&&/corrected/i.test(choice))clear=["actuator_integrated","actuator_direct","actuator_response","actuator_verify"];
 // Successful post-correction repeats must retain the correction that justified
 // them. A changed architecture or fresh failed result still invalidates it.
 const successfulRepeat=(stageId==="actuator_integrated"&&choice===actuatorSteps[1].choices[0])||
  (stageId==="actuator_direct"&&choice===actuatorSteps[2].choices[0])||
  (stageId==="actuator_response"&&choice===actuatorSteps[4].choices[0]);
 for(const id of clear){
  const e=entries[id];if(!e)continue;
  if(successfulRepeat&&!e.skipped&&actuatorCorrections[id]&&e.choice===actuatorCorrections[id])continue;
  if(e.choice||Object.keys(e.measurements||{}).length){e.priorObservations=Array.isArray(e.priorObservations)?e.priorObservations:[];e.priorObservations.push({choice:e.choice||"",measurements:JSON.parse(JSON.stringify(e.measurements||{})),recordedAt:e.updatedAt||""});}
  e.choice="";e.completed=false;e.measurements={};
 }
}
