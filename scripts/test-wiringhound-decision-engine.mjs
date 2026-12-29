import assert from "node:assert/strict";
import { recommendNextStep } from "../js/wiringhound-decision-engine.js";
const j1939=[{id:"baseline"},{id:"resistance"},{id:"addon"},{id:"addon_review"},{id:"module_isolation"},{id:"module_branch_review"},{id:"all_isolated"},{id:"segment"},{id:"harness"},{id:"verify"},{id:"network_supply"},{id:"network_feed"},{id:"network_retest"},{id:"network_identity"},{id:"network_specific"},{id:"network_signal"}];
const lighting=[{id:"complaint"},{id:"protection"},{id:"upstream_feed"},{id:"protection_review"},{id:"control"},{id:"control_inputs"},{id:"load"},{id:"drop"},{id:"load_review"},{id:"harness"},{id:"verify"}];
const canIdentity={choice:"CAN pair, topology and resistance procedure confirmed",updatedAt:"2026-11-05T11:59:00.000Z"};
const canStages=["resistance","network_signal","addon","addon_review","module_isolation","module_branch_review","all_isolated","segment","harness"];
const record=(workflowId,id,choice)=>({workflowId,entries:{...(workflowId==="j1939_network"&&canStages.includes(id)?{network_identity:canIdentity}:{}),[id]:{choice,updatedAt:"2026-11-05T12:00:00.000Z"}}});
assert.equal(recommendNextStep(record("j1939_network","baseline","Multiple modules offline"),j1939).stepId,"network_supply");
assert.equal(recommendNextStep(record("j1939_network","resistance","Resistance meets documented specification for this setup"),j1939).stepId,"network_signal");
assert.equal(recommendNextStep(record("j1939_network","module_isolation","Voltage returned when a particular module was disconnected"),j1939).stepId,"module_branch_review");
assert.equal(recommendNextStep(record("j1939_network","harness","Reading changed at a repeatable location"),j1939).stepId,"verify");
assert.equal(recommendNextStep(record("light_inop","protection","No power at protection input"),lighting).stepId,"upstream_feed");
assert.equal(recommendNextStep(record("light_inop","control","Command is not present"),lighting).stepId,"control_inputs");
assert.equal(recommendNextStep(record("light_inop","load","Ground path abnormal"),lighting).stepId,"drop");
assert.equal(recommendNextStep(record("light_inop","load_review","Load passes approved test"),lighting).stepId,"harness");
assert.equal(recommendNextStep({workflowId:"j1939_network",entries:{}},j1939).stepId,"baseline");

const powerLoss=[{id:"scope"},{id:"battery_baseline"},{id:"battery_connections"},{id:"main_disconnect"},{id:"main_distribution"},{id:"grounds"},{id:"ignition_feed"},{id:"intermittent_localization"},{id:"verify"}];
assert.equal(recommendNextStep(record("power_loss","scope","All vehicle electrical power is lost"),powerLoss).stepId,"battery_baseline");
assert.equal(recommendNextStep(record("power_loss","battery_baseline","Battery-post voltage stays stable during the event"),powerLoss).stepId,"battery_connections");
assert.equal(recommendNextStep(record("power_loss","main_disconnect","Vehicle has no separate master disconnect / not applicable"),powerLoss).stepId,"main_distribution");
assert.equal(recommendNextStep(record("power_loss","ignition_feed","Switched feeds remain stable during event"),powerLoss).stepId,"intermittent_localization");
assert.equal(recommendNextStep(record("power_loss","scope","Could not reproduce the event"),powerLoss).state,"hold");

// An abnormal main-disconnect result must trigger inspection at that boundary,
// not advance to main distribution as though the switch passed.
const disconnectAbnormal=recommendNextStep(record("power_loss","main_disconnect","Excessive drop across closed switch"),powerLoss);
assert.equal(disconnectAbnormal.stepId,"main_disconnect");
assert.equal(disconnectAbnormal.state,"hold");
assert.match(disconnectAbnormal.action,/master disconnect switch/i);
assert.match(disconnectAbnormal.action,/cable terminations/i);
assert.match(disconnectAbnormal.action,/Do not bypass/i);

// Explicitly out-of-spec free-text readings are recognized even when the
// technician has not selected an observation; ambiguous numeric values are not.
const readingOnly=recommendNextStep({workflowId:"power_loss",currentStep:3,entries:{main_disconnect:{measurements:{actual:"1.4 V drop across closed switch; spec maximum 0.2 V"},testPoints:"Across switch studs"}}},powerLoss);
assert.equal(readingOnly.stepId,"main_disconnect");
assert.equal(readingOnly.state,"hold");
assert.match(readingOnly.action,/Inspect the master disconnect switch/i);
const ambiguousReading=recommendNextStep({workflowId:"power_loss",currentStep:3,entries:{main_disconnect:{measurements:{actual:"1.4 V"}}}},powerLoss);
assert.equal(ambiguousReading.state,"hold");
assert.match(ambiguousReading.reason,/has saved notes, measurements/);
const connectionAbnormal=recommendNextStep(record("power_loss","battery_connections","Excessive drop across a battery connection"),powerLoss);
assert.equal(connectionAbnormal.stepId,"battery_connections");
assert.equal(connectionAbnormal.state,"hold");
assert.match(connectionAbnormal.action,/battery post/i);
assert.equal(recommendNextStep({workflowId:"power_loss",currentStep:1,entries:{battery_baseline:{measurements:{actual:"12.4 V at battery posts"}}}},powerLoss).state,"hold");
assert.equal(recommendNextStep({workflowId:"power_loss",currentStep:2,entries:{scope:{choice:"All vehicle electrical power is lost"},battery_connections:{notes:"Posts clean; voltage drop not yet measured"}}},powerLoss).stepId,"battery_connections");
assert.equal(recommendNextStep({workflowId:"power_loss",currentStep:2,entries:{scope:{choice:"All vehicle electrical power is lost"},battery_connections:{choice:"Connection checks are within applicable limits"}}},powerLoss).stepId,"main_disconnect");

// Power-loss path: never advance on an untested or unresolved boundary.
assert.equal(recommendNextStep(record("power_loss","battery_connections","Not tested / result uncertain"),powerLoss).stepId,"battery_connections");
assert.equal(recommendNextStep(record("power_loss","battery_connections","Not tested / result uncertain"),powerLoss).state,"hold");
assert.equal(recommendNextStep(record("power_loss","battery_baseline","Battery-post voltage collapses during the event"),powerLoss).state,"hold");
assert.equal(recommendNextStep(record("power_loss","main_disconnect","Power is present at input but lost at output"),powerLoss).state,"hold");
assert.match(recommendNextStep(record("power_loss","main_disconnect","Power is present at input but lost at output"),powerLoss).action,/closed switch/i);
assert.equal(recommendNextStep(record("power_loss","main_distribution","Power at protection input; missing at output"),powerLoss).state,"hold");
assert.equal(recommendNextStep(record("power_loss","grounds","Not tested / ground architecture unclear"),powerLoss).state,"hold");
assert.equal(recommendNextStep(record("power_loss","ignition_feed","Ignition or run command disappears"),powerLoss).state,"hold");
assert.equal(recommendNextStep(record("power_loss","ignition_feed","Switched feeds remain stable during event"),powerLoss).stepId,"intermittent_localization");
assert.equal(recommendNextStep(record("power_loss","intermittent_localization","No dropout reproduced during monitoring"),powerLoss).state,"hold");
assert.equal(recommendNextStep(record("power_loss","intermittent_localization","Dropout localized to repeatable connection or segment"),powerLoss).stepId,"verify");
assert.equal(recommendNextStep(record("power_loss","scope","Engine shuts off but cab and accessories stay powered"),powerLoss).state,"hold");
assert.match(recommendNextStep(record("power_loss","scope","Engine shuts off but cab and accessories stay powered"),powerLoss).action,/Unexpected Shutdown/i);

// General Electrical uses the same electrical decision tree as Light INOP; exercise it explicitly.
assert.equal(recommendNextStep(record("general_electrical","protection","No power at protection input"),lighting).stepId,"upstream_feed");
assert.equal(recommendNextStep(record("general_electrical","control","Command not present"),lighting).stepId,"control_inputs");
assert.equal(recommendNextStep(record("general_electrical","load","Ground path abnormal"),lighting).stepId,"drop");
assert.equal(recommendNextStep(record("general_electrical","load_review","Load passes approved test"),lighting).stepId,"harness");

// J1939 isolation and evidence gates: every branch must be completed or explicitly held.
assert.equal(recommendNextStep(record("j1939_network","resistance","Resistance is unstable or changes with harness movement"),j1939).stepId,"segment");
assert.equal(recommendNextStep(record("j1939_network","addon","No change when add-on devices are removed"),j1939).stepId,"module_isolation");
assert.equal(recommendNextStep(record("j1939_network","addon_review","No issue found in add-on branch"),j1939).stepId,"module_isolation");
assert.equal(recommendNextStep(record("j1939_network","module_isolation","Dropout remained / no clear change"),j1939).stepId,"all_isolated");
assert.equal(recommendNextStep(record("j1939_network","module_branch_review","No branch fault / no defect"),j1939).stepId,"all_isolated");
assert.equal(recommendNextStep(record("j1939_network","all_isolated","Unable to verify complete isolation"),j1939).state,"hold");
assert.equal(recommendNextStep(record("j1939_network","segment","Unable to isolate clearly"),j1939).state,"hold");
assert.equal(recommendNextStep(record("j1939_network","harness","Intermittent change; exact location not isolated"),j1939).state,"hold");
assert.equal(recommendNextStep(record("j1939_network","verify","Repair not yet verified"),j1939).state,"hold");

// Light INOP branch matrix: a pass, failed test and incomplete result must not share the same route.
assert.equal(recommendNextStep(record("light_inop","protection","Protection output missing / device opens"),lighting).stepId,"protection_review");
assert.equal(recommendNextStep(record("light_inop","protection","Input and output feed appear correct"),lighting).stepId,"control");
assert.equal(recommendNextStep(record("light_inop","control","Command not present"),lighting).stepId,"control_inputs");
assert.equal(recommendNextStep(record("light_inop","control","Command present; output missing"),lighting).stepId,"load");
assert.equal(recommendNextStep(record("light_inop","control","Controller reports output or protection fault"),lighting).stepId,"load");
assert.equal(recommendNextStep(record("light_inop","control_inputs","Missing input / enable condition identified"),lighting).state,"hold");
assert.match(recommendNextStep(record("light_inop","control_inputs","Missing input / enable condition identified"),lighting).action,/source controller/i);
assert.equal(recommendNextStep(record("light_inop","control_inputs","Required data or procedure unavailable"),lighting).state,"hold");
assert.equal(recommendNextStep(record("light_inop","protection_review","Downstream overload / short identified"),lighting).state,"hold");
assert.match(recommendNextStep(record("light_inop","protection_review","Downstream overload / short identified"),lighting).action,/never install a larger fuse/i);
assert.equal(recommendNextStep(record("light_inop","drop","Reading changes when harness is moved"),lighting).stepId,"harness");
assert.equal(recommendNextStep(record("light_inop","load","Supply missing at load"),lighting).stepId,"protection");
assert.equal(recommendNextStep(record("light_inop","load","Correct supply and ground present"),lighting).stepId,"load_review");
assert.equal(recommendNextStep(record("light_inop","control_inputs","Inputs and enables appear correct"),lighting).stepId,"control");
assert.equal(recommendNextStep(record("light_inop","load","Connector concern found"),lighting).stepId,"harness");
assert.equal(recommendNextStep(record("light_inop","drop","Excessive drop on positive/ground path"),lighting).stepId,"harness");
assert.equal(recommendNextStep(record("light_inop","drop","Both paths within specification"),lighting).stepId,"load_review");
assert.equal(recommendNextStep(record("light_inop","load_review","Load failed on known-good supply and ground"),lighting).stepId,"verify");
assert.equal(recommendNextStep(record("light_inop","harness","No physical fault isolated"),lighting).stepId,"drop");


// Short-to-ground: an unsafe isolation or unresolved continuity must not advance.
const shortGround=[{id:"scope"},{id:"powerdown"},{id:"loads"},{id:"segment"},{id:"verify"}];
assert.equal(recommendNextStep(record("short_ground","scope","Fuse opens immediately"),shortGround).stepId,"powerdown");
assert.equal(recommendNextStep(record("short_ground","powerdown","Voltage remains / isolation incomplete"),shortGround).state,"hold");
assert.equal(recommendNextStep(record("short_ground","loads","Not safely isolated"),shortGround).state,"hold");
assert.equal(recommendNextStep(record("short_ground","segment","Unexpected continuity remains"),shortGround).state,"hold");
assert.equal(recommendNextStep(record("short_ground","segment","Defect repaired; ready for verification"),shortGround).stepId,"verify");

// Short-to-power: a possible cross-contact requires isolation/repair before verification.
const shortPower=[{id:"scope"},{id:"isolate"},{id:"branches"},{id:"inspect"},{id:"verify"}];
assert.equal(recommendNextStep(record("short_power","isolate","Isolation incomplete"),shortPower).state,"hold");
assert.equal(recommendNextStep(record("short_power","branches","No branch isolated"),shortPower).state,"hold");
assert.equal(recommendNextStep(record("short_power","inspect","Connector contamination found"),shortPower).state,"hold");
assert.equal(recommendNextStep(record("short_power","inspect","Defect repaired; ready for verification"),shortPower).stepId,"verify");

// Open circuit: a localized open/high-resistance segment is not yet a completed repair.
const openCircuit=[{id:"scope"},{id:"supply"},{id:"connectors"},{id:"segment"},{id:"verify"}];
assert.equal(recommendNextStep(record("open_circuit","supply","Not tested yet"),openCircuit).state,"hold");
assert.equal(recommendNextStep(record("open_circuit","connectors","Connector appears sound"),openCircuit).stepId,"segment");
assert.equal(recommendNextStep(record("open_circuit","segment","Open isolated to one segment"),openCircuit).state,"hold");
assert.equal(recommendNextStep(record("open_circuit","segment","Defect repaired; ready for verification"),openCircuit).stepId,"verify");

// Voltage drop: both sides are independently tested, and abnormal readings stay local.
const voltageDrop=[{id:"conditions"},{id:"positive"},{id:"ground"},{id:"repair"},{id:"verify"}];
assert.equal(recommendNextStep(record("voltage_drop","conditions","Failure not reproduced"),voltageDrop).state,"hold");
assert.equal(recommendNextStep(record("voltage_drop","positive","Drop localized to positive segment"),voltageDrop).state,"hold");
assert.equal(recommendNextStep(record("voltage_drop","positive","Positive path within specification"),voltageDrop).stepId,"ground");
assert.equal(recommendNextStep(record("voltage_drop","ground","Drop localized to ground segment"),voltageDrop).state,"hold");
assert.equal(recommendNextStep(record("voltage_drop","ground","Ground path within specification"),voltageDrop).stepId,"repair");
assert.equal(recommendNextStep(record("voltage_drop","repair","No defect confirmed"),voltageDrop).state,"hold");
assert.equal(recommendNextStep(record("voltage_drop","repair","Repair completed; retest pending"),voltageDrop).stepId,"verify");

// Intermittent: failure capture and a repeatable location are required before repair verification.
const intermittent=[{id:"pattern"},{id:"baseline"},{id:"manipulate"},{id:"isolate"},{id:"verify"}];
assert.equal(recommendNextStep(record("intermittent","baseline","Cannot reproduce"),intermittent).state,"hold");
assert.equal(recommendNextStep(record("intermittent","manipulate","No change"),intermittent).state,"hold");
assert.equal(recommendNextStep(record("intermittent","manipulate","Unexpected / unclear observation"),intermittent).state,"hold");
assert.equal(recommendNextStep(record("intermittent","isolate","No segment isolated"),intermittent).state,"hold");
assert.equal(recommendNextStep(record("intermittent","isolate","Specific connector isolated"),intermittent).state,"hold");
assert.equal(recommendNextStep(record("intermittent","isolate","Defect repaired; ready for verification"),intermittent).stepId,"verify");
assert.equal(recommendNextStep(record("intermittent","verify","Failure reduced but still present"),intermittent).state,"hold");

console.log("WiringHound decision engine tests passed.");

for (const choice of ["Repair verified incorrectly","Repair not verified","Failure no longer occurs except under load"]) assert.equal(recommendNextStep(record("j1939_network","verify",choice),j1939).state,"hold",choice);
for (const choice of ["No fault found","No damage found","No defect confirmed"]) assert.equal(recommendNextStep(record("j1939_network","addon_review",choice),j1939).stepId,"module_isolation",choice);
assert.equal(recommendNextStep(record("j1939_network","module_branch_review","No damage found"),j1939).stepId,"all_isolated");

const withinLimit=recommendNextStep({workflowId:"power_loss",currentStep:3,entries:{main_disconnect:{choice:"Switch path remains stable during event",measurements:{actual:"0.1 V drop across closed switch; spec maximum 0.2 V"}}}},powerLoss);
assert.equal(withinLimit.stepId,"main_distribution");

for(const workflowId of ["general_electrical","light_inop"]){
 assert.equal(recommendNextStep(record(workflowId,"control","Switch / relay changes state correctly"),lighting).stepId,"load");
 assert.equal(recommendNextStep(record(workflowId,"load_review","Connector / terminal defect found"),lighting).stepId,"verify");
}

// Measurement-led isolation: synthetic limits test software behavior, not OEM specifications.
{
 const {electricalReadingFields,currentElectricalAssessment}=await import("../js/electrical-measurement-evidence.js");
 const evidence=(metric,reading,upper=0.2,overrides={})=>({values:{[metric]:reading},limit:{metric,unit:"V",lower:"",upper,source:"Synthetic fixture only",condition:"Approved loaded test fixture",confirmed:true,origin:"technician-entered",...overrides},assessment:{relation:"within"}});
 const measured=(workflowId,steps,id,choice,e)=>recommendNextStep({workflowId,currentStep:steps.findIndex(x=>x.id===id),entries:{[id]:{choice,measurements:{electricalEvidence:e}}}},steps);
 const abnormal=measured("voltage_drop",voltageDrop,"positive","Positive path within specification",evidence("positive",0.8));
 assert.equal(abnormal.state,"hold");assert.equal(abnormal.stepId,"positive");assert.match(abnormal.action,/positive feed/i);
 const badGround=measured("voltage_drop",voltageDrop,"ground","Ground-path defect repaired; retest passed",evidence("negative",0.8));
 assert.equal(badGround.state,"hold");assert.match(badGround.action,/return path/i);
 assert.equal(measured("voltage_drop",voltageDrop,"positive","Positive path within specification",evidence("positive",0)).stepId,"ground");
 assert.equal(measured("voltage_drop",voltageDrop,"positive","Positive path within specification",evidence("positive",0.2)).stepId,"ground");
 assert.equal(measured("voltage_drop",voltageDrop,"positive","Positive path within specification",evidence("positive",0.8,0.2,{confirmed:false})).stepId,"ground");
 assert.equal(currentElectricalAssessment("voltage_drop",{id:"positive"},evidence("negative",0.8)),null);
 assert.equal(currentElectricalAssessment("voltage_drop",{id:"positive"},evidence("positive",0.8,0.2,{unit:"mV"})),null);
 assert.equal(currentElectricalAssessment("voltage_drop",{id:"positive"},evidence("positive",0.8,0.2,{source:""})),null);
 assert.equal(currentElectricalAssessment("voltage_drop",{id:"positive"},evidence("positive",0.8,0.2,{condition:""})),null);
 const protection=measured("general_electrical",lighting,"protection","Input and output feed appear correct",evidence("output",0,"",{lower:10}));
 assert.equal(protection.state,"hold");assert.match(protection.action,/input and output/i);
 const load=measured("general_electrical",lighting,"load","Correct supply and ground present",evidence("supply",0,"",{lower:10}));
 assert.equal(load.state,"hold");assert.match(load.action,/supply and return/i);
 assert.equal(measured("general_electrical",lighting,"load","Supply missing at load",evidence("supply",0,"",{lower:10})).stepId,"protection");
 const only=measured("voltage_drop",voltageDrop,"ground","",evidence("negative",0.8));
 assert.equal(only.state,"hold");assert.match(only.action,/return path/i);
 const noLimit=measured("voltage_drop",voltageDrop,"positive","",{values:{positive:0}});
 assert.equal(noLimit.state,"hold");assert.match(noLimit.reason,/saved notes, measurements/i);
 assert.equal(measured("power_loss",powerLoss,"grounds","Ground paths remain within applicable limits",evidence("segment",0.8)).state,"hold");
 assert.equal(measured("power_loss",powerLoss,"battery_baseline","Battery-post voltage stays stable during the event",evidence("rest",0,"",{lower:10})).stepId,"battery_connections");
 assert.equal(measured("short_power",shortPower,"branches","One branch contains unexpected voltage",evidence("signal",12)).stepId,"inspect");
 assert.equal(measured("short_ground",shortGround,"powerdown","Voltage remains / isolation incomplete",evidence("resistance",0)).state,"hold");
 for(const [workflow,id,metric] of [["voltage_drop","positive","positive"],["voltage_drop","ground","negative"],["open_circuit","supply","supply"],["short_power","branches","signal"],["short_ground","segment","resistance"],["intermittent","manipulate","input"]])assert.ok(electricalReadingFields(workflow,{id}).some(x=>x.id===metric),workflow);
}

// Conceptual localization is driven by a valid current assessment, not a guessed part.
{
 const {electricalLocalization,renderElectricalLocalization}=await import("../js/electrical-measurement-evidence.js");
 const evidence=(metric,reading,confirmed=true)=>({values:{[metric]:reading},limit:{metric,unit:"V",upper:0.2,lower:"",source:"Synthetic fixture",condition:"Loaded fixture",confirmed,origin:"technician-entered"}});
 const positive={id:"positive"},ground={id:"ground"};
 assert.equal(electricalLocalization("voltage_drop",positive,evidence("positive",0.8)).focus,"feed");
 assert.equal(electricalLocalization("voltage_drop",ground,evidence("negative",0.8)).focus,"return");
 assert.equal(electricalLocalization("voltage_drop",positive,evidence("positive",0)),null);
 assert.equal(electricalLocalization("voltage_drop",positive,evidence("positive",0.8,false)),null);
 assert.equal(electricalLocalization("voltage_drop",positive,evidence("negative",0.8)),null);
 assert.equal(electricalLocalization("general_electrical",{id:"drop"},evidence("segment",0.8)),null);
 assert.match(renderElectricalLocalization("voltage_drop",ground,evidence("negative",0.8)),/data-measured-boundary="return"/);
 assert.match(renderElectricalLocalization("voltage_drop",ground,evidence("negative",0.8,false)),/data-measured-boundary="none"/);
 assert.match(renderElectricalLocalization("voltage_drop",ground,evidence("negative",0.8)),/not a proven failed part/);
 assert.equal(renderElectricalLocalization("short_power",{id:"branches"},evidence("signal",12)),"");
}

{
 const {electricalReadingFields,electricalMeasurementDirection}=await import("../js/electrical-measurement-evidence.js");
 const evidence=(metric,reading,upper,unit="V",lower="")=>({values:{[metric]:reading},limit:{metric,unit,upper,lower,confirmed:true,source:"Synthetic fixture; not OEM",condition:"Documented applicable test condition",origin:"technician-entered"}});
 const step=(id)=>({id});
 const dir=(w,id,choice,e)=>electricalMeasurementDirection(w,step(id),choice,e);
 const input=evidence("input",0,"","V",10),output=evidence("output",0,"","V",10);
 assert.match(dir("power_loss","main_disconnect","Switch path remains stable during event",input).action,/upstream of the disconnect/);
 assert.match(dir("power_loss","main_disconnect","Switch path remains stable during event",output).action,/input and output/);
 assert.match(dir("power_loss","main_disconnect","Switch path remains stable during event",evidence("segment",1,0.2)).action,/closed switch/);
 assert.match(dir("power_loss","main_distribution","Main distribution feed remains stable",input).action,/upstream/);
 assert.match(dir("power_loss","main_distribution","Main distribution feed remains stable",output).action,/input and output/);
 assert.match(dir("power_loss","ignition_feed","Switched feeds remain stable during event",input).action,/upstream ignition/);
 assert.match(dir("power_loss","ignition_feed","Switched feeds remain stable during event",output).action,/input, command and output/);
 assert.equal(dir("power_loss","main_disconnect","Vehicle has no separate master disconnect / not applicable",input),null);
 assert.equal(dir("power_loss","main_disconnect","Switch path remains stable during event",{...input,limit:{...input.limit,confirmed:false}}),null);
 for(const [workflow,steps,choice,metric,raw,upper,unit] of [
 ["power_loss",powerLoss,"Repair verified; original dropout no longer occurs","segment",0.8,0.2,"V"],
 ["intermittent",intermittent,"Repair verified under original conditions","segment",0.8,0.2,"V"],
 ["j1939_network",j1939,"Repair verified under original conditions","resistance",120,70,"Ω"]]){
  assert.ok(electricalReadingFields(workflow,step("verify")).some(x=>x.id===metric));
  const e=evidence(metric,raw,upper,unit);
  const record={workflowId:workflow,currentStep:steps.length-1,entries:{...(workflow==="intermittent"?{isolate:{choice:"Defect repaired; ready for verification",updatedAt:"2026-12-12T12:01:00Z"}}:workflow==="power_loss"?{main_disconnect:{choice:"Confirmed defect repaired; ready for repeat test",notes:"Fixture: localized terminal defect repaired",updatedAt:"2026-12-12T12:01:00Z"}}:workflow==="j1939_network"?{network_supply:{choice:"All affected controller supplies and grounds meet OEM criteria",updatedAt:"2026-12-12T12:00:00Z"},network_identity:{...canIdentity,updatedAt:"2026-12-12T12:00:30Z"},harness:{choice:"Reading changed at a repeatable location",updatedAt:"2026-12-12T12:01:00Z"}}:{}),verify:{choice,updatedAt:"2026-12-12T12:02:00Z",measurements:{electricalEvidence:e}}}};
  assert.equal(recommendNextStep(record,steps).state,"hold");
  record.entries.verify.measurements.electricalEvidence=evidence(metric,upper,upper,unit);
  assert.equal(recommendNextStep(record,steps).state,"review");
 }
 const net={workflowId:"j1939_network",currentStep:1,entries:{resistance:{choice:"Approximately 60Ω under this test setup",measurements:{electricalEvidence:evidence("resistance",120,70,"Ω")}}}};
 assert.match(recommendNextStep(net,j1939).action,/de-energized/);
 const stale={workflowId:"power_loss",currentStep:3,entries:{main_disconnect:{choice:"Switch path remains stable during event",recordedAt:"2026-01-01T00:00:00Z",measurements:{electricalEvidence:input}},verify:{choice:"Repair verified; original dropout no longer occurs",recordedAt:"2026-01-01T00:01:00Z"}}};
 assert.equal(recommendNextStep(stale,powerLoss).stepId,"main_disconnect");
 assert.equal(recommendNextStep(stale,powerLoss).state,"hold");
 assert.ok(electricalReadingFields("power_loss",step("intermittent_localization")).some(x=>x.id==="output"));
}

{
 const {electricalLocalization,renderElectricalLocalization}=await import("../js/electrical-measurement-evidence.js");
 const e=(metric,reading=1,confirmed=true)=>({values:{[metric]:reading},limit:{metric,unit:"V",upper:0.2,source:"Synthetic criterion; not OEM",condition:"Documented test point and condition",confirmed,origin:"technician-entered"}});
 for(const [wf,id,metric,focus,label] of [
  ["power_loss","main_disconnect","input","input","Input"],
  ["power_loss","main_disconnect","output","output","Output"],
  ["power_loss","main_disconnect","segment","segment","Closed switch"],
  ["power_loss","main_distribution","input","source","Protection input"],
  ["power_loss","main_distribution","output","protection","Protection output"],
  ["power_loss","ignition_feed","input","input","Input"],
  ["power_loss","ignition_feed","output","output","Output"],
  ["starting_system","start_battery","battery","source","Battery posts"],
  ["sensor_circuit","sensor_supply","supply","feed","Supply"],
  ["sensor_circuit","sensor_supply","return","return","Return"],
  ["sensor_circuit","sensor_signal","signal","signal","Sensor signal"],
  ["sensor_circuit","sensor_signal_isolate","controller","controller","ECU input"],
  ["smart_sensor","smart_supply","return","return","Return"]
 ]){
  const step={id},evidence=e(metric);
  assert.equal(electricalLocalization(wf,step,evidence).focus,focus);
  const html=renderElectricalLocalization(wf,step,evidence);
  assert.ok(html.includes('data-measured-boundary="'+focus+'"'),wf+" "+id);
  assert.ok(html.includes("Conceptual measured test boundary: "+label));
  assert.match(html,/not a proven failed part/);
  assert.match(renderElectricalLocalization(wf,step,e(metric,0.1)),/data-measured-boundary="none"/);
  assert.match(renderElectricalLocalization(wf,step,e(metric,1,false)),/data-measured-boundary="none"/);
 }
 assert.equal(electricalLocalization("power_loss",{id:"intermittent_localization"},e("segment")),null);
 assert.equal(renderElectricalLocalization("electronic_actuator",{id:"actuator_direct"},e("control")),"");
 assert.equal(renderElectricalLocalization("j1939_network",{id:"resistance"},e("resistance")),"");
 assert.doesNotMatch(renderElectricalLocalization("sensor_circuit",{id:"sensor_signal"},e("signal")),/Protection output|Closed switch/);
}

// Controller supply vs data-link: no automatic network test or repair conclusion.
for(const [id,choice,target,state] of [
 ["baseline","One module offline; others respond","network_supply","next"],
 ["baseline","Both legs drop out / fall very low","network_supply","next"],
 ["baseline","Complaint not reproduced","baseline","hold"],
 ["baseline","Unknown result","baseline","hold"],
 ["network_supply","All affected controller supplies and grounds meet OEM criteria","network_identity","next"],
 ["network_supply","Supply missing at protection or distribution input","network_feed","next"],
 ["network_supply","Supply, return or wake-up abnormal at an affected controller","network_feed","next"],
 ["network_supply","Required architecture or test result uncertain","network_supply","hold"],
 ["network_feed","Electrical defect localized and repaired","network_retest","next"],
 ["network_feed","Cause not isolated or repair pending","network_feed","hold"],
 ["network_retest","Supplies and grounds pass; original communication fault resolved","verify","next"],
 ["network_retest","Supplies and grounds pass; communication fault remains","network_identity","next"],
 ["network_retest","Supply, return or wake-up remains abnormal","network_feed","next"],
 ["network_retest","Retest incomplete or conditions not reproduced","network_retest","hold"]
]){
 const result=recommendNextStep(record("j1939_network",id,choice),j1939);
 assert.equal(result.stepId,target,choice);assert.equal(result.state,state,choice);
}

{
 const {electricalReadingFields}=await import("../js/electrical-measurement-evidence.js");
 const entry=(choice,minute=0)=>({choice,updatedAt:"2026-01-01T00:"+String(minute).padStart(2,"0")+":00Z"});
 const verify=entry("Repair verified under original conditions",4);
 const supply=entry("Supply missing at protection or distribution input",1);
 const feed=entry("Electrical defect localized and repaired",2);
 const retest=entry("Supplies and grounds pass; original communication fault resolved",3);
 const review=entries=>recommendNextStep({workflowId:"j1939_network",currentStep:j1939.findIndex(s=>s.id==="verify"),entries},j1939);
 assert.equal(review({network_supply:supply,network_feed:feed,verify}).state,"hold");
 assert.equal(review({network_supply:supply,network_feed:feed,network_retest:retest,verify}).state,"review");
 assert.equal(review({network_supply:supply,network_feed:entry(feed.choice,5),network_retest:retest,verify:entry(verify.choice,6)}).state,"hold");
 const conflict={...entry("All affected controller supplies and grounds meet OEM criteria"),measurements:{electricalEvidence:{values:{supply:0},limit:{metric:"supply",unit:"V",lower:10,upper:"",confirmed:true,source:"Synthetic test only",condition:"Same documented test condition",origin:"technician-entered"}}}};
 assert.ok(electricalReadingFields("j1939_network",{id:"network_supply"}).some(f=>f.id==="supply"));
 assert.equal(recommendNextStep({workflowId:"j1939_network",currentStep:j1939.findIndex(s=>s.id==="network_supply"),entries:{network_supply:conflict}},j1939).state,"hold");
}

{
 const decide=(id,choice,extra={})=>recommendNextStep({...record("intermittent",id,choice),entries:{...extra,[id]:{choice,updatedAt:"2026-12-12T12:03:00Z"}}},intermittent);
 for(const [choice,stepId,state,action] of [["Upstream and downstream change together","manipulate","hold",/toward the documented source/i],["Upstream stable; downstream changes at documented boundary","isolate","next",/repeat the same loaded comparison/i],["Supply remains stable; command, return or load changes","manipulate","hold",/command, return and load response/i]]){
  const result=decide("manipulate",choice);assert.equal(result.stepId,stepId);assert.equal(result.state,state);assert.match(result.action,action);
 }
 assert.equal(decide("pattern","Unrecognized pattern").state,"hold");
 assert.equal(decide("verify","Failure no longer occurs").stepId,"isolate");
 const repaired={choice:"Defect repaired; ready for verification",updatedAt:"2026-12-12T12:02:00Z"};
 assert.equal(decide("verify","Failure no longer occurs",{isolate:repaired}).state,"review");
 assert.equal(decide("verify","Failure no longer occurs",{isolate:{...repaired,skipped:true}}).state,"hold");
 assert.equal(decide("verify","Failure no longer occurs",{isolate:repaired,manipulate:{choice:"Location remains broad",updatedAt:"2026-12-12T12:02:30Z"}}).state,"hold");
}

// Verified power-loss outcomes require a documented correction, not merely a
// localized failure or the final success selection. Earlier failed readings
// remain historical and do not require unrelated downstream checks.
{
 const {powerLossSteps,POWER_LOSS_CORRECTED}=await import("../js/wiringhound-complaint-engine.js");
 const entry=(choice,n,extra={})=>({choice,updatedAt:"2026-12-13T12:"+String(n).padStart(2,"0")+":00Z",...extra});
 const decide=(entries,currentStep=powerLossSteps.length-1)=>recommendNextStep({workflowId:"power_loss",currentStep,entries},powerLossSteps);
 const verify=entry("Repair verified; original dropout no longer occurs",10);
 assert.equal(decide({verify}).state,"hold");
 assert.equal(decide({intermittent_localization:entry("Dropout localized to a repeatable connection or segment",5),verify}).state,"hold");
 for(const step of powerLossSteps.slice(1,-1)){
  assert.ok(step.choices.includes(POWER_LOSS_CORRECTED),step.id);
  const fixed=entry(POWER_LOSS_CORRECTED,5,{notes:"Fixture: exact failed boundary isolated and repaired; prior reading was abnormal"});
  assert.equal(decide({[step.id]:fixed},powerLossSteps.indexOf(step)).stepId,"verify",step.id);
  assert.equal(decide({[step.id]:fixed,verify}).state,"review",step.id);
  for(const correction of [{...fixed,notes:""},{...fixed,skipped:true},{...fixed,updatedAt:""},{...fixed,updatedAt:"2026-12-13T12:11:00Z"}])assert.notEqual(decide({[step.id]:correction,verify}).state,"review",step.id);
 }
 const fixed=entry(POWER_LOSS_CORRECTED,5,{notes:"Fixture: confirmed feed connection repaired"});
 assert.equal(decide({main_distribution:fixed,grounds:entry("Engine ground path abnormal",7),verify}).stepId,"grounds");
 assert.equal(decide({main_distribution:fixed,grounds:entry("Ground paths remain within applicable limits",7),verify}).state,"review");
 assert.equal(decide({main_distribution:fixed,verify:{choice:verify.choice}}).state,"hold");
 assert.equal(decide({main_distribution:entry(POWER_LOSS_CORRECTED,5),verify}).state,"hold");
 assert.equal(decide({main_distribution:fixed,verify:entry("Could not reproduce original complaint",10)}).state,"hold");
 assert.ok(!powerLossSteps[0].choices.includes(POWER_LOSS_CORRECTED));assert.ok(!powerLossSteps.at(-1).choices.includes(POWER_LOSS_CORRECTED));
}

// J1939 verification must preserve the distinction between supply restoration
// and an unresolved physical communication problem.
{
 const entry=(choice,n,extra={})=>({choice,updatedAt:"2026-12-13T12:"+String(n).padStart(2,"0")+":00Z",...extra});
 const review=entries=>recommendNextStep({workflowId:"j1939_network",currentStep:j1939.findIndex(s=>s.id==="verify"),entries},j1939);
 const verify=entry("Repair verified under original conditions",9),supply=entry("Supply missing at protection or distribution input",1),feed=entry("Electrical defect localized and repaired",2),resolved=entry("Supplies and grounds pass; original communication fault resolved",3),remains=entry("Supplies and grounds pass; communication fault remains",3),pass=entry("All affected controller supplies and grounds meet OEM criteria",1);
 assert.equal(review({verify}).stepId,"network_supply");
 assert.equal(review({network_supply:supply,network_retest:resolved,verify}).stepId,"network_feed");
 assert.equal(review({network_supply:supply,network_feed:{...feed,skipped:true},network_retest:resolved,verify}).stepId,"network_feed");
 assert.equal(review({network_supply:supply,network_feed:feed,network_retest:resolved,verify}).state,"review");
 assert.equal(review({network_supply:supply,network_feed:feed,network_retest:remains,verify}).stepId,"network_identity");
 const identity=entry(canIdentity.choice,4);
 assert.equal(review({network_supply:supply,network_feed:feed,network_retest:remains,harness:entry("Reading changed at a repeatable location",2),verify}).state,"hold");
 assert.equal(review({network_supply:supply,network_feed:feed,network_retest:remains,network_identity:identity,harness:entry("Reading changed at a repeatable location",5),verify}).state,"review");
 assert.equal(review({network_supply:pass,verify}).stepId,"network_identity");
 assert.equal(review({network_supply:pass,network_identity:identity,module_branch_review:entry("Connector or harness defect found",5),verify}).state,"review");
 assert.equal(review({network_supply:pass,module_branch_review:entry("No branch defect found",5),verify}).state,"hold");
 assert.equal(review({network_supply:pass,harness:entry("Reading changed at a repeatable location",5,{skipped:true}),verify}).state,"hold");
 for(const [id,choice,target] of [["addon_review","Connector or harness branch defect found","verify"],["module_branch_review","Branch power / ground defect found","verify"],["module_branch_review","Connector or harness defect found","verify"],["module_branch_review","No branch defect found","all_isolated"]])assert.equal(recommendNextStep(record("j1939_network",id,choice),j1939).stepId,target,choice);
}

// VECU supply hints are scoped reference notes, never an automatic test or result.
{
 const {vecuSupplyContext}=await import("../js/wiringhound-decision-engine.js");
 const lr={vehicle:{make:"Mack",model:"LR"},complaint:"Stuck in neutral; VECU missing from product data"};
 const notes=vecuSupplyContext(lr,"network_supply").join(" ");
 assert.match(notes,/F16.*A11/);assert.match(notes,/C28.*12 V pedal switch supply/);assert.match(notes,/not an incoming VECU power feed/);assert.match(notes,/isolate the pedal-switch supply/);assert.match(notes,/do not establish primary module supply/);assert.match(notes,/DL1.*C31.*C32.*DL2.*A15.*A16.*DL4.*C37.*C38.*DL5.*C33.*C34/);
 assert.match(vecuSupplyContext(lr,"network_retest").join(" "),/brake-pedal input \(A5 label\)/);
 for(const r of [{...lr,vehicle:{make:"Volvo",model:"LR"}},{...lr,vehicle:{make:"Mack",model:"Anthem"}},{...lr,complaint:"NOx sensor circuit open"},{...lr,vehicle:{make:"Mack"}}])assert.deepEqual(vecuSupplyContext(r,"network_supply"),[]);
 assert.deepEqual(vecuSupplyContext(lr,"resistance"),[]);
}

import {matchApprovedSpecLimits,specLinkRequest,specTestLink,evaluateRecordedLimit} from "../js/electrical-measurement-evidence.js";
{
 const vehicle={make:"Mack",model:"Anthem",year:"2022",engine:"MP8",emissions:"US21+OBD21"};
 const step={workspace:"wiringhound",stepId:"network_supply",testRevision:"1234abcd"};
 const field={id:"supply",label:"Affected controller supply at documented pin",unit:"V"};
 const link=specLinkRequest(specTestLink(vehicle,step,field).split("?")[1]);
 const doc={id:"d",owner_id:"o",source_type:"oem_service_info",revision:"A",extracted_at:"date"};
 const row={id:"r",owner_id:"o",status:"approved",reviewed_at:"date",manufacturer:"Mack",vehicle_model:"Anthem",model_year:"2022",engine_family:"MP8",measurement_name:field.label,unit:"V",minimum_value:10,maximum_value:12,source_type:"technical_library",source_document_id:"d",source_revision:"A",source_page:"2",source_title:"Synthetic",source_excerpt:"Private fixture",test_conditions:"Synthetic condition",test_location:"Synthetic location",applicability:{diagnosticLink:{...link,extractedAt:"date"}}};
 const match=(rows=[row],docs=[doc],v=vehicle,ref=step)=>matchApprovedSpecLimits(rows,docs,"o",v,ref,[field]);
 assert.equal(match().length,1);assert.doesNotMatch(JSON.stringify(match()),/Private fixture/);
 for(const change of [{status:"candidate"},{owner_id:"other"},{source_revision:"B"},{unit:"A"},{engine_serial_range:"restricted"},{minimum_value:13},{measurement_name:"Other"}])assert.equal(match([{...row,...change}]).length,0);
 assert.equal(match([row,{...row,id:"r2"}]).length,0);
 assert.equal(match([row],[{...doc,extracted_at:"new"}]).length,0);
 assert.equal(match([row],[doc],{...vehicle,emissions:"US20"}).length,0);
 assert.equal(match([row],[doc],vehicle,{...step,testRevision:"abcd1234"}).length,0);
 const m=match()[0];assert.equal(evaluateRecordedLimit({reading:9,lower:m.lower,upper:m.upper,source:m.source,condition:m.condition,confirmed:false}),null);
 assert.equal(evaluateRecordedLimit({reading:9,lower:m.lower,upper:m.upper,source:m.source,condition:m.condition,confirmed:true}).relation,"below");
}

// Explicit link identification prevents CAN defaults for legacy or unknown links.
{
 const entry=(choice,n,extra={})=>({choice,updatedAt:"2026-12-14T12:"+String(n).padStart(2,"0")+":00Z",...extra});
 const decide=entries=>recommendNextStep({workflowId:"j1939_network",entries},j1939);
 const supply=entry("All affected controller supplies and grounds meet OEM criteria",1);
 const can=entry(canIdentity.choice,2),other=entry("Other documented data-link method confirmed",2);
 const resistance=entry("Resistance meets documented specification for this setup",3);
 const verify=entry("Repair verified under original conditions",6);
 const corrected=entry("Documented link defect localized and repaired",5,{notes:"Synthetic fixture: documented link procedure; failed connector boundary confirmed and repaired."});
 assert.equal(decide({network_supply:supply,network_identity:can}).stepId,"resistance");
 assert.equal(decide({network_supply:supply,network_identity:other}).stepId,"network_specific");
 assert.equal(decide({network_supply:supply,network_identity:entry("Network or applicable procedure not confirmed",2)}).state,"hold");
 assert.equal(decide({network_supply:supply,resistance}).stepId,"network_identity");
 assert.equal(decide({network_supply:supply,network_identity:other,resistance}).stepId,"network_specific");
 assert.equal(decide({network_supply:supply,network_identity:can,resistance}).stepId,"network_signal");
 assert.equal(decide({network_supply:supply,network_identity:can,resistance:entry("Approximately 60Ω under this test setup",3)}).state,"hold");
 assert.equal(decide({network_supply:supply,network_identity:other,network_specific:{...corrected,notes:""}}).state,"hold");
 assert.equal(decide({network_supply:supply,network_identity:other,network_specific:corrected}).stepId,"verify");
 assert.equal(decide({network_supply:supply,network_identity:other,network_specific:corrected,verify}).state,"review");
 assert.equal(decide({network_supply:supply,network_identity:other,verify}).stepId,"network_specific");
 assert.equal(decide({network_supply:supply,network_identity:other,harness:entry("Reading changed at a repeatable location",5),verify}).state,"hold");
 assert.equal(decide({network_supply:supply,network_identity:can,network_specific:corrected,verify}).state,"hold");
}

// Powered signal branches are advisory and scoped to the confirmed CAN link.
{
 const entry=(choice,n,more={})=>({choice,updatedAt:"2026-12-15T12:"+String(n).padStart(2,"0")+":00Z",...more});
 const decide=entries=>recommendNextStep({workflowId:"j1939_network",entries},j1939);
 const supply=entry("All affected controller supplies and grounds meet OEM criteria",1);
 const identity=entry(canIdentity.choice,2),other=entry("Other documented data-link method confirmed",2);
 const resistance=entry("Resistance meets documented specification for this setup",3);
 const start={network_supply:supply,network_identity:identity,resistance};
 for(const [choice,target,state] of [
  ["Signal matches documented active-traffic criteria","addon","next"],
  ["Ringing or distorted transitions","addon","next"],
  ["One line stuck or behaves abnormally","all_isolated","next"],
  ["Both lines track with missing differential during expected traffic","all_isolated","next"],
  ["No activity when communication is expected","addon","next"],
  ["Intermittent signal degradation or dropout","segment","next"],
  ["Scope unavailable; documented alternate check available","addon","next"],
  ["Traffic, test method or result not confirmed","network_signal","hold"]
 ]){const result=decide({...start,network_signal:entry(choice,4)});assert.equal(result.stepId,target,choice);assert.equal(result.state,state,choice)}
 const signal=entry("One line stuck or behaves abnormally",4,{notes:"Synthetic fixture: abnormal line during expected traffic."});
 assert.equal(decide({network_supply:supply,network_signal:signal}).stepId,"network_identity");
 assert.equal(decide({network_supply:supply,network_identity:other,network_signal:signal}).stepId,"network_specific");
 assert.match(decide({...start,resistance:entry("Lower than expected",3)}).reason,/extra parallel path/);
 assert.match(decide({...start,resistance:entry("Higher than expected / open",3)}).reason,/missing termination path/);
 const evidence=(metric,value,unit,lower,upper)=>({values:{[metric]:value},limit:{metric,unit,lower,upper,confirmed:true,source:"Synthetic test criterion",condition:"Matched fixture",origin:"technician-entered"}});
 const numeric=(choice,reading)=>entry(choice,3,{measurements:{electricalEvidence:evidence("resistance",reading,"Ω",50,70)}});
 assert.equal(decide({...start,resistance:numeric("Lower than expected",90)}).state,"hold");
 assert.equal(decide({...start,resistance:numeric("Higher than expected / open",40)}).state,"hold");
 assert.equal(decide({...start,resistance:numeric("Lower than expected",60)}).state,"hold");
 assert.equal(decide({...start,resistance:numeric("Lower than expected",40)}).stepId,"all_isolated");
 assert.equal(decide({...start,resistance:numeric("Higher than expected / open",90)}).stepId,"all_isolated");
 const conflicting=entry("Signal matches documented active-traffic criteria",4,{measurements:{electricalEvidence:evidence("scopeDominant",0.1,"V",1.5,3)}});
 assert.equal(decide({...start,network_signal:conflicting}).state,"hold");
 const harness=entry("Reading changed at a repeatable location",5);
 const verified=entry("Repair verified under original conditions",7);
 const scopeVerified=entry("Repair verified; original signal abnormality corrected",7,{notes:"Synthetic retest: original line now shows differential activity at the same point and traffic state; communication restored."});
 const localized={...start,network_signal:signal,harness};
 assert.equal(decide({...localized,verify:verified}).state,"hold");
 assert.equal(decide({...localized,verify:{...scopeVerified,notes:""}}).state,"hold");
 assert.equal(decide({...localized,verify:scopeVerified}).state,"review");
 assert.equal(decide({...localized,network_signal:entry(signal.choice,6),verify:scopeVerified}).stepId,"network_signal");
 assert.equal(decide({...start,network_signal:conflicting,harness,verify:verified}).stepId,"network_signal");
 assert.equal(decide({...start,harness,verify:scopeVerified}).state,"hold");
 assert.equal(decide({...start,harness,network_signal:entry("Scope unavailable; documented alternate check available",4),verify:verified}).state,"review");
}


// Only documented network isolation observations may advance.
for(const [id,choices,target] of [
 ["all_isolated",["OL / open circuit","Finite resistance remains","Very low resistance / near short","Reading unstable"],"segment"],
 ["segment",["Abnormal reading remains on cab side","Abnormal reading remains on chassis side","Both sides show an abnormal path","Neither side shows the abnormal reading after separation"],"harness"]
]){
 for(const choice of choices)assert.equal(recommendNextStep(record("j1939_network",id,choice),j1939).stepId,target,choice);
 for(const choice of ["Not tested","Unknown result","Pending inspection"]){
  const decision=recommendNextStep(record("j1939_network",id,choice),j1939);
  assert.equal(decision.state,"hold",choice);
  assert.equal(decision.stepId,id,choice);
 }
}


// Branch review must not interpret tentative free text as a confirmed defect.
for(const id of ["addon_review","module_branch_review"]){
 for(const choice of ["Possible fault found; not confirmed","No fault found yet; inspection incomplete","Not completed / result uncertain","Not confirmed / more evidence needed"]){
  const decision=recommendNextStep(record("j1939_network",id,choice),j1939);
  assert.equal(decision.state,"hold",choice);
  assert.equal(decision.stepId,id,choice);
 }
}
assert.equal(recommendNextStep(record("j1939_network","addon_review","Device wiring / installation fault found"),j1939).stepId,"verify");
assert.equal(recommendNextStep(record("j1939_network","addon_review","No fault found in the add-on branch"),j1939).stepId,"module_isolation");

// Confirmed evidence marks only the exact scene boundary, and clears on edits.
{
 const {circuitMeasuredEvidence}=await import("../js/electrical-measurement-evidence.js");
 const evidence={values:{positive:0.8,negative:0.2},limit:{origin:"technician-entered",unit:"V",metric:"positive",upper:0.5,source:"synthetic only",condition:"synthetic condition",confirmed:true}};
 const get=(e,scene="starter-drop",wf="starting_system",id="start_drop")=>circuitMeasuredEvidence(scene,wf,{id},e);
 assert.deepEqual(get(evidence).targets,[{kind:"wire",id:"positive-segment"}]);
 assert.deepEqual(get({...evidence,limit:{...evidence.limit,metric:"negative",upper:0.1}}).targets,[{kind:"wire",id:"return-segment"}]);
 for(const e of [{...evidence,limit:{...evidence.limit,confirmed:false}},{...evidence,limit:{...evidence.limit,origin:"cached"}},{...evidence,limit:{...evidence.limit,unit:"Ω"}},{...evidence,values:{positive:0.3}},{...evidence,values:{positive:"0.8"}}])assert.deepEqual(get({...e,assessment:{relation:"above"}}),{focus:"none",targets:[]});
 assert.equal(get(evidence,"loaded-drop"),null);
 assert.equal(get(evidence,"starter-drop","starting_system","start_battery"),null);
 const source={values:{source:0.8},limit:{...evidence.limit,metric:"source"}};
 assert.deepEqual(get(source,"analog-supply","sensor_circuit","sensor_supply_isolate"),{focus:"none",targets:[]});
 const signal={values:{controller:0.8},limit:{...evidence.limit,metric:"controller"}};
 assert.deepEqual(get(signal,"analog-signal","sensor_circuit","sensor_signal").targets,[{kind:"point",id:"c"}]);
}

// New comparisons point to a test setup or measured endpoints, never a bad
// vehicle component. The existing assessment and observation gate are reused.
{
 const {circuitMeasuredEvidence}=await import("../js/electrical-measurement-evidence.js");
 const e=(metric,unit,confirmed=true,reading=12)=>({values:{[metric]:reading},limit:{metric,unit,origin:"technician-entered",upper:1,source:"synthetic example",condition:"synthetic test",confirmed}});
 const map=(scene,wf,id,metric,unit)=>circuitMeasuredEvidence(scene,wf,{id},e(metric,unit));
 assert.deepEqual(map("can-resistance","j1939_network","resistance","resistance","Ω").targets,[{kind:"component",id:"meter"},{kind:"wire",id:"ohm-positive"},{kind:"wire",id:"ohm-return"}]);
 assert.deepEqual(map("direct-actuator-test","electronic_actuator","actuator_direct","coilResistance","Ω").targets,[{kind:"component",id:"meter"},{kind:"wire",id:"ohm-v"},{kind:"wire",id:"ohm-com"}]);
 assert.deepEqual(map("direct-actuator-test","electronic_actuator","actuator_direct","control","V").targets,[]);
 assert.deepEqual(map("controller-supply","j1939_network","network_supply","control","V").targets,[]);
 assert.deepEqual(map("controller-supply","j1939_network","network_supply","supply","V").targets,[{kind:"point",id:"a"}]);
 assert.deepEqual(map("event-boundary","intermittent","manipulate","output","V").targets,[{kind:"point",id:"b"}]);
 assert.deepEqual(map("event-boundary","power_loss","intermittent_localization","segment","V").targets,[{kind:"point",id:"a"},{kind:"point",id:"b"}]);
 for(const evidence of [e("resistance","Ω",false),e("resistance","V"),e("resistance","Ω",true,0.8),{...e("resistance","Ω"),values:{}}, {...e("resistance","Ω"),limit:{...e("resistance","Ω").limit,source:""}}])
  assert.deepEqual(circuitMeasuredEvidence("can-resistance","j1939_network",{id:"resistance"},evidence).targets,[]);
}

// Two readings receive the same criterion only after the technician
// independently confirms the documented shared feed/conditions and both
// readings. A pair never replaces the observed result.
{
 const {confirmPairedFeed,pairedFeedReview,circuitMeasuredEvidence,electricalMeasurementDirection,renderElectricalReadings}=await import("../js/electrical-measurement-evidence.js");
 const workflow="light_inop",step={id:"protection"};
 const raw=(input,output,metric="input")=>({values:{input,output},limit:{metric,unit:"V",origin:"technician-entered",lower:10,upper:14,source:"Synthetic example only",condition:"Synthetic same reference and loaded condition",confirmed:true}});
 const pair=(input,output,metric="input",wf=workflow,s=step)=>{const e=raw(input,output,metric);return {...e,pairComparison:confirmPairedFeed(wf,s,e,true)};};
 const e=pair(12,2);
 assert.ok(e.pairComparison);
 assert.equal(pairedFeedReview(workflow,step,e).status,"downstream");
 assert.match(pairedFeedReview(workflow,step,e).action,/loaded drop across the selected segment/);
 assert.equal(pairedFeedReview(workflow,step,raw(12,2)),null);
 assert.equal(confirmPairedFeed(workflow,step,raw(12,2),false),null);
 assert.equal(electricalMeasurementDirection(workflow,step,"Power present at input and output",raw(12,2)),null);
 assert.match(electricalMeasurementDirection(workflow,step,"Power present at input and output",e).reason,/Protection output voltage is below/);
 assert.match(electricalMeasurementDirection(workflow,step,"Feed appears correct",e).action,/Reconcile the selected observation/);
 assert.equal(electricalMeasurementDirection(workflow,step,"Power at input; missing at output",e),null);
 assert.match(electricalMeasurementDirection(workflow,step,"",e).reason,/Input within criterion/);
 assert.deepEqual(circuitMeasuredEvidence("protection",workflow,step,e).targets,[{kind:"point",id:"b"}]);
 const both=pair(2,1,"output");
 assert.equal(pairedFeedReview(workflow,step,both).status,"upstream");
 assert.deepEqual(circuitMeasuredEvidence("protection",workflow,step,both).targets,[{kind:"point",id:"a"},{kind:"point",id:"b"}]);
 assert.equal(pairedFeedReview(workflow,step,pair(12,11)).status,"within");
 assert.deepEqual(circuitMeasuredEvidence("protection",workflow,step,pair(12,11)).targets,[]);
 for(const [input,output] of [[2,12],[12,16],[16,2],[16,16]])assert.equal(pairedFeedReview(workflow,step,pair(input,output)).status,"reconcile");
 for(const stale of [
  {...e,values:{input:12,output:3}},
  {...e,values:{input:12,output:"2"}},
  {...e,values:{input:12}},
  {...e,limit:{...e.limit,lower:9}},
  {...e,limit:{...e.limit,source:"Different source"}},
  {...e,limit:{...e.limit,condition:"Different condition"}},
  {...e,limit:{...e.limit,confirmed:false}},
  {...e,limit:{...e.limit,metric:"output"}},
  {...e,limit:{...e.limit,unit:"mV"}},
  {...e,pairComparison:{...e.pairComparison,confirmed:false}}
 ])assert.equal(pairedFeedReview(workflow,step,stale),null);
 for(const [wf,id] of [["general_electrical","protection"],["power_loss","main_disconnect"],["power_loss","main_distribution"],["power_loss","intermittent_localization"],["intermittent","manipulate"],["j1939_network","network_feed"]]){
  const s={id},data=pair(12,2,"input",wf,s);assert.equal(pairedFeedReview(wf,s,data).status,"downstream",wf+":"+id);
  assert.equal(pairedFeedReview(wf,s,e),null,"Cannot transfer a pair to another stage");
  assert.match(renderElectricalReadings(wf,s,{electricalEvidence:data}),/id="ikPairConfirmed" checked/);
 }
 for(const [wf,id] of [["power_loss","ignition_feed"],["sensor_circuit","sensor_supply"],["electronic_actuator","actuator_direct"],["j1939_network","baseline"],["intermittent","verify"]]){
  assert.equal(confirmPairedFeed(wf,{id},raw(12,2),true),null);
  assert.doesNotMatch(renderElectricalReadings(wf,{id}),/ikPairConfirmed/);
 }
 assert.equal(confirmPairedFeed(workflow,step,{...raw(12,2),values:{input:12}},true),null);
 assert.equal(confirmPairedFeed(workflow,step,{...raw(12,2),limit:{...e.limit,confirmed:false}},true),null);
 assert.doesNotMatch(renderElectricalReadings(workflow,step,{electricalEvidence:{...e,values:{input:12,output:3}}}),/id="ikPairConfirmed" checked/);
 const stages=[{id:"protection",title:"Protection",choices:["Power present at input and output","Power at input; missing at output"]},{id:"load",title:"Load"}];
 const result=recommendNextStep({workflowId:workflow,currentStep:0,entries:{protection:{choice:"Power present at input and output",measurements:{electricalEvidence:e}}}},stages);
 assert.equal(result.state,"hold");assert.equal(result.stepId,"protection");
}
