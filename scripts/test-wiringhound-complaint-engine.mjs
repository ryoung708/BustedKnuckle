import assert from "node:assert/strict";
import { classifyComplaint, powerLossSteps, sensorSteps, sensorRecommendation } from "../js/wiringhound-complaint-engine.js";
const total=classifyComplaint("Intermittent complete power loss while driving");
assert.equal(total.id,"power_loss");
assert.equal(powerLossSteps[0].id,"scope");
assert.equal(powerLossSteps.at(-1).id,"verify");
assert.equal(classifyComplaint("Multiple controllers drop offline with J1939 communication loss").id,"j1939_network");
assert.equal(classifyComplaint("Right headlight inoperative").id,"light_inop");
assert.equal(classifyComplaint("Truck will not crank, dash stays on").id,"starting_system");
console.log("WiringHound complaint workflow tests passed.");

assert.equal(classifyComplaint("Fuel pressure sensor circuit short").id,"sensor_circuit");
for(const [index,step] of sensorSteps.entries()){
 assert.equal(sensorRecommendation({currentStep:index,entries:{}},sensorSteps).state,"hold");
 for(const [i,choice] of step.choices.entries()){
  const prerequisites=step.id==="sensor_review"?{sensor_supply:{choice:"Supply and return meet OEM criteria"},sensor_signal:{choice:"Signal and data meet OEM criteria"}}:{};
  const result=sensorRecommendation({currentStep:index,entries:{...prerequisites,[step.id]:{choice}}},sensorSteps);
  const target=step.targets[i];
  assert.equal(result.state,target==="review"?"review":target==="hold"?"hold":"next");
  assert.equal(result.stepId,["hold","review"].includes(target)?step.id:target);
 }
}

import {smartSensorSteps,smartSensorRecommendation} from "../js/wiringhound-complaint-engine.js";
assert.equal(classifyComplaint("NOx sensor circuit fault").id,"smart_sensor");
assert.equal(classifyComplaint("PM sensor clogged tip").id,"general_electrical");
for(const [index,step] of smartSensorSteps.entries()){assert.equal(smartSensorRecommendation({currentStep:index,entries:{}},smartSensorSteps).state,"hold");for(const [i,choice] of step.choices.entries()){const target=step.targets[i];const result=smartSensorRecommendation({currentStep:index,entries:{[step.id]:{choice}}},smartSensorSteps);assert.equal(result.state,["hold","review"].includes(target)?"hold":"next");}}
const ready={smart_identity:{choice:smartSensorSteps[0].choices[0],updatedAt:"2026-12-13T12:00:00Z"},smart_supply_isolate:{choice:"External supply or return defect corrected",updatedAt:"2026-12-13T12:01:00Z"},smart_supply:{choice:smartSensorSteps[1].choices[0],updatedAt:"2026-12-13T12:02:00Z"},smart_communication:{choice:smartSensorSteps[3].choices[2],updatedAt:"2026-12-13T12:03:00Z"},smart_verify:{choice:smartSensorSteps.at(-1).choices[0],updatedAt:"2026-12-13T12:04:00Z"}};
assert.equal(smartSensorRecommendation({currentStep:6,entries:ready}).state,"review");
assert.equal(smartSensorRecommendation({currentStep:6,entries:{...ready,smart_supply:{choice:"Test incomplete"}}}).state,"hold");

assert.equal(classifyComplaint("NOx sensor communication loss").id,"smart_sensor");
assert.equal(classifyComplaint("Multiple controllers offline with NOx sensor communication loss").id,"j1939_network");

import {actuatorSteps,actuatorRecommendation} from "../js/wiringhound-complaint-engine.js";
assert.equal(classifyComplaint("VGT actuator command response abnormal").id,"electronic_actuator");
assert.equal(classifyComplaint("DEF dosing valve circuit open").id,"electronic_actuator");
assert.equal(classifyComplaint("Multiple controllers offline with turbo actuator communication").id,"j1939_network");
assert.equal(classifyComplaint("Low boost").id,"general_electrical");
const ai={actuator_identity:{choice:actuatorSteps[0].choices[0]}},ad={actuator_identity:{choice:actuatorSteps[0].choices[1]}};
const route=(index,choice,entries={})=>actuatorRecommendation({currentStep:index,entries:{...entries,[actuatorSteps[index].id]:{choice,updatedAt:"2026-12-13T12:05:00Z"}}},actuatorSteps);
assert.equal(route(0,actuatorSteps[0].choices[0]).stepId,"actuator_integrated");
assert.equal(route(0,actuatorSteps[0].choices[1]).stepId,"actuator_direct");
assert.equal(route(2,actuatorSteps[2].choices[0],ai).state,"hold");
assert.equal(route(1,actuatorSteps[1].choices[0],ad).state,"hold");
assert.equal(route(3,actuatorSteps[3].choices[0],ai).stepId,"actuator_integrated");
assert.equal(route(3,actuatorSteps[3].choices[0],ad).stepId,"actuator_direct");
assert.equal(route(4,actuatorSteps[4].choices[0],ai).state,"hold");
assert.equal(route(6,actuatorSteps[6].choices[0],ai).state,"hold");
const ar={actuator_identity:{choice:actuatorSteps[0].choices[0],updatedAt:"2026-12-13T12:00:00Z"},actuator_component:{choice:actuatorSteps[5].choices[0],updatedAt:"2026-12-13T12:01:00Z"},actuator_integrated:{choice:actuatorSteps[1].choices[0],updatedAt:"2026-12-13T12:02:00Z"},actuator_response:{choice:actuatorSteps[4].choices[0],updatedAt:"2026-12-13T12:03:00Z"}};
assert.equal(route(6,actuatorSteps[6].choices[0],ar).state,"review");
assert.equal(route(6,actuatorSteps[6].choices[1],ar).stepId,"actuator_identity");

import {invalidateActuatorObservations} from "../js/wiringhound-complaint-engine.js";
const stale={entries:{actuator_integrated:{choice:"Power, return and interface meet applicable criteria",measurements:{actual:"12 V"}},actuator_response:{choice:"Command and applicable actual response meet criteria; original concern resolved"},actuator_verify:{choice:"Repair verified under original conditions",completed:true}}};invalidateActuatorObservations(stale,"actuator_component","Supported defect corrected using current OEM procedure");assert.equal(stale.entries.actuator_integrated.choice,"");assert.equal(stale.entries.actuator_verify.completed,false);assert.equal(stale.entries.actuator_integrated.priorObservations[0].measurements.actual,"12 V");

assert.deepEqual(stale.entries.actuator_integrated.measurements,{});

// Follow the real workspace invalidation sequence: recording a correction,
// repeating the electrical test, repeating functional response, then verifying.
{
 const entry=(choice,n,extra={})=>({choice,updatedAt:"2026-12-13T12:"+String(n).padStart(2,"0")+":00Z",...extra});
 const decide=record=>actuatorRecommendation({...record,currentStep:actuatorSteps.length-1},actuatorSteps);
 const verify=entry(actuatorSteps[6].choices[0],8);
 for(const [arch,boundary,index] of [[0,"actuator_integrated",1],[1,"actuator_direct",2]]){
  for(const [repairId,repairIndex] of [["actuator_external_isolate",3],["actuator_component",5]]){
   const r={entries:{actuator_identity:entry(actuatorSteps[0].choices[arch],0),[boundary]:entry(actuatorSteps[index].choices[1],1)}};
   const save=(id,choice,n)=>{invalidateActuatorObservations(r,id,choice);r.entries[id]={...r.entries[id],...entry(choice,n)};};
   save(repairId,actuatorSteps[repairIndex].choices[0],2);
   save(boundary,actuatorSteps[index].choices[0],3);
   assert.equal(r.entries[repairId].choice,actuatorSteps[repairIndex].choices[0]);
   save("actuator_response",actuatorSteps[4].choices[0],4);
   assert.equal(r.entries[repairId].choice,actuatorSteps[repairIndex].choices[0]);
   // Each scenario owns its verification entry; invalidation mutates entries.
   r.entries.actuator_verify={...verify};
   assert.equal(decide(r).state,"review",boundary+" "+repairId);
   const check=(id,patch)=>decide({entries:{...r.entries,[id]:{...r.entries[id],...patch}}});
   assert.equal(check(repairId,{skipped:true}).state,"hold");
   assert.equal(check(repairId,{updatedAt:"2026-12-13T12:03:30Z"}).stepId,boundary);
   assert.equal(check(boundary,{skipped:true}).stepId,boundary);
   assert.equal(check(boundary,{updatedAt:"2026-12-13T12:05:00Z"}).stepId,"actuator_response");
   assert.equal(check("actuator_response",{skipped:true}).stepId,"actuator_response");
   assert.equal(check("actuator_verify",{updatedAt:"2026-12-13T12:03:30Z"}).state,"hold");
   assert.equal(check("actuator_identity",{updatedAt:"2026-12-13T12:02:30Z"}).state,"hold");
   invalidateActuatorObservations(r,boundary,actuatorSteps[index].choices[1]);
   assert.equal(r.entries[repairId].choice,"");
   assert.equal(r.entries[repairId].priorObservations[0].choice,actuatorSteps[repairIndex].choices[0]);
   assert.equal(r.entries.actuator_verify.choice,"");
   assert.equal(verify.choice,actuatorSteps[6].choices[0],"Independent verification fixture must remain unchanged");
  }
 }
 const {actuator_component,...uncorrected}=ar;
 assert.equal(decide({entries:{...uncorrected,actuator_verify:verify}}).state,"hold");
 const changed={entries:structuredClone({...ar,actuator_verify:verify})};
 invalidateActuatorObservations(changed,"actuator_identity",actuatorSteps[0].choices[1]);
 assert.equal(changed.entries.actuator_component.choice,"");
 assert.equal(changed.entries.actuator_verify.choice,"");
}


{
 const {startingSteps,startingRecommendation}=await import("../js/wiringhound-complaint-engine.js");
 const {electricalMeasurementDirection,evaluateRecordedLimit}=await import("../js/electrical-measurement-evidence.js");
 const evidence=(metric,reading,upper,unit="V")=>{
  const limit={metric,upper:String(upper),unit,source:"Synthetic regression limit; not OEM",condition:"Documented test conditions",confirmed:true,origin:"technician-entered"};
  return {values:{[metric]:reading},limit,assessment:evaluateRecordedLimit({...limit,reading})};
 };
 const selected=(step,measurements)=>({choice:step.choices[0],measurements:{electricalEvidence:measurements}});
 const cases=[
  ["starting_system",startingSteps,startingRecommendation,"start_battery","battery",15,14],
  ["sensor_circuit",sensorSteps,sensorRecommendation,"sensor_supply","return",1,0.2],
  ["sensor_circuit",sensorSteps,sensorRecommendation,"sensor_signal","signal",6,5],
  ["smart_sensor",smartSensorSteps,smartSensorRecommendation,"smart_supply","supply",30,28],
  ["electronic_actuator",actuatorSteps,actuatorRecommendation,"actuator_integrated","return",1,0.2],
  ["electronic_actuator",actuatorSteps,actuatorRecommendation,"actuator_direct","coilResistance",20,10,"Ω"]
 ];
 for(const [workflow,steps,recommend,id,metric,reading,upper,unit] of cases){
  const index=steps.findIndex(s=>s.id===id),step=steps[index],e=evidence(metric,reading,upper,unit);
  const entries=workflow==="electronic_actuator"?{actuator_identity:{choice:actuatorSteps[0].choices[id==="actuator_direct"?1:0]}}:{};
  entries[id]=selected(step,e);
  const record={workflowId:workflow,currentStep:index,entries};
  const result=recommend(record,steps);
  assert.equal(result.state,"hold",id);assert.equal(result.stepId,id);assert.match(result.reason,/selected observation needs reconciliation/);
  for(const changed of [{...e,limit:{...e.limit,confirmed:false}},{...e,limit:{...e.limit,unit:"unrelated"}},{...e,values:{[metric]:upper}}]){
   entries[id]=selected(step,changed);assert.equal(recommend(record,steps).state,"next",id);
  }
  assert.equal(electricalMeasurementDirection(workflow,step,"Unrelated observation",e),null);
 }
 const drop=startingSteps.find(s=>s.id==="start_drop");
 const starterEntries={start_drop:{choice:drop.choices[1],measurements:{electricalEvidence:evidence("positive",0.8,0.2)}},start_verify:{choice:startingSteps.at(-1).choices[0]}};
 assert.equal(startingRecommendation({currentStep:startingSteps.length-1,entries:starterEntries}).stepId,"start_drop");
 const analogEntries={sensor_supply:selected(sensorSteps[1],evidence("return",1,0.2)),sensor_review:{choice:sensorSteps.at(-1).choices[0]}};
 assert.equal(sensorRecommendation({currentStep:sensorSteps.length-1,entries:analogEntries}).stepId,"sensor_supply");
 const smartEntries={...ready,smart_supply:selected(smartSensorSteps[1],evidence("return",1,0.2))};
 assert.equal(smartSensorRecommendation({currentStep:smartSensorSteps.length-1,entries:smartEntries}).stepId,"smart_supply");
 const actuatorEntries={...ar,actuator_integrated:selected(actuatorSteps[1],evidence("return",1,0.2)),actuator_verify:{choice:actuatorSteps.at(-1).choices[0]}};
 assert.equal(actuatorRecommendation({currentStep:actuatorSteps.length-1,entries:actuatorEntries}).stepId,"actuator_integrated");
 // A confirmed zero remains a real measurement, not an empty field.
 const zero=evidence("supply",0,12);zero.limit.lower="10";
 assert.match(electricalMeasurementDirection("smart_sensor",smartSensorSteps[1],smartSensorSteps[1].choices[0],zero).reason,/below/);
}

for(const complaint of ["EMS and ACM offline","ECM and TCM not responding","Multiple modules offline","ACM offline with NOx sensor communication loss"])assert.equal(classifyComplaint(complaint).id,"j1939_network",complaint);
assert.equal(classifyComplaint("No crank; EMS and ACM offline").id,"starting_system");
assert.equal(classifyComplaint("NOx sensor communication loss").id,"smart_sensor");

{
 const {startingSteps,startingRecommendation}=await import("../js/wiringhound-complaint-engine.js");
 const {evaluateRecordedLimit}=await import("../js/electrical-measurement-evidence.js");
 const decide=(id,choice,more={},entry={})=>startingRecommendation({workflowId:"starting_system",currentStep:startingSteps.findIndex(s=>s.id===id),entries:{...more,[id]:{choice,...entry}}},startingSteps);
 for(const [id,choice,expected] of [
  ["start_request","Start request absent",/request-source state/i],
  ["start_request","Start request present; enable denied",/inhibit reason/i],
  ["start_request","Required controller offline / scan communication unavailable",/J1939 \/ network workflow/i],
  ["start_request","Unable to establish",/unavailable scan data/i],
  ["start_control","Control signal absent",/relay command and its output/i],
  ["start_control","Unable to test",/control architecture/i],
  ["start_drop","No load or uncertain result",/without current/i]
 ]){
  const result=decide(id,choice);
  assert.equal(result.state,"hold",choice);
  assert.equal(result.stepId,id,choice);
  assert.match(result.action,expected);
 }
 for(const [id,choice,target] of [
  ["start_symptom","No starter engagement","start_request"],
  ["start_request","Start request and enable present","start_battery"],
  ["start_battery","No starter load occurred","start_control"],
  ["start_control","Control signal present","start_drop"],
  ["start_drop","Both paths within limits under load","start_motor"],
  ["start_request","Request or enable defect confirmed and repaired; starting restored","start_verify"],
  ["start_control","Control circuit defect confirmed and repaired; starting restored","start_verify"]
 ]){
  const result=decide(id,choice);
  assert.equal(result.stepId,target,choice);
  assert.equal(result.state,"next",choice);
 }
 assert.equal(decide("start_request","Start request and enable present",{}, {skipped:true}).state,"hold");
 const limit={metric:"control",lower:"10",upper:"14",unit:"V",source:"Synthetic test range, not OEM",condition:"Documented attempt",confirmed:true,origin:"technician-entered"};
 const evidence={values:{control:0},limit,assessment:evaluateRecordedLimit({...limit,reading:0})};
 const control={choice:"Control signal present",measurements:{electricalEvidence:evidence}};
 const contradictory=decide("start_control",control.choice,{},control);
 assert.equal(contradictory.state,"hold");
 assert.match(contradictory.reason,/reconciliation/i);
 assert.equal(decide("start_verify","Original symptom resolved",{start_control:control}).stepId,"start_control");
 assert.equal(decide("start_control",control.choice,{}, {...control,measurements:{electricalEvidence:{...evidence,limit:{...limit,confirmed:false}}}}).state,"next");
 const normal={...evidence,values:{control:12},assessment:evaluateRecordedLimit({...limit,reading:12})};
 assert.equal(decide("start_control",control.choice,{}, {measurements:{electricalEvidence:normal}}).stepId,"start_drop");
}

assert.equal(classifyComplaint("Intermittent harness connection").id,"intermittent");
assert.equal(classifyComplaint("Random wiring fault").id,"intermittent");
assert.equal(classifyComplaint("Intermittent complete power loss").id,"power_loss");
assert.equal(classifyComplaint("Intermittent headlight circuit").id,"light_inop");
assert.equal(classifyComplaint("Intermittent sensor circuit").id,"sensor_circuit");

{
 const stage=id=>sensorSteps.findIndex(s=>s.id===id);
 const entry=(choice,minute=0)=>({choice,updatedAt:"2026-12-12T12:"+String(minute).padStart(2,"0")+":00Z"});
 const decide=(id,choice,prior={},extra={})=>sensorRecommendation({currentStep:stage(id),entries:{...prior,[id]:{...entry(choice,9),...extra}}},sensorSteps);
 for(const [id,choice,target,action] of [
  ["sensor_supply","Supply abnormal; return meets criteria","sensor_supply_isolate",/documented source output/i],
  ["sensor_supply","Return abnormal; supply source not yet established","sensor_supply_isolate",/shifted return/i],
  ["sensor_supply","Multiple affected sensors; documented shared reference or return abnormal","sensor_supply_isolate",/only the documented common reference or return/i],
  ["sensor_signal","Sensor-end signal abnormal with supply and return verified","sensor_signal_isolate",/physical input/i],
  ["sensor_signal","Sensor-end signal meets criteria; controller-end signal differs","sensor_signal_isolate",/signal wire, terminals and connectors/i],
  ["sensor_signal","Both signal points meet criteria; scan value disagrees","sensor_signal_isolate",/parameter identity, units, scaling/i]
 ]){
  const d=decide(id,choice);
  assert.equal(d.state,"next");assert.equal(d.stepId,target);assert.match(d.action,action);
  assert.match(decide(target,"",{[id]:entry(choice,1)}).action,action);
 }
 const recover=decide("sensor_supply_isolate","Reference recovers after approved branch isolation; cause not confirmed");
 assert.equal(recover.state,"hold");assert.match(recover.action,/alone does not identify the failed part/i);
 assert.match(decide("sensor_supply_isolate","Source meets criteria; affected branch remains abnormal").action,/documented boundaries/i);
 assert.match(decide("sensor_supply_isolate","Source abnormal with authorized branches isolated").action,/source controller feeds, returns/i);
 const ready={sensor_supply:entry("Supply and return meet OEM criteria",2),sensor_signal:entry("Signal and data meet OEM criteria",4)};
 const verify="Repair verified under original conditions";
 assert.equal(decide("sensor_review",verify,ready).state,"review");
 assert.equal(decide("sensor_review",verify).stepId,"sensor_supply");
 assert.equal(decide("sensor_review",verify,{sensor_supply:ready.sensor_supply}).stepId,"sensor_signal");
 assert.equal(decide("sensor_review",verify,{...ready,sensor_supply_isolate:entry("Defect corrected",3)}).stepId,"sensor_supply");
 assert.equal(decide("sensor_review",verify,{...ready,sensor_supply:entry(ready.sensor_supply.choice,5)}).stepId,"sensor_signal");
 assert.equal(decide("sensor_review",verify,{...ready,sensor_signal_isolate:entry("Defect corrected",5)}).stepId,"sensor_signal");
 assert.equal(decide("sensor_review",verify,{...ready,sensor_signal:{...ready.sensor_signal,skipped:true}}).stepId,"sensor_signal");
 assert.equal(decide("sensor_supply","Supply and return meet OEM criteria",{}, {skipped:true}).state,"hold");
 const independent={...ready,sensor_supply:entry("Multiple affected sensors; documented shared reference or return abnormal",2)};
 assert.equal(decide("sensor_review",verify,independent).state,"hold");
}

{
 const {electricalMeasurementDirection,electricalReadingFields}=await import("../js/electrical-measurement-evidence.js");
 const evidence=metric=>({values:{[metric]:0},limit:{metric,unit:"V",lower:1,upper:2,confirmed:true,source:"Synthetic test only; not OEM",condition:"Documented test points and conditions",origin:"technician-entered"}});
 for(const [id,choice,metric] of [
  ["sensor_supply","Supply abnormal; return meets criteria","return"],
  ["sensor_supply_isolate","Source meets criteria; affected branch remains abnormal","source"],
  ["sensor_signal","Sensor-end signal meets criteria; controller-end signal differs","signal"],
  ["sensor_signal","Both signal points meet criteria; scan value disagrees","controller"]
 ]){
  const step=sensorSteps.find(s=>s.id===id);
  assert.ok(electricalReadingFields("sensor_circuit",step).some(f=>f.id===metric));
  const measurement=evidence(metric);
  assert.ok(electricalMeasurementDirection("sensor_circuit",step,choice,measurement));
  assert.equal(electricalMeasurementDirection("sensor_circuit",step,choice,{...measurement,limit:{...measurement.limit,confirmed:false}}),null);
  assert.equal(sensorRecommendation({currentStep:sensorSteps.indexOf(step),entries:{[id]:{choice,measurements:{electricalEvidence:measurement}}}}).state,"hold");
 }
}

// Intake boundary regressions: an unavailable controller is not a starter failure;
// explicit no-crank still owns the starting path and its controller-availability checks.
for(const [complaint,expected] of [
 ["Normal crank but no start; EMS and ACM offline","j1939_network"],
 ["Cranks normally but will not start; no communication with ECM","j1939_network"],
 ["Hard to start; unable to communicate with the ACM","j1939_network"],
 ["Engine does not crank; EMS and ACM offline","starting_system"],
 ["Starter does not engage; no communication with ECM","starting_system"],
 ["No crank; EMS and ACM offline","starting_system"],
 ["Normal crank but no start","starting_system"],
 ["Check engine light is on","general_electrical"],
 ["Slight vibration in electrical harness","intermittent"],
 ["Intermittent harness fault; ABS warning lamp illuminated","intermittent"],
 ["Check engine light and right headlight inoperative","light_inop"],
 ["Left tail lamp inoperative","light_inop"],
 ["Lamp inop","light_inop"],
 ["Right headlight inoperative","light_inop"]
])assert.equal(classifyComplaint(complaint).id,expected,complaint);

// Starting-system review requires a dated correction followed by verification;
// an isolated success selection cannot create a verified repair.
{
 const {startingSteps,startingRecommendation}=await import("../js/wiringhound-complaint-engine.js");
 const entry=(choice,n,extra={})=>({choice,updatedAt:"2026-12-13T12:"+String(n).padStart(2,"0")+":00Z",...extra});
 const decide=entries=>startingRecommendation({workflowId:"starting_system",currentStep:startingSteps.length-1,entries},startingSteps);
 const verified=entry("Original symptom resolved",10);
 assert.equal(decide({start_verify:verified}).state,"hold");
 for(const [id,choice] of [["start_request","Request or enable defect confirmed and repaired; starting restored"],["start_battery_isolate","Battery defect confirmed and repaired"],["start_control","Control circuit defect confirmed and repaired; starting restored"],["start_drop","Excessive drop isolated and repaired"],["start_motor","Defect confirmed and repaired"]]){
  assert.equal(decide({[id]:entry(choice,5),start_verify:verified}).state,"review",id);
  for(const correction of [entry(choice,11),entry(choice,5,{skipped:true}),{choice}])assert.equal(decide({[id]:correction,start_verify:verified}).state,"hold",id);
  assert.equal(decide({[id]:entry(choice,5),start_verify:{choice:verified.choice}}).state,"hold",id);
 }
 const correction=entry("Control circuit defect confirmed and repaired; starting restored",5);
 assert.equal(decide({start_control:correction,start_request:entry("Required controller offline / scan communication unavailable",7),start_verify:verified}).stepId,"start_request");
 assert.equal(decide({start_control:correction,start_request:entry("Required controller offline / scan communication unavailable",2),start_verify:verified}).state,"review");
 assert.equal(decide({start_control:correction,start_verify:entry("Symptom remains",10)}).stepId,"start_symptom");
 assert.equal(decide({start_motor:entry("Cause not confirmed",5),start_verify:verified}).state,"hold");
}

// Smart-sensor verification: no stale, skipped or uncorrected evidence may authorize review.
{
 const decide=entries=>smartSensorRecommendation({currentStep:smartSensorSteps.length-1,entries},smartSensorSteps);
 const {smart_supply_isolate,...uncorrected}=ready;
 assert.equal(decide(uncorrected).state,"hold");
 for(const [id,choice] of [["smart_supply_isolate","External supply or return defect corrected"],["smart_link_isolate","External interface defect corrected"],["smart_internal","Supported defect corrected using current OEM procedure"]]){
  const entries={...uncorrected,[id]:{choice,updatedAt:"2026-12-13T12:01:00Z"}};
  assert.equal(decide(entries).state,"review",id);
  assert.equal(decide({...entries,[id]:{...entries[id],skipped:true}}).state,"hold",id);
  assert.equal(decide({...entries,[id]:{...entries[id],updatedAt:"2026-12-13T12:02:30Z"}}).stepId,"smart_supply",id);
 }
 for(const id of ["smart_identity","smart_supply","smart_communication","smart_verify"])assert.equal(decide({...ready,[id]:{...ready[id],skipped:true}}).state,"hold",id);
 assert.equal(decide({...ready,smart_identity:{...ready.smart_identity,updatedAt:"2026-12-13T12:02:30Z"}}).state,"hold");
 assert.equal(decide({...ready,smart_supply:{...ready.smart_supply,updatedAt:"2026-12-13T12:03:30Z"}}).stepId,"smart_communication");
 assert.equal(decide({...ready,smart_verify:{...ready.smart_verify,updatedAt:"2026-12-13T12:02:30Z"}}).state,"hold");
 assert.equal(decide({...ready,smart_link_isolate:{choice:"Cause not isolated",updatedAt:"2026-12-13T12:03:30Z"}}).stepId,"smart_link_isolate");
}

for(const complaint of ["VECU missing from product data","TCM missing from controller scan","Vehicle electronic unit missing from the product"])assert.equal(classifyComplaint(complaint).id,"j1939_network",complaint);
assert.equal(classifyComplaint("VECU is not missing from product data").id,"general_electrical");

for(const complaint of ["J1587 dropout","J1708 unavailable","J2284 issue","ISO 14229 diagnostic communication","DL2 not responding","DL4 communication fault","CAN network fault","Network communication fault"])assert.equal(classifyComplaint(complaint).id,"j1939_network",complaint);
assert.equal(classifyComplaint("NOx sensor communication fault on J1939").id,"smart_sensor");
assert.equal(classifyComplaint("No crank; J1587 communication fault").id,"starting_system");
