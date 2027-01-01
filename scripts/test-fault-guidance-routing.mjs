import assert from "node:assert/strict";
import { classifyFaultGuidanceSystem, getP016F00Guidance, getDefPressureGuidance, getCircuitFaultGuidance } from "../js/fault-guidance-routing.js";
import { analyzeDiagnosticCase } from "../js/diagnostic-brain.js";

const lowPressure = classifyFaultGuidanceSystem({code:"P008A00",description:"Low Pressure Fuel System Pressure - Too Low, No additional information",controller:"EMS"},"Mack");
assert.equal(lowPressure.system,"fuel_supply");
assert.match(lowPressure.description,/Low Pressure Fuel System Pressure/i);
assert.equal(lowPressure.confidence,"case-derived-unverified");

const railPressure = classifyFaultGuidanceSystem({code:"P008700",controller:"EMS"},"Mack");
assert.equal(railPressure.system,"fuel_supply");

const electrical = classifyFaultGuidanceSystem({code:"P0000-00",description:"Engine coolant temperature sensor circuit open",controller:"EMS"},"Mack");
assert.equal(electrical.system,"cooling","Coolant sensor belongs to cooling; the failure mode is electrical");
assert.equal(electrical.failureMode,"electrical");

const genericP0 = classifyFaultGuidanceSystem({code:"P0000-00",controller:"ECM"},"Mack");
assert.equal(genericP0.system,"general","Unknown P-codes must not default to electrical");

const descriptionOverride = classifyFaultGuidanceSystem({
  code:"P0000-00",description:"Low Pressure Fuel System Pressure - Too Low"
},"Mack");
assert.equal(descriptionOverride.system,"fuel_supply");


const p016f = getP016F00Guidance({code:"P016F-00"}, {
  vehicle:{make:"Mack",model:"Anthem",year:"2020",engine:"MP8",emissions:"US17+OBD16"},
  entries:{codes:{faultCodes:[{code:"P0087-00"},{code:"P016F-00"},{code:"P228F-00"}]}}
});
assert.ok(p016f);
assert.equal(p016f.caseFlags.k010Candidate,true,"Mack Anthem should resolve to the listed AN model family");
assert.match(p016f.sourceReference,/K01029637/);
assert.match(p016f.sourceUrl,/10153480/);
assert.equal(p016f.steps[1].id,"p016f_cbr_filter");
assert.match(p016f.steps[1].instruction,/secondary fuel filter/i);
assert.equal(getP016F00Guidance({code:"P016F-00"},{vehicle:{make:"Volvo"}}).commonRailMake,"volvo");
const pBase={workflowId:"fault_guidance_p016f",vehicle:{make:"Mack",model:"Anthem",year:"2020",engine:"MP8",emissions:"US17+OBD16"}};
const precursor=analyzeDiagnosticCase({...pBase,entries:{codes:{faultCodes:[{code:"P016F-00",status:"active"},{code:"P009B-13",status:"active"}]},p016f_confirm:{choice:"P009B-13 is also active; diagnose EPRV circuit first"}}},p016f.steps);
assert.equal(precursor.recommendation.state,"next");
assert.equal(precursor.recommendation.stepId,"p016f_eprv_scope");
assert.match(precursor.recommendation.action,/do not apply K94743326 pinouts/i);
assert.match(precursor.recommendation.action,/85156544/);
assert.match(precursor.recommendation.action,/85156014/);
assert.match(precursor.recommendation.action,/Confirm exact build date/);
const p016fTriggerCodes=[{code:"P0087-00",status:"active"},{code:"P016F-00",status:"active"},{code:"P228F-00",status:"active"}];
const unknownRelatedStatuses=analyzeDiagnosticCase({...pBase,entries:{
 codes:{faultCodes:[{code:"P0087-00",status:"unknown"},{code:"P016F-00",status:"active"},{code:"P228F-00",status:"unknown"}]},
 p016f_confirm:{choice:"P0087-00, P016F-00 and P228F-00 all present; K01029637 applicability confirmed"}
}},p016f.steps);
assert.equal(unknownRelatedStatuses.recommendation.stepId,"p016f_cbr_filter","Unknown supporting-code statuses must not block the explicitly confirmed CBR combination");
const unknownP009b=analyzeDiagnosticCase({...pBase,entries:{
 codes:{faultCodes:[{code:"P016F-00",status:"active"},{code:"P009B-13",status:"unknown"}]},
 p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"}
}},p016f.steps);
assert.equal(unknownP009b.recommendation.stepId,"p016f_low_side","Unknown P009B status must not block primary P016F diagnosis");
const combo=analyzeDiagnosticCase({...pBase,entries:{codes:{faultCodes:p016fTriggerCodes},p016f_confirm:{choice:"P0087-00, P016F-00 and P228F-00 all present; K01029637 applicability confirmed"}}},p016f.steps);
assert.equal(combo.recommendation.stepId,"p016f_cbr_filter");
const filterPass=analyzeDiagnosticCase({...pBase,entries:{
 codes:{faultCodes:p016fTriggerCodes},
 p016f_confirm:{choice:"P0087-00, P016F-00 and P228F-00 all present; K01029637 applicability confirmed"},
 p016f_cbr_filter:{choice:"Both CBR inspection areas checked; no defect found"}
}},p016f.steps);
assert.equal(filterPass.recommendation.stepId,"p016f_low_side");
const lowPass=analyzeDiagnosticCase({...pBase,entries:{
 p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"},
 p016f_low_side:{choice:"Low-side pressure meets OEM specification under the fault conditions"}
}},p016f.steps);
assert.equal(lowPass.recommendation.stepId,"p016f_high_side");
console.log("FAULT GUIDANCE ROUTING AND MACK P016F CBR TESTS PASSED");


assert.ok(p016f.relatedSources.some(x=>x.url.includes("MC-10195320")));
assert.ok(p016f.relatedSources.some(x=>x.url.includes("MC-10243451")));

for(const code of ["P20E8","P20E8-00","P20E800"]){const fault={code,description:"Reductant Pressure Too Low - Mechanical Component Malfunction"};assert.equal(classifyFaultGuidanceSystem(fault,"Mack").system,"aftertreatment");const plan=getDefPressureGuidance(fault,"Mack");assert.ok(plan);assert.doesNotMatch(JSON.stringify(plan),/fuel filter|rail pressure|fuel supply/i);const base={workflowId:"fault_guidance_def",vehicle:{make:"Mack"}};for(const [id,choice,target] of [["def_pressure_confirm","Definition and applicable test confirmed","def_pressure_test"],["def_pressure_test","Pressure builds slowly or fails to build","def_pressure_isolate"],["def_pressure_isolate","Defect confirmed and corrected","def_pressure_test"]])assert.equal(analyzeDiagnosticCase({...base,entries:{[id]:{choice}}},plan.steps).recommendation.stepId,target);}
for(const description of ["Engine oil pressure too low","Coolant pressure too low","Transmission pressure too low","Boost pressure too low","Brake pressure too low"])assert.notEqual(classifyFaultGuidanceSystem({code:"P0000",description},"Mack").system,"fuel_supply");
assert.equal(classifyFaultGuidanceSystem({code:"P20E8-00",description:"Fuel pressure too low"},"Mack").conflict,true);
assert.equal(classifyFaultGuidanceSystem({code:"P20FF-00"},"Mack").system,"general");

for(const code of ["SPN 638 FMI 9","SPN639 FMI 9","SPN 639 FMI 9","U0100","U0100-00"])assert.equal(classifyFaultGuidanceSystem({code},"Mack").system,"network",code);

for(const [description,system] of [["Engine oil pressure too low","lubrication"],["Coolant pressure too low","cooling"],["Transmission pressure too low","drivetrain"],["Brake pressure too low","braking"]])assert.equal(classifyFaultGuidanceSystem({code:"P0000",description},"Mack").system,system);
assert.equal(classifyFaultGuidanceSystem({code:"P0000",description:"Fuel rail pressure too low"},"Mack").fuelArchitecture,"rail");
assert.equal(classifyFaultGuidanceSystem({code:"P0000",description:"Low Pressure Fuel System Pressure - Too Low"},"Mack").fuelArchitecture,"low_side");
assert.equal(classifyFaultGuidanceSystem({code:"P0000",description:"DEF pump circuit open"},"Mack").failureMode,"electrical");
const genericSteps=[
{id:"fault_confirm",choices:["Active and repeatable","Inactive / historic only","Definition or applicability uncertain"]},
{id:"fault_test",choices:["Abnormal result / discrepancy found","Test result within specification","Test not completed / information unavailable"]},
{id:"fault_isolate",choices:["Fault isolated with repeatable evidence","Defect confirmed and corrected","No defect isolated yet"]},
{id:"fault_verify",choices:["Cause and repair verified","Fault not currently present"],terminal:true}
].map(x=>({...x,title:x.id}));
for(const [id,choice,state,target] of [
["fault_confirm","Active and repeatable","next","fault_test"],
["fault_confirm","Inactive / historic only","hold","fault_confirm"],
["fault_confirm","Definition or applicability uncertain","hold","fault_confirm"],
["fault_test","Abnormal result / discrepancy found","next","fault_isolate"],
["fault_test","Test result within specification","hold","fault_test"],
["fault_test","Test not completed / information unavailable","hold","fault_test"],
["fault_isolate","Fault isolated with repeatable evidence","hold","fault_isolate"],
["fault_isolate","No defect isolated yet","hold","fault_isolate"],
["fault_isolate","Defect confirmed and corrected","next","fault_verify"],
["fault_verify","Cause and repair verified","hold","fault_verify"],
["fault_verify","Fault not currently present","hold","fault_verify"]]){
 const d=analyzeDiagnosticCase({workflowId:"fault_guidance_test",entries:{[id]:{choice}}},genericSteps).recommendation;
 assert.equal(d.state,state,choice);assert.equal(d.stepId,target,choice);
}
assert.equal(analyzeDiagnosticCase({workflowId:"fault_guidance_test",entries:{fault_isolate:{choice:"Defect confirmed and corrected",recordedAt:"2026-01-01T00:00:00Z"},fault_verify:{choice:"Cause and repair verified",recordedAt:"2026-01-01T00:01:00Z"}}},genericSteps).recommendation.state,"review");

for(const [description,system] of [["Transmission oil pressure","drivetrain"],["Brake application pressure","braking"],["Engine fuel-filter differential pressure","fuel_supply"],["Engine oil-filter differential pressure","lubrication"],["Invalid data received from ABS control module","network"],["Volvo Compression Brake control oil temperature too low","general"],["Wheel speed axle 1 right — abnormal update rate","wheel_speed"],["Key-switch battery potential","electrical"]])assert.equal(classifyFaultGuidanceSystem({code:"P0000",description},"Mack").system,system,description);

assert.equal(classifyFaultGuidanceSystem({code:"P0299"},"Mack").system,"air_boost");
assert.equal(classifyFaultGuidanceSystem({code:"P004607"},"Mack").system,"air_boost");

const doser=getCircuitFaultGuidance({code:"P204713"},"Mack");
assert.equal(doser.subsystem,"def_doser_circuit");
assert.equal(getCircuitFaultGuidance({code:"P2047-13"},"Mack").subsystem,"def_doser_circuit");
assert.ok(doser.relatedSources.some(x=>x.url.includes("MC-10200965")));
assert.doesNotMatch(doser.steps[1].instruction,/force regeneration/i);
assert.equal(getDefPressureGuidance({code:"P0000",description:"Reductant pressure sensor circuit open"},"Mack"),null);
assert.equal(getCircuitFaultGuidance({code:"P0000",description:"Reductant pressure sensor circuit open"},"Mack").subsystem,"component_circuit");
assert.equal(getCircuitFaultGuidance({code:"P20E8-00",description:"Reductant Pressure Too Low"},"Mack"),null);
const transitions=[
["circuit_confirm","Applicable circuit confirmed; no related sensor / communication pattern","next","circuit_inspect"],
["circuit_confirm","Applicable circuit confirmed; related DEF sensor / communication pattern present","next","circuit_related"],
["circuit_related","Related circuit tested; no defect found","next","circuit_inspect"],
["circuit_related","Related circuit defect corrected","next","circuit_retest"],
["circuit_inspect","Connector or harness defect identified","next","circuit_isolate"],
["circuit_inspect","No visible defect; continue circuit test","next","circuit_test"],
["circuit_test","Harness or connector fails applicable test","next","circuit_isolate"],
["circuit_test","Component fails applicable isolated test","next","circuit_isolate"],
["circuit_test","Supply or control output fails applicable test","next","circuit_isolate"],
["circuit_test","All applicable circuit tests pass","hold","circuit_test"],
["circuit_isolate","Defect confirmed and corrected","next","circuit_retest"],
["circuit_retest","Original failure remains","next","circuit_inspect"],
["circuit_retest","Original failed test now meets OEM criteria","hold","circuit_retest"],
["circuit_verify","Cause and repair verified","hold","circuit_verify"],
["circuit_verify","Fault remains or returns","next","circuit_inspect"]];
const genericDoser=getCircuitFaultGuidance({code:"P204713",description:"Reductant injection valve control circuit open"},"Volvo");
for(const [id,choice,state,stepId] of transitions){const rec=analyzeDiagnosticCase({workflowId:"fault_guidance_doser",entries:{[id]:{choice}}},genericDoser.steps).recommendation;assert.equal(rec.state,state,choice);assert.equal(rec.stepId,stepId,choice);}
const completedCircuit={circuit_isolate:{choice:"Defect confirmed and corrected",recordedAt:"2026-01-01T00:00:00Z"},circuit_retest:{choice:"Original failed test now meets OEM criteria",recordedAt:"2026-01-01T00:01:00Z"}};
assert.equal(analyzeDiagnosticCase({entries:completedCircuit},genericDoser.steps).recommendation.stepId,"circuit_verify");
assert.equal(analyzeDiagnosticCase({entries:{...completedCircuit,circuit_verify:{choice:"Cause and repair verified",recordedAt:"2026-01-01T00:02:00Z"}}},genericDoser.steps).recommendation.state,"review");
assert.equal(analyzeDiagnosticCase({entries:completedCircuit},doser.steps).recommendation.state,"hold");
{
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const vehicle={make:"Mack",year:"2019",emissions:"US17",engine:"MP8"};
 const run=entries=>analyzeDiagnosticCase({workflowId:"fault_guidance_doser",vehicle,entries},doser.steps).recommendation;
 const e=(choice,second,values)=>({choice,recordedAt:new Date(Date.UTC(2026,11,18,0,0,second)).toISOString(),...(values?{measurements:{mackTestEvidence:{values,condition:"Synthetic condition",specification:"Synthetic applicable procedure"}}}:{})});
 const direct={circuit_confirm:e("Applicable circuit confirmed; no related sensor / communication pattern",1)};
 const pending={...direct,circuit_inspect:e("No visible defect; continue circuit test",2)};
 const repair={"Confirmed defect / location":"Synthetic harness defect","Actual correction performed":"Synthetic harness correction"};
 const measurements={"Authorized circuit measurement":"Synthetic failed reading","Documented circuit test points / applicable limit":"Synthetic test location and criteria"};
 const retest={"Original failed measurement":"Synthetic failed result","Repeat measurement":"Synthetic passing result"};
 const verify={"Applicable dosing operation / verification result":"Synthetic observed result","Fresh scan / original fault status":"Synthetic fresh scan"};
 assert.match(doser.sourceUrl,/MC-10173153/);
 assert.equal(doser.routingVersion,6);
 assert.equal(genericDoser.steps[0].defDoserFocus,undefined);
 assert.equal(run(direct).stepId,"circuit_inspect");
 assert.equal(run(pending).stepId,"circuit_test");
 assert.equal(run({...direct,circuit_inspect:e("Connector or harness defect identified",2)}).state,"hold");
 assert.equal(run({...direct,circuit_inspect:e("Connector or harness defect identified",2,{"Connector / harness finding and location":"Observed physical damage"})}).stepId,"circuit_isolate");
 for(const choice of ["Component fails applicable isolated test","Harness or connector fails applicable test","Supply or control output fails applicable test"]){
  assert.equal(run({...pending,circuit_test:e(choice,3)}).state,"hold");
  const failed={...pending,circuit_test:e(choice,3,measurements)};
  assert.equal(run(failed).stepId,"circuit_isolate");
  assert.equal(run({...failed,circuit_isolate:e("Defect confirmed and corrected",4)}).state,"hold");
  const isDriver=choice.startsWith("Supply");
  if(isDriver)assert.equal(run({...failed,circuit_isolate:e("Defect confirmed and corrected",4,repair)}).state,"hold");
  const fixed={...failed,circuit_isolate:e("Defect confirmed and corrected",4,{...repair,...(isDriver?{"Controller enable / feed / return and circuit integrity result":"Synthetic confirmed prerequisites"}:{})})};
  assert.equal(run(fixed).stepId,"circuit_retest");
  assert.equal(run({...fixed,circuit_retest:e("Original failed test now meets OEM criteria",5)}).state,"hold");
  const repeated={...fixed,circuit_retest:e("Original failed test now meets OEM criteria",5,retest)};
  assert.equal(run(repeated).stepId,"circuit_verify");
  assert.equal(run({...repeated,circuit_verify:e("Cause and repair verified",6)}).state,"hold");
  assert.equal(run({...repeated,circuit_verify:e("Cause and repair verified",6,verify)}).state,"review");
  assert.equal(run({...repeated,circuit_test:e(choice,7,measurements),circuit_verify:e("Cause and repair verified",8,verify)}).state,"hold");
 }
 const related={circuit_confirm:e("Applicable circuit confirmed; related DEF sensor / communication pattern present",1)};
 assert.equal(run(related).stepId,"circuit_related");
 assert.equal(run({...related,circuit_related:e("Related circuit tested; no defect found",2)}).state,"hold");
 const observation={"Related DEF sensor / communication test result":"Synthetic related-circuit test"};
 assert.equal(run({...related,circuit_related:e("Related circuit tested; no defect found",2,observation)}).stepId,"circuit_inspect");
 assert.equal(run({...related,circuit_related:e("Related circuit defect corrected",2,observation)}).state,"hold");
 const repaired={...related,circuit_related:e("Related circuit defect corrected",2,{...observation,...repair})};
 assert.equal(run(repaired).stepId,"circuit_retest");
 const repeatedRelated={...repaired,circuit_retest:e("Original failed test now meets OEM criteria",3,retest),circuit_verify:e("Cause and repair verified",4,verify)};
 assert.equal(run(repeatedRelated).state,"review");
 assert.equal(run({...repeatedRelated,circuit_related:{...repaired.circuit_related,skipped:true}}).state,"hold");
 for(const step of doser.steps)if(step.doserEvidence.length)assert.ok(step.doserEvidence.every(label=>mackMeasurementFields({code:"P204713"},vehicle,step).includes(label)));
}


for(const code of ["P2037","P2038","P2039","P2040","P2041"])assert.equal(getDefPressureGuidance({code},""),null,code+" is not a DEF liquid pressure fault");
for(const code of ["P2037","P2039","P2040","P2041","P2042","P2059","P2062","P0090","P0200"])assert.ok(getCircuitFaultGuidance({code},""),code+" should select an architecture-gated circuit path");
for(const code of ["P2047","P2048","P2049","P2050","P2051","P2052"]){const plan=getCircuitFaultGuidance({code},"");assert.equal(plan.subsystem,"def_doser_circuit",code);assert.doesNotMatch(plan.title,/open circuit/i);assert.equal(plan.relatedSources.length,0);}
assert.equal(classifyFaultGuidanceSystem({code:"P2038"},"").failureMode,"plausibility");
assert.equal(getCircuitFaultGuidance({code:"P2038"},""),null);

for(const [code,subsystem,pattern] of [["P245213","dpf_pressure_sensor_circuit",/pressure\/voltage relationship/],["P242A15","egt_sensor_circuit",/resistance at a known temperature/],["P220013","inlet_nox_sensor",/smart-sensor/],["P220513","inlet_nox_sensor",/smart-sensor/]]){
 const plan=getCircuitFaultGuidance({code},"Mack");assert.equal(plan.subsystem,subsystem,code);assert.equal(plan.routingVersion,subsystem==="inlet_nox_sensor"||subsystem==="dpf_pressure_sensor_circuit"||subsystem==="egt_sensor_circuit"?6:5);assert.match(plan.steps.find(s=>s.id==="circuit_test").instruction,pattern);assert.equal(plan.steps.find(s=>s.id==="circuit_test").visualType,subsystem);
 const generic=getCircuitFaultGuidance({code,description:code.startsWith("P22")?"NOx sensor circuit open":"Sensor circuit open"},"Other");assert.notEqual(generic?.subsystem,subsystem);
 const brain=choice=>analyzeDiagnosticCase({entries:{circuit_confirm:{choice}}},plan.steps).recommendation;
 assert.equal(brain("Fault inactive or intermittent; capture conditions").state,"hold");
 assert.equal(brain("Applicable circuit and procedure confirmed").stepId,"circuit_inspect");
 const direct=brain("Current OEM internal-failure direction confirmed; active or confirmed fault documented");
 assert.equal(direct.stepId,"circuit_confirm");assert.equal(direct.state,"hold");
 if(subsystem==="inlet_nox_sensor"){assert.match(plan.sourceUrl,/MC-10238787/);assert.match(plan.steps.find(s=>s.id==="circuit_test").instruction,/Do not ohm-test/);}
}

import {getMackFunctionalFaultGuidance} from "../js/mack-functional-fault-guidance.js";
import {renderTestVisual} from "../js/guided-test-library.js";
const functionalCases=[
 ["P203F00","def_level","level",/actual DEF level/i],
 ["P1145-00","def_level","level",/actual DEF level/i],
 ["P056200","ecu_supply","ecu",/battery posts/i],
 ["P1179-00","pto_start_inhibit","pto",/PTO request/i]
];
for(const [code,subsystem,prefix,focus] of functionalCases){
 const plan=getMackFunctionalFaultGuidance({code},"Mack");assert.ok(plan,code);
 assert.equal(plan.subsystem,subsystem);assert.match(plan.steps[1].title,focus);
 assert.equal(getMackFunctionalFaultGuidance({code},"Other"),null);
 for(const step of plan.steps){
  assert.ok(renderTestVisual(step).includes('role="img"'),step.id+" visual");
  for(const choice of step.choices){
   const d=analyzeDiagnosticCase({workflowId:"fault_guidance_"+code,entries:{[step.id]:{choice}}},plan.steps).recommendation;
   assert.ok(plan.steps.some(x=>x.id===d.stepId),code+" "+choice);
   assert.ok(["next","hold","review"].includes(d.state),choice);
   if(step.terminal)assert.notEqual(d.state,"review","No verification without documented correction and retest");
   const route=step.transitions[choice];if(typeof route==="object")assert.equal(d.state,"hold",choice);
  }
 }
}
const outcome=(code,rows)=>{const p=getMackFunctionalFaultGuidance({code},"Mack");const entries=Object.fromEntries(rows.map(([id,choice],i)=>["functional_"+id,{choice,recordedAt:new Date(Date.UTC(2026,0,1,0,i)).toISOString()}]));return analyzeDiagnosticCase({workflowId:"fault_guidance_test",entries},p.steps).recommendation;};
assert.equal(outcome("P203F00",[["level_compare","Actual level low and reported level agrees"]]).state,"hold");
assert.equal(outcome("P114500",[["level_compare","Actual level adequate but reported level low or invalid"]]).state,"hold");
{
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const vehicle={make:"Mack",year:"2024",engine:"MP8",emissions:"US21"};
 const at=(choice,second,values)=>({choice,recordedAt:new Date(Date.UTC(2026,11,18,0,0,second)).toISOString(),...(values?{measurements:{mackTestEvidence:{values,condition:"Synthetic safe and comparable conditions",specification:"Synthetic procedure"}}}:{})});
 const reading={"Actual DEF quantity / level":"Observed quantity","Reported DEF level":"Observed reported amount"};
 const repeat={...reading,"Original warning / monitor observation":"Observed original warning response"};
 const verification={"Fresh scan / monitor status":"Observed fresh scan","Original warning / level indication":"Observed warning and level indication"};
 for(const code of ["P203F00","P114500"]){
  const plan=getMackFunctionalFaultGuidance({code},"Mack");
  const run=entries=>analyzeDiagnosticCase({workflowId:"fault_guidance_level",vehicle,entries},plan.steps).recommendation;
  const confirmed={functional_level_confirm:at("Definition and level-check procedure confirmed",1)};
  const low={...confirmed,functional_level_compare:at("Actual level low and reported level agrees",2,reading)};
  assert.equal(run(low).stepId,"functional_level_fill");
  const discrepancy={...confirmed,functional_level_compare:at("Actual level adequate but reported level low or invalid",2,reading)};
  assert.equal(run(discrepancy).stepId,"functional_level_feedback");
  assert.equal(run({...low,functional_level_fill:at("Normal low quantity corrected; no leak found",3)}).state,"hold");
  const filled={...low,functional_level_fill:at("Normal low quantity corrected; no leak found",3,{"DEF quantity restored / final level":"Observed refill and level","Leak / abnormal consumption inspection":"Observed no external loss"})};
  assert.equal(run(filled).stepId,"functional_level_retest");
  assert.equal(run({...filled,functional_level_retest:at("Level agrees and original warning condition resolved",4,reading)}).state,"hold","monitor result required");
  const repeated={...filled,functional_level_retest:at("Level agrees and original warning condition resolved",4,repeat)};
  assert.equal(run(repeated).stepId,"functional_level_verify");
  assert.equal(run({...repeated,functional_level_verify:at("Original condition resolved; no component defect established",5)}).state,"hold");
  const resolved=run({...repeated,functional_level_verify:at("Original condition resolved; no component defect established",5,verification)});
  assert.equal(resolved.state,"review");assert.equal(resolved.verificationEligible,false);
  assert.equal(run({...repeated,functional_level_verify:at("Repair and original test verified",5,verification)}).state,"hold","normal refill is not component repair");
  assert.equal(run({...discrepancy,functional_level_feedback:at("Defect identified by applicable tests",3)}).state,"hold");
  const located={...discrepancy,functional_level_feedback:at("Defect identified by applicable tests",3,{"Level feedback test result":"Observed signal mismatch","Confirmed defect / location":"Observed connector defect"})};
  assert.equal(run(located).stepId,"functional_level_isolate");
  assert.equal(run({...located,functional_level_isolate:at("Defect confirmed and corrected",4)}).state,"hold");
  const fixed={...located,functional_level_isolate:at("Defect confirmed and corrected",4,{"Confirmed defect / location":"Observed connector","Actual correction performed":"Recorded connector repair"})};
  const retested={...fixed,functional_level_retest:at("Level agrees and original warning condition resolved",5,repeat)};
  assert.equal(run({...retested,functional_level_verify:at("Repair and original test verified",6,verification)}).verificationEligible,true);
  assert.equal(run({...retested,functional_level_compare:at("Actual level adequate but reported level low or invalid",7,reading),functional_level_verify:at("Repair and original test verified",8,verification)}).state,"hold","new discrepancy invalidates stale repair");
  const loss={...low,functional_level_fill:at("Leak or abnormal consumption confirmed",3,{"Leak / abnormal consumption inspection":"Observed loss; quantity not restored yet"})};
  assert.equal(run(loss).stepId,"functional_level_isolate");
  for(const [phase,labels] of Object.entries({compare:Object.keys(reading),fill:["DEF quantity restored / final level","Leak / abnormal consumption inspection"],feedback:["Level feedback test result","Confirmed defect / location"],isolate:["Confirmed defect / location","Actual correction performed"],retest:Object.keys(repeat),verify:Object.keys(verification)})){
   const step=plan.steps.find(s=>s.id==="functional_level_"+phase);
   assert.ok(labels.every(label=>mackMeasurementFields({code},vehicle,step).includes(label)),code+" "+phase);
  }
 }
}

assert.equal(outcome("P056200",[["ecu_module","Effective ECU voltage low with battery supply acceptable"]]).stepId,"functional_ecu_supply_drop");
assert.equal(outcome("P056200",[["ecu_supply_drop","Positive feed drop acceptable"]]).stepId,"functional_ecu_return_drop");
assert.equal(outcome("P117900",[["pto_compare","PTO legitimately active; start inhibited"]]).stepId,"functional_pto_release");
assert.equal(outcome("P117900",[["pto_compare","PTO commanded off but controller reports active"]]).stepId,"functional_pto_input");
assert.equal(outcome("P117900",[["pto_compare","PTO inactive and start enabled; no-crank still present"]]).stepId,"functional_pto_handoff");
const levelResolved=outcome("P203F00",[["level_fill","Normal low quantity corrected; no leak found"],["level_retest","Level agrees and original warning condition resolved"],["level_verify","Original condition resolved; no component defect established"]]);
assert.equal(levelResolved.state,"hold","Selections alone do not establish level restoration.");
assert.equal(outcome("P203F00",[["level_fill","Normal low quantity corrected; no leak found"],["level_retest","Level agrees and original warning condition resolved"],["level_verify","Repair and original test verified"]]).state,"hold");
const repaired=outcome("P056200",[["ecu_isolate","Defect confirmed and corrected"],["ecu_retest","Original voltage fault corrected; loaded tests pass"],["ecu_verify","Repair and original test verified"]]);
assert.equal(repaired.state,"review");assert.equal(repaired.verificationEligible,true);


{ // Field test: a no-crank case with EMS communication faults must start with an observable scan result.
 const plan=getMackFunctionalFaultGuidance({code:"U010087"},"Mack");
 assert.match(plan.steps[0].title,/communicate with the engine ECU/i);
 assert.equal(outcome("U010087",[["network_confirm","Engine ECU does not respond; other controllers respond"]]).stepId,"functional_network_first");
 for(const choice of ["Engine ECU responds","Engine ECU communication comes and goes","Several controllers do not respond or scan connection is uncertain"]){
  assert.equal(outcome("U010087",[["network_confirm",choice]]).stepId,"functional_network_compare");
 }
 assert.equal(outcome("U010087",[["network_confirm","Engine ECU and aftertreatment ECU both offline; other controllers respond"]]).stepId,"functional_network_shared_first");
 assert.equal(outcome("U010087",[["network_compare","Engine ECU and aftertreatment ECU both offline; other controllers respond"]]).stepId,"functional_network_shared_first");
 assert.equal(outcome("U010087",[["network_shared_first","Both modules have verified supplies, grounds and wake-up"]]).stepId,"functional_network_second");
 assert.equal(outcome("U010087",[["network_shared_first","No power at supply fuse inputs / external fuse box"]]).stepId,"functional_network_distribution_first");
 assert.equal(outcome("U010087",[["network_first","No power at supply fuse inputs / external fuse box"]]).stepId,"functional_network_distribution_first");
 assert.equal(outcome("U010087",[["network_distribution_first","Main incoming battery feed missing"]]).stepId,"functional_network_feed_first");
 assert.equal(outcome("U010087",[["network_distribution_first","Incoming battery feed present; switched circuits dead"]]).stepId,"functional_network_switch_first");
 assert.equal(outcome("U010087",[["network_feed_first","Broken cable / open connection found at firewall pass-through"]]).stepId,"functional_network_isolate");
 assert.equal(outcome("U010087",[["network_feed_first","Cause not established / test incomplete"]]).state,"hold");
 assert.equal(outcome("U010087",[["network_feed_first","Broken cable / open connection found at firewall pass-through"],["network_verify","Repair and original test verified"]]).state,"hold");
 assert.match(plan.sourceReference,/not yet confirmed/);
 assert.match(renderTestVisual(plan.steps.find(s=>s.id==="functional_network_feed_first")),/firewall pass-through/i);

 assert.equal(outcome("U010087",[["network_shared_first","Shared supply or ground defect proven"]]).stepId,"functional_network_isolate");
 assert.equal(outcome("U010087",[["network_shared_first","ACM supply or ground abnormal; engine ECU passes"]]).state,"hold");
 assert.equal(outcome("U010087",[["network_compare","All relevant controllers respond; no crank remains"]]).state,"hold");
 assert.match(renderTestVisual(plan.steps[0]),/ACM/);
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 const rows=["U010087","U010000","U103A00","U012900","U024387","P106063"].map(code=>({fault:{code,status:code==="P106063"?"inactive":"active"}}));
 assert.equal(correlateFaults(rows,{make:"Mack"}).filter(x=>x.kind==="network-review").length,3);
 assert.equal(correlateFaults(rows,{make:"Volvo"}).length,0);
 assert.equal(correlateFaults(rows.map(row=>({...row,fault:{...row.fault,status:"inactive"}})),{make:"Mack"}).length,0);
 assert.equal(rankFaults(rows,{make:"Mack"}).at(-1).fault.code,"P106063");
 assert.equal(outcome("U010087",[["network_confirm","Unable to check safely"]]).state,"hold");
 assert.equal(outcome("U010087",[["network_verify","Repair and original test verified"]]).state,"hold");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 assert.ok(mackMeasurementFields({code:"U010087"},{make:"Mack"},{id:"functional_network_first"}).includes("Loaded engine ECU ground voltage drop (V)"));
 const shared=mackMeasurementFields({code:"U010087"},{make:"Mack"},{id:"functional_network_shared_first"});
 assert.ok(shared.includes("EMS fuse input voltage (V)")&&shared.includes("ACM fuse output voltage (V)"));
 assert.equal(new Set(shared).size,shared.length);
 assert.ok(mackMeasurementFields({code:"U010087"},{make:"Mack"},{id:"functional_network_distribution_first"}).includes("Main incoming fuse-box voltage (V)"));
 assert.ok(mackMeasurementFields({code:"U010087"},{make:"Mack"},{id:"functional_network_retest"}).includes("Crank / start result, if applicable"));
}

const newGroups=[
 ["wheel",["SPN789FMI9","SPN790FMI9","SPN791FMI9","SPN792FMI10","SPN792FMI7","P215A64"]],
 ["network",["SPN639FMI2","U010087","U041500","PID84FMI9","PSID201FMI9","PSID204FMI9"]],
 ["vcb",["P114000"]],["clutch",["P106063"]],["brake",["P105594"]]
];
for(const [prefix,codes] of newGroups)for(const code of codes){
 const plan=getMackFunctionalFaultGuidance({code},"Mack");
 assert.ok(plan,code);assert.equal(plan.routingVersion,code==="P114000"?8:7);
 assert.equal(getMackFunctionalFaultGuidance({code},"Other"),null);
 assert.equal(plan.steps[0].id,"functional_"+prefix+"_confirm");
 for(const step of plan.steps){
  assert.ok(renderTestVisual(step).includes('role="img"'),step.id+" visual");
  for(const choice of step.choices){
   const d=analyzeDiagnosticCase({workflowId:"fault_guidance_"+code,entries:{[step.id]:{choice}}},plan.steps).recommendation;
   assert.ok(plan.steps.some(x=>x.id===d.stepId),code+" "+choice);
   const route=step.transitions[choice];
   if(typeof route==="object"||route.startsWith("review")||route.endsWith("_verify"))assert.equal(d.state,"hold",code+" "+choice);
   else {assert.equal(d.state,"next",code+" "+choice);assert.equal(d.stepId,"functional_"+route,choice);}
  }
 }
 const compare=plan.steps[1];
 assert.equal(outcome(code,[[prefix+"_compare",compare.choices[0]]]).stepId,"functional_"+prefix+"_first");
 assert.equal(outcome(code,[[prefix+"_compare",compare.choices[1]]]).stepId,"functional_"+prefix+"_second");
 const repair=outcome(code,[[prefix+"_isolate","Defect confirmed and corrected"],[prefix+"_retest","Original condition meets applicable criteria"],[prefix+"_verify","Repair and original test verified"]]);
 assert.equal(repair.state,"review",code);assert.equal(repair.verificationEligible,true);
 if(plan.steps.some(s=>s.id==="functional_"+prefix+"_condition")){
  const rows=[[prefix+"_condition","Normal operating condition confirmed; no defect found"],[prefix+"_retest","Original condition meets applicable criteria"]];
  assert.equal(outcome(code,[...rows,[prefix+"_verify","Original condition resolved; no component defect established"]]).verificationEligible,false);
  assert.equal(outcome(code,[...rows,[prefix+"_verify","Repair and original test verified"]]).state,"hold");
 }
}
assert.match(getMackFunctionalFaultGuidance({code:"P1140-00"},"Mack").sourceUrl,/MC-10204031/);
assert.match(getMackFunctionalFaultGuidance({code:"P106063"},"Mack").sourceUrl,/MC-10227191/);
assert.match(getMackFunctionalFaultGuidance({code:"P105594"},"Mack").sourceUrl,/MC-10200806/);
assert.match(getMackFunctionalFaultGuidance({code:"U041500"},"Mack").steps[1].instruction,/not necessarily a bus failure/);
// Real scan-report shorthand is a received-data fault, not a physical wheel fault.
{
 const reported={code:"U041500",controller:"EMS",description:"Invalid ABS data"};
 const route=classifyFaultGuidanceSystem(reported,"Mack");
 assert.equal(route.system,"network");
 assert.equal(route.conflict,false);
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const result=resolveExistingFaultGuidance(reported,{vehicle:{make:"Mack",year:"2019",engine:"MP7",emissions:"US17+OBD2018"}});
 assert.equal(result.plan.steps[0].id,"functional_network_confirm");
 assert.match(result.plan.steps[1].instruction,/not necessarily a bus failure/i);
 for(const description of ["ABS wheel speed sensor circuit open","ABS brake pressure fault","Invalid ABS data; wheel speed sensor circuit open"]){
  assert.equal(classifyFaultGuidanceSystem({...reported,description},"Mack").conflict,true,description);
  assert.equal(getMackFunctionalFaultGuidance({...reported,description},"Mack"),null,description);
 }
 assert.equal(classifyFaultGuidanceSystem({...reported,code:"U010087"},"Mack").conflict,true);
 for(const [code,channel] of [["SPN790FMI9","1 right"],["SPN791FMI9","2 left"],["SPN792FMI9","2 right"]]){
  const wheel={code,controller:"SA 11",description:"Wheel sensor axle "+channel};
  assert.equal(classifyFaultGuidanceSystem(wheel,"Mack").conflict,false,code);
  const result=resolveExistingFaultGuidance(wheel,{vehicle:{make:"Mack"}});
  assert.equal(result.plan.steps[0].id,"functional_wheel_confirm",code);
  const incorrect=channel.endsWith("right")?channel.replace("right","left"):channel.replace("left","right");
  for(const description of ["Wheel sensor axle "+incorrect,"Wheel speed axle "+incorrect]){
   assert.equal(classifyFaultGuidanceSystem({...wheel,description},"Mack").conflict,true,code+" "+description);
   assert.equal(getMackFunctionalFaultGuidance({...wheel,description},"Mack"),null);
  }
 }

}

assert.match(getMackFunctionalFaultGuidance({code:"SPN792FMI7"},"Mack").steps[1].instruction,/wheel end/);
assert.match(getMackFunctionalFaultGuidance({code:"PSID201FMI9"},"Mack").steps[0].instruction,/MID alone does not prove CAN/);

const staleWheel=outcome("SPN789FMI9",[["wheel_isolate","Defect confirmed and corrected"],["wheel_retest","Original condition meets applicable criteria"],["wheel_compare","Local wheel-speed signal missing or abnormal"],["wheel_verify","Repair and original test verified"]]);
assert.equal(staleWheel.state,"hold","A new abnormal result invalidates older correction/retest");

const remainingProfiles=[
 ["coolant",["P256000"]],["idle",["P050700"]],
 ["input",["PSID40FMI7","U104407","PPID1592FMI12","SID244FMI12","PSID33FMI12"]],
 ["load",["PSID104","PSID10","PSID4FMI3","PSID14FMI3"]],
 ["brakeSource",["P100D62"]],["shutdown",["PSID230FMI9"]],["fuel",["P008A00","P008700"]]
];
for(const [prefix,codes] of remainingProfiles)for(const code of codes){
 const plan=getMackFunctionalFaultGuidance({code},"Mack");
 assert.ok(plan,code);assert.equal(plan.routingVersion,7);
 assert.equal(getMackFunctionalFaultGuidance({code},"Other"),null);
 assert.equal(plan.steps[0].id,"functional_"+prefix+"_confirm");
 assert.match(plan.applicability,/Case-derived definition/);
 for(const step of plan.steps){
  assert.match(renderTestVisual(step),/role="img"/,code+" "+step.id);
  for(const choice of step.choices){
   const d=analyzeDiagnosticCase({workflowId:"fault_guidance_"+code,entries:{[step.id]:{choice}}},plan.steps).recommendation;
   const route=step.transitions[choice];
   if(typeof route==="object"||route.startsWith("review")||route.endsWith("_verify"))assert.equal(d.state,"hold",code+" "+choice);
   else {assert.equal(d.state,"next",code+" "+choice);assert.equal(d.stepId,"functional_"+route,choice);}
  }
 }
 const repair=outcome(code,[[prefix+"_isolate","Defect confirmed and corrected"],[prefix+"_retest","Original condition meets applicable criteria"],[prefix+"_verify","Repair and original test verified"]]);
 assert.equal(repair.state,"review",code);assert.equal(repair.verificationEligible,true);
}
assert.match(getMackFunctionalFaultGuidance({code:"PSID104"},"Mack").steps[1].instruction,/absent current or open path/);
assert.match(getMackFunctionalFaultGuidance({code:"PSID10"},"Mack").steps[1].instruction,/excessive current or short to return/);
assert.match(getMackFunctionalFaultGuidance({code:"PSID4FMI3"},"Mack").steps[1].instruction,/unwanted voltage/);
assert.match(getMackFunctionalFaultGuidance({code:"P008A00"},"Mack").steps[1].instruction,/low-pressure port/);
assert.match(getMackFunctionalFaultGuidance({code:"P008700"},"Mack").steps[1].instruction,/requested and actual rail pressure/);
assert.equal(analyzeDiagnosticCase({...pBase,entries:{p016f_verify:{choice:"Cause and repair verified under original conditions"}}},p016f.steps).recommendation.state,"hold");
for(const step of p016f.steps)assert.match(renderTestVisual(step),/role="img"/,step.id);
assert.equal(analyzeDiagnosticCase({...pBase,entries:{p016f_high_side_isolate:{choice:"Specific high-pressure fault repaired"},p016f_verify:{choice:"Cause and repair verified under original conditions"}}},p016f.steps).recommendation.state,"review");

assert.equal(classifyFaultGuidanceSystem({code:"P0401-00"},"Mack").system,"egr");
for(const make of ["Mack","Volvo"])for(const code of ["P0401","P040100","P0401-00"]){const plan=getMackFunctionalFaultGuidance({code},make);assert.equal(plan.subsystem,"egr_insufficient_flow");for(const step of plan.steps){assert.match(renderTestVisual(step),/role="img"/);assert.doesNotMatch(step.instruction,/PM sensor replacement/i);for(const choice of step.choices){const d=analyzeDiagnosticCase({entries:{[step.id]:{choice}}},plan.steps).recommendation;assert.ok(plan.steps.some(s=>s.id===d.stepId));}}}
assert.equal(getDefPressureGuidance({code:"P20E8-13"},"Mack"),null);

// Mack GDC21-011: exact EGT sensor 1 plausibility, not a short/open or generic suffix.
import {interpretFaultCode as interpretEgt} from "../js/fault-interpreter.js";
for(const code of ["P208064","P2080-64","P2080_64","P2080 64"]){
 const definition=interpretEgt("Mack "+code);
 assert.equal(definition.status,"source-referenced");
 assert.match(definition.description,/bank 1 sensor 1.*plausibility/i);
 assert.equal(classifyFaultGuidanceSystem({code},"Mack").system,"aftertreatment");
 const plan=getMackFunctionalFaultGuidance({code},"Mack");
 assert.equal(plan.subsystem,"egt1_plausibility");
 for(const step of plan.steps)assert.match(renderTestVisual(step),/role="img"/);
 const decide=(id,choice)=>analyzeDiagnosticCase({entries:{[id]:{choice}}},plan.steps).recommendation;
 assert.equal(decide("functional_egt_confirm","Applicable definition and test procedure confirmed").stepId,"functional_egt_compare");
 assert.equal(decide("functional_egt_compare","Applicable software or soak-time issue identified").state,"hold");
 assert.equal(decide("functional_egt_compare","Confirmed fault or abnormal EGT response requires physical testing").state,"hold");
 assert.equal(decide("functional_egt_compare","No abnormality established").state,"hold");
 assert.equal(decide("functional_egt_verify","Repair and original test verified").state,"hold");
 const evidence={functional_egt_isolate:{choice:"Defect confirmed and corrected",recordedAt:"2026-01-01T00:01:00Z"},functional_egt_retest:{choice:"Original condition meets applicable criteria",recordedAt:"2026-01-01T00:02:00Z"},functional_egt_verify:{choice:"Repair and original test verified",recordedAt:"2026-01-01T00:03:00Z"}};
 assert.equal(analyzeDiagnosticCase({entries:evidence},plan.steps).recommendation.state,"hold");
}
assert.notEqual(interpretEgt("Mack P2080-00").status,"source-referenced");
assert.equal(interpretEgt("P2080").status,"standardized-obd");
assert.equal(getMackFunctionalFaultGuidance({code:"P2080-00"},"Mack").steps[0].id,"functional_legacy_definition");
assert.equal(getMackFunctionalFaultGuidance({code:"P2080-64"},"Volvo"),null);
assert.equal(getMackFunctionalFaultGuidance({code:"P2080-64",description:"Fuel rail pressure too low"},"Mack"),null);

for(const [code,subsystem,first] of [["P228F00","regulator_learning","Low-side delivery or applicable filter/vent defect established"],["P24A400","dpf_soot","Valid pressure/soot evidence indicates restriction or excessive soot"]]){const plan=getMackFunctionalFaultGuidance({code},"Mack");assert.equal(plan.subsystem,subsystem);assert.equal(Boolean(getMackFunctionalFaultGuidance({code},"Volvo")),code==="P228F00");const step=plan.steps.find(s=>s.id.endsWith("_compare"));assert.ok(step.choices.includes(first));assert.match(renderTestVisual(step),/role="img"/);const result=analyzeDiagnosticCase({entries:{[step.id]:{choice:first}}},plan.steps).recommendation;if(code==="P24A400")assert.equal(result.state,"hold");else assert.equal(result.stepId,step.id.replace("_compare","_first"));}

for(const [code,subsystem,first] of [["P103100","pm_tip","Applicable software correction required"],["P102600","injector_offset","Conditions valid; cylinder 5 contribution remains abnormal"]]){const plan=getMackFunctionalFaultGuidance({code},"Mack");assert.equal(plan.subsystem,subsystem);assert.equal(getMackFunctionalFaultGuidance({code},"Volvo"),null);const step=plan.steps.find(s=>s.id.endsWith("_compare"));assert.ok(step.choices.includes(first));assert.match(renderTestVisual(step),/role="img"/);const target=first.startsWith("Applicable software")?"_first":"_second";const result=analyzeDiagnosticCase({entries:{[step.id]:{choice:first}}},plan.steps).recommendation;if(code==="P103100")assert.equal(result.state,"hold");else assert.equal(result.stepId,step.id.replace("_compare",target));}
for(const code of ["P226E00","P149600","P102A00"]){const plan=getMackFunctionalFaultGuidance({code},"Mack");assert.equal(plan.steps.length,1);assert.equal(analyzeDiagnosticCase({entries:{[plan.steps[0].id]:{choice:plan.steps[0].choices[0]}}},plan.steps).recommendation.state,"hold");}

for(const [code,subsystem,choice,target] of [["P010800","map_signal_high","Supply, return or shared reference abnormal","first"],["P011700","ect_signal_low","Circuit supply/return conditions valid; temperature or sensor response implausible","second"]]){const plan=getMackFunctionalFaultGuidance({code},"Mack");assert.equal(plan.subsystem,subsystem);assert.equal(getMackFunctionalFaultGuidance({code},"Volvo"),null);const step=plan.steps.find(s=>s.id.endsWith("_compare"));assert.ok(step.choices.includes(choice));assert.match(renderTestVisual(step),/role="img"/);assert.equal(analyzeDiagnosticCase({entries:{[step.id]:{choice}}},plan.steps).recommendation.stepId,step.id.replace("_compare","_"+target));}
for(const code of ["P020100","P026300","P004600","P204B00","P20AA00"]){const plan=getMackFunctionalFaultGuidance({code},"Mack");assert.equal(plan.steps.length,1);assert.equal(analyzeDiagnosticCase({entries:{[plan.steps[0].id]:{choice:plan.steps[0].choices[0]}}},plan.steps).recommendation.state,"hold");}
assert.equal(getMackFunctionalFaultGuidance({code:"P004607"},"Mack").subsystem,"turbo_actuator_control");

const scrPlan=getMackFunctionalFaultGuidance({code:"P20EE-00"},"Mack");
assert.equal(scrPlan.subsystem,"scr_efficiency");
assert.equal(getMackFunctionalFaultGuidance({code:"P20EE-00"},"Volvo"),null);
const scrCompare=scrPlan.steps.find(s=>s.id==="functional_scrEfficiency_compare");
assert.match(renderTestVisual(scrCompare),/Inlet NOx/);
{
 const id=phase=>"functional_scrEfficiency_"+phase;
 const e=(choice,minute,values)=>({choice,recordedAt:new Date(Date.UTC(2026,11,19,12,minute)).toISOString(),...(values?{measurements:{mackTestEvidence:{values,condition:"Synthetic fixture conditions",specification:"Synthetic applicable procedure"}}}:{})});
 const entries={[id("confirm")]:e("Applicable definition and test procedure confirmed",0)};
 const result=()=>analyzeDiagnosticCase({entries},scrPlan.steps).recommendation;
 for(const [choice,target,values] of [
  ["DEF quality, delivery or deposit evidence abnormal","first",{"DEF quality / concentration":"Synthetic failed sample"}],
  ["DEF supply meets criteria; NOx or conversion evidence abnormal","second",{"DEF quality / concentration":"Synthetic pass","Commanded dosing / actual approved delivery result":"Synthetic delivery pass","NOx readiness / stability":"Synthetic abnormal response"}]
 ]){
  entries[id("compare")]=e(choice,1);
  assert.equal(result().state,"hold");
  entries[id("compare")]=e(choice,1,values);
  assert.equal(result().stepId,id(target));
 }
 entries[id("second")]=e("Defect identified by applicable tests",2);
 assert.equal(result().state,"hold");
 entries[id("second")]=e("Defect identified by applicable tests",2,{"Applicable boundary test / actual result":"Synthetic specific assessment defect","Confirmed defect / location":"Synthetic localized fault"});
 assert.equal(result().stepId,id("isolate"));
 entries[id("isolate")]=e("Defect confirmed and corrected",3);
 assert.equal(result().state,"hold");
 entries[id("isolate")]=e("Defect confirmed and corrected",3,{"Confirmed defect / location":"Synthetic localized fault","Actual correction performed":"Synthetic correction"});
 assert.equal(result().stepId,id("retest"));
 entries[id("retest")]=e("Original condition meets applicable criteria",4);
 assert.equal(result().state,"hold");
 entries[id("retest")]=e("Original condition meets applicable criteria",4,{"Original failed test / repeat result":"Synthetic approved repeat pass","SCR monitor status / verdict":"Synthetic complete/pass"});
 assert.equal(result().stepId,id("verify"));
 entries[id("verify")]=e("Repair and original test verified",5);
 assert.equal(result().state,"hold");
 entries[id("verify")]=e("Repair and original test verified",5,{"Fresh scan / monitor status":"Synthetic scan after repeat","Original complaint / inducement status":"Synthetic resolved"});
 assert.equal(result().state,"review");
 assert.equal(result().verificationEligible,true);
 entries[id("compare")]=e("DEF quality, delivery or deposit evidence abnormal",6,{"Deposit / leak inspection":"Synthetic deposits"});
 assert.equal(result().stepId,id("first"));
 delete entries[id("second")];delete entries[id("isolate")];delete entries[id("retest")];delete entries[id("verify")];
 entries[id("first")]=e("First boundary passes; second boundary needs testing",7);
 assert.equal(result().state,"hold");
 entries[id("first")]=e("First boundary passes; second boundary needs testing",7,{"Applicable boundary test / actual result":"Synthetic subsequent approved delivery/quality pass"});
 assert.equal(result().stepId,id("second"));
 entries[id("first")]=e("Defect identified by applicable tests",7,{"Applicable boundary test / actual result":"Synthetic confirmed deposit issue","Confirmed defect / location":"Synthetic doser deposit"});
 assert.equal(result().stepId,id("isolate"));
}
for(const code of ["P208000","SPN4364FMI18"]){const plan=getMackFunctionalFaultGuidance({code},"Mack");assert.equal(plan.steps.length,1);assert.equal(analyzeDiagnosticCase({entries:{[plan.steps[0].id]:{choice:plan.steps[0].choices[0]}}},plan.steps).recommendation.state,"hold");}
assert.equal(getMackFunctionalFaultGuidance({code:"P208064"},"Mack").subsystem,"egt1_plausibility");

for(const [code,subsystem,prefix] of [["P20DC00","ahi_fuel_supply","ahiFuel"],["SPN5891FMI3","transmission_circuit_high","transHigh"],["PSID200FMI9","source_message_integrity","network"]]){const plan=getMackFunctionalFaultGuidance({code},"Mack");assert.equal(plan.subsystem,subsystem);assert.equal(Boolean(getMackFunctionalFaultGuidance({code},"Volvo")),code==="P20DC00");assert.equal(outcome(code,[[prefix+"_confirm","Applicable definition and test procedure confirmed"]]).stepId,"functional_"+prefix+"_compare");assert.equal(outcome(code,[[prefix+"_confirm","Definition, configuration or safe setup uncertain"]]).state,"hold");assert.equal(outcome(code,[[prefix+"_verify","Repair and original test verified"]]).state,"hold");for(const step of plan.steps)assert.match(renderTestVisual(step),/role="img"/);}

const supplyInspection=getMackFunctionalFaultGuidance({code:"P008A00"},"Mack");assert.equal(supplyInspection.steps[0].title,"Inspect the fuel supply");assert.equal(supplyInspection.steps[0].transitions["No visible supply issues found"],"fuel_compare");assert.equal(supplyInspection.steps[0].transitions["Filter, contamination or supply-line concern found"],"fuel_first");assert.ok(supplyInspection.steps[0].transitions["Unsafe to inspect"].hold);

{const {assessSolenoidResistance}=await import("../js/mack-measurement-profiles.js");for(const [raw,confirmed,expected] of [["6.5",true,"within"],["11.5 Ω",true,"within"],["6.49",true,"below"],["11.51 ohms",true,"above"],["8.2",false,undefined],["OL",true,undefined],["8 V",true,undefined],["-1",true,undefined],["",true,undefined]]){if(assessSolenoidResistance(raw,confirmed)?.relation!==expected)throw new Error("Resistance assessment regression: "+raw);}}

{const {vinYearCandidates}=await import("../js/vehicle-identity-ui.js");const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);if(!eq(vinYearCandidates("AAAAAAAAAG0000000",2026),[2016,1986])||!eq(vinYearCandidates("AAAAAAAAAM0000000",2026),[2021,1991])||vinYearCandidates("INVALID",2026).length||vinYearCandidates("AAAAAAAAAI0000000",2026).length)throw new Error("VIN year candidate regression");}

{const {correlateReportEvents}=await import("../js/dcc-fault-queue.js");const row=(code,time,batch="a")=>({fault:{code,status:"inactive",reportEvidence:{reportBatchId:batch,firstOccurrence:time}}});const a=row("U114600","2026-11-27 03:37:51"),b=row("U010000","2026-11-27 03:37:50");if(correlateReportEvents([a,b])[0]?.matches[0]?.seconds!==1||correlateReportEvents([a,row("U010000","2026-11-27 03:37:50","b")]).length||correlateReportEvents([a,row("U010000","2026-11-27 03:39:00")]).length||correlateReportEvents([a,row("U010000","2026-11-27 03:37:50Z")]).length)throw new Error("Report timing correlation regression");}

{const {correlateFaults}=await import("../js/dcc-fault-queue.js");const row=(code,status="active")=>({fault:{code,status}});const vehicle={make:"Mack"};for(const [a,b,kind] of [["P008A00","P008700","prerequisite"],["P008A00","P016F00","prerequisite"],["U114600","U010000","network-review"],["SPN639FMI2","U000188","network-review"],["SPN791FMI9","SPN792FMI9","network-review"]]){if(!correlateFaults([row(a),row(b)],vehicle).some(x=>x.kind===kind)||correlateFaults([row(a),row(b,"inactive")],vehicle).length||correlateFaults([row(a),row(b)],{make:"Volvo"}).length||correlateFaults([row(a),row(a),row(b)],vehicle).length)throw new Error("Fault correlation scope regression "+a);}}

{const {renderTestVisual}=await import("../js/guided-test-library.js");for(const id of ["functional_load_compare","functional_load_first"]){const html=renderTestVisual({id,visualType:"oil_thermostat_reference"});if(!html.includes('data-test-visual="isolated-resistance"')||!html.includes("unplugged")||html.includes("F43"))throw new Error("Isolated resistance visual regression");}const supply=renderTestVisual({id:"functional_load_second",visualType:"oil_thermostat_reference"});if(!supply.includes("F43")||supply.includes("data-test-visual")||supply.includes(">Ω</text>"))throw new Error("Connected circuit visual regression");}

{const {renderTestVisual}=await import("../js/guided-test-library.js");const visual=id=>renderTestVisual({id,visualType:"oil_thermostat_reference"});if(!visual("functional_load_second").includes('data-circuit-focus="supply-control"')||!visual("functional_load_second").includes("1 · Control wire")||!visual("functional_load_confirm").includes('data-circuit-focus="overview"')||visual("functional_load_confirm").includes("1 · Control wire"))throw new Error("Circuit focus regression");}

{const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");const target=(make,id)=>focusedWiringTarget({make},{code:"P113713"},{id});if(target("Mack","functional_load_second")?.workflow!=="general_electrical"||target("Mack","functional_load_compare")||target("Volvo","functional_load_second"))throw new Error("Thermostat handoff scope regression");}

{const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");for(const code of ["U114600","U010000","U02A200","U000188"]){const target=(make,id)=>focusedWiringTarget({make},{code},{id});if(target("Mack","functional_network_second")?.workflow!=="general_electrical"||target("Mack","functional_network_confirm")||target("Volvo","functional_network_second"))throw new Error("Communication handoff scope regression "+code);}}

{const {handoffMeasurementRows}=await import("../js/diagnostic-handoff.js");const rows=handoffMeasurementRows({actual:"duplicated summary",manualActual:"visual inspection",mackTestEvidence:{values:{"Coil resistance":"8.2 ohm"},condition:"Disconnected",specification:"Applicable reference"}});if(!rows.some(([k,v])=>k==="Coil resistance"&&v==="8.2 ohm")||!rows.some(([k,v])=>k==="Condition / point"&&v==="Disconnected")||rows.some(([k])=>k==="mackTestEvidence"||k==="actual"))throw new Error("Readable handoff measurement regression");}

{const {handoffCircuitReference}=await import("../js/diagnostic-handoff.js");const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");const vehicle={make:"Mack",year:"2016"},focus={...focusedWiringTarget(vehicle,{code:"P113713"},{id:"functional_load_second"}),reportedCode:"P113713",controller:"EMS",status:"active"};const ref={source:"dcc",target:"wiringhound",sourceCaseId:"synthetic-oil-thermostat",vehicle,focus,rows:[{faults:[{code:focus.reportedCode,controller:focus.controller,status:focus.status}]}]};if(!handoffCircuitReference(ref).includes('data-circuit-focus="supply-control"')||handoffCircuitReference({...ref,vehicle:{...vehicle,year:"2021"}})||handoffCircuitReference({...ref,focus:{...focus,code:"P008A00"}})||handoffCircuitReference({...ref,target:"dcc"}))throw new Error("Shared circuit reference scope regression");}

{const {handoffMeasurementRows}=await import("../js/diagnostic-handoff.js");const rows=handoffMeasurementRows({electricalEvidence:{values:{positive:0,resistance:60},limit:{metric:"resistance",unit:"Ω",source:"Procedure",condition:"Isolated",confirmed:true,lower:"55",upper:"65"},assessment:{relation:"within"}}});if(!rows.some(([k,v])=>k==="Positive-path drop"&&v==="0 V")||!rows.some(([k,v])=>k==="Bus resistance"&&v==="60 Ω")||!rows.some(([k])=>k==="Electrical test condition / point")||rows.some(([k])=>k==="electricalEvidence"))throw new Error("Electrical handoff formatting regression");}

{const {assessIndividualReading:a}=await import("../js/mack-measurement-profiles.js");const test=(raw,unit,lo,hi,confirmed=true)=>a(raw,unit,lo,hi,"OEM reference","Key on",confirmed);if(test("12 V","v",11,13)?.relation!=="within"||test("8 psi","psi",10,20)?.relation!=="below"||test("21 psi","psi",10,20)?.relation!=="above"||test("12","v",11,13)||test("12 psi","v",11,13)||test("12 V","v",13,11)||test("12 V","v",11,13,false))throw new Error("Individual measurement limit regression");}

{const {correlateFaults}=await import("../js/dcc-fault-queue.js");const row=(code,controller)=>({fault:{code,controller,status:"active"}});const v={make:"Mack"};assert.equal(correlateFaults([row("P220013","EMS"),row("P220513","ACM")],v).length,0);assert.equal(correlateFaults([row("P220013","EMS"),row("P220513","ems")],v)[0].status,"current");assert.equal(correlateFaults([row("P220013","EMS"),row("P220513","")],v)[0].status,"confirm-status");}

// Archived scan rows must not activate a current EPRV prerequisite.
{const entries={codes:{faultCodes:[{code:"P016F-00",status:"active"}]},"superseded::4::old":{faultCodes:[{code:"P009B-13",status:"active"},{code:"P0087-00",status:"active"}]},p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"}};const record={...pBase,entries};assert.equal(getP016F00Guidance({code:"P016F00"},record).caseFlags.hasEprvPrecursor,false);assert.equal(getP016F00Guidance({code:"P016F00"},record).caseFlags.hasK010Combination,false);assert.equal(analyzeDiagnosticCase(record,p016f.steps).recommendation.stepId,"p016f_low_side");const {scopeFaultEvidence,currentScanFaults}=await import("../js/fault-evidence-scope.js");const scoped=scopeFaultEvidence({...record,workflowId:"fault_guidance_a",guidedFaultFlows:{fault_guidance_a:{faultGuidance:true}}},p016f.steps);assert.equal(Object.values(scoped.entries).flatMap(e=>e.faultCodes||[]).length,1);assert.equal(record.entries["superseded::4::old"].faultCodes.length,2);assert.deepEqual(currentScanFaults(scoped).map(x=>x.code),["P016F-00"]);assert.equal(currentScanFaults({...record,entries:{"scan_reference::superseded::4::old":entries["superseded::4::old"]}}).length,0);}

// Fuel measurements retain existing keys and capture applicable test context.
{const {mackMeasurementFields,mackComparisonConfig,compareMackReadings}=await import("../js/mack-measurement-profiles.js");const vehicle={make:"Mack"};for(const [code,id] of [["P008A00","functional_fuel_compare"],["P008700","functional_fuel_compare"],["P228F00","functional_regulator_compare"],["P016F00","p016f_low_side"]]){const labels=mackMeasurementFields({code},vehicle,{id});assert.ok(labels.includes("Applicable low-side pressure limit"));assert.ok(labels.includes("Engine operating state / test conditions"));assert.ok(labels.includes("OEM procedure / specification reference"));assert.equal(new Set(labels).size,labels.length);}const config=mackComparisonConfig({code:"P008700"},vehicle,{id:"functional_fuel_compare"});assert.deepEqual(compareMackReadings(config,{"Requested rail pressure":"100 bar","Actual rail pressure":"90 bar"},true),{difference:10,unit:"bar"});assert.equal(compareMackReadings(config,{"Requested rail pressure":"100 bar","Actual rail pressure":"90 bar"},false),null);assert.deepEqual(mackMeasurementFields({code:"P008700"},{make:"Volvo"},{id:"functional_fuel_compare"}),[]);}

// Aftertreatment evidence captures applicability without introducing thresholds.
{const {mackMeasurementFields,mackComparisonConfig,compareMackReadings,renderMackMeasurements}=await import("../js/mack-measurement-profiles.js");const vehicle={make:"Mack"};for(const [code,id] of [["P204713","circuit_test"],["P220013","circuit_test"],["P220513","circuit_test"],["P20E800","def_pressure_test"],["P20EE00","functional_scrEfficiency_compare"]]){const labels=mackMeasurementFields({code},vehicle,{id});if(code==="P20EE00"){const markup=renderMackMeasurements({code},vehicle,{id});assert.match(markup,/id="mackTestSpec"/);assert.match(markup,/id="mackTestCondition"/);assert.equal(labels[0],"DEF quality / concentration");assert.ok(!labels.includes("OEM procedure / specification reference"));assert.ok(!labels.includes("Operating conditions / monitor readiness"));}else{assert.ok(labels.includes("OEM procedure / specification reference"));assert.ok(labels.includes("Operating conditions / monitor readiness"));}assert.equal(new Set(labels).size,labels.length);assert.deepEqual(mackMeasurementFields({code},{make:"Volvo"},{id}),[]);}const config=mackComparisonConfig({code:"P20E800"},vehicle,{id:"def_pressure_test"});assert.deepEqual(compareMackReadings(config,{"Requested DEF pressure":"500 kPa","Actual DEF pressure":"480 kPa"},true),{difference:20,unit:"kpa"});assert.equal(compareMackReadings(config,{"Requested DEF pressure":"500 kPa","Actual DEF pressure":"4.8 bar"},true),null);}

 
// Corrected code/controller identities cannot inherit another fault's evidence.
{
 const {correctCaseFaultIdentity,collectCaseFaults}=await import("../js/dcc-fault-queue.js");
 const {currentScanFaults,scopeFaultEvidence}=await import("../js/fault-evidence-scope.js");
 const prior={id:"old",code:"P008A-00",controller:"EMS",status:"active",reportEvidence:{reportBatchId:"old-scan"}};
 const flow="fault_guidance_old",newFlow="fault_guidance_new",other="fault_guidance_other";
 const record={workflowId:flow,faultEvidenceVersion:1,guidedFaultFlows:{[flow]:{faultGuidance:true},[newFlow]:{faultGuidance:true}},guidedFaultOutcomes:{[flow]:{verification:"verified",repairPerformed:"Prior repair"},[other]:{verification:"verified"}},entries:{complaint:{faultCodes:[prior]},[flow+"::test"]:{choice:"Old observation",measurements:{actual:"Old reading"}},[other+"::test"]:{choice:"Independent observation"}}};
 const same=correctCaseFaultIdentity(record,prior,{code:"P008A00",controller:" ems ",status:"inactive"},"unused");
 assert.equal(same.id,"old");assert.deepEqual(same.reportEvidence,prior.reportEvidence);assert.ok(record.entries[flow+"::test"]);
 const replacement=correctCaseFaultIdentity(record,prior,{code:"P008A00",controller:"ACM",status:"active"},"new");
 record.entries.complaint.faultCodes=[replacement];record.workflowId=newFlow;
 assert.equal(replacement.id,"new");assert.equal(replacement.reportEvidence,undefined);
 assert.equal(record.guidedFaultOutcomes[flow],undefined);
 assert.equal(record.supersededFaultOutcomes[flow].verification,"verified");
 assert.equal(record.guidedFaultOutcomes[other].verification,"verified");
 assert.equal(record.entries[flow+"::test"],undefined);
 assert.ok(Object.entries(record.entries).some(([k,e])=>k.startsWith("superseded::")&&e.choice==="Old observation"));
 assert.ok(Object.entries(record.entries).some(([k,e])=>k.startsWith("superseded::")&&e.faultCodes?.[0].id==="old"));
 assert.deepEqual(collectCaseFaults(record).map(x=>x.fault.id),["new"]);
 assert.deepEqual(currentScanFaults(record).map(f=>f.id),["new"]);
 assert.equal(scopeFaultEvidence(record,[{id:"test"}]).entries.test,undefined);
 assert.equal(record.entries[other+"::test"].choice,"Independent observation");
 const codeChange=correctCaseFaultIdentity({entries:{}},prior,{code:"P040100",controller:"EMS",status:"active"},"new-code");
 assert.equal(codeChange.id,"new-code");assert.equal(codeChange.reportEvidence,undefined);
}

// Focused and general transfers must not resurrect corrected fault identities.
{
 const {focusedHandoffContext,scopeFocusedHandoff}=await import("../js/focused-electrical-handoff.js");
 const {createDiagnosticHandoff,createFocusedDiagnosticHandoff}=await import("../js/diagnostic-handoff.js");
 const step={id:"functional_load_second",title:"Circuit test"},flow="fault_guidance_current";
 const old={faultCodes:[{id:"old",code:"P113713",controller:"EMS",status:"active"}],notes:"Old archived note"};
 const current={faultCodes:[{id:"current",code:"P113713",controller:"EMS",status:"active"}]};
 const record={id:"source",vehicle:{make:"Mack",year:"2016"},workflowId:flow,activeFaultId:"current",guidedFaultFlows:{[flow]:{faultGuidance:true,steps:[step]}},entries:{"superseded::fault-identity::old":old,"scan_reference::scan_reference::superseded::old":old,scan:current,[flow+"::"+step.id]:{choice:"Saved test"}}};
 assert.equal(focusedHandoffContext({...record,activeFaultId:"old"},step),null);
 assert.ok(focusedHandoffContext(record,step));
 const scoped=scopeFocusedHandoff(record,focusedHandoffContext(record,step));
 assert.equal(Object.values(scoped.entries).flatMap(e=>e.faultCodes||[]).length,1);
 for(const transfer of [createDiagnosticHandoff(record,"dcc","wiringhound"),createFocusedDiagnosticHandoff(record,step)]){
  assert.equal(transfer.rows.flatMap(r=>r.faults).length,1);
  assert.ok(transfer.rows.every(r=>!r.stage.includes("superseded::")&&!r.notes.includes("Old archived note")));
  assert.ok(transfer.rows.some(r=>r.observation==="Saved test"));
 }
 assert.equal(record.entries["superseded::fault-identity::old"],old);
}

{const {renderTestVisual}=await import("../js/guided-test-library.js");for(const id of ["functional_load_second","functional_oilThermostatHigh_second"]){const v=renderTestVisual({id,visualType:"oil_thermostat_reference"});if(!v.includes("2 · Supply")||!v.includes("1 · Control wire")||v.includes("2 · Control wire"))throw new Error("Incorrect Y110 terminal assignment");}}

// Field-case focused transfer preserves measurements as reference, not a receiving pass.
{const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");const {createFocusedDiagnosticHandoff,handoffCircuitReference,isValidHandoff}=await import("../js/diagnostic-handoff.js");const step={id:"functional_oilThermostatHigh_second",title:"Control circuit"},flow="fault_guidance_gu";const record={id:"gu-test",vehicle:{make:"Mack",year:"2016"},workflowId:flow,activeFaultId:"gu",guidedFaultFlows:{[flow]:{faultGuidance:true,steps:[step]}},entries:{scan:{faultCodes:[{id:"gu",code:"P113712",controller:"EMS",status:"active"}]},[flow+"::functional_oilThermostatHigh_compare"]:{measurements:{actual:"8.2 ohms"}},other:{measurements:{actual:"unrelated"}}}};const ref=createFocusedDiagnosticHandoff(record,step,1000);assert.ok(isValidHandoff(ref,"wiringhound",1001));assert.equal(ref.focus.workflow,"general_electrical");assert.equal(ref.focus.controller,"EMS");assert.ok(ref.rows.some(r=>r.measurements.some(m=>m[1]==="8.2 ohms")));assert.ok(!JSON.stringify(ref).includes("unrelated"));assert.match(handoffCircuitReference(ref),/2 · Supply/);assert.match(handoffCircuitReference(ref),/1 · Control wire/);assert.equal(handoffCircuitReference({...ref,vehicle:{...ref.vehicle,year:"2020"}}),"");assert.equal(focusedWiringTarget(record.vehicle,{code:"P113712"},{id:"functional_load_second"}),null);}

// GU source-review safeguards: inconclusive results must stay open, not jump to a repair.
{
 const {getMackFunctionalFaultGuidance,functionalFaultRecommendation}=await import("../js/mack-functional-fault-guidance.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const vehicle={make:"Mack",year:"2016",model:"GU"};
 const cases=[
  ["P113712","oilThermostatHigh","Reference, connector orientation or test conditions not confirmed",/connector orientation/i,"Test temperature"],
  ["P05E400","parkBrakeLow","Both states agree; historical event not reproduced",/do not bypass interlocks/i,"Input architecture / expected state in both positions"],
  ["P24F700","ahiPurge","Purge command absent or test prerequisites unmet",/do not condemn the valve/i,"Test prerequisites / command issued"],
  ["P20EE00","scrEfficiency","Applicable SCR monitor incomplete or test conditions invalid",/transient NOx/i,"NOx readiness / stability"],
  ["P103C00","scrInducement","Related efficiency review incomplete",/inducement fault independently/i,"SCR monitor status / verdict"],
  ["P114000","vcb","Inactive informational applicability not confirmed",/confirm the article applies/i,"Event status / applicable informational article"]
 ];
 for(const [code,prefix,choice,reason,field] of cases){
  const fault={code,controller:"EMS"};
  const plan=getMackFunctionalFaultGuidance(fault,"Mack");
  assert.ok(plan,code);
  const step=plan.steps.find(s=>s.id==="functional_"+prefix+"_compare");
  assert.ok(step?.choices.includes(choice),code);
  const result=functionalFaultRecommendation({entries:{}},plan.steps,step,choice);
  assert.equal(result.state,"hold",code);
  assert.match(result.reason,reason,code);
  assert.notEqual(result.verificationEligible,true,code);
  const fields=mackMeasurementFields(fault,vehicle,step);
  assert.ok(fields.includes(field),code);
  assert.equal(new Set(fields).size,fields.length,code);
  if(["P113712","P05E400","P103C00"].includes(code))assert.match(plan.sourceReference,/OEM procedure not independently verified/i,code);
  if(code==="P24F700"){assert.match(plan.sourceReference,/P24F700.*K17696792/);assert.match(plan.sourceUrl,/MC-11013431/);}
  for(const s of plan.steps)for(const dest of Object.values(s.transitions)){
   if(typeof dest==="string"&&!dest.startsWith("review-"))assert.ok(plan.steps.some(t=>t.id==="functional_"+dest),code+" dangling route "+dest);
  }
 }
 const plan=getMackFunctionalFaultGuidance({code:"P114000",controller:"EMS"},"Mack");
 const compare=plan.steps.find(s=>s.id==="functional_vcb_compare");
 assert.equal(functionalFaultRecommendation({entries:{}},plan.steps,compare,"Inactive code; applicable informational condition confirmed").stepId,"functional_vcb_condition");
}

// Confirmed readings may contradict an observation; no reading silently chooses a branch.
{
 const {guMeasurementConflict,assessSolenoidResistance,assessIndividualReading}=await import("../js/mack-measurement-profiles.js");
 const {getMackFunctionalFaultGuidance,functionalFaultRecommendation}=await import("../js/mack-functional-fault-guidance.js");
 const {handoffMeasurementRows}=await import("../js/diagnostic-handoff.js");
 const stepId="functional_oilThermostatHigh_compare",within="Isolated resistance within confirmed range",outside="Isolated resistance outside confirmed 6.5–11.5 ohm range";
 const reference="Technician-supplied 6.5–11.5 ohms; applicability confirmed by technician";
 const resistance=raw=>({mackTestEvidence:{values:{"Isolated solenoid resistance (ohms)":raw},condition:"Isolated; confirmed reference conditions",resistanceReference:reference,resistanceAssessment:assessSolenoidResistance(raw,true)}});
 for(const [raw,choice,conflict] of [["8.2",within,false],["8.2",outside,true],["6.5",outside,true],["11.5",within,false],["12",within,true],["0",within,true],["12",outside,false],["OL",within,false],["8 V",outside,false]]){
  assert.equal(Boolean(guMeasurementConflict(stepId,choice,resistance(raw))),conflict,raw+" "+choice);
 }
 const unconfirmed=resistance("8.2");delete unconfirmed.mackTestEvidence.resistanceReference;
 assert.equal(guMeasurementConflict(stepId,outside,unconfirmed),null);
 const stale=resistance("8.2");stale.mackTestEvidence.values["Isolated solenoid resistance (ohms)"]="12";
 assert.equal(guMeasurementConflict(stepId,outside,stale),null);
 const plan=getMackFunctionalFaultGuidance({code:"P113712",controller:"EMS"},"Mack"),step=plan.steps.find(s=>s.id===stepId);
 assert.equal(functionalFaultRecommendation({entries:{[stepId]:{measurements:resistance("8.2")}}},plan.steps,step,outside).state,"hold");
 assert.equal(functionalFaultRecommendation({entries:{[stepId]:{measurements:resistance("8.2")}}},plan.steps,step,within).stepId,"functional_oilThermostatHigh_second");
 const label="Documented air supply pressure / applicable limit",source="Test reference (synthetic test fixture)",condition="Stationary authorized test (fixture)";
 const evidence={values:{[label]:"20 psi"},condition,specification:source,individualAssessment:{label,...assessIndividualReading("20 psi","psi",30,null,source,condition,true)}};
 const purge={mackTestEvidence:evidence};
 assert.match(guMeasurementConflict("functional_ahiPurge_compare","Air supply acceptable but purge response abnormal",purge),/outside the entered applicable limit/);
 assert.equal(guMeasurementConflict("functional_ahiPurge_compare","Air supply absent or outside applicable criteria",purge),null);
 assert.equal(guMeasurementConflict("functional_ahiPurge_compare","Air supply acceptable but purge response abnormal",{mackTestEvidence:{...evidence,condition:"Different conditions"}}),null);
 const rows=handoffMeasurementRows(purge);
 assert.ok(rows.some(([k,v])=>k==="Source reading assessment (reference only)"&&v.includes("20 psi")&&v.includes("below")));
 assert.ok(rows.some(([k,v])=>k==="Assessment source / condition"&&v.includes(source)&&v.includes(condition)));
 assert.ok(rows.every(([k])=>k!=="mackTestEvidence"));
}

// Fuel references are exact, same-case, low-side data only; they never transfer an observation.
{
 const {fuelSupplyReferences}=await import("../js/dcc-fault-queue.js");
 const {getMackFunctionalFaultGuidance}=await import("../js/mack-functional-fault-guidance.js");
 const {getP016F00Guidance}=await import("../js/fault-guidance-routing.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const vehicle={make:"Mack",year:"2019",model:"Anthem",engine:"MP8",emissions:"US17+OBD18"};
 const faults=[{id:"low",code:"P008A00",controller:"EMS",status:"active"},{id:"rail",code:"P008700",controller:"EMS",status:"active"},{id:"reg",code:"P228F00",controller:"EMS",status:"active"},{id:"p16",code:"P016F00",controller:"EMS",status:"active"}];
 const plan=Object.fromEntries(faults.map(f=>["fault_guidance_"+f.id,f.code==="P016F00"?getP016F00Guidance(f,{vehicle}):getMackFunctionalFaultGuidance(f,"Mack")]));
 const source={choice:"Low-side supply meets applicable criteria",updatedAt:"2026-12-11T12:10:00Z",measurements:{mackTestEvidence:{values:{"Actual low-side fuel pressure":"18 psi","Applicable low-side pressure limit":"Synthetic fixture: 15 psi minimum","Engine operating state / test conditions":"First crank after overnight soak (fixture)","Documented low-side test point":"Fixture test point","OEM procedure / specification reference":"Fixture procedure revision A","Time parked / temperature":"10 h / 20 C","First crank / subsequent attempt":"First crank","Time to build supply pressure":"2 s","Actual rail pressure":"900 bar"}}}};
 const record={id:"fuel-case",vehicle,workflowId:"fault_guidance_rail",returnWorkflowId:"hard_start",activeFaultId:"rail",faultEvidenceVersion:1,guidedFaultFlows:plan,entries:{scan:{faultCodes:faults},hard_start_fuel:source}};
 const target={id:"functional_fuel_compare"};
 let refs=fuelSupplyReferences(record,target);
 assert.equal(refs.length,1);assert.equal(refs[0].pressure,"18 psi");assert.equal(refs[0].source,"Hard start");assert.equal(refs[0].attempt,"First crank");
 assert.equal(Object.hasOwn(refs[0],"railPressure"),false);assert.ok(!JSON.stringify(refs).includes("900 bar"));assert.equal(record.entries["fault_guidance_rail::functional_fuel_compare"],undefined);
 for(const [id,step] of [["low","functional_fuel_compare"],["reg","functional_regulator_compare"],["p16","p016f_low_side"]])assert.equal(fuelSupplyReferences({...record,workflowId:"fault_guidance_"+id,activeFaultId:id},{id:step}).length,1,id);
 assert.deepEqual(fuelSupplyReferences({...record,vehicle:{...vehicle,make:"Volvo"}},target),[]);
 assert.deepEqual(fuelSupplyReferences({...record,vehicle:{...vehicle,engine:""}},target),[]);
 assert.deepEqual(fuelSupplyReferences({...record,faultEvidenceReviewRequired:true},target),[]);
 assert.deepEqual(fuelSupplyReferences({...record,repairPerformed:"A repair"},target),[]);
 assert.deepEqual(fuelSupplyReferences({...record,entries:{...record.entries,"fault_guidance_low::functional_fuel_isolate":{choice:"Supply restored"}}},target),[]);
 assert.equal(fuelSupplyReferences({...record,entries:{...record.entries,"superseded::7::fault_guidance_low::functional_fuel_isolate":{choice:"Supply restored"}}},target).length,1);

 assert.deepEqual(fuelSupplyReferences({...record,entries:{...record.entries,"fault_guidance_low::functional_fuel_isolate":{choice:"Defect confirmed and corrected"}}},target),[]);
 assert.deepEqual(fuelSupplyReferences({...record,entries:{...record.entries,"fault_guidance_rail::functional_fuel_compare":{choice:"Already recorded"}}},target),[]);
 for(const existing of [{notes:"Independent finding"},{evidence:[{id:"photo-1"}]},{skipped:true},{measurements:{mackTestEvidence:{values:{"Actual low-side fuel pressure":0}}}},{measurements:{actual:false}}]){
  const next={...record,entries:{...record.entries,"fault_guidance_rail::functional_fuel_compare":existing}};
  assert.deepEqual(fuelSupplyReferences(next,target),[],JSON.stringify(existing));
 }
 assert.equal(fuelSupplyReferences({...record,entries:{...record.entries,"fault_guidance_rail::functional_fuel_compare":{notes:" ",measurements:{mackTestEvidence:{values:{}}},evidence:[]}}},target).length,1);

 assert.deepEqual(fuelSupplyReferences({...record,entries:{...record.entries,scan:{faultCodes:[...faults,{...faults[1],id:"duplicate"}]}}},target),[]);
 assert.deepEqual(fuelSupplyReferences({...record,entries:{...record.entries,hard_start_fuel:{...source,notes:"[Fuel test reference: earlier result]"}}},target),[]);
 assert.deepEqual(fuelSupplyReferences({...record,entries:{...record.entries,hard_start_fuel:{...source,skipped:true}}},target),[]);
 for(const label of ["Actual low-side fuel pressure","Applicable low-side pressure limit","Engine operating state / test conditions","Documented low-side test point","OEM procedure / specification reference"]){
  const incomplete=structuredClone(record);delete incomplete.entries.hard_start_fuel.measurements.mackTestEvidence.values[label];assert.deepEqual(fuelSupplyReferences(incomplete,target),[],label);
 }
 const {assessIndividualReading}=await import("../js/mack-measurement-profiles.js");
 const conflicting=structuredClone(record),m=conflicting.entries.hard_start_fuel.measurements.mackTestEvidence,label="Actual low-side fuel pressure";
 m.condition="Fixture operating condition";m.specification="Fixture limit only";
 m.individualAssessment={label,...assessIndividualReading("18 psi","psi",20,30,m.specification,m.condition,true)};
 assert.deepEqual(fuelSupplyReferences(conflicting,target),[],"A reading contradicting a selected pass must not be offered as reusable evidence");
 const bad=structuredClone(record);bad.entries.hard_start_fuel.measurements.mackTestEvidence.values["Actual low-side fuel pressure"]="18";assert.deepEqual(fuelSupplyReferences(bad,target),[]);
 const zero=structuredClone(record);zero.entries.hard_start_fuel.measurements.mackTestEvidence.values["Actual low-side fuel pressure"]="0 psi";assert.equal(fuelSupplyReferences(zero,target)[0].pressure,"0 psi");
 const faultEntry={...source,choice:"Actual low-side pressure outside specification"};
 const back={...record,workflowId:"hard_start",activeFaultId:undefined,returnWorkflowId:undefined,entries:{scan:{faultCodes:faults},"fault_guidance_low::functional_fuel_compare":faultEntry}};
 for(const [workflowId,stepId] of [["hard_start","hard_start_fuel"],["crank_no_start","fuel"],["engine_power_loss","airfuel"]])assert.equal(fuelSupplyReferences({...back,workflowId},{id:stepId})[0].source,"P008A00 · EMS");
 const archived={...back,entries:{scan:{faultCodes:faults},"superseded::7::fault_guidance_low::functional_fuel_compare":faultEntry}};
 assert.deepEqual(fuelSupplyReferences(archived,{id:"hard_start_fuel"}),[]);
 for(const id of ["hard_start_fuel","fuel","airfuel"])assert.ok(mackMeasurementFields(undefined,vehicle,{id}).includes("Documented low-side test point"));
 assert.ok(mackMeasurementFields(undefined,vehicle,{id:"hard_start_fuel"}).includes("First crank / subsequent attempt"));
 assert.ok(!mackMeasurementFields({code:"P016F00"},vehicle,{id:"p016f_high_side"}).includes("Documented low-side test point"));
}

 // Same existing stage, different focused directions; no option is a pass.
{
 const {fuelIsolationChoices,fuelIsolationRecommendation}=await import("../js/fuel-isolation-guidance.js");
 const {workflows}=await import("../js/diagnostic-engine.js");
 const {analyzeDiagnosticCase}=await import("../js/diagnostic-brain.js");
 const {getMackFunctionalFaultGuidance}=await import("../js/mack-functional-fault-guidance.js");
 const low=workflows.crank_no_start.steps.find(s=>s.id==="fuel_isolation");
 const high=workflows.crank_no_start.steps.find(s=>s.id==="injection_isolate");
 const base={workflowId:"crank_no_start"};
 const lowChoices=fuelIsolationChoices(base,low),highChoices=fuelIsolationChoices(base,high);
 assert.equal(lowChoices.length,5);assert.equal(highChoices.length,5);
 assert.equal(new Set([...lowChoices,...highChoices]).size,10);
 for(const [step,choices,patterns] of [[low,lowChoices,[/parking interval/,/air-in-fuel/,/differential/,/inlet supply/,/comparable conditions/]],[high,highChoices,[/inhibit reason/,/confirmed common rail/,/plausibility/,/learning criteria/,/installed injection system/]]]){
  for(let i=0;i<choices.length;i++){
   const rec={...base,entries:{[step.id]:{choice:choices[i],updatedAt:"2026-12-11T12:00:00Z"}}};
   const result=analyzeDiagnosticCase(rec,workflows.crank_no_start.steps).recommendation;
   assert.equal(result.stepId,step.id);assert.equal(result.state,"hold");assert.match(result.action,patterns[i]);assert.notEqual(result.verificationEligible,true);
  }
 }
 assert.equal(fuelIsolationRecommendation(base,low,"Defect confirmed and corrected"),null);
 assert.equal(fuelIsolationRecommendation(base,low,highChoices[0]),null);
 const isolate=workflows.hard_start.steps.find(s=>s.id==="hard_start_isolate");
 const hard={workflowId:"hard_start",entries:{hard_start_fuel:{choice:"Low-side supply delayed, low or air / restriction evidence",updatedAt:"2026-12-11T12:00:00Z"}}};
 assert.deepEqual(fuelIsolationChoices(hard,isolate),lowChoices);
 assert.deepEqual(fuelIsolationChoices({workflowId:"hard_start",entries:{}},isolate),[]);
 const mixed={...hard,entries:{...hard.entries,hard_start_crank:{choice:"Start authorization or synchronization delayed / abnormal",updatedAt:"2026-12-11T12:01:00Z"}}};
 assert.deepEqual(fuelIsolationChoices(mixed,isolate),[]);
 const equal={...hard,entries:{...hard.entries,hard_start_injection:{choice:"Injection enable or delivery delayed / abnormal",updatedAt:"2026-12-11T12:00:00Z"}}};
 assert.deepEqual(fuelIsolationChoices(equal,isolate),[]);
 for(const code of ["P008A00","P008700","P228F00"]){
  const plan=getMackFunctionalFaultGuidance({code},"Mack"),first=plan.steps.find(s=>s.id.endsWith("_first")),second=plan.steps.find(s=>s.id.endsWith("_second"));
  const record={workflowId:"fault_guidance_fixture",entries:{[first.id]:{choice:lowChoices[0]}}};
  assert.deepEqual(fuelIsolationChoices(record,first),lowChoices);
  assert.equal(analyzeDiagnosticCase(record,plan.steps).recommendation.state,"hold");
  assert.equal(fuelIsolationChoices(record,second).length,code==="P008A00"?1:5);
 }
 assert.deepEqual(fuelIsolationChoices(base,{id:"unrelated"}),[]);
 assert.deepEqual(fuelIsolationChoices({workflowId:"fault_guidance_fixture"},{id:"p016f_low_side_isolate"}),lowChoices);
 assert.deepEqual(fuelIsolationChoices({workflowId:"fault_guidance_fixture"},{id:"p016f_high_side_isolate"}),highChoices);
}

{
 // Shared limit semantics: unit-aware DCC adapter and WiringHound evaluator
 // must agree on finite decimal bounds, including zero and exact endpoints.
 const {evaluateRecordedLimit,electricalReadingFields}=await import("../js/electrical-measurement-evidence.js");
 const {assessIndividualReading,currentMackIndividualAssessment}=await import("../js/mack-measurement-profiles.js");
 const source="Synthetic test reference",condition="Synthetic matched test conditions";
 for(const [reading,lower,upper,confirmed] of [[0,0,10,true],[10,0,10,true],[11,0,10,true],[-1,0,10,true],[1.25,"",2,true],[0,"","",true],[2,3,1,true],[2,"0x1",4,true],[2,"1e0",4,true],[2,0,4,false],[2,0,4,"true"]]){
  const expected=evaluateRecordedLimit({reading,lower,upper,source,condition,confirmed});
  const actual=assessIndividualReading(reading+" psi","psi",lower,upper,source,condition,confirmed);
  assert.equal(actual?.relation,expected?.relation);
  if(expected)assert.deepEqual([actual.value,actual.lower,actual.upper],[expected.reading,expected.lower,expected.upper]);
 }
 const label="Actual low-side fuel pressure";
 const saved={label,...assessIndividualReading("0 psi","psi",1,10,source,condition,true)};
 const evidence={values:{[label]:"0 psi"},condition,specification:source,individualAssessment:saved};
 assert.deepEqual(currentMackIndividualAssessment(evidence,[label],["psi"]),saved);
 for(const changed of [{...evidence,condition:"Changed"},{...evidence,specification:"Changed"},{...evidence,values:{[label]:"5 psi"}},{...evidence,individualAssessment:{...saved,origin:"unknown"}},{...evidence,individualAssessment:{...saved,relation:"within"}}])assert.equal(currentMackIndividualAssessment(changed,[label],["psi"]),null);
 assert.equal(currentMackIndividualAssessment(evidence,["Actual rail pressure"],["psi"]),null);
 assert.equal(currentMackIndividualAssessment(evidence,[label],["kpa"]),null);
 for(const id of ["protection","load","drop"])assert.deepEqual(electricalReadingFields("light_inop",{id}),electricalReadingFields("general_electrical",{id}));
}

{
 // The same identity, direct evidence and chronology rules serve the queue,
 // workspace, saved-case restoration and diagnostic decision adapters.
 const {isDirectFaultEntry,isArchivedFaultEntry,faultFlowKey,recordedEvidenceTime,currentScanFaults}=await import("../js/fault-evidence-scope.js");
 const {collectCaseFaults}=await import("../js/dcc-fault-queue.js");
 assert.equal(faultFlowKey({id:"scan-01:EMS"}),"fault_guidance_scan_01_EMS");
 assert.equal(isDirectFaultEntry("fault_guidance_scan_01_EMS::test"),true);
 for(const key of ["superseded::old","scan_reference::current","scan_reference::scan_reference::superseded::old"])assert.equal(isDirectFaultEntry(key),false);
 assert.equal(isArchivedFaultEntry("scan_reference::scan_reference::superseded::old"),true);
 const current={id:"scan-01:EMS",code:"P008A00",controller:"EMS",status:"active"};
 const historical={...current,status:"inactive"};
 const reference={id:"other",code:"P008700",controller:"EMS",status:"active"};
 const record={entries:{scan:{faultCodes:[current]},"superseded::old":{faultCodes:[historical]},"scan_reference::scan_reference::superseded::old":{faultCodes:[historical]},"scan_reference::other":{faultCodes:[reference]}},guidedFaultOutcomes:{[faultFlowKey(current)]:{verification:"verified"}}};
 assert.deepEqual(collectCaseFaults(record),[{fault:current,stepId:"scan",index:0,verified:true}]);
 assert.deepEqual(currentScanFaults(record),[current,reference]);
 assert.equal(recordedEvidenceTime({updatedAt:"2026-12-11T12:00:00Z",recordedAt:"2026-12-10T12:00:00Z"}),Date.parse("2026-12-11T12:00:00Z"));
 assert.equal(recordedEvidenceTime({recordedAt:"2026-12-10T12:00:00Z"}),Date.parse("2026-12-10T12:00:00Z"));
 assert.ok(Number.isNaN(recordedEvidenceTime({updatedAt:"invalid",recordedAt:"2026-12-10T12:00:00Z"})));
 assert.ok(Number.isNaN(recordedEvidenceTime(null)));
}

{
 const {hardStartFailures,recordedHardStartFailures}=await import("../js/fuel-isolation-guidance.js");
 const {workflows}=await import("../js/diagnostic-engine.js");
 assert.equal(Object.keys(hardStartFailures).length,4);
 for(const [id,definition] of Object.entries(hardStartFailures)){
  const step=workflows.hard_start.steps.find(item=>item.id===id);
  assert.ok(step.choices.some(choice=>choice.toLowerCase()===definition.choice),id+" must match the real workflow observation");
  assert.deepEqual(recordedHardStartFailures({[id]:{choice:" "+definition.choice.toUpperCase()+" "}}),[id]);
  assert.deepEqual(recordedHardStartFailures({[id]:{choice:definition.choice+" (unconfirmed)"}}),[]);
 }
 assert.deepEqual(recordedHardStartFailures(),[]);
 assert.deepEqual(recordedHardStartFailures({hard_start_fuel:{choice:hardStartFailures.hard_start_fuel.choice},hard_start_injection:{choice:hardStartFailures.hard_start_injection.choice}}),["hard_start_fuel","hard_start_injection"]);
}

{
 const {electricalEvidenceSummary,electricalReadingFields}=await import("../js/electrical-measurement-evidence.js");
 const evidence={values:{resistance:0}};
 assert.equal(electricalEvidenceSummary(evidence,"short_ground","segment"),"Resistance to documented return: 0 Ω");
 assert.equal(electricalEvidenceSummary(evidence,"j1939_network","resistance"),"Bus resistance: 0 Ω");
 assert.equal(electricalEvidenceSummary(evidence),"Resistance: 0 Ω");
 assert.deepEqual(electricalReadingFields("voltage_drop",{id:"positive"}),[{id:"positive",label:"Loaded positive-path drop at documented endpoints",unit:"V"}]);
}

{
 const {rankFaults,correlateFaults}=await import("../js/dcc-fault-queue.js");
 const vehicle={make:"Mack"}, row=(code,controller,status="active",verified=false)=>({fault:{code,controller,status},verified});
 for(const target of ["P008700","P016F00","P228F00"]){
  const a=row("P008A00","EMS"),b=row(target,"ems");
  assert.equal(correlateFaults([b,a],vehicle)[0].status,"current");
  assert.equal(rankFaults([b,a],vehicle)[0].fault.code,"P008A00");
  for(const candidate of [row(target,""),row(target,"ACM"),row(target,"EMS","unknown"),row(target,"EMS","intermittent")]){
   assert.equal(correlateFaults([a,candidate],vehicle)[0].status,"confirm-status");
   assert.notEqual(rankFaults([a,candidate],vehicle).find(x=>x.fault===a.fault).priority,5);
  }
  assert.equal(correlateFaults([row("P008A00","ACM"),row(target,"ACM")],vehicle)[0].status,"confirm-status");
  assert.equal(correlateFaults([a,row(target,"EMS","inactive")],vehicle).length,0);
  assert.equal(correlateFaults([a,row(target,"EMS","active",true)],vehicle).length,0);
  assert.equal(correlateFaults([a,b,b],vehicle).length,0);
  assert.equal(correlateFaults([a,b],{make:"Volvo"})[0].status,"current");
  assert.equal(correlateFaults([a,row(target,"ACM")],{make:"Volvo"}).length,0);
 }
 for(const code of ["P204713","P220013","P220513"]){
  const a=row(code,"EMS"),b=row("P20EE00","EMS");
  assert.equal(correlateFaults([b,a],vehicle)[0].status,"current");
  assert.equal(rankFaults([b,a],vehicle)[0].fault.code,code);
  for(const controller of ["","ACM"]){
   const mismatched=row("P20EE00",controller);
   assert.equal(correlateFaults([a,mismatched],vehicle)[0].status,"confirm-status");
   assert.equal(rankFaults([a,mismatched],vehicle).find(x=>x.fault===a.fault).priority,20);
  }
 }
 assert.equal(correlateFaults([row("U010087",""),row("U010000","ACM")],vehicle)[0].status,"confirm-status");
 assert.equal(correlateFaults([row("U010087","EMS"),row("U010000","ACM")],vehicle)[0].status,"current");
}

{
 const {lowSideMeasurementConflict,assessIndividualReading}=await import("../js/mack-measurement-profiles.js");
 const vehicle={make:"Mack"},label="Actual low-side fuel pressure",condition="Original test condition",specification="Synthetic test limit; not an OEM specification";
 const readings=(raw,label="Actual low-side fuel pressure")=>({mackTestEvidence:{condition,specification,values:{[label]:raw},individualAssessment:{label,...assessIndividualReading(raw,"psi",10,20,specification,condition,true)}}});
 const passes={hard_start_fuel:"Low-side supply meets applicable criteria",fuel:"Fuel supply meets specification",fuel_retest:"Fuel supply meets OEM specification under cranking conditions",p016f_low_side:"Low-side pressure meets OEM specification under the fault conditions",p016f_low_side_retest:"Low-side pressure meets OEM specification under the original fault conditions",functional_fuel_compare:"Low-side supply passes but rail pressure or feedback abnormal",functional_regulator_compare:"Low-side supply meets criteria; regulator learning or rail feedback abnormal"};
 for(const [id,choice] of Object.entries(passes)){
  for(const raw of ["5 psi","25 psi"])assert.match(lowSideMeasurementConflict(vehicle,id,choice,readings(raw)),/Reconcile the observation/);
  assert.equal(lowSideMeasurementConflict(vehicle,id,choice,readings("15 psi")),null);
  assert.equal(lowSideMeasurementConflict(vehicle,id,choice,{}),null);
  assert.equal(Boolean(lowSideMeasurementConflict({make:"Volvo"},id,choice,readings("5 psi"))),/^(p016f_|functional_fuel_|functional_regulator_)/.test(id));
  assert.equal(lowSideMeasurementConflict(vehicle,id,choice,readings("5 psi","Actual rail pressure")),null);
  assert.equal(lowSideMeasurementConflict(vehicle,id,"Different observation",readings("5 psi")),null);
  const stale=readings("5 psi");stale.mackTestEvidence.values[label]="15 psi";
  assert.equal(lowSideMeasurementConflict(vehicle,id,choice,stale),null);
 }
 assert.match(lowSideMeasurementConflict(vehicle,"functional_fuel_compare","Mechanical supply pressure normal but indicated value abnormal",readings("5 psi")),/Reconcile/);
 assert.match(lowSideMeasurementConflict(vehicle,"functional_regulator_compare",passes.functional_regulator_compare,readings("5 psi","Low-side fuel pressure")),/Reconcile/);
 const record={...pBase,entries:{p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"},p016f_low_side:{choice:passes.p016f_low_side,measurements:readings("5 psi")}}};
 const recommendation=analyzeDiagnosticCase(record,p016f.steps).recommendation;
 assert.equal(recommendation.state,"hold");
 assert.equal(recommendation.stepId,"p016f_low_side");
 assert.match(recommendation.action,/original conditions/);
 record.entries.p016f_low_side.measurements=readings("15 psi");
 assert.equal(analyzeDiagnosticCase(record,p016f.steps).recommendation.stepId,"p016f_high_side");
}

{
 const {guMeasurementConflict,assessIndividualReading,mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const condition="Documented loaded test",specification="Synthetic test limit; not an OEM specification";
 const measured=(label,raw,min,max)=>({mackTestEvidence:{condition,specification,values:{[label]:raw},individualAssessment:{label,...assessIndividualReading(raw,"v",min,max,specification,condition,true)}}});
 for(const [id,choice,label,raw,min,max,good] of [
 ["battery","Battery supply meets applicable criteria","Battery-post voltage (V)","9 V",11,13,"12 V"],
 ["module","Effective ECU voltage low with battery supply acceptable","Battery-post voltage (V)","9 V",11,13,"12 V"],
 ["module","ECU terminal voltage acceptable but reported voltage implausible","Effective ECU voltage (V)","9 V",11,13,"12 V"],
 ["supply_drop","Positive feed drop acceptable","Loaded positive-side voltage drop (V)","0.8 V","",0.2,"0.1 V"],
 ["return_drop","Return drop acceptable; module reading remains abnormal","Loaded return-side voltage drop (V)","0.8 V","",0.2,"0.1 V"],
 ["retest","Original voltage fault corrected; loaded tests pass","Effective ECU voltage (V)","9 V",11,13,"12 V"],
 ["retest","Original voltage fault corrected; loaded tests pass","Loaded return-side voltage drop (V)","0.8 V","",0.2,"0.1 V"]]){
  const stepId="functional_ecu_"+id;
  assert.match(guMeasurementConflict(stepId,choice,measured(label,raw,min,max)),/Reconcile the observation/);
  assert.equal(guMeasurementConflict(stepId,choice,measured(label,good,min,max)),null);
  assert.equal(guMeasurementConflict(stepId,choice,{}),null);
  assert.equal(guMeasurementConflict(stepId,choice,measured("Unrelated reading",raw,min,max)),null);
  const stale=measured(label,raw,min,max);stale.mackTestEvidence.condition="Different condition";
  assert.equal(guMeasurementConflict(stepId,choice,stale),null);
 }
 const plan=getMackFunctionalFaultGuidance({code:"P056200"},"Mack");
 const vehicle={make:"Mack"};
 assert.ok(mackMeasurementFields({code:"P056200"},vehicle,{id:"functional_ecu_retest"}).includes("Loaded return-side voltage drop (V)"));
 const entries={
  functional_ecu_isolate:{choice:"Defect confirmed and corrected",recordedAt:"2026-01-01T00:01:00Z"},
  functional_ecu_retest:{choice:"Original voltage fault corrected; loaded tests pass",recordedAt:"2026-01-01T00:02:00Z",measurements:measured("Loaded return-side voltage drop (V)","0.8 V","",0.2)}
 };
 const record={vehicle,workflowId:"fault_guidance_ecu",entries};
 let rec=analyzeDiagnosticCase(record,plan.steps).recommendation;
 assert.equal(rec.state,"hold");assert.equal(rec.stepId,"functional_ecu_retest");
 entries.functional_ecu_verify={choice:"Repair and original test verified",recordedAt:"2026-01-01T00:03:00Z"};
 rec=analyzeDiagnosticCase(record,plan.steps).recommendation;
 assert.equal(rec.state,"hold");assert.equal(rec.stepId,"functional_ecu_retest");
 entries.functional_ecu_retest.measurements=measured("Loaded return-side voltage drop (V)","0.1 V","",0.2);
 assert.equal(analyzeDiagnosticCase(record,plan.steps).recommendation.state,"review");
}

{
 const {currentMackDifferenceAssessment,guMeasurementConflict,mackComparisonConfig,compareMackReadings,assessIndividualReading}=await import("../js/mack-measurement-profiles.js");
 const {evaluateRecordedLimit}=await import("../js/electrical-measurement-evidence.js");
 const vehicle={make:"Mack"},condition="Comparable documented test",source="Synthetic test criterion; not OEM";
 function compared(code,id,a,b,max){
  const config=mackComparisonConfig({code},vehicle,{id}),values={[config.first]:a,[config.second]:b},result=compareMackReadings(config,values,true);
  const limit={upper:String(max),unit:result.unit,source,condition,confirmed:true,origin:"technician-entered"};
  return {mackTestEvidence:{condition,values,comparison:{sameCondition:true,...result,limit,assessment:evaluateRecordedLimit({...limit,reading:result.difference})}}};
 }
 const cases=[
 ["P004607","functional_turbo_compare","Actuator tracks command but boost response abnormal","50 %","30 %","48 %",5],
 ["P040100","functional_egr_compare","Valve and physical flow response normal; feedback implausible","50 %","30 %","48 %",5],
 ["P004607","functional_turbo_retest","Original condition meets applicable criteria","50 %","30 %","48 %",5],
 ["P040100","functional_egr_retest","Original condition meets applicable criteria","50 %","30 %","48 %",5],
 ["P010800","functional_mapHigh_retest","Original condition meets applicable criteria","100 kPa","80 kPa","98 kPa",5],
 ["P011700","functional_ectLow_retest","Original condition meets applicable criteria","20 °C","40 °C","22 °C",5],
 ["P050700","functional_idle_retest","Original condition meets applicable criteria","600 rpm","800 rpm","610 rpm",20],
 ["P056200","functional_ecu_retest","Original voltage fault corrected; loaded tests pass","12 V","9 V","11.9 V",0.3],
 ["P008700","functional_fuel_retest","Original condition meets applicable criteria","100 bar","80 bar","98 bar",5],
 ["P228F00","functional_regulator_retest","Original condition meets applicable criteria","100 bar","80 bar","98 bar",5],
 ["P20E800","def_pressure_test","Pressure meets OEM criteria","500 kPa","400 kPa","490 kPa",20],
 ["P20E800","def_pressure_verify","Cause and repair verified","500 kPa","400 kPa","490 kPa",20]
 ];
 for(const [code,id,choice,a,b,good,max] of cases){
  const failed=compared(code,id,a,b,max);
  assert.equal(currentMackDifferenceAssessment(id,failed.mackTestEvidence).relation,"above");
  assert.match(guMeasurementConflict(id,choice,failed),/exceeds the confirmed entered tolerance/);
  assert.equal(guMeasurementConflict(id,choice,compared(code,id,a,good,max)),null);
  assert.equal(guMeasurementConflict(id,"Unrelated observation",failed),null);
  for(const mutate of [x=>x.comparison.limit.confirmed=false,x=>x.condition="Changed",x=>x.comparison.sameCondition=false,x=>x.comparison.difference=0,x=>x.comparison.assessment.relation="within",x=>x.comparison.limit.unit="unrelated",x=>x.comparison.limit.upper="",x=>x.values[Object.keys(x.values)[1]]=good]){
   const stale=structuredClone(failed);mutate(stale.mackTestEvidence);
   assert.equal(guMeasurementConflict(id,choice,stale),null,id);
  }
 }
 for(const [id,choice,label,raw,unit,lo,hi] of [
 ["functional_mapHigh_compare","Supply and return meet criteria; signal or pressure data abnormal","Documented supply voltage (V)","2 V","v",4,6],
 ["functional_ahiFuel_compare","Fuel supply acceptable; AHI command or response abnormal","Actual fuel supply pressure / applicable limit","2 psi","psi",4,6],
 ["functional_ahiPurge_retest","Original condition meets applicable criteria","Documented air supply pressure / applicable limit","2 psi","psi",4,6],
 ["def_pressure_test","Pressure meets OEM criteria","Actual DEF pressure","2 psi","psi",4,6]]){
  const measurement={mackTestEvidence:{condition,specification:source,values:{[label]:raw},individualAssessment:{label,...assessIndividualReading(raw,unit,lo,hi,source,condition,true)}}};
  assert.match(guMeasurementConflict(id,choice,measurement),/Reconcile the observation/);
 }
 const def=getDefPressureGuidance({code:"P20E800"},"Mack");
 const entries={def_pressure_isolate:{choice:"Defect confirmed and corrected",recordedAt:"2026-01-01T00:01:00Z"},def_pressure_test:{choice:"Pressure meets OEM criteria",recordedAt:"2026-01-01T00:02:00Z",measurements:compared("P20E800","def_pressure_test","500 kPa","400 kPa",20)}};
 const record={vehicle,workflowId:"fault_guidance_def",entries};
 assert.equal(analyzeDiagnosticCase(record,def.steps).recommendation.state,"hold");
 entries.def_pressure_verify={choice:"Cause and repair verified",recordedAt:"2026-01-01T00:03:00Z"};
 assert.equal(analyzeDiagnosticCase(record,def.steps).recommendation.stepId,"def_pressure_test");
 entries.def_pressure_test.measurements=compared("P20E800","def_pressure_test","500 kPa","490 kPa",20);
 assert.equal(analyzeDiagnosticCase(record,def.steps).recommendation.state,"review");
 assert.equal(analyzeDiagnosticCase({...record,entries:{def_pressure_verify:entries.def_pressure_verify}},def.steps).recommendation.state,"hold");
 entries.def_pressure_test.recordedAt="2026-01-01T00:00:00Z";
 assert.equal(analyzeDiagnosticCase(record,def.steps).recommendation.state,"hold");
 const turbo=getMackFunctionalFaultGuidance({code:"P004607"},"Mack");
 const turboEntries={functional_turbo_isolate:{choice:"Defect confirmed and corrected",recordedAt:"2026-01-01T00:01:00Z"},functional_turbo_retest:{choice:"Original condition meets applicable criteria",recordedAt:"2026-01-01T00:02:00Z",measurements:compared("P004607","functional_turbo_retest","50 %","30 %",5)},functional_turbo_verify:{choice:"Repair and original test verified",recordedAt:"2026-01-01T00:03:00Z"}};
 assert.equal(analyzeDiagnosticCase({vehicle,workflowId:"fault_guidance_turbo",entries:turboEntries},turbo.steps).recommendation.state,"hold");
 turboEntries.functional_turbo_retest.measurements=compared("P004607","functional_turbo_retest","50 %","48 %",5);
 assert.equal(analyzeDiagnosticCase({vehicle,workflowId:"fault_guidance_turbo",entries:turboEntries},turbo.steps).recommendation.state,"hold");
}

{
 const timestamp=n=>new Date(Date.UTC(2026,0,1,0,n)).toISOString();
 const observation=(choice,n)=>({choice,recordedAt:timestamp(n)});
 const base={circuit_isolate:observation("Defect confirmed and corrected",1),circuit_retest:observation("Original failed test now meets OEM criteria",2),circuit_verify:observation("Cause and repair verified",3)};
 const review=entries=>analyzeDiagnosticCase({entries},genericDoser.steps).recommendation;
 assert.equal(review(base).state,"review");
 assert.equal(review({...base,circuit_isolate:observation("Defect confirmed and corrected",4),circuit_verify:observation("Cause and repair verified",5)}).state,"hold");
 assert.equal(review({...base,circuit_test:observation("Harness or connector fails applicable test",4),circuit_verify:observation("Cause and repair verified",5)}).state,"hold");
 assert.equal(review({...base,circuit_retest:{choice:base.circuit_retest.choice}}).state,"hold");
 assert.equal(review({...base,circuit_retest:{...base.circuit_retest,skipped:true}}).state,"hold");
 assert.equal(review({...base,circuit_isolate:{...base.circuit_isolate,skipped:true}}).state,"hold");
 assert.equal(review({circuit_related:observation("Related circuit defect corrected",1),circuit_retest:base.circuit_retest,circuit_verify:base.circuit_verify}).state,"review");
 const {mackComparisonConfig,compareMackReadings,assessIndividualReading}=await import("../js/mack-measurement-profiles.js");
 const {evaluateRecordedLimit}=await import("../js/electrical-measurement-evidence.js");
 const condition="Documented original condition",source="Synthetic test limit; not OEM",vehicle=pBase.vehicle;
 function railReadings(id,actual){
  const config=mackComparisonConfig({code:"P016F00"},vehicle,{id});
  assert.ok(config);
  const values={[config.first]:"100 bar",[config.second]:actual},result=compareMackReadings(config,values,true);
  const limit={upper:"5",unit:"bar",source,condition,confirmed:true,origin:"technician-entered"};
  return {mackTestEvidence:{condition,values,comparison:{...result,sameCondition:true,limit,assessment:evaluateRecordedLimit({...limit,reading:result.difference})}}};
 }
 const high="p016f_high_side",verify="p016f_verify";
 const highPass="Actual rail pressure tracks commanded within OEM specification",verified="Cause and repair verified under original conditions";
 const highResult={...observation(highPass,2),measurements:railReadings(high,"80 bar")};
 const repair=observation("Specific high-pressure fault repaired",1);
 const result=entries=>analyzeDiagnosticCase({...pBase,entries},p016f.steps).recommendation;
 assert.equal(result({[high]:highResult}).state,"hold");
 assert.equal(result({[high]:highResult}).stepId,high);
 assert.equal(result({[high]:{...highResult,measurements:railReadings(high,"98 bar")}}).stepId,verify);
 assert.equal(result({p016f_high_side_isolate:repair,[high]:highResult,[verify]:observation(verified,3)}).stepId,high);
 assert.equal(result({p016f_high_side_isolate:repair,[verify]:{...observation(verified,3),measurements:railReadings(verify,"80 bar")}}).state,"hold");
 assert.equal(result({p016f_high_side_isolate:repair,[verify]:{...observation(verified,3),measurements:railReadings(verify,"98 bar")}}).state,"review");
 assert.equal(result({[high]:highResult,p016f_high_side_isolate:observation("Specific high-pressure fault repaired",3),[verify]:{...observation(verified,4),measurements:railReadings(verify,"98 bar")}}).state,"review");
 const label="Actual low-side fuel pressure",raw="5 psi";
 const lowMeasurement={mackTestEvidence:{condition,specification:source,values:{[label]:raw},individualAssessment:{label,...assessIndividualReading(raw,"psi",10,20,source,condition,true)}}};
 const lowEntries={p016f_low_side_isolate:observation("Defect confirmed and corrected",1),p016f_low_side_retest:{...observation("Low-side pressure meets OEM specification under the original fault conditions",2),measurements:lowMeasurement},[verify]:observation(verified,3)};
 assert.equal(result(lowEntries).stepId,"p016f_low_side_retest");
 assert.equal(result(lowEntries).state,"hold");
}

{
 const {rankFaults,correlateFaults,sharedInspectionReference}=await import("../js/dcc-fault-queue.js");
 const {getCircuitFaultGuidance}=await import("../js/fault-guidance-routing.js");
 const vehicle={make:"Mack",year:"2019",model:"Anthem",engine:"MP8",emissions:"US17"};
 const row=(code,controller="EMS",status="active",verified=false)=>({fault:{code,controller,status},verified});
 const map=row("P010800"),ect=row("P011700"),unrelated=row("P106063");
 const related=correlateFaults([map,ect,unrelated],vehicle);
 assert.equal(related.length,1);
 assert.equal(related[0].kind,"shared-circuit-review");
 assert.equal(related[0].status,"current");
 assert.match(related[0].reason,/not automatically/);
 assert.equal(rankFaults([unrelated,map,ect],vehicle).find(x=>x.fault===unrelated.fault).priority,20);
 assert.equal(rankFaults([unrelated,map,ect],vehicle).find(x=>x.fault===map.fault).priority,20);
 assert.equal(correlateFaults([map,row("P011700","ACM")],vehicle).length,0);
 assert.equal(correlateFaults([map,row("P011700","")],vehicle)[0].status,"confirm-status");
 assert.equal(correlateFaults([map,row("P011700","EMS","intermittent")],vehicle)[0].status,"confirm-status");
 assert.equal(correlateFaults([map,row("P011700","EMS","inactive")],vehicle).length,0);
 assert.equal(correlateFaults([map,row("P011700","EMS","active",true)],vehicle).length,0);
 assert.equal(correlateFaults([map,map,ect],vehicle).length,0);
 assert.equal(correlateFaults([map,ect],{make:"Volvo"}).length,0);
 const source={id:"nox1",code:"P220013",controller:"EMS",status:"active"},target={id:"nox2",code:"P220513",controller:"EMS",status:"active"};
 const plans=Object.fromEntries([source,target].map(f=>["fault_guidance_"+f.id,getCircuitFaultGuidance(f,"Mack")]));
 const step=plans.fault_guidance_nox2.steps.find(s=>s.id==="circuit_inspect");
 const confirmed={choice:"Applicable circuit and procedure confirmed",recordedAt:"2026-12-12T10:00:00Z"};
 const inspection={choice:"No visible defect; continue circuit test",notes:"Documented connector and harness checked",recordedAt:"2026-12-12T10:10:00Z"};
 const record={id:"nox-case",vehicle,workflowId:"fault_guidance_nox2",activeFaultId:"nox2",faultEvidenceVersion:1,guidedFaultFlows:plans,entries:{scan:{faultCodes:[source,target]},"fault_guidance_nox1::circuit_confirm":confirmed,"fault_guidance_nox2::circuit_confirm":confirmed,"fault_guidance_nox1::circuit_inspect":inspection}};
 assert.equal(sharedInspectionReference(record,step)?.sourceCode,"P220013");
 assert.equal(record.entries["fault_guidance_nox2::circuit_inspect"],undefined);
 for(const changes of [
 {"fault_guidance_nox1::circuit_confirm":{...confirmed,skipped:true}},
 {"fault_guidance_nox2::circuit_confirm":{...confirmed,skipped:true}},
 {"fault_guidance_nox2::circuit_confirm":{...confirmed,recordedAt:"invalid"}},
 {"fault_guidance_nox2::circuit_inspect":{skipped:true}},
 {"fault_guidance_nox2::circuit_inspect":{evidence:[{id:"photo-2"}]}},

 {"fault_guidance_nox1::circuit_confirm":{...confirmed,updatedAt:"2026-12-12T10:20:00Z"}},
 {"fault_guidance_nox2::circuit_inspect":{measurements:{actual:"Independent reading"}}},
 {"fault_guidance_nox2::circuit_inspect":{notes:"Independent inspection underway"}},
 {hard_start_fuel:{choice:"Supply defect corrected"}},
 {hard_start_fuel:{choice:"Supply restored"}},
 {"fault_guidance_nox1::circuit_retest":{choice:"Original failed test now meets OEM criteria"}}
 ])assert.equal(sharedInspectionReference({...record,entries:{...record.entries,...changes}},step),null,JSON.stringify(changes));
 assert.equal(sharedInspectionReference({...record,verification:"verified"},step),null);
}

// Controller-scoped correlation with repeated code strings: one unambiguous
// candidate is advisory only; the original conservative ranking is preserved.
{
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 const v={make:"Mack"},row=(code,controller,status="active",verified=false)=>({fault:{code,controller,status},verified});
 const low=row("P008A00","EMS"),other=row("P008A00","ACM"),rail=row("P008700","EMS"),unrelated=row("P106063","TCM");
 const rows=[rail,other,unrelated,low];
 const pair=correlateFaults(rows,v);
 assert.equal(pair.length,1);assert.equal(pair[0].status,"confirm-status");assert.deepEqual(pair[0].faults,[low.fault,rail.fault]);assert.match(pair[0].reason,/another controller/);
 const ranked=rankFaults(rows,v);assert.equal(ranked.length,4);assert.deepEqual(ranked.map(r=>r.fault),rows.map(r=>r.fault));assert.ok(ranked.every(r=>r.priority===20));
 assert.equal(rankFaults([rail,low],v)[0].fault,low.fault);
 for(const candidate of [row("P008A00",""),row("P008A00","ems"),row("P008A00","EMS","intermittent")])assert.equal(correlateFaults([low,candidate,rail],v).length,0);
 assert.equal(correlateFaults([low,other,row("P008700","EMS","unknown")],v).length,0);
 assert.equal(correlateFaults(rows,{make:"Volvo"}).length,0);
 const nox=row("P220013","EMS"),scr=row("P20EE00","EMS"),acm=row("P220013","ACM");
 assert.deepEqual(correlateFaults([nox,scr,acm],v)[0].faults,[nox.fault,scr.fault]);
 assert.equal(correlateFaults([nox,scr,acm],v)[0].status,"confirm-status");assert.ok(rankFaults([nox,scr,acm],v).every(r=>r.priority===20));
 assert.equal(correlateFaults([nox,scr,acm,row("P20EE00","ACM")],v).length,0);
 const map=row("P010800","EMS"),temp=row("P011700","EMS");
 assert.deepEqual(correlateFaults([map,temp,row("P010800","ACM")],v)[0].faults,[map.fault,temp.fault]);
 assert.equal(correlateFaults([map,temp,row("P010800","ACM")],v)[0].status,"confirm-status");
 assert.equal(correlateFaults([map,temp,row("P010800","EMS")],v).length,0);
 assert.equal(correlateFaults([row("U010087","EMS"),row("U010087","ACM"),row("U010000","TCM")],v).length,0);
 assert.equal(correlateFaults([low,other,{...rail,verified:true}],v).length,0);
}

// Generic code guidance must not turn a stale, skipped or undated correction into verification.
{
 const e=(choice,n,extra={})=>({choice,recordedAt:"2026-12-13T12:"+String(n).padStart(2,"0")+":00Z",...extra});
 const decide=entries=>analyzeDiagnosticCase({workflowId:"fault_guidance_test",entries},genericSteps).recommendation;
 const fixed=e("Defect confirmed and corrected",2),verified=e("Cause and repair verified",5);
 assert.equal(decide({fault_isolate:fixed,fault_verify:verified}).state,"review");
 for(const correction of [{choice:fixed.choice},{...fixed,skipped:true},e(fixed.choice,6)])assert.notEqual(decide({fault_isolate:correction,fault_verify:verified}).state,"review");
 assert.notEqual(decide({fault_isolate:fixed,fault_verify:{choice:verified.choice}}).state,"review");
 assert.notEqual(decide({fault_isolate:fixed,fault_verify:{...verified,skipped:true}}).state,"review");
 for(const [id,choice] of [["fault_confirm","Definition or applicability uncertain"],["fault_test","Abnormal result / discrepancy found"]]){
  const result=decide({fault_isolate:fixed,[id]:e(choice,3),fault_verify:verified});assert.equal(result.state,"hold");assert.equal(result.stepId,id);
 }
}

{
 const {correlateFaults}=await import("../js/dcc-fault-queue.js");
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const vehicle={make:"Mack"};
 const row=(code,controller,status="active")=>({fault:{code,controller,status}});
 const pair=(a,b,v=vehicle)=>correlateFaults([a,b],v);
 assert.equal(pair(row("P056200","ACM"),row("U02A200","ACM"))[0].status,"current");
 assert.equal(pair(row("P056200","EMS"),row("U02A200","ACM"))[0].status,"confirm-status");
 assert.equal(pair(row("P056200","ACM"),row("U02A200","ACM","inactive")).length,0);
 assert.equal(pair(row("P056200","ACM"),row("U02A200","ACM"),{make:"Volvo"}).length,0);
 for(const code of ["U114600","U010000"]){
  const plan=getMackFunctionalFaultGuidance({code},"Mack");
  const original=getMackFunctionalFaultGuidance({code:"U010087"},"Mack");
  for(const id of ["network_shared_first","network_distribution_first","network_feed_first","network_switch_first"]){
   assert.deepEqual(plan.steps.find(s=>s.id==="functional_"+id),original.steps.find(s=>s.id==="functional_"+id));
   assert.deepEqual(mackMeasurementFields({code},vehicle,{id:"functional_"+id}),mackMeasurementFields({code:"U010087"},vehicle,{id:"functional_"+id}));
  }
  assert.equal(outcome(code,[["network_confirm","Engine ECU and aftertreatment ECU both offline; other controllers respond"]]).stepId,"functional_network_shared_first");
  assert.equal(outcome(code,[["network_shared_first","No power at supply fuse inputs / external fuse box"]]).stepId,"functional_network_distribution_first");
  assert.equal(outcome(code,[["network_distribution_first","Main incoming battery feed missing"]]).stepId,"functional_network_feed_first");
  assert.equal(outcome(code,[["network_compare","All relevant controllers respond; no crank remains"]]).state,"hold");
  assert.equal(outcome(code,[["network_verify","Repair and original test verified"]]).state,"hold");
  const selection=resolveExistingFaultGuidance({code},{vehicle});
  assert.equal(selection.procedureConfidence,"unverified");
  const step=plan.steps.find(s=>s.id==="functional_network_shared_first");
  assert.deepEqual(stepBulletins({code},vehicle,step,plan).map(r=>r.id),["K43056254"]);
  assert.deepEqual(stepBulletins({code:"U010087"},vehicle,step,plan),[]);
 }
 const code="U02A200",selection=resolveExistingFaultGuidance({code},{vehicle}),plan=selection.plan;
 assert.equal(selection.procedureConfidence,"source-referenced");
 assert.equal(selection.applicability,"unconfirmed");
 assert.ok(!plan.steps.some(s=>s.id==="functional_network_shared_first"));
 assert.equal(outcome(code,[["network_confirm","Several ACM smart sensors missing or ACM supply faults present"]]).stepId,"functional_network_first");
 const first=plan.steps.find(s=>s.id==="functional_network_first");
 assert.match(first.instruction,/ACM loaded|loaded ground drops/);
 assert.ok(mackMeasurementFields({code},vehicle,first).includes("Reductant quality module feed voltage (V)"));
 assert.deepEqual(stepBulletins({code},vehicle,first,plan).map(r=>r.id),["GDC21-001"]);
 assert.deepEqual(stepBulletins({code},vehicle,plan.steps[0],plan).map(r=>r.id),["GDC21-008"]);
 assert.deepEqual(stepBulletins({code:"U02A2"},vehicle,plan.steps[0],plan),[]);
 assert.deepEqual(stepBulletins({code},{make:"Volvo"},plan.steps[0],plan),[]);
}

{
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const vehicle={make:"Mack"},fault={code:"P24D100"},step={id:"functional_pmRegen_second"};
 assert.equal(focusedWiringTarget(vehicle,fault,step)?.workflow,"smart_sensor");
 assert.equal(focusedWiringTarget(vehicle,fault,{id:"functional_pmRegen_first"}),null);
 assert.equal(focusedWiringTarget(vehicle,{code:"P24D113"},step),null);
 assert.equal(focusedWiringTarget({make:"Volvo"},fault,step),null);
 assert.ok(mackMeasurementFields(fault,vehicle,step).includes("Documented supply reading"));
 assert.equal(outcome("P24D100",[["pmRegen_compare","Inactive only; current repair conditions not established"]]).state,"hold");
 assert.equal(outcome("P24D100",[["pmRegen_compare","Repeat failures or applicable exhaust contamination concern"]]).stepId,"functional_pmRegen_contamination");
 assert.equal(outcome("P24D100",[["pmRegen_verify","Repair and original test verified"]]).state,"hold");
}

{
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 const vehicle={make:"Mack"},row=(code,controller="EMS",status="active",verified=false)=>({fault:{code,controller,status},verified});
 const outlet=["P22FE00","P229E13","P22A313"].map(code=>row(code));
 const unrelated=row("P220013");
 const all=[...outlet,unrelated];
 const pairs=correlateFaults(all,vehicle);
 assert.equal(pairs.length,3);
 assert.ok(pairs.every(p=>p.kind==="shared-circuit-review"&&p.status==="current"&&!p.faults.includes(unrelated.fault)));
 assert.ok(rankFaults(all,vehicle).every(p=>p.priority===20));
 assert.equal(correlateFaults([outlet[0],row("P229E13","ACM")],vehicle).length,0);
 assert.equal(correlateFaults([outlet[0],row("P229E13","")],vehicle)[0].status,"confirm-status");
 assert.equal(correlateFaults([outlet[0],row("P229E13","EMS","inactive")],vehicle).length,0);
 assert.equal(correlateFaults([outlet[0],row("P229E13","EMS","active",true)],vehicle).length,0);
 assert.equal(correlateFaults(outlet,{make:"Volvo"}).length,0);
 assert.equal(correlateFaults([outlet[0],outlet[0],outlet[1]],vehicle).length,0);
}

{
 const {sharedPowerReferences}=await import("../js/dcc-fault-queue.js");
 const vehicle={make:"Mack",year:"2019",model:"Anthem",engine:"MP8",emissions:"US17+OBD18"};
 const faults=[{id:"v",code:"U010087",controller:"VECU",status:"active"},{id:"a",code:"U114600",controller:"ACM",status:"active"},{id:"b",code:"U010000",controller:"ACM",status:"confirmed"}];
 const flows=Object.fromEntries(faults.map(f=>["fault_guidance_"+f.id,getMackFunctionalFaultGuidance(f,"Mack")]));
 const id=f=>"fault_guidance_"+f;
 const entry=(choice,minute,values)=>({choice,recordedAt:new Date(Date.UTC(2026,11,14,12,minute)).toISOString(),...(values?{measurements:{mackTestEvidence:{values,condition:"Synthetic fixture: key on, same load",specification:"Fixture wiring procedure A"}}}:{})});
 const dual="Engine ECU and aftertreatment ECU both offline; other controllers respond";
 const stages=[
 ["shared_first","No power at supply fuse inputs / external fuse box",{"Battery-post voltage (V)":"12.5 V","Documented shared connection (if any)":"Fixture junction","EMS fuse input voltage (V)":"0 V","ACM fuse input voltage (V)":"0 V"}],
 ["distribution_first","Main incoming battery feed missing",{"Battery-post voltage (V)":"12.5 V","Documented fuse-box supply terminal":"Fixture terminal","Main incoming fuse-box voltage (V)":"0 V"}],
 ["feed_first","Broken cable / open connection found at firewall pass-through",{"Battery-post voltage (V)":"12.5 V","Upstream connection / test point":"Fixture pass-through","Voltage before connection (V)":"12.5 V","Voltage after connection (V)":"0 V"}],
 ["switch_first","Switching or enable circuit defect proven",{"Switching device / circuit ID":"Fixture switch","Input voltage (V)":"12.5 V","Command / enable state":"Enabled","Return test result":"Fixture return checked","Switched output voltage (V)":"0 V"}]
 ];
 const key=(f,n)=>id(f)+"::functional_network_"+n;
 for(const [index,[name,choice,values]] of stages.entries()){
  const entries={scan:{faultCodes:faults},[key("v","confirm")]:entry(dual,0),[key("a","confirm")]:entry(dual,0)};
  for(const f of ["v","a"]){
   if(index>0)entries[key(f,"shared_first")]=entry(stages[0][1],1);
   if(index>1)entries[key(f,"distribution_first")]=entry(index===3?"Incoming battery feed present; switched circuits dead":stages[1][1],2);
  }
  entries[key("v",name)]=entry(choice,3,values);
  const record={id:"power-case",vehicle,workflowId:id("a"),activeFaultId:"a",faultEvidenceVersion:1,guidedFaultFlows:flows,entries};
  const step=flows[id("a")].steps.find(s=>s.id==="functional_network_"+name);
  assert.ok(step,name);
  const snapshot=JSON.stringify(record);
  const refs=sharedPowerReferences(record,step);
  assert.equal(refs.length,1,name);
  assert.equal(refs[0].sourceCode,"U010087");
  assert.ok(refs[0].readings.some(([,v])=>v==="0 V"),name);
  assert.equal(Object.hasOwn(refs[0],"observation"),false);
  assert.equal(JSON.stringify(record),snapshot,"References never modify evidence");
  const mutate=fn=>{const copy=structuredClone(record);fn(copy);return sharedPowerReferences(copy,step);};
  for(const existing of [{notes:"Independent notes"},{evidence:[{id:"photo"}]},{skipped:true},{measurements:{actual:0}},{choice:"Own observation"}]){
   assert.deepEqual(mutate(c=>c.entries[key("a",name)]=existing),[]);
  }
  assert.deepEqual(mutate(c=>c.vehicle.make="Volvo"),[]);
  assert.deepEqual(mutate(c=>c.vehicle.engine=""),[]);
  assert.deepEqual(mutate(c=>c.faultEvidenceReviewRequired=true),[]);
  assert.deepEqual(mutate(c=>c.repairPerformed="Repair recorded"),[]);
  assert.deepEqual(mutate(c=>c.entries[key("v","retest")]=entry("Retest incomplete",4)),[]);
  assert.deepEqual(mutate(c=>c.entries[key("v","confirm")]=entry("Engine ECU responds",0)),[]);
  assert.deepEqual(mutate(c=>c.entries[key("a","compare")]=entry("Source online or event historical",4)),[]);
  assert.deepEqual(mutate(c=>c.entries[key("v","confirm")].recordedAt="invalid"),[]);
  assert.deepEqual(mutate(c=>c.entries[key("v",name)].recordedAt="invalid"),[]);
  assert.deepEqual(mutate(c=>c.entries[key("v",name)].measurements.mackTestEvidence.condition=""),[]);
  assert.deepEqual(mutate(c=>c.entries[key("v",name)].measurements.mackTestEvidence.specification=""),[]);
  assert.deepEqual(mutate(c=>c.entries.scan.faultCodes[0].controller="ACM"),[]);
  assert.deepEqual(mutate(c=>c.entries.scan.faultCodes[0].status="inactive"),[]);
  assert.deepEqual(mutate(c=>c.entries.scan.faultCodes.push({...faults[0],id:"duplicate"})),[]);
  assert.deepEqual(mutate(c=>c.guidedFaultFlows[id("v")].routingVersion=99),[]);
  assert.deepEqual(mutate(c=>{c.entries["superseded::7::"+key("v",name)]=c.entries[key("v",name)];delete c.entries[key("v",name)];}),[]);
  assert.deepEqual(sharedPowerReferences(record,{...step,instruction:"different procedure"}),[]);
  if(index>0)assert.deepEqual(mutate(c=>delete c.entries[key("a","shared_first")]),[]);
  if(index>1)assert.deepEqual(mutate(c=>delete c.entries[key("v","distribution_first")]),[]);
 }
}

{
 const {correlateFaults,rankFaults,aftertreatmentReferences}=await import("../js/dcc-fault-queue.js");
 const {getMackFunctionalFaultGuidance}=await import("../js/mack-functional-fault-guidance.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const vehicle={make:"Mack",year:"2019",model:"Anthem",engine:"MP8",emissions:"US17+OBD18"};
 const outletCodes=["P22FE00","P229E13","P220F93","P225E00","P22A600","P22A313"];
 const row=(code,controller="EMS",status="active",verified=false)=>({fault:{code,controller,status},verified});
 for(const code of outletCodes){
  const a=row(code),b=row("P20EE00");
  assert.equal(correlateFaults([b,a],vehicle)[0].status,"current",code);
  assert.equal(rankFaults([b,a],vehicle)[0].fault,a.fault,code);
  assert.equal(correlateFaults([row(code,"ACM"),row("P20EE00","ACM")],vehicle)[0].status,"confirm-status");
  assert.equal(correlateFaults([a,row("P20EE00","ACM")],vehicle)[0].status,"confirm-status");
  assert.equal(correlateFaults([a,row("P20EE00","")],vehicle)[0].status,"confirm-status");
  assert.equal(correlateFaults([a,row("P20EE00","EMS","intermittent")],vehicle)[0].status,"confirm-status");
  assert.equal(correlateFaults([a,row("P20EE00","EMS","inactive")],vehicle).length,0);
  assert.equal(correlateFaults([a,row("P20EE00","EMS","active",true)],vehicle).length,0);
  assert.equal(correlateFaults([a,b],{make:"Volvo"}).length,0);
  assert.equal(correlateFaults([a,a,b],vehicle).length,0);
 }
 const faults=[["scr","P20EE00"],["induce","P103C00"],["def","P20E800"],["nox","P225E00"]].map(([id,code])=>({id,code,controller:"EMS",status:"active"}));
 const flowId=id=>"fault_guidance_"+id;
 const plans=Object.fromEntries(faults.map(f=>[flowId(f.id),f.code==="P20E800"?getDefPressureGuidance(f,"Mack"):getMackFunctionalFaultGuidance(f,"Mack")]));
 const e=(choice,minute,values)=>({choice,recordedAt:new Date(Date.UTC(2026,11,14,12,minute)).toISOString(),...(values?{measurements:{mackTestEvidence:{values,condition:"Synthetic fixture conditions",specification:"Synthetic procedure reference"}}}:{})});
 const stage=(id,s)=>plans[flowId(id)].steps.find(step=>step.id===s);
 const key=(id,s)=>flowId(id)+"::"+s;
 const confirms={scr:"functional_scrEfficiency_confirm",induce:"functional_scrInducement_confirm",def:"def_pressure_confirm",nox:"functional_outletNox_confirm"};
 const entries={scan:{faultCodes:faults}};
 for(const [id,s] of Object.entries(confirms))entries[key(id,s)]=e(id==="def"?"Definition and applicable test confirmed":"Applicable definition and test procedure confirmed",0);
 const scrStep=stage("scr","functional_scrEfficiency_compare"),induceStep=stage("induce","functional_scrInducement_compare");
 const defKey=key("def","def_pressure_test"),noxKey=key("nox","functional_outletNox_compare"),scrKey=key("scr",scrStep.id);
 entries[defKey]=e("Pressure builds but cannot be maintained",1,{"Requested DEF pressure":"500 kPa","Actual DEF pressure":"0 kPa","Build / hold duration":"Fixture duration","Fluid temperature":"Fixture temperature","Applicable pressure / duration limits":"Fixture criteria"});
 entries[noxKey]=e("Outlet evaluation passes or only inlet fails",2,{"Applicable operation / service direction":"Fixture evaluation","NOx2 readiness / test conditions":"Ready in fixture","Outlet evaluation verdict":"Outlet passes; inlet concern remains"});
 const record={id:"scr-case",vehicle,workflowId:flowId("scr"),activeFaultId:"scr",faultEvidenceVersion:1,guidedFaultFlows:plans,entries};
 const snapshot=JSON.stringify(record),refs=aftertreatmentReferences(record,scrStep);
 assert.deepEqual(refs.map(ref=>ref.sourceCode),["P225E00","P20E800"]);
 assert.ok(refs[1].readings.some(([k,v])=>k==="Actual DEF pressure"&&v==="0 kPa"));
 assert.ok(refs.every(ref=>!Object.hasOwn(ref,"observation")));
 assert.equal(JSON.stringify(record),snapshot);
 assert.ok(mackMeasurementFields(faults[0],vehicle,scrStep).includes("SCR monitor status / verdict"));
 const mutate=fn=>{const copy=structuredClone(record);fn(copy);return aftertreatmentReferences(copy,scrStep);};
 for(const existing of [{notes:"Independent note"},{evidence:[{id:"photo"}]},{choice:"Own observation"},{skipped:true},{measurements:{actual:0}}])assert.deepEqual(mutate(c=>c.entries[scrKey]=existing),[]);
 assert.deepEqual(mutate(c=>c.vehicle.make="Volvo"),[]);
 assert.deepEqual(mutate(c=>c.vehicle.engine=""),[]);
 assert.deepEqual(mutate(c=>c.faultEvidenceReviewRequired=true),[]);
 assert.deepEqual(mutate(c=>c.repairPerformed="Repair recorded"),[]);
 assert.deepEqual(mutate(c=>c.entries[key("scr",confirms.scr)].choice="Definition, configuration or safe setup uncertain"),[]);
 assert.equal(mutate(c=>c.entries[defKey].measurements.mackTestEvidence.specification="").length,1);
 assert.equal(mutate(c=>c.entries[defKey].measurements.mackTestEvidence.values["Actual DEF pressure"]="").length,1);
 assert.equal(mutate(c=>c.entries[noxKey].recordedAt="invalid").length,1);
 assert.equal(mutate(c=>c.entries[key("def",confirms.def)].recordedAt="2026-12-14T12:05:00Z").length,1);
 assert.equal(mutate(c=>c.entries.scan.faultCodes[2].controller="ACM").length,1);
 assert.equal(mutate(c=>c.entries.scan.faultCodes[2].status="inactive").length,1);
 assert.equal(mutate(c=>c.entries.scan.faultCodes.push({...faults[2],id:"duplicate"})).length,1);
 assert.equal(mutate(c=>c.guidedFaultFlows[flowId("def")].routingVersion=99).length,1);
 assert.equal(mutate(c=>{c.entries["superseded::2::"+defKey]=c.entries[defKey];delete c.entries[defKey];}).length,1);
 assert.deepEqual(aftertreatmentReferences(record,{...scrStep,instruction:"different test"}),[]);
 const next={...record,activeFaultId:"induce",workflowId:flowId("induce"),entries:{...entries,[scrKey]:e("DEF supply meets criteria; NOx or conversion evidence abnormal",3,{"SCR monitor status / verdict":"Fixture assessment failed","Inlet NOx (ppm)":"Fixture reading","Outlet NOx (ppm)":"Fixture reading"})}};
 const prior=aftertreatmentReferences(next,induceStep);
 assert.deepEqual(prior.map(ref=>ref.sourceCode),["P20EE00"]);
 assert.ok(prior[0].readings.some(([k,v])=>k==="SCR monitor status / verdict"&&v==="Fixture assessment failed"));
 const incomplete=structuredClone(next);delete incomplete.entries[scrKey].measurements.mackTestEvidence.values["SCR monitor status / verdict"];
 assert.deepEqual(aftertreatmentReferences(incomplete,induceStep),[]);
 const invalid=structuredClone(next);invalid.entries[scrKey].choice="Applicable SCR monitor incomplete or test conditions invalid";
 assert.deepEqual(aftertreatmentReferences(invalid,induceStep),[]);
}

 // Exact electrical handoff only; keep readings tied to their original fault.
{
 const {focusedWiringTarget,focusedHandoffContext}=await import("../js/focused-electrical-handoff.js");
 const {createFocusedDiagnosticHandoff,isValidHandoff}=await import("../js/diagnostic-handoff.js");
 const {getMackFunctionalFaultGuidance}=await import("../js/mack-functional-fault-guidance.js");
 const vehicle={make:"Mack",year:"2019",model:"Anthem",engine:"MP8",emissions:"US17+OBD18"};
 for(const code of ["P22FE00","P229E13","P220F93","P225E00","P22A600","P22A313"]){
  const fault={id:"outlet",code,controller:"EMS",status:"active"},flow="fault_guidance_outlet";
  const plan=getMackFunctionalFaultGuidance(fault,"Mack");
  const step=plan.steps.find(s=>s.id==="functional_outletNox_second");
  assert.ok(step,code);
  assert.equal(focusedWiringTarget(vehicle,fault,step)?.workflow,"smart_sensor",code);
  for(const other of plan.steps.filter(s=>s.id!==step.id))assert.equal(focusedWiringTarget(vehicle,fault,other),null,other.id);
  assert.equal(focusedWiringTarget({...vehicle,make:"Volvo"},fault,step),null);
  assert.equal(focusedWiringTarget(vehicle,{code:code.slice(0,5)},step),null);
  assert.equal(focusedWiringTarget(vehicle,{code:"P220013"},step),null);
  const record={id:"nox-case",vehicle,activeFaultId:fault.id,workflowId:flow,guidedFaultFlows:{[flow]:plan},entries:{scan:{faultCodes:[fault]},[flow+"::functional_outletNox_compare"]:{measurements:{mackTestEvidence:{values:{"Documented supply / return reading":"0 V"},condition:"Synthetic fixture",specification:"Fixture diagram"}}},other:{measurements:{actual:"unrelated reading"}}, ["superseded::7::"+flow+"::functional_outletNox_second"]:{notes:"archived finding"}}};
  const snapshot=JSON.stringify(record),context=focusedHandoffContext(record,step);
  assert.equal(context.reportedCode,code);assert.equal(context.controller,"EMS");
  const ref=createFocusedDiagnosticHandoff(record,step,1000);
  assert.ok(isValidHandoff(ref,"wiringhound",1001));
  assert.equal(ref.focus.workflow,"smart_sensor");assert.equal(ref.focus.code,code);
  assert.ok(ref.rows.some(row=>row.measurements.some(([label,value])=>label==="Documented supply / return reading"&&value==="0 V")));
  assert.ok(!JSON.stringify(ref).includes("unrelated reading"));assert.ok(!JSON.stringify(ref).includes("archived finding"));
  assert.equal(JSON.stringify(record),snapshot);
  assert.equal(focusedHandoffContext({...record,activeFaultId:"other"},step),null);
  assert.equal(focusedHandoffContext({...record,workflowId:"fault_guidance_other",guidedFaultFlows:{fault_guidance_other:plan}},step),null);
  assert.equal(focusedHandoffContext({...record,entries:{...record.entries,duplicate:{faultCodes:[{...fault,controller:"ACM"}]}}},step),null);
 }
}

{
 const {getCaseDefinitionReviewGuidance}=await import("../js/mack-functional-fault-guidance.js");
 for(const [code,pattern] of [["B106287",/bunk-equipment/],["U101188",/Ethernet/],["U003788",/cab network diagram/],["C101F08",/hand-control request/],["C103008",/trailer hand-control request/],["U014087",/VMCU responds/],["U100986",/propulsion authorization/],["U114187",/LIN branch/],["P229E21",/NOx2 sensor position/]]){
  const plan=getCaseDefinitionReviewGuidance({code},"Volvo");
  assert.equal(plan.steps.length,1);assert.equal(plan.steps[0].id,"functional_legacy_definition");assert.match(plan.steps[0].instruction,pattern);
  assert.notEqual(getCaseDefinitionReviewGuidance({code},"Mack")?.steps[0]?.instruction?.includes(plan.steps[0].instruction),true);
  for(const transition of Object.values(plan.steps[0].transitions))assert.ok(transition.hold);
 }
}


// Volvo exact pressure bulletin: same evidence paths, brand-specific source,
 // no Mack repair direction, controller or emissions inference.
{
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {matchCatalogBulletins}=await import("../js/shared-bulletin-research.js");
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const v={make:"Volvo",model:"VNL",year:"2019",engine:"D13",emissions:"US17+OBD2018"};
 const fault={id:"volvo-pressure",code:"P20E8-92",controller:"ACM",status:"active"};
 const flow=getDefPressureGuidance(fault,v.make);
 assert.equal(flow.routingVersion,4);
 assert.equal(flow.sourceUrl,"https://static.nhtsa.gov/odi/tsbs/2021/MC-10199739-0001.pdf");
 assert.equal(resolveExistingFaultGuidance(fault,{vehicle:v}).route,"def-pressure");
 assert.equal(resolveExistingFaultGuidance(fault,{vehicle:v}).mapping.oemVerified,false);
 assert.doesNotMatch(JSON.stringify(flow),/GDC21-010|CBR-2303|MC-10206068|Mack|2589-08-03-05/);
 assert.equal(getDefPressureGuidance({...fault,controller:"EMS"},v.make),null);
 assert.equal(getDefPressureGuidance({...fault,controller:""},v.make),null);
 assert.equal(getDefPressureGuidance({...fault,description:"Fuel rail pressure too low"},v.make),null);
 assert.notEqual(getDefPressureGuidance({...fault,code:"P20E800"},v.make)?.sourceUrl,flow.sourceUrl);
 const step=id=>flow.steps.find(s=>s.id===id);
 for(const id of ["def_pressure_confirm","def_pressure_test","def_pressure_supply"]){
  const refs=stepBulletins(fault,v,step(id),flow);
  assert.deepEqual(refs.map(r=>r.id),["RD21-038"]);
  assert.deepEqual(matchCatalogBulletins(v,fault.code,{stepReferences:refs}),[]);
  for(const emissions of ["","US12","US24"])assert.deepEqual(stepBulletins(fault,{...v,emissions},step(id),flow),[]);
  assert.deepEqual(stepBulletins(fault,{...v,make:"Mack"},step(id),flow),[]);
  assert.deepEqual(stepBulletins({...fault,controller:"EMS"},v,step(id),flow),[]);
 }
 assert.deepEqual(stepBulletins(fault,v,step("def_pressure_verify"),flow),[]);
 const {rankFaults,correlateFaults}=await import("../js/dcc-fault-queue.js");
 const independent={fault:{code:"P20E800",controller:"ACM",status:"active"}};
 const pressure={fault};
 const candidates=[independent,pressure],snapshot=JSON.stringify(candidates);
 assert.equal(rankFaults(candidates,v)[0].fault,fault);
 assert.equal(rankFaults(candidates,v)[0].priority,8);
 assert.match(rankFaults(candidates,v)[0].reason,/RD21-038.*Advisory order only/);
 assert.equal(correlateFaults(candidates,v).length,0);
 for(const other of [{...fault,code:"P20E800"},{...fault,code:"P20E8"},{...fault,controller:"EMS"},{...fault,controller:""},{...fault,description:"Fuel rail pressure too low"},{...fault,status:"inactive"},{...fault,status:"unknown"},{...fault,status:"intermittent"}]){
  const result=rankFaults([{fault:other}],v)[0];
  assert.doesNotMatch(result.reason,/RD21-038/);
  assert.ok(result.priority>=20);
 }
 for(const vehicle of [{...v,emissions:""},{...v,emissions:"US12"},{...v,emissions:"US24"},{...v,model:""},{...v,year:""},{...v,make:""},{...v,make:"Mack"}]){
  assert.doesNotMatch(rankFaults([pressure],vehicle)[0].reason,/RD21-038/);
 }
 assert.ok(rankFaults([{...pressure,verified:true}],v)[0].priority>=1000);
 assert.equal(JSON.stringify(candidates),snapshot);
 const stamp=(choice,second,values)=>({choice,recordedAt:new Date(Date.UTC(2026,11,22,12,0,second)).toISOString(),...(values?{measurements:{mackTestEvidence:{condition:"Synthetic condition",specification:"Synthetic applicable procedure",values}}}:{})});
 const confirm=stamp("Definition and applicable test confirmed",1);
 const recommend=entries=>analyzeDiagnosticCase({workflowId:"fault_guidance_def",vehicle:v,entries},flow.steps).recommendation;
 assert.equal(recommend({def_pressure_confirm:confirm}).stepId,"def_pressure_test");
 for(const [choice,target] of [["Pressure builds slowly or fails to build","def_pressure_supply"],["Pressure builds but cannot be maintained","def_pressure_leak"],["Pressure reading implausible","def_pressure_feedback"],["Pump speed or command response abnormal","def_pressure_pump"],["Dosing test abnormal","def_pressure_dosing"]]){
  assert.equal(recommend({def_pressure_confirm:confirm,def_pressure_test:stamp(choice,2)}).stepId,target);
 }
 for(const branch of flow.steps.filter(s=>s.defDeliveryBranch)){
  const labels=mackMeasurementFields(fault,v,branch);
  assert.ok(branch.defEvidence.every(label=>labels.includes(label)),branch.id);
  assert.deepEqual(mackMeasurementFields({...fault,controller:"EMS"},v,branch),[]);
  const choice=Object.keys(branch.transitions).find(answer=>branch.transitions[answer]==="def_pressure_isolate");
  assert.equal(recommend({def_pressure_confirm:confirm,[branch.id]:stamp(choice,3)}).state,"hold");
  const values=Object.fromEntries(branch.defEvidence.map(label=>[label,"Synthetic recorded result"]));
  assert.equal(recommend({def_pressure_confirm:confirm,[branch.id]:stamp(choice,3,values)}).stepId,"def_pressure_isolate");
 }
 const repeat={"Requested DEF pressure":"Fixture requested","Actual DEF pressure":"Fixture actual","Build / hold duration":"Fixture duration","Fluid temperature":"Fixture temperature","Applicable pressure / duration limits":"Fixture limits","Original fault-specific repeat result":"Fixture original condition verified"};
 assert.ok(Object.keys(repeat).every(label=>mackMeasurementFields(fault,v,step("def_pressure_test")).includes(label)));
 const entries={def_pressure_confirm:confirm,def_pressure_test:stamp("Pressure meets OEM criteria",5,repeat),def_pressure_supply:stamp("Supply or priming defect demonstrated",3,{"Supply / prime test result":"Synthetic result","Confirmed defect / location":"Synthetic location"}),def_pressure_isolate:stamp("Defect confirmed and corrected",4,{"Confirmed defect / location":"Synthetic location","Actual correction performed":"Synthetic correction"})};
 assert.equal(recommend(entries).stepId,"def_pressure_verify");
 assert.equal(recommend({...entries,def_pressure_test:stamp("Pressure meets OEM criteria",5,{})}).state,"hold");
 assert.equal(recommend({...entries,def_pressure_verify:stamp("Cause and repair verified",6)}).state,"hold");
 assert.equal(recommend({...entries,def_pressure_verify:stamp("Cause and repair verified",6,{"Fresh scan / monitor status":"Synthetic fresh scan","Original fault verification result":"Synthetic verified result"})}).state,"review");
}
 
// Mack field-report DEF delivery family: differentiated paths, real findings
// before correction, and original-code repeat evidence before verification.
{
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {aftertreatmentReferences}=await import("../js/dcc-fault-queue.js");
 const vehicle={make:"Mack",model:"LR",year:"2019",engine:"MP7",emissions:"US17+OBD2018"};
 const faults=[["P202D00","ACM"],["SPN 5392 FMI 31","SA 61"],["P20E892","ACM"],["SPN 4374 FMI 0","SA 61"]].map(([code,controller],i)=>({id:"def"+i,code,controller,status:"active"}));
 const plans=faults.map(f=>getDefPressureGuidance(f,"Mack"));
 const conf="Definition and applicable test confirmed";
 const e=(choice,second,values)=>({choice,recordedAt:new Date(Date.UTC(2026,11,18,12,0,second)).toISOString(),...(values?{measurements:{mackTestEvidence:{values,condition:"Synthetic test condition",specification:"Synthetic applicable procedure"}}}:{})});
 const step=(plan,id)=>plan.steps.find(s=>s.id===id);
 const rec=(p,entries)=>analyzeDiagnosticCase({workflowId:"fault_guidance_def",vehicle,entries},p.steps).recommendation;
 for(let i=1;i<plans.length;i++){
  const plan=plans[i],fault=faults[i],confirm=e(conf,1);
  assert.equal(plan.routingVersion,4,fault.code);
  assert.equal(rec(plan,{def_pressure_confirm:confirm}).stepId,"def_pressure_test");
  const preflight=step(plan,"def_pressure_confirm").instruction;
  for(const check of [/actual DEF level/i,/freezing, contamination/i,/filler-neck screen/i,/debris/i,/tank pickup\/filter/i,/pump filter element/i,/inlet-line screen\/filter/i,/visible leakage/i,/depressurization/i])assert.match(preflight,check,fault.code);
  const startup=step(plan,"def_pressure_test").instruction;
  assert.match(startup,/startup \/ pressure build and hold test/);
  assert.match(startup,/Test A where applicable/);
  assert.match(startup,/dosing quantity test \(Test B where applicable\)/);
  assert.match(startup,/collected volume, test duration and OEM criteria/);
  assert.ok(plan.relatedSources.some(source=>source.url.includes("MC-10206068")));
  for(const [choice,target] of [
    ["Supply or fluid concern found during inspection","def_pressure_supply"],
    ["Visible DEF leak found during inspection","def_pressure_leak"]
  ]){
    const result=rec(plan,{def_pressure_confirm:confirm,def_pressure_test:e(choice,2)});
    assert.equal(result.stepId,target,fault.code+" "+choice);
    assert.equal(result.state,"next");
    const premature=rec(plan,{def_pressure_confirm:confirm,def_pressure_test:e(choice,2),[target]:e(Object.keys(step(plan,target).transitions).find(answer=>step(plan,target).transitions[answer]==="def_pressure_isolate"),3)});
    assert.equal(premature.state,"hold","inspection alone cannot prove a correction");
  }

  for(const [choice,target] of [["Pressure builds slowly or fails to build","def_pressure_supply"],["Pressure builds but cannot be maintained","def_pressure_leak"],["Pressure reading implausible","def_pressure_feedback"],["Prime or supply response abnormal","def_pressure_supply"],["Pump speed or command response abnormal","def_pressure_pump"],["Dosing test abnormal","def_pressure_dosing"]]){
   assert.equal(rec(plan,{def_pressure_confirm:confirm,def_pressure_test:e(choice,2)}).stepId,target,fault.code+" "+choice);
  }
  for(const branch of plan.steps.filter(s=>s.defDeliveryBranch)){
   assert.equal(branch.optional,true);
   const defectChoice=Object.keys(branch.transitions).find(choice=>branch.transitions[choice]==="def_pressure_isolate");
   const missing={def_pressure_confirm:confirm,[branch.id]:e(defectChoice,3)};
   assert.equal(rec(plan,missing).state,"hold",branch.id);
   const labels=mackMeasurementFields(fault,vehicle,branch);
   assert.ok(branch.defEvidence.every(label=>labels.includes(label)),branch.id);
   const findings=Object.fromEntries(branch.defEvidence.map(label=>[label,"Synthetic recorded test result"]));
   assert.equal(rec(plan,{...missing,[branch.id]:e(defectChoice,3,findings)}).stepId,"def_pressure_isolate",branch.id);
  }
  assert.equal(rec(plan,{def_pressure_confirm:confirm,def_pressure_isolate:e("Defect confirmed and corrected",4)}).state,"hold");
 }
 assert.match(plans[0].sourceUrl,/MC-10240202/);
 assert.match(plans[2].sourceUrl,/MC-10199704/);
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {matchCatalogBulletins}=await import("../js/shared-bulletin-research.js");
 const scoped=(i,id,v=vehicle,f=faults[i],flow=plans[i])=>stepBulletins(f,v,step(plans[i],id),flow);
 for(const id of ["def_pressure_confirm","def_pressure_test","def_pressure_supply"]){
  const rows=scoped(2,id);
  assert.deepEqual(rows.map(r=>r.id),["GDC21-010"],id);
  assert.deepEqual(matchCatalogBulletins(vehicle,faults[2].code,{stepReferences:rows}),[]);
 }
 assert.deepEqual(scoped(2,"def_pressure_dosing"),[]);
 assert.deepEqual(scoped(2,"def_pressure_verify"),[]);
 assert.deepEqual(scoped(2,"def_pressure_test",{...vehicle,emissions:"US24"}),[]);
 assert.deepEqual(scoped(2,"def_pressure_test",{...vehicle,emissions:""}),[]);
 assert.deepEqual(scoped(2,"def_pressure_test",{...vehicle,make:"Volvo"}),[]);
 assert.deepEqual(scoped(2,"def_pressure_test",vehicle,{...faults[2],controller:"EMS"}),[]);
 assert.deepEqual(scoped(2,"def_pressure_test",vehicle,{...faults[2],controller:""}),[]);
 assert.deepEqual(scoped(2,"def_pressure_test",vehicle,faults[2],{...plans[2],sourceUrl:"https://static.nhtsa.gov/odi/tsbs/2023/MC-10240202-0001.pdf"}),[]);
 const valveRows=scoped(0,"def_pressure_dosing");
 assert.deepEqual(valveRows.map(r=>r.id),["CBR-2303"]);
 assert.deepEqual(matchCatalogBulletins(vehicle,faults[0].code,{stepReferences:valveRows}),[]);
 assert.deepEqual(scoped(0,"def_pressure_confirm"),[]);
 assert.deepEqual(scoped(0,"def_pressure_leak"),[]);
 assert.deepEqual(scoped(0,"def_pressure_dosing",{...vehicle,emissions:"US10+OBD12"}),[]);
 assert.deepEqual(scoped(0,"def_pressure_dosing",{...vehicle,model:"VNL"}),[]);
 assert.deepEqual(scoped(0,"def_pressure_dosing",vehicle,{...faults[0],controller:""}),[]);
 assert.equal(rec(plans[1],{def_pressure_confirm:e(conf,1),def_pressure_test:e("Pressure meets OEM criteria",2)}).stepId,"def_pressure_supply");
 assert.equal(rec(plans[3],{def_pressure_confirm:e(conf,1),def_pressure_test:e("Pressure meets OEM criteria",2)}).stepId,"def_pressure_pump");
 const p=plans[0],pressure={"Requested DEF pressure":"Fixture requested","Actual DEF pressure":"Fixture actual","Build / hold duration":"Fixture duration","Fluid temperature":"Fixture temperature","Applicable pressure / duration limits":"Fixture limits"};
 assert.equal(p.routingVersion,6);
 assert.equal(p.steps[0].id,"def_pressure_fluid");
 assert.equal(step(p,"def_pressure_confirm"),undefined);
 assert.equal(rec(p,{}).stepId,"def_pressure_fluid");
 assert.equal(rec(p,{def_pressure_confirm:e("Definition or procedure unavailable",1)}).stepId,"def_pressure_fluid","A retired confirmation cannot block a basic inspection");
 assert.match(step(p,"def_pressure_test").instruction,/current vehicle-specific procedure/);
 const inspection=[["fluid","Fluid level and condition acceptable"],["tank","Tank checks acceptable"],["filter","Filters and inlet connections acceptable"],["leak","No visible leak found"]];
 const entries={};
 const fill=(id,choice,t,readings=true)=>{const s=step(p,"def_pressure_"+id);entries[s.id]=e(choice,t,readings?Object.fromEntries(s.defLeakFields.map(label=>[label,"Synthetic observed result and applicable criterion"])):{});};
 for(let i=0;i<inspection.length;i++){
  const [id,choice]=inspection[i],s=step(p,"def_pressure_"+id);
  assert.deepEqual(mackMeasurementFields(faults[0],vehicle,s),[]);
  fill(id,choice,i+2);
  assert.equal(rec(p,entries).stepId,i===3?"def_pressure_test":"def_pressure_"+inspection[i+1][0]);
 }
 const basics=structuredClone(entries);
 const {defLeakPreservedIds,defLeakResumeIndex}=await import("../js/def-pressure-leakage.js");
 const {archiveFaultPlanEntries:archive}=await import("../js/fault-evidence-scope.js");
 const old={...p,routingVersion:5,steps:[{id:"def_pressure_confirm",defLeakStepwise:true,defDeliveryFocus:"P202D00",choices:[conf]},...p.steps]};
 const retained=defLeakPreservedIds(old,p);
 assert.equal(retained.length,p.steps.length);
 assert.ok(!retained.includes("def_pressure_confirm"));
 const oldCase={entries:{"fault::def_pressure_confirm":e(conf,1),"fault::def_pressure_fluid":basics.def_pressure_fluid}};
 archive(oldCase,"fault",5,retained);
 assert.ok(oldCase.entries["superseded::5::fault::def_pressure_confirm"]);
 assert.deepEqual(oldCase.entries["fault::def_pressure_fluid"],basics.def_pressure_fluid);
 assert.equal(defLeakResumeIndex({def_pressure_fluid:oldCase.entries["fault::def_pressure_fluid"]},p.steps),1);
 assert.deepEqual(defLeakPreservedIds({...old,routingVersion:4},p),[]);

 for(const [id,choice,rx] of [["fluid","DEF level low",/suitable DEF/],["tank","Tank debris / pickup restriction found",/pickup/],["filter","Pump filter / inlet screen restricted",/restriction/],["leak","Visible leak located and demonstrated",/actual leak/]]){
  fill(id,choice,10);
  const r=rec(p,entries);assert.equal(r.stepId,"def_pressure_isolate");assert.match(r.action,rx);
  Object.assign(entries,structuredClone(basics));
 }
 fill("test","Pressure builds to applicable target",6,false);
 assert.equal(rec(p,entries).state,"hold");
 fill("test","Pressure builds to applicable target",6);
 assert.equal(rec(p,entries).stepId,"def_pressure_hold");
 fill("hold","Pressure builds but cannot be maintained",7);
 assert.equal(rec(p,entries).stepId,"def_pressure_leak_localize");
 fill("leak_localize","No external leak located; pressure loss persists",8);
 assert.equal(rec(p,entries).stepId,"def_pressure_dosing");
 fill("dosing","Dosing test not permitted; pressure loss persists",9,false);
 assert.equal(rec(p,entries).stepId,"def_pressure_internal");
 fill("internal","Dosing valve defect proven with reduced delivery",10);
 assert.equal(rec(p,entries).state,"hold","blocked dosing is not evidence of reduced delivery");
 fill("dosing","Reduced DEF delivery measured",11);
 fill("internal","Dosing valve defect proven with reduced delivery",12);
 assert.equal(rec(p,entries).stepId,"def_pressure_isolate");
 assert.match(rec(p,entries).action,/document reduced dosing delivery/i);
 fill("isolate","Defect confirmed and corrected",13,false);
 assert.equal(rec(p,entries).state,"hold");
 fill("isolate","Defect confirmed and corrected",13);
 assert.equal(rec(p,entries).stepId,"def_pressure_recheck");
 fill("recheck","Safe prerequisites confirmed",14);
 assert.equal(rec(p,entries).stepId,"def_pressure_retest_build");
 fill("retest_build","Pressure builds to applicable target",15);
 assert.equal(rec(p,entries).stepId,"def_pressure_retest_hold");
 fill("retest_hold","Pressure remains within applicable hold criteria",16);
 assert.equal(rec(p,entries).stepId,"def_pressure_verify");
 fill("verify","Cause and repair verified",17,false);
 assert.equal(rec(p,entries).state,"hold");
 fill("verify","Cause and repair verified",17);
 assert.equal(rec(p,entries).state,"review");
 fill("retest_hold","Pressure builds but cannot be maintained",18);
 assert.equal(rec(p,entries).stepId,"def_pressure_fluid");
 fill("fluid","Fluid level and condition acceptable",19);
 assert.equal(rec(p,entries).stepId,"def_pressure_tank","new inspection invalidates downstream stale results");
 // Pressure-build failure branches to supply, not leakage or doser replacement.
 for(const k of Object.keys(entries))delete entries[k];
 Object.assign(entries,structuredClone(basics));
 fill("test","Pressure builds slowly or fails to build",6);
 assert.equal(rec(p,entries).stepId,"def_pressure_supply");
 fill("supply","Supply and prime pass; pressure still fails to build",7);
 assert.equal(rec(p,entries).stepId,"def_pressure_pump");
 fill("pump","Pump response passes; feedback suspect",8);
 assert.equal(rec(p,entries).stepId,"def_pressure_feedback");
 fill("feedback","Pressure feedback defect proven",9);
 assert.equal(rec(p,entries).stepId,"def_pressure_isolate");
 // A nonmatching reporting ECU cannot launch the new exact guided sequence.
 assert.notEqual(getDefPressureGuidance({...faults[0],controller:"EMS"},"Mack")?.routingVersion,6);
 // Other exact v4 pressure tests retain their reference behavior; the
 // distinct P202D00 build and hold records are not conflated with them.
 const flowId=f=>"fault_guidance_"+f.id, key=(f,id)=>flowId(f)+"::"+id;
 const caseEntries={scan:{faultCodes:faults},[key(faults[2],"def_pressure_confirm")]:e(conf,1),[key(faults[1],"def_pressure_confirm")]:e(conf,1),[key(faults[2],"def_pressure_test")]:e("Pressure builds but cannot be maintained",2,pressure)};
 const record={id:"synthetic-def-case",vehicle,workflowId:flowId(faults[1]),activeFaultId:faults[1].id,faultEvidenceVersion:1,guidedFaultFlows:Object.fromEntries(faults.map((f,i)=>[flowId(f),plans[i]])),entries:caseEntries};
 const target=step(plans[1],"def_pressure_test"),snapshot=JSON.stringify(record);
 assert.deepEqual(aftertreatmentReferences(record,target).map(ref=>ref.sourceCode),["P20E892"]);
 assert.equal(JSON.stringify(record),snapshot,"Reference must not copy any findings");
 const mutate=fn=>{const copy=structuredClone(record);fn(copy);return aftertreatmentReferences(copy,target);};
 assert.deepEqual(mutate(c=>c.entries.scan.faultCodes[2].status="inactive"),[]);
 assert.deepEqual(mutate(c=>c.entries.scan.faultCodes[2].controller="EMS"),[]);
 assert.deepEqual(mutate(c=>c.entries[key(faults[1],"def_pressure_test")]={notes:"Own result"}),[]);
 assert.deepEqual(mutate(c=>c.entries[key(faults[2],"def_pressure_isolate")]=e("Defect confirmed and corrected",3)),[]);
 assert.deepEqual(mutate(c=>c.vehicle.emissions=""),[]);
 assert.deepEqual(mutate(c=>c.entries[key(faults[2],"def_pressure_test")].measurements.mackTestEvidence.values["Actual DEF pressure"]=""),[]);
 for(const choice of ["Supply or fluid concern found during inspection","Visible DEF leak found during inspection"])assert.deepEqual(mutate(c=>c.entries[key(faults[2],"def_pressure_test")].choice=choice),[],"inspection is not reusable pressure-test evidence");
}
console.log("MACK DEF DELIVERY BRANCH AND REFERENCE REGRESSIONS PASSED");


// Exact report-derived temperature / heating candidates use the same functional
// route and measurement capture, but cannot close from selection alone.
{
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {getCaseDefinitionReviewGuidance,getMackFunctionalFaultGuidance}=await import("../js/mack-functional-fault-guidance.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {renderTestVisual}=await import("../js/guided-test-library.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const vehicle={make:"Mack",model:"LR",year:"2019",engine:"MP7",emissions:"US17+OBD2018"};
 const e=(choice,second,values,documented=true)=>({choice,recordedAt:new Date(Date.UTC(2026,11,18,12,0,second)).toISOString(),...(values?{measurements:{mackTestEvidence:{values,condition:documented?"Synthetic test condition":"",specification:documented?"Synthetic procedure":""}}}:{})});
 for(const [code,prefix,article] of [["P24FF00","defHot","MC-10200964"],["P20BA00","defHeater","MC-10203983"]]){
  const fault={code,controller:"ACM",status:"unknown",reportEvidence:{status:"inactive healed"}},result=resolveExistingFaultGuidance(fault,{vehicle}),plan=result.plan;
  assert.equal(result.route,"functional");assert.equal(result.mapping.oemVerified,false);assert.equal(result.procedureConfidence,"source-referenced");
  assert.match(plan.sourceUrl,new RegExp(article));assert.equal(getCaseDefinitionReviewGuidance(fault,"Mack"),null);
  assert.equal(resolveExistingFaultGuidance({...fault,controller:"EMS"},{vehicle}).route,"controller-review");
  for(const controller of ["Aftertreatment Control Module","After-treatment Control Module","ACM"]){
   assert.equal(resolveExistingFaultGuidance({...fault,controller},{vehicle}).route,"functional");
  }
  assert.ok(mackMeasurementFields(fault,{make:"Mack Trucks"},plan.steps[1]).length);
  assert.equal(getMackFunctionalFaultGuidance(fault,"Volvo"),null);
  assert.equal(getMackFunctionalFaultGuidance({...fault,code:code.slice(0,-2)},"Mack"),null);
  assert.equal(getMackFunctionalFaultGuidance({...fault,description:"Engine oil pressure low"},"Mack"),null);
  const id=phase=>"functional_"+prefix+"_"+phase;
  const step=phase=>plan.steps.find(s=>s.id===id(phase));
  const fields=phase=>Object.fromEntries(mackMeasurementFields(fault,vehicle,step(phase)).map(label=>[label,"Synthetic observed "+label]));
  const rec=entries=>analyzeDiagnosticCase({workflowId:"fault_guidance_thermal",vehicle,entries},plan.steps).recommendation;
  assert.match(renderTestVisual(step("compare")),/data-illustration="def-thermal"/);
  assert.match(stepBulletins(fault,vehicle,step("compare"),plan)[0].url,new RegExp(article));
  assert.equal(stepBulletins({...fault,code:"P20BA"},vehicle,step("compare"),plan).length,0);
  assert.equal(stepBulletins(fault,{make:"Volvo"},step("compare"),plan).length,0);
  if(code==="P24FF00")assert.match(stepBulletins(fault,vehicle,step("second"),plan)[0].url,/MC-10208602/);
  const confirmation={ [id("confirm")]:e("Applicable definition and test procedure confirmed",1) };
  assert.equal(rec(confirmation).stepId,id("compare"));
  assert.equal(rec({...confirmation,[id("compare")]:e("Fault inactive / not reproduced; preserve event evidence",2)}).state,"hold");
  for(const phase of ["first","second"]){
   const compareChoice=step("compare").choices.find(c=>step("compare").transitions[c]===prefix+"_"+phase);
   assert.equal(rec({...confirmation,[id("compare")]:e(compareChoice,2)}).state,"hold");
   const baseline={...confirmation,[id("compare")]:e(compareChoice,2,fields("compare"))};
   assert.equal(rec(baseline).stepId,id(phase));
   assert.deepEqual(mackMeasurementFields(fault,vehicle,step(phase)),step(phase).thermalEvidence);
   assert.equal(rec({...baseline,[id(phase)]:e("Defect identified by applicable tests",3)}).state,"hold");
   assert.equal(rec({...baseline,[id(phase)]:e("Defect identified by applicable tests",3,fields(phase),false)}).state,"hold");
   const diagnosed={...baseline,[id(phase)]:e("Defect identified by applicable tests",3,fields(phase))};
   assert.equal(rec(diagnosed).stepId,id("isolate"));
   assert.equal(rec({...diagnosed,[id("isolate")]:e("Defect confirmed and corrected",4)}).state,"hold");
   const corrected={...diagnosed,[id("isolate")]:e("Defect confirmed and corrected",4,fields("isolate"))};
   assert.equal(rec(corrected).stepId,id("retest"));
   const repeat=fields("retest");
   const incomplete={...repeat};delete incomplete["Original fault-specific repeat result"];
   assert.equal(rec({...corrected,[id("retest")]:e("Original condition meets applicable criteria",5,incomplete)}).state,"hold");
   const rechecked={...corrected,[id("retest")]:e("Original condition meets applicable criteria",5,repeat)};
   assert.equal(rec(rechecked).stepId,id("verify"));
   assert.equal(rec({...rechecked,[id("verify")]:e("Repair and original test verified",6)}).state,"hold");
   const finished={...rechecked,[id("verify")]:e("Repair and original test verified",6,fields("verify"))};
   assert.equal(rec(finished).state,"review");
   assert.equal(rec({...finished,[id(phase)]:e("Defect identified by applicable tests",3)}).state,"hold");
   assert.equal(rec({...finished,[id("compare")]:e(compareChoice,4,fields("compare"))}).state,"hold");
   assert.equal(rec({...finished,[id("retest")]:e("Original abnormality remains",5,repeat)}).state,"hold");
  }
 }
}
console.log("MACK DEF TEMPERATURE AND HEATER EVIDENCE REGRESSIONS PASSED");

// ABS source/receiver review groups exact reporter identities in a single
// scan context. Historic report relationships never promote live priority.
{
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 const vehicle={make:"Mack"};
 const rows=[["U041500","EMS"],["SPN790FMI9","SA 11"],["SPN791FMI9","Brake controller"],["SPN792FMI9","ABS"]].map(([code,controller],i)=>({fault:{id:"abs"+i,code,controller,status:"active"}}));
 const group=(items,v=vehicle)=>correlateFaults(items,v).filter(g=>g.kind==="abs-source-review");
 assert.equal(group(rows).length,1);assert.equal(group(rows)[0].status,"current");
 assert.equal(group(rows)[0].faults.length,4);
 assert.equal(correlateFaults(rows,vehicle).filter(g=>g.codes.join(",")==="SPN791FMI9,SPN792FMI9").length,0);
 assert.equal(rankFaults(rows,vehicle).at(-1).fault.code,"U041500");
 assert.equal(group(rows,{make:"Volvo"}).length,0);
 const historical=rows.map(({fault})=>({fault:{...fault,status:"unknown",reportEvidence:{reportBatchId:"fixture",status:"inactive"}}}));
 assert.equal(group(historical)[0].status,"confirm-status");
 assert.equal(rankFaults(historical,vehicle)[0].fault.code,"U041500","Historical group does not promote wheel ranking");
 assert.deepEqual(group(historical.map(r=>({...r,fault:{...r.fault,reportEvidence:{...r.fault.reportEvidence,reportBatchId:r.fault.id}}}))),[]);
 const pair=[rows[0],rows[1]];
 assert.equal(group(pair).length,1);
 for(const modified of [
 [pair[0],{fault:{...pair[1].fault,controller:"ACM"}}],
 [{fault:{...pair[0].fault,controller:"VECU"}},pair[1]],
 [pair[0],{fault:{...pair[1].fault,controller:""}}],
 [pair[0],{fault:{...pair[1].fault,code:"SPN790FMI2"}}],
 [pair[0],{fault:{...pair[1].fault,status:"inactive"}}],
 [pair[0],{...pair[1],verified:true}],
 [...pair,pair[1]],
 [pair[0],{fault:{...pair[1].fault,reportEvidence:{reportBatchId:"other",status:"active"}}}]
 ])assert.deepEqual(group(modified),[]);
 const mixed=[historical[0],{...historical[1],fault:{...historical[1].fault,status:"active"}}];
 assert.equal(group(mixed)[0].status,"confirm-status");
 const snap=JSON.stringify(rows);correlateFaults(rows,vehicle);rankFaults(rows,vehicle);assert.equal(JSON.stringify(rows),snap);
}
console.log("ABS SOURCE DATA RELATIONSHIP REGRESSIONS PASSED");

// Exact outlet NOx evidence gates: direct current OEM direction does not
// require an invented internal measurement; performance/external tests do.
{
 const {functionalFaultRecommendation}=await import("../js/mack-functional-fault-guidance.js");
 const codes=["P22FE00","P229E13","P220F93","P22A600","P22A313","P225E00"];
 const id=phase=>"functional_outletNox_"+phase;
 const e=(choice,minute,values,measured=false)=>({choice,recordedAt:new Date(Date.UTC(2026,11,19,15,minute)).toISOString(),...(values?{measurements:{mackTestEvidence:{values,...(measured?{condition:"Synthetic specified test condition",specification:"Synthetic current procedure"}:{})}}}:{})});
 for(const code of codes){
  const plan=getMackFunctionalFaultGuidance({code},"Mack");
  const stage=phase=>plan.steps.find(s=>s.id===id(phase));
  assert.equal(stage("first"),undefined,code);
  assert.equal(plan.routingVersion,8,code);
  assert.ok(plan.steps.every(s=>s.outletNoxFocus===code),code);
  const entries={[id("confirm")]:e("Applicable definition and test procedure confirmed",0)};
  const analyze=()=>analyzeDiagnosticCase({entries},plan.steps).recommendation;
  const sensor=code==="P225E00"?"Outlet NOx fails applicable evaluation; current repair direction confirmed":"Applicable OEM internal-failure direction and active or confirmed status documented";
  assert.equal(stage("compare").transitions[sensor],"outletNox_isolate",code);
  entries[id("compare")]=e(sensor,1);
  assert.equal(analyze().state,"hold",code);
  const scope={"Active / OEM Confirmed status":"Synthetic active","Applicable operation / service direction":"Synthetic current applicable direction"};
  entries[id("compare")]=e(sensor,1,scope);
  if(code==="P225E00"){
   assert.equal(analyze().state,"hold",code);
   entries[id("compare")]=e(sensor,1,{...scope,"NOx2 readiness / test conditions":"Synthetic complete","Outlet evaluation verdict":"Synthetic outlet-only failed assessment"});
  }
  assert.equal(analyze().stepId,id("isolate"),code);
  entries[id("isolate")]=e("Defect confirmed and corrected",2);
  assert.equal(analyze().state,"hold",code);
  entries[id("isolate")]=e("Defect confirmed and corrected",2,{"Confirmed cause / affected assembly":"Synthetic confirmed NOx2","Actual correction performed":"Synthetic authorized repair"});
  assert.equal(analyze().stepId,id("retest"),code);
  entries[id("retest")]=e("Original condition meets applicable criteria",3,{"Outlet readiness":"Synthetic ready","Repeat outlet evaluation / fault status":"Synthetic original test pass"});
  assert.equal(analyze().state,"hold",code);
  entries[id("retest")]=e("Original condition meets applicable criteria",3,{"Outlet readiness":"Synthetic ready","Repeat outlet evaluation / fault status":"Synthetic original test pass"},true);
  assert.equal(analyze().stepId,id("verify"),code);
  entries[id("verify")]=e("Repair and original test verified",4);
  assert.equal(analyze().state,"hold",code);
  entries[id("verify")]=e("Repair and original test verified",4,{"Fresh scan / original fault status":"Synthetic fresh scan; original fault absent","Completed verification / complaint outcome":"Synthetic verified"});
  assert.equal(analyze().verificationEligible,true,code);
  // A new external investigation cannot inherit prior repair verification.
  entries[id("compare")]=e("External supply or communication defect indicated",5);
  assert.equal(analyze().state,"hold",code);
  entries[id("compare")]=e("External supply or communication defect indicated",5,{"Related supply / communication evidence":"Synthetic related network fault"});
  assert.equal(analyze().stepId,id("second"),code);
  entries[id("second")]=e("Defect identified by applicable tests",6,{"Confirmed defect / location":"Synthetic harness connector"},true);
  assert.equal(analyze().state,"hold",code);
  entries[id("second")]=e("Defect identified by applicable tests",6,{"Applicable network check":"Synthetic failed external test","Confirmed defect / location":"Synthetic harness connector"},true);
  assert.equal(analyze().stepId,id("isolate"),code);
  entries[id("isolate")]=e("Defect confirmed and corrected",7,{"Confirmed cause / affected assembly":"Synthetic harness connector","Actual correction performed":"Synthetic connector correction"});
  assert.equal(analyze().stepId,id("retest"),code);
  entries[id("verify")]=e("Repair and original test verified",8,{"Fresh scan / original fault status":"Synthetic scan","Completed verification / complaint outcome":"Synthetic verified"});
  assert.equal(analyze().state,"hold",code);
  assert.equal(functionalFaultRecommendation({entries},plan.steps,stage("compare"),"Inactive only or current repair direction not established").state,"hold",code);
  if(code==="P225E00"){
   for(const choice of ["Outlet evaluation passes or only inlet fails","Applicable evaluation unavailable"])assert.equal(functionalFaultRecommendation({entries},plan.steps,stage("compare"),choice).state,"hold",choice);
  }
 }
}
console.log("EXACT OUTLET NOX EVIDENCE REGRESSIONS PASSED");

// Exact Mack inlet NOx1: distinguish OEM-directed internal fault from
// documented external circuit tests, preserve both original fault identities.
{
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const vehicle={make:"Mack",year:"2019",model:"Anthem",engine:"MP8",emissions:"US17+OBD18"};
 const e=(choice,minute,values,measured=false)=>({choice,recordedAt:new Date(Date.UTC(2026,11,19,15,minute)).toISOString(),...(values?{measurements:{mackTestEvidence:{values,...(measured?{condition:"Synthetic conditions",specification:"Synthetic current procedure"}:{})}}}:{})});
 for(const code of ["P220013","P220513"]){
  const plan=getCircuitFaultGuidance({code},"Mack");
  const step=phase=>plan.steps.find(s=>s.id==="circuit_"+phase);
  assert.ok(plan.steps.every(s=>s.inletNoxFocus),code);
  assert.equal(focusedWiringTarget(vehicle,{code},step("isolate")),null,code);
  for(const phase of ["inspect","test"])assert.equal(focusedWiringTarget(vehicle,{code},step(phase))?.workflow,"smart_sensor",code);
  const direct="Current OEM internal-failure direction confirmed; active or confirmed fault documented";
  const entries={circuit_confirm:e(direct,0)};
  const analyze=()=>analyzeDiagnosticCase({entries},plan.steps).recommendation;
  assert.equal(analyze().state,"hold",code);
  entries.circuit_confirm=e(direct,0,{"Active / OEM Confirmed status":"Synthetic active","Current applicable OEM sensor direction":"Synthetic confirmed current authorized direction"});
  assert.equal(analyze().stepId,"circuit_isolate",code);
  entries.circuit_isolate=e("Defect confirmed and corrected",1);
  assert.equal(analyze().state,"hold",code);
  entries.circuit_isolate=e("Defect confirmed and corrected",1,{"Confirmed cause / affected assembly":"Synthetic NOx1","Actual correction performed":"Synthetic authorized sensor correction"});
  assert.equal(analyze().stepId,"circuit_retest",code);
  entries.circuit_retest=e("Original failed test now meets OEM criteria",2,{"Sensor readiness":"Synthetic ready","Original applicable repeat result":"Synthetic directed repeat pass"},true);
  assert.equal(analyze().stepId,"circuit_verify",code);
  entries.circuit_verify=e("Cause and repair verified",3);
  assert.equal(analyze().state,"hold",code);
  entries.circuit_verify=e("Cause and repair verified",3,{"Fresh scan / original fault status":"Synthetic scan","Completed verification / complaint outcome":"Synthetic completed"});
  assert.equal(analyze().state,"review",code);
  entries.circuit_confirm=e("Applicable circuit and procedure confirmed",4);
  assert.equal(analyze().stepId,"circuit_inspect",code);
  entries.circuit_inspect=e("Connector or harness defect identified",5);
  assert.equal(analyze().state,"hold",code);
  entries.circuit_inspect=e("Connector or harness defect identified",5,{"Connector / harness finding and location":"Synthetic visible damaged terminal"});
  assert.equal(analyze().stepId,"circuit_isolate",code);
  entries.circuit_inspect=e("No visible defect; continue circuit test",5);
  assert.equal(analyze().stepId,"circuit_test",code);
  entries.circuit_test=e("Harness or connector fails applicable test",6,{"Confirmed defect / location":"Synthetic connector"},true);
  assert.equal(analyze().state,"hold",code);
  entries.circuit_test=e("Harness or connector fails applicable test",6,{"Applicable network test result":"Synthetic failed external check","Confirmed defect / location":"Synthetic connector"},true);
  assert.equal(analyze().stepId,"circuit_isolate",code);
  entries.circuit_isolate=e("Defect confirmed and corrected",7,{"Confirmed cause / affected assembly":"Synthetic connector","Actual correction performed":"Synthetic terminal correction"});
  assert.equal(analyze().stepId,"circuit_retest",code);
  entries.circuit_verify=e("Cause and repair verified",8,{"Fresh scan / original fault status":"Synthetic scan","Completed verification / complaint outcome":"Synthetic completed"});
  assert.equal(analyze().state,"hold",code);
  assert.ok(!step("test").choices.includes("Component fails applicable isolated test"),code);
 }
}
console.log("EXACT INLET NOX EVIDENCE REGRESSIONS PASSED");

// SCR inducement recovery does not authorize a new component repair; DPF soot
// is not established from invalid pressure feedback or a fault code alone.
{
 const e=(choice,minute,values,measured=false)=>({choice,recordedAt:new Date(Date.UTC(2026,11,19,15,minute)).toISOString(),...(values?{measurements:{mackTestEvidence:{values,...(measured?{condition:"Synthetic applicable test condition",specification:"Synthetic OEM procedure"}:{})}}}:{})});
 for(const code of ["P103C00","P24A400"]){
  const induce=code==="P103C00",plan=getMackFunctionalFaultGuidance({code},"Mack");
  const id=phase=>"functional_"+(induce?"scrInducement_":"soot_")+phase;
  const entries={[id("confirm")]:e("Applicable definition and test procedure confirmed",0)};
  const analyze=()=>analyzeDiagnosticCase({entries},plan.steps).recommendation;
  const choice=induce?"SCR monitor failed or related efficiency fault remains":"Valid pressure/soot evidence indicates restriction or excessive soot";
  entries[id("compare")]=e(choice,1);
  assert.equal(analyze().state,"hold",code);
  entries[id("compare")]=e(choice,1,induce?{"Inducement status":"Synthetic warning active","Related SCR fault / monitor finding":"Synthetic active related fault"}:{"Estimated soot load":"Synthetic load","DPF differential pressure":"Synthetic reading","Exhaust flow / engine state":"Synthetic approved condition"},true);
  if(!induce){
   assert.equal(analyze().state,"hold",code);
   entries[id("compare")].measurements.mackTestEvidence.values["Pressure feedback / sensing passage finding"]="Synthetic validated pressure boundary";
  }
  assert.equal(analyze().stepId,id("first"),code);
  entries[id("first")]=e("Defect identified by applicable tests",2);
  assert.equal(analyze().state,"hold",code);
  entries[id("first")]=e("Defect identified by applicable tests",2,{"Applicable investigation / actual result":"Synthetic applicable failed test","Supported cause / location":"Synthetic localized cause"},true);
  assert.equal(analyze().stepId,id("isolate"),code);
  entries[id("isolate")]=e("Defect confirmed and corrected",3);
  assert.equal(analyze().state,"hold",code);
  entries[id("isolate")]=e("Defect confirmed and corrected",3,{"Supported cause / location":"Synthetic cause","Actual correction performed":"Synthetic documented correction"});
  assert.equal(analyze().stepId,id("retest"),code);
  entries[id("retest")]=e("Original condition meets applicable criteria",4,induce?{"Repeat SCR monitor verdict":"Synthetic complete/pass","Authorized recovery criteria / completion":"Synthetic authorized completed","Inducement warning / derate result":"Synthetic resolved"}:{"Estimated soot load":"Synthetic within limits","DPF differential pressure":"Synthetic repeat","Original monitor / inhibit outcome":"Synthetic completed"},true);
  assert.equal(analyze().stepId,id("verify"),code);
  entries[id("verify")]=e("Repair and original test verified",5);
  assert.equal(analyze().state,"hold",code);
  entries[id("verify")]=e("Repair and original test verified",5,{"Fresh scan / original fault status":"Synthetic fresh scan","Original complaint / monitor outcome":"Synthetic resolved"});
  assert.equal(analyze().verificationEligible,true,code);
  const other=induce?"SCR monitor passes but inducement remains":"Pressure feedback, soot estimate or event evidence inconsistent";
  entries[id("compare")]=e(other,6);
  assert.equal(analyze().state,"hold",code);
  entries[id("compare")]=e(other,6,induce?{"SCR monitor status / verdict":"Synthetic applicable complete/pass","Inducement status":"Synthetic warning remains"}:{"Pressure feedback / sensing passage finding":"Synthetic blocked sensing passage"},true);
  assert.equal(analyze().stepId,id("second"),code);
  if(induce){
   entries[id("second")]=e("Normal operating condition confirmed; no defect found",7);
   assert.equal(analyze().state,"hold",code);
   entries[id("second")]=e("Normal operating condition confirmed; no defect found",7,{"Applicable investigation / actual result":"Synthetic applicable recovery prerequisites","Authorized recovery completed / observed outcome":"Synthetic normal authorized recovery completed"},true);
   assert.equal(analyze().stepId,id("retest"),code);
   entries[id("retest")]=e("Original condition meets applicable criteria",8,{"Repeat SCR monitor verdict":"Synthetic complete/pass","Authorized recovery criteria / completion":"Synthetic completed","Inducement warning / derate result":"Synthetic resolved"},true);
   assert.equal(analyze().stepId,id("verify"),code);
   entries[id("verify")]=e("Repair and original test verified",9,{"Fresh scan / original fault status":"Synthetic fresh scan","Original complaint / monitor outcome":"Synthetic resolved"});
   assert.equal(analyze().state,"hold",code);
   entries[id("verify")]=e("Original condition resolved; no component defect established",9,{"Fresh scan / original fault status":"Synthetic fresh scan","Original complaint / monitor outcome":"Synthetic resolved"});
   assert.equal(analyze().state,"review",code);assert.equal(analyze().verificationEligible,false,code);
  }else{
   entries[id("second")]=e("Defect identified by applicable tests",7,{"Applicable investigation / actual result":"Synthetic passage check"},true);
   assert.equal(analyze().state,"hold",code);
   entries[id("second")]=e("Defect identified by applicable tests",7,{"Applicable investigation / actual result":"Synthetic confirmed sensing passage fault","Supported cause / location":"Synthetic localized passage fault"},true);
   assert.equal(analyze().stepId,id("isolate"),code);
  }
 }
 const plan=getCircuitFaultGuidance({code:"P245213"},"Mack");
 const entries={circuit_confirm:e("Applicable circuit and procedure confirmed",0),circuit_inspect:e("No visible defect; continue circuit test",1)};
 const analyze=()=>analyzeDiagnosticCase({entries},plan.steps).recommendation;
 assert.equal(analyze().stepId,"circuit_test");
 entries.circuit_test=e("Component fails applicable isolated test",2,{"Confirmed defect / location":"Synthetic pressure sensor","Applicable sensor test / verdict":"Synthetic failed sensor test"},true);
 assert.equal(analyze().state,"hold");
 entries.circuit_test.measurements.mackTestEvidence.values["Supply / return integrity result"]="Synthetic confirmed feed and return";
 assert.equal(analyze().stepId,"circuit_isolate");
 entries.circuit_isolate=e("Defect confirmed and corrected",3,{"Confirmed cause / affected assembly":"Synthetic pressure sensor","Actual correction performed":"Synthetic correction"});
 assert.equal(analyze().stepId,"circuit_retest");
 entries.circuit_retest=e("Original failed test now meets OEM criteria",4,{"Original failed check":"Synthetic original failure","Repeat measurement":"Synthetic repeat passes"},true);
 assert.equal(analyze().stepId,"circuit_verify");
 entries.circuit_verify=e("Cause and repair verified",5,{"Fresh scan / original fault status":"Synthetic scan"});
 assert.equal(analyze().state,"hold");
 entries.circuit_verify.measurements.mackTestEvidence.values["Completed pressure feedback verification"]="Synthetic completed feedback verification";
 assert.equal(analyze().state,"review");
 entries.circuit_test=e("All applicable circuit tests pass",6,{"Applicable sensor test / verdict":"Synthetic pass; unrelated tube found blocked"},true);
 assert.equal(analyze().state,"hold");
}
console.log("SCR INDUCEMENT AND DPF PRESSURE/SOOT EVIDENCE REGRESSIONS PASSED");


// PM sensor workflows require the selected current boundary, supported
// correction, completed original monitor and current fresh scan.
{
 const {renderDefDecisionFlowchart}=await import("../js/diagnostic-presentation.js");
 const e=(choice,minute,values={},measured=false)=>({choice,recordedAt:new Date(Date.UTC(2026,11,19,15,minute)).toISOString(),measurements:{mackTestEvidence:{values,...(measured?{condition:"Synthetic authorized test state",specification:"Synthetic applicable procedure"}:{})}}});
 for(const code of ["P103100","P24D100"]){
  const tip=code==="P103100",plan=getMackFunctionalFaultGuidance({code},"Mack"),id=phase=>"functional_"+(tip?"pmTip_":"pmRegen_")+phase;
  const entries={[id("confirm")]:e("Applicable definition and test procedure confirmed",0)};
  const analyze=()=>analyzeDiagnosticCase({entries},plan.steps).recommendation;
  const compare=plan.steps.find(s=>s.id===id("compare")),chart=renderDefDecisionFlowchart(compare);
  assert.match(chart,/PM sensor diagnostic flowchart/);assert.ok(chart.includes('data-next-step="'+id("first")+'"'));assert.ok(chart.includes('data-next-step="'+id("second")+'"'));
  const choice=tip?"Applicable software correction required":"Current applicable sensor repair direction and active or Confirmed status documented";
  entries[id("compare")]=e(choice,1);assert.equal(analyze().state,"hold",code);
  entries[id("compare")]=e(choice,1,tip?{"Active / Confirmed PM DTC":"Synthetic current status","EMS calibration":"Synthetic affected calibration","Applicable campaign / bulletin status":"Synthetic applicable software direction"}:{"Active / Confirmed PM DTC":"Synthetic confirmed status","Current applicable service direction":"Synthetic authorized sensor direction"});
  assert.equal(analyze().stepId,id("first"),code);
  entries[id("first")]=e("Defect identified by applicable tests",2);assert.equal(analyze().state,"hold",code);
  entries[id("first")]=e("Defect identified by applicable tests",2,{"Review / prerequisite outcome":"Synthetic applicable checks reviewed","Authorized correction / affected module or sensor":"Synthetic authorized correction"});
  assert.equal(analyze().stepId,id("isolate"),code);
  entries[id("isolate")]=e("Defect confirmed and corrected",3);assert.equal(analyze().state,"hold",code);
  entries[id("isolate")]=e("Defect confirmed and corrected",3,{"Supported cause / affected assembly":"Synthetic supported cause","Actual correction performed":"Synthetic completed authorized action"});
  assert.equal(analyze().stepId,id("retest"),code);
  entries[id("retest")]=e("Original condition meets applicable criteria",4,{"Fresh PM fault status":"Synthetic fresh status","Sensor readiness":"Synthetic ready"},true);
  assert.equal(analyze().state,"hold",code);
  entries[id("retest")].measurements.mackTestEvidence.values["Monitor completion"]="Synthetic original monitor complete/pass";
  assert.equal(analyze().stepId,id("verify"),code);
  entries[id("verify")]=e("Repair and original test verified",5);assert.equal(analyze().state,"hold",code);
  entries[id("verify")]=e("Repair and original test verified",5,{"Fresh scan / original fault status":"Synthetic fresh scan","Original complaint / monitor outcome":"Synthetic verified outcome"});
  assert.equal(analyze().verificationEligible,true,code);
  entries[id("compare")]=e(tip?"Software direction resolved; PM fault or related evidence requires testing":"External supply or communication defect indicated",6,{"Active / Confirmed PM DTC":"Synthetic current status",[tip?"Related codes / sensor readiness":"Related power / communication faults"]:"Synthetic external issue"});
  assert.equal(analyze().stepId,id("second"),code);
  entries[id("second")]=e("Defect identified by applicable tests",7,{"Confirmed defect / location":"Synthetic claimed cause"});
  assert.equal(analyze().state,"hold",code);
  entries[id("second")]=e("Defect identified by applicable tests",7,{"Documented supply reading":"Synthetic failed supply test","Confirmed defect / location":"Synthetic localized defect"},true);
  assert.equal(analyze().stepId,id("isolate"),code);
  if(!tip){
   entries[id("compare")]=e("Repeat failures or applicable exhaust contamination concern",8,{"Active / Confirmed PM DTC":"Synthetic current status"});
   assert.equal(analyze().stepId,id("contamination"));
   entries[id("contamination")]=e("Applicable contamination defect and current repair direction established",9,{"Contamination inspection result":"Synthetic observed defect"});
   assert.equal(analyze().state,"hold");
   entries[id("contamination")]=e("Applicable contamination defect and current repair direction established",9,{"Actual build date / one-box EATS":"Synthetic applicable build","Exhaust routing / modifications":"Synthetic applicable layout","Existing pipe / clamp configuration":"Synthetic documented configuration","Contamination inspection result":"Synthetic localized contamination defect","Current applicable service direction":"Synthetic applicable correction"});
   assert.equal(analyze().stepId,id("isolate"));
   assert.ok(chart.includes('data-next-step="'+id("contamination")+'"'));
   entries[id("verify")]=e("Repair and original test verified",10,{"Fresh scan / original fault status":"Synthetic fresh status","Original complaint / monitor outcome":"Synthetic verified outcome"});
   assert.equal(analyze().state,"hold","Prior correction cannot verify a later contamination boundary");
  }
 }
}


// EGT temperature plausibility and actual sensor 3 electrical failure
// are distinct faults. Do not invent a universal temperature or resistance.
{
 const {renderDefDecisionFlowchart}=await import("../js/diagnostic-presentation.js");
 const {mackMeasurementFields,renderMackMeasurements}=await import("../js/mack-measurement-profiles.js");
 const t={unit:"C",ambient:20,sensor1:31,comparison:21,comparisonSensor:"Synthetic sensor 2",referenceCondition:"Synthetic applicable reference conditions"};
 const e=(choice,minute,values={},measured=false,temps)=>({choice,recordedAt:new Date(Date.UTC(2026,11,19,15,minute)).toISOString(),measurements:{...(temps?{temperatureComparison:temps}:{}),mackTestEvidence:{values,...(measured?{condition:"Synthetic authorized point and conditions",specification:"Synthetic current procedure"}:{})}}});
 const plan=getMackFunctionalFaultGuidance({code:"P208064"},"Mack"),id=phase=>"functional_egt_"+phase;
 const entries={[id("confirm")]:e("Applicable definition and test procedure confirmed",0)};
 const analyze=()=>analyzeDiagnosticCase({entries},plan.steps).recommendation;
 const physical="Confirmed fault or abnormal EGT response requires physical testing";
 const compare=plan.steps.find(s=>s.id===id("compare")),chart=renderDefDecisionFlowchart(compare);
 assert.match(chart,/EGT diagnostic flowchart/);for(const phase of ["first","second","condition"])assert.ok(chart.includes('data-next-step="'+id(phase)+'"'));
 assert.match(plan.sourceReference,/GDC21-011 lists exact P2080-64/);assert.doesNotMatch(plan.sourceReference,/GDC17-016/);
 assert.ok(mackMeasurementFields({code:"P208064"},{make:"Mack"},compare).includes("Active / OEM Confirmed status"));
 assert.doesNotMatch(renderMackMeasurements({code:"P208064"},{make:"Mack"},compare),/id="mackTestCondition"/);
 entries[id("compare")]=e(physical,1,{"Active / OEM Confirmed status":"Synthetic current status"},false,{...t,referenceCondition:""});
 assert.equal(analyze().state,"hold");
 entries[id("compare")]=e(physical,1,{"Active / OEM Confirmed status":"Synthetic current status"},false,t);assert.equal(analyze().stepId,id("second"));
 entries[id("second")]=e("Defect identified by applicable tests",2,{"Supported cause / location":"Synthetic claimed cause"});
 assert.equal(analyze().state,"hold");
 entries[id("second")]=e("Defect identified by applicable tests",2,{"Installation / exhaust / harness finding":"Synthetic incorrect location observed","Supported cause / location":"Synthetic documented installation defect"});
 assert.equal(analyze().stepId,id("isolate"));
 entries[id("isolate")]=e("Defect confirmed and corrected",3);assert.equal(analyze().state,"hold");
 entries[id("isolate")]=e("Defect confirmed and corrected",3,{"Supported cause / location":"Synthetic defect","Actual correction performed":"Synthetic installation corrected"});
 assert.equal(analyze().stepId,id("retest"));
 entries[id("retest")]=e("Original condition meets applicable criteria",4,{"Fresh fault status":"Synthetic fresh fault status","Original EGT assessment / verdict":"Synthetic test pass"});assert.equal(analyze().state,"hold");
 entries[id("retest")]=e("Original condition meets applicable criteria",4,{"Fresh fault status":"Synthetic fresh fault status","Original EGT assessment / verdict":"Synthetic OEM verdict"},false,{...t,sensor1:20});
 assert.equal(analyze().stepId,id("verify"));
 entries[id("verify")]=e("Repair and original test verified",5);assert.equal(analyze().state,"hold");
 entries[id("verify")]=e("Repair and original test verified",5,{"Fresh scan / original fault status":"Synthetic fresh scan","Original complaint / monitor outcome":"Synthetic original check verified"});assert.equal(analyze().verificationEligible,true);
 // New software attempt cannot rely on prior physical correction/retest.
 const software="Applicable software or soak-time issue identified";
 entries[id("compare")]=e(software,6,{"Active / OEM Confirmed status":"Synthetic current status"},false,t);assert.equal(analyze().state,"hold");
 entries[id("compare")]=e(software,6,{"Active / OEM Confirmed status":"Synthetic status","Current calibration / applicability":"Synthetic affected calibration","Current applicable EGT direction":"Synthetic applicable software update"});
 assert.equal(analyze().stepId,id("first"));
 entries[id("first")]=e("Defect identified by applicable tests",7,{"Review / programming prerequisite outcome":"Synthetic verified prerequisites","Authorized correction / affected calibration":"Synthetic current required update"});assert.equal(analyze().stepId,id("isolate"));
 entries[id("isolate")]=e("Defect confirmed and corrected",8,{"Supported cause / location":"Synthetic software applicability","Actual correction performed":"Synthetic completed authorized update"});assert.equal(analyze().stepId,id("retest"));
 entries[id("retest")]=e("Original condition meets applicable criteria",9,{"Fresh fault status":"Synthetic fresh status","Original EGT assessment / verdict":"Synthetic current required post-programming check completed"});assert.equal(analyze().stepId,id("verify"));
 // No-repair path for the specifically applicable software/status direction.
 entries[id("compare")]=e("Current software; applicable non-confirmed event needs no repair",10,{"Active / OEM Confirmed status":"Synthetic non-confirmed historical event","Current calibration / applicability":"Synthetic current calibration and matching emissions","Current applicable EGT direction":"Synthetic applicable no-repair direction"});assert.equal(analyze().stepId,id("condition"));
 entries[id("condition")]=e("Normal operating condition confirmed; no defect found",11);assert.equal(analyze().state,"hold");
 entries[id("condition")]=e("Normal operating condition confirmed; no defect found",11,{"Current OEM no-repair disposition / status":"Synthetic no-repair disposition confirmed","Independent complaint / remaining faults":"Synthetic other faults tracked independently"});assert.equal(analyze().stepId,id("retest"));
 entries[id("retest")]=e("Original condition meets applicable criteria",12,{"Fresh fault status":"Synthetic fresh non-confirmed status","Original EGT assessment / verdict":"Synthetic applicable status evaluation complete"});assert.equal(analyze().stepId,id("verify"));
 entries[id("verify")]=e("Repair and original test verified",13,{"Fresh scan / original fault status":"Synthetic fresh status","Original complaint / monitor outcome":"Synthetic no-part disposition"});assert.equal(analyze().state,"hold");
 entries[id("verify")].choice="Original condition resolved; no component defect established";assert.equal(analyze().state,"review");assert.equal(analyze().verificationEligible,false);
 const circuit=getCircuitFaultGuidance({code:"P242A15"},"Mack"),ce={circuit_confirm:e("Applicable circuit and procedure confirmed",0),circuit_inspect:e("No visible defect; continue circuit test",1)};
 const result=()=>analyzeDiagnosticCase({entries:ce},circuit.steps).recommendation;
 assert.equal(result().stepId,"circuit_test");
 assert.match(renderDefDecisionFlowchart(circuit.steps.find(s=>s.id==="circuit_test")),/EGT diagnostic flowchart/);
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 assert.equal(focusedWiringTarget({make:"Mack"},{code:"P242A15"},{id:"circuit_test"})?.workflow,"general_electrical");
 assert.equal(focusedWiringTarget({make:"Volvo"},{code:"P242A15"},{id:"circuit_test"}),null);
 assert.equal(focusedWiringTarget({make:"Mack"},{code:"P242A"},{id:"circuit_test"}),null);
 assert.equal(focusedWiringTarget({make:"Mack"},{code:"P242A15"},{id:"circuit_verify"}),null);

 ce.circuit_test=e("Component fails applicable isolated test",2,{"EGT sensor 3 temperature":"Synthetic abnormal temperature","Confirmed defect / location":"Synthetic claimed sensor failure"},true);
 assert.equal(result().state,"hold");
 ce.circuit_test=e("Component fails applicable isolated test",2,{"Isolated sensor resistance or authorized response":"Synthetic sensor test","Applicable sensor test / verdict":"Synthetic OEM verdict","Confirmed defect / location":"Synthetic sensor location"},true);
 assert.equal(result().state,"hold");
 ce.circuit_test.measurements.mackTestEvidence.values["Circuit integrity / boundary result"]="Synthetic external circuit verified";assert.equal(result().stepId,"circuit_isolate");
 ce.circuit_test=e("Controller-side feed, return or input check fails",3,{"Controller feed / return / signal result":"Synthetic input concern","Confirmed defect / location":"Synthetic claimed input failure"},true);assert.equal(result().state,"hold");
 ce.circuit_test.measurements.mackTestEvidence.values["Circuit integrity / boundary result"]="Synthetic confirmed electrical boundary";assert.equal(result().stepId,"circuit_isolate");
 ce.circuit_test=e("Harness or connector fails applicable test",3,{"Isolated sensor resistance or authorized response":"Synthetic sensor test","Confirmed defect / location":"Synthetic claimed harness"},true);assert.equal(result().state,"hold");
 ce.circuit_test=e("Harness or connector fails applicable test",3,{"Signal / return open or short-to-supply result":"Synthetic localized open","Confirmed defect / location":"Synthetic harness location"},true);assert.equal(result().stepId,"circuit_isolate");
 ce.circuit_isolate=e("Defect confirmed and corrected",4);assert.equal(result().state,"hold");
 ce.circuit_isolate=e("Defect confirmed and corrected",4,{"Confirmed cause / affected assembly":"Synthetic harness open","Actual correction performed":"Synthetic wiring correction"});assert.equal(result().stepId,"circuit_retest");
 ce.circuit_retest=e("Original failed test now meets OEM criteria",5,{"Original failed check":"Synthetic original check","Repeat measurement":"Synthetic passing repeat measurement"},true);assert.equal(result().stepId,"circuit_verify");
 ce.circuit_verify=e("Cause and repair verified",6,{"Fresh scan / original fault status":"Synthetic fresh scan"});assert.equal(result().state,"hold");
 ce.circuit_verify.measurements.mackTestEvidence.values["Completed EGT feedback verification"]="Synthetic completed EGT operation check";assert.equal(result().state,"review");
 ce.circuit_inspect=e("No visible defect; continue circuit test",7);assert.equal(result().stepId,"circuit_test");
}
console.log("EXACT EGT PLAUSIBILITY AND SENSOR CIRCUIT REGRESSIONS PASSED");


// Exact AHI: upstream supply / contamination first, actual command/response
// for a module decision, supported correction and fault-specific verification.
{
 const {renderDefDecisionFlowchart}=await import("../js/diagnostic-presentation.js");
 const {mackMeasurementFields,assessIndividualReading}=await import("../js/mack-measurement-profiles.js");
 const condition="Synthetic applicable stationary test/point",specification="Synthetic current OEM criteria";
 const e=(choice,minute,values={},measured=false)=>({choice,recordedAt:new Date(Date.UTC(2026,11,20,12,minute)).toISOString(),measurements:{mackTestEvidence:{values,...(measured?{condition,specification}:{})}}});
 for(const make of ["Mack","Volvo"])for(const code of ["P20DC00","P24F700","P24F600","P20CF7A","P20D000"]){
  const purge=["P24F600","P24F700"].includes(code),variant=["P24F600","P20CF7A","P20D000"].includes(code),plan=getMackFunctionalFaultGuidance({code},make),id=p=>"functional_"+(purge?"ahiPurge_":"ahiFuel_")+p,entries={[id("confirm")]:e("Applicable definition and test procedure confirmed",0)},result=()=>analyzeDiagnosticCase({entries},plan.steps).recommendation;
  const pressure=purge?"Documented air supply pressure / applicable limit":"Actual fuel supply pressure / applicable limit",inspection=purge?"Air line / coalescing filter finding":"Fuel contamination / filter condition",status={"Active / OEM Confirmed status":"Synthetic current active fault"},response=purge?{"Purge command":"Synthetic issued command","Purge response / feedback":"Synthetic abnormal response","Test prerequisites / command issued":"Synthetic applicable prerequisites met"}:{"AHI command and actual response":"Synthetic issued command / abnormal response","Test prerequisites / command issued":"Synthetic applicable prerequisites met"};
  const actualState=variant?{"Expected valve state / actual delivery or shutoff":"Synthetic applicable command state and actual response"}:{};
  const firstChoice=purge?"Air supply contamination or restriction observed":"Upstream fuel delivery or contamination abnormal",secondChoice=purge?"Air supply acceptable but purge response abnormal":"Fuel supply acceptable; AHI command or response abnormal";
  const compare=plan.steps.find(s=>s.id===id("compare")),chart=renderDefDecisionFlowchart(compare);
  assert.equal(plan.subsystem,purge?"ahi_air_purge":code==="P20CF7A"?"ahi_injector_stuck_open":code==="P20D000"?"ahi_injector_stuck_closed":"ahi_fuel_supply");
  assert.equal(compare.ahiFocus,code);
  if(variant)assert.ok(mackMeasurementFields({code},{make},compare).includes("Expected valve state / actual delivery or shutoff"));
  assert.notEqual(getMackFunctionalFaultGuidance({code:code.slice(0,5)},"Mack")?.steps?.[0]?.ahiFocus,code);
  assert.equal(getMackFunctionalFaultGuidance({code},make)?.steps?.[0]?.ahiFunctionalMake,make.toLowerCase());
  assert.match(chart,/AHI diagnostic flowchart/);assert.ok(chart.includes('data-next-step="'+id("first")+'"'));assert.ok(chart.includes('data-next-step="'+id("second")+'"'));
  assert.match(renderTestVisual(compare),purge?/Air supply to AHI module/i:/Diesel supply/i);
  assert.ok(mackMeasurementFields({code},{make:make+" Trucks"},compare).includes(inspection));
  if(code==="P20CF7A"){entries[id("compare")]=e("Uncontrolled fuel delivery or unsafe exhaust condition",1,status);assert.equal(result().state,"hold");}
  entries[id("compare")]=e(firstChoice,1,status);assert.equal(result().state,"hold",code);
  // An actual visible upstream defect needs neither a functional command nor
  // a pressure reading merely to investigate that defect.
  entries[id("compare")]=e(firstChoice,1,{...status,[inspection]:"Synthetic observed contamination"});assert.equal(result().stepId,id("first"),code);
  if(purge){
   entries[id("compare")]=e("Air supply absent or outside applicable criteria",1,{...status,[inspection]:"Synthetic visible concern"});assert.equal(result().state,"hold");
   entries[id("compare")]=e("Air supply absent or outside applicable criteria",1,{...status,[pressure]:"Synthetic actual low pressure"},true);assert.equal(result().stepId,id("first"));
  }
  entries[id("first")]=e("Defect identified by applicable tests",2,{"Confirmed defect / location":"Synthetic suspected component"});assert.equal(result().state,"hold");
  entries[id("first")]=e("Defect identified by applicable tests",2,{"Applicable boundary test / actual result":"Synthetic verified contamination or restriction","Confirmed defect / location":"Synthetic upstream localized defect"});assert.equal(result().stepId,id("isolate"));
  entries[id("isolate")]=e("Defect confirmed and corrected",3);assert.equal(result().state,"hold");
  entries[id("isolate")]=e("Defect confirmed and corrected",3,{"Supported cause / location":"Synthetic upstream defect","Actual correction performed":"Synthetic actual correction"});assert.equal(result().stepId,id("retest"));
  const repeat=purge?{"Repeat purge command and response":"Synthetic repeat response",[pressure]:"Synthetic valid repeat pressure","Fresh EMS status":"Synthetic fresh status","Original monitor / verdict":"Synthetic monitor completed/pass"}:{"Repeat fuel supply reading":"Synthetic repeat supply","Repeat AHI response":"Synthetic repeat response","Fresh EMS status / monitor":"Synthetic fresh completed monitor/pass"};
  entries[id("retest")]=e("Original condition meets applicable criteria",4,{});assert.equal(result().state,"hold");
  if(variant){entries[id("retest")]=e("Original condition meets applicable criteria",4,repeat,true);assert.equal(result().state,"hold");repeat["Repeat expected valve state / actual response"]="Synthetic actual repeat delivery and shutoff";}
  entries[id("retest")]=e("Original condition meets applicable criteria",4,repeat,true);assert.equal(result().stepId,id("verify"));
  entries[id("verify")]=e("Repair and original test verified",5);assert.equal(result().state,"hold");
  entries[id("verify")]=e("Repair and original test verified",5,{"Fresh scan / original fault status":"Synthetic fresh scan","Original complaint / monitor outcome":"Synthetic resolved verified outcome"});assert.equal(result().verificationEligible,true);
  // New compare disallows stale previous repair or a command-free module decision.
  entries[id("compare")]=e(secondChoice,6,{...status,[pressure]:"Synthetic supply pass",[inspection]:"Synthetic inspection pass"},true);assert.equal(result().state,"hold");
  entries[id("compare")]=e(secondChoice,6,{...status,[pressure]:"2 psi",[inspection]:"Synthetic inspection pass",...response,...actualState},true);
  entries[id("compare")].measurements.mackTestEvidence.individualAssessment={label:pressure,...assessIndividualReading("2 psi","psi",4,6,specification,condition,true)};
  assert.equal(result().state,"hold","Entered applicable failed supply contradicts second path");
  entries[id("compare")]=e(secondChoice,6,{...status,[pressure]:"Synthetic actual supply pass",[inspection]:"Synthetic inspection pass",...response,...actualState},true);assert.equal(result().stepId,id("second"));
  if(variant){entries[id("compare")]=e(secondChoice,6,{...status,[pressure]:"Synthetic actual supply pass",[inspection]:"Synthetic inspection pass",...response},true);assert.equal(result().state,"hold","No state-specific evidence");entries[id("compare")]=e(secondChoice,6,{...status,[pressure]:"Synthetic actual supply pass",[inspection]:"Synthetic inspection pass",...response,...actualState},true);}
  const boundary={...actualState,"Applicable boundary test / actual result":"Synthetic actual AHI evaluation","Confirmed defect / location":"Synthetic module defect"};
  entries[id("second")]=e("AHI module defect confirmed; upstream air and fuel evaluated",7,boundary,true);assert.equal(result().state,"hold","No upstream contamination review");
  entries[id("second")]=e("AHI module defect confirmed; upstream air and fuel evaluated",7,{...boundary,"Upstream air / fuel contamination review":"Synthetic air and fuel checked with applicable procedure"},true);assert.equal(result().stepId,id("isolate"));
  entries[id("second")]=e("Localized line or circuit defect identified",8,{...boundary,"Confirmed defect / location":"Synthetic localized line defect"},true);assert.equal(result().stepId,id("isolate"),"Line or circuit repair does not require unrelated module replacement review");
  if(["P24F600","P20D000"].includes(code)){
   entries[id("second")]=e("Nozzle defect confirmed; applicable line service reviewed",8,boundary,true);assert.equal(result().state,"hold");
   entries[id("second")]=e("Nozzle defect confirmed; applicable line service reviewed",8,{...boundary,"Nozzle test / applicable fuel-air line service":"Synthetic localized nozzle test and current line service"},true);assert.equal(result().stepId,id("isolate"));
  }else assert.ok(!plan.steps.find(s=>s.id===id("second")).choices.includes("Nozzle defect confirmed; applicable line service reviewed"));
  // Supply recheck after upstream branch requires a passing test and fresh
  // issued command evidence before an actual second-boundary defect is established.
  entries[id("compare")]=e(firstChoice,9,{...status,[inspection]:"Synthetic observed supply concern"});
  entries[id("first")]=e("First boundary passes; second boundary needs testing",10,{"Applicable boundary test / actual result":"Synthetic claimed pass"});assert.equal(result().state,"hold");
  entries[id("first")]=e("First boundary passes; second boundary needs testing",10,{"Applicable boundary test / actual result":"Synthetic actual pass",[pressure]:"Synthetic documented passing pressure",[inspection]:"Synthetic inspected supply"},true);assert.equal(result().stepId,id("second"));
  entries[id("second")]=e("Localized line or circuit defect identified",11,boundary,true);assert.equal(result().state,"hold");
  entries[id("second")]=e("Localized line or circuit defect identified",11,{...boundary,"Command issued / abnormal response":"Synthetic current issued command / response"},true);assert.equal(result().stepId,id("isolate"));
 }
}
console.log("EXACT AHI FUEL SUPPLY AND PURGE AIR EVIDENCE REGRESSIONS PASSED");

{
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 const vehicle={make:"Mack"},row=(code,controller="EMS",status="active",verified=false)=>({fault:{code,controller,status},verified});
 const fuel=row("P20DC00"),purge=row("P24F700"),low=row("P008A00");
 assert.equal(correlateFaults([fuel,purge],vehicle)[0].status,"current");
 assert.equal(correlateFaults([fuel,row("P24F700","ACM")],vehicle).length,0);
 assert.equal(correlateFaults([fuel,row("P24F700","EMS","inactive")],vehicle).length,0);
 assert.equal(correlateFaults([fuel,row("P24F700","EMS","active",true)],vehicle).length,0);
 assert.equal(correlateFaults([fuel,purge],{make:"Volvo"})[0].status,"current");
 assert.equal(correlateFaults([fuel,row("P24F700","")],vehicle)[0].status,"confirm-status");
 assert.equal(correlateFaults([fuel,purge,row("P20DC00")],vehicle).length,0);
 const pairs=correlateFaults([purge,fuel,low],vehicle);assert.equal(pairs.length,2);
 assert.equal(rankFaults([purge,fuel,low],vehicle)[0].fault.code,"P008A00");
 assert.equal(rankFaults([fuel,purge],vehicle)[0].priority,rankFaults([fuel,purge],vehicle)[1].priority);
}

{
 const {correlateFaults}=await import("../js/dcc-fault-queue.js");
 const row=(code,status="active",controller="EMS")=>({fault:{code,status,controller}});
 for(const codes of [["P24F600","P24F700"],["P20CF7A","P20D000"],["P008A00","P20D000"],["P008A00","P20CF7A"]]){
  const rows=codes.map(code=>row(code));
  assert.equal(correlateFaults(rows,{make:"Mack"}).length,1);
  assert.equal(correlateFaults([rows[0],row(codes[1],"inactive")],{make:"Mack"}).length,0);
  assert.equal(correlateFaults([rows[0],row(codes[1],"active","ACM")],{make:"Mack"}).length,0);
  assert.equal(correlateFaults(rows,{make:"Volvo"}).length,codes[0]==="P008A00"?0:1);
 }
}

// CBR-2157: distinguish actual process pressure and feedback, then prove electrical boundaries.
{
 const {renderDefDecisionFlowchart,renderStepActions}=await import("../js/diagnostic-presentation.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const e=(choice,minute,values={},measured=false)=>({choice,recordedAt:new Date(Date.UTC(2026,11,20,15,minute)).toISOString(),measurements:{mackTestEvidence:{values,...(measured?{condition:"Synthetic approved test conditions",specification:"Synthetic current criterion"}:{})}}});
 for(const make of ["Mack","Volvo"]){
 const vehicle={make},p=getMackFunctionalFaultGuidance({code:"P20DE00"},make),id=x=>"functional_ahiPressure_"+x,s=x=>p.steps.find(t=>t.id===id(x)),entries={[id("confirm")]:e("Applicable definition and test procedure confirmed",0)},result=()=>analyzeDiagnosticCase({entries},p.steps).recommendation;
 const status={"Active / OEM Confirmed status":"Synthetic active status"},press={"Approved actual pressure reference / units":"Synthetic independent pressure","Reported pressure / units":"Synthetic different feedback","Command / operating state":"Synthetic applicable test state"};
 assert.match(p.sourceTitle,make==="Mack"?/CBR-2157/:/Volvo AHI/);
 assert.match(renderDefDecisionFlowchart(s("compare")),/AHI diagnostic flowchart/);
 assert.match(renderStepActions(s("compare")),/coalescing filter/);
 assert.match(renderTestVisual(s("compare")),/Approved reference/);
 assert.ok(mackMeasurementFields({code:"P20DE00"},vehicle,s("compare")).includes("Approved actual pressure reference / units"));
 assert.equal(focusedWiringTarget(vehicle,{code:"P20DE00"},s("second"))?.workflow,"general_electrical");
 entries[id("compare")]=e("Reported pressure disagrees with approved reference",1,status,true);assert.equal(result().state,"hold");
 entries[id("compare")]=e("Reported pressure disagrees with approved reference",1,{...status,...press},true);assert.equal(result().stepId,id("second"));
 entries[id("second")]=e("Defect identified by applicable tests",2,{"Confirmed defect / location":"Synthetic claimed defect"},true);assert.equal(result().state,"hold");
 entries[id("second")]=e("Defect identified by applicable tests",2,{"Confirmed defect / location":"Synthetic localized feedback defect","Applicable feedback or circuit test / actual result":"Synthetic failed feedback test"},true);assert.equal(result().stepId,id("isolate"));
 entries[id("isolate")]=e("Defect confirmed and corrected",3,{"Supported cause / location":"Synthetic confirmed defect","Actual correction performed":"Synthetic repair"});assert.equal(result().stepId,id("retest"));
 entries[id("retest")]=e("Original condition meets applicable criteria",4,{"Fresh EMS status":"Synthetic current scan","Original monitor / verdict":"Synthetic pass"},true);assert.equal(result().state,"hold");
 entries[id("retest")]=e("Original condition meets applicable criteria",4,{...press,"Fresh EMS status":"Synthetic current scan","Original monitor / verdict":"Synthetic pass"},true);assert.equal(result().stepId,id("verify"));
 entries[id("verify")]=e("Repair and original test verified",5,{"Fresh scan / original fault status":"Synthetic fresh status","Original complaint / monitor outcome":"Synthetic verified outcome"});assert.equal(result().verificationEligible,true);
 entries[id("compare")]=e("Visible supply or delivery defect observed",6,status);assert.equal(result().state,"hold");
 entries[id("compare")]=e("Visible supply or delivery defect observed",6,{...status,"Physical supply / delivery inspection finding":"Synthetic visible leakage"});assert.equal(result().stepId,id("first"));
 entries[id("first")]=e("AHI module defect confirmed; upstream air and fuel evaluated",7,{"Confirmed defect / location":"Synthetic module","Applicable boundary test / actual result":"Synthetic actual module test"},true);assert.equal(result().state,"hold");
 entries[id("first")].measurements.mackTestEvidence.values["Upstream air / fuel contamination review"]="Synthetic air/fuel evaluation";assert.equal(result().stepId,id("isolate"));
 entries[id("first")]=e("First boundary passes; second boundary needs testing",8,{"Applicable boundary test / actual result":"Synthetic supply passes"},true);assert.equal(result().state,"hold");
 entries[id("first")]=e("First boundary passes; second boundary needs testing",8,{...press,"Applicable boundary test / actual result":"Synthetic supply passes"},true);assert.equal(result().stepId,id("second"));
 }
 const vehicle={make:"Mack"};
 for(const code of ["P20E000","P20DA00","P20D900"]){
  const plan=getCircuitFaultGuidance({code},"Mack"),step=x=>plan.steps.find(s=>s.id==="circuit_"+x),ce={},r=()=>analyzeDiagnosticCase({entries:ce},plan.steps).recommendation,sensor=code==="P20E000";
  assert.equal(resolveExistingFaultGuidance({code,controller:"EMS"},{vehicle}).route,"circuit");
  assert.equal(resolveExistingFaultGuidance({code,controller:"ACM"},{vehicle}).route,"controller-review");
  assert.equal(getCircuitFaultGuidance({code},"Volvo")?.steps?.[0]?.ahiCircuitMake,"volvo");
  assert.equal(step("test").ahiCircuitFocus,code);assert.match(renderDefDecisionFlowchart(step("test")),/AHI diagnostic flowchart/);
  assert.ok(renderDefDecisionFlowchart(step("test")).includes('data-next-step="circuit_isolate"'));
  assert.ok(mackMeasurementFields({code},vehicle,step("test")).includes("Authorized circuit measurement / result"));
  assert.equal(focusedWiringTarget(vehicle,{code},step("test"))?.workflow,"general_electrical");
  assert.equal(focusedWiringTarget(vehicle,{code:code.slice(0,5)},step("test")),null);
  ce.circuit_confirm=e("Applicable circuit and procedure confirmed",0);assert.equal(r().state,"hold");
  ce.circuit_confirm=e("Applicable circuit and procedure confirmed",0,{"Active / OEM Confirmed status":"Synthetic confirmed","Applicable circuit / procedure reference":"Synthetic current procedure"});assert.equal(r().stepId,"circuit_inspect");
  ce.circuit_inspect=e("Connector or harness defect identified",1);assert.equal(r().state,"hold");
  ce.circuit_inspect=e("Connector or harness defect identified",1,{"Connector / harness finding and location":"Synthetic damaged conductor"});assert.equal(r().stepId,"circuit_isolate");
  ce.circuit_inspect=e("No visible defect; continue circuit test",2);assert.equal(r().stepId,"circuit_test");
  const data={"Confirmed defect / location":"Synthetic localized fault","Authorized circuit measurement / result":"Synthetic actual reading","Documented test points / applicable limit":"Synthetic documented points","External circuit integrity / feed and return result":"Synthetic external boundary verified","Component test / verdict":"Synthetic authorized test",...(sensor?{}:{"Command / enable and actual circuit response":"Synthetic command and actual result"})};
  ce.circuit_test=e("Component fails applicable isolated test",3,{"Confirmed defect / location":"Synthetic claimed defect"},true);assert.equal(r().state,"hold");
  ce.circuit_test=e("Component fails applicable isolated test",3,data,true);
  if(!sensor){assert.equal(r().state,"hold");ce.circuit_test.measurements.mackTestEvidence.values["Upstream air / fuel contamination review"]="Synthetic upstream evaluation";}
  assert.equal(r().stepId,"circuit_isolate");
  assert.ok(!step("test").choices.includes("Current OEM sensor replacement direction confirmed after external checks"));
  if(sensor){
   // An old saved -00 path must not use the Mack page 5 suffixed-code direction.
   const saved=structuredClone(plan.steps),savedTest=saved.find(t=>t.id==="circuit_test"),direction="Current OEM sensor replacement direction confirmed after external checks";
   savedTest.ahiCircuitServiceDirection=true;savedTest.choices.push(direction);savedTest.transitions[direction]="circuit_isolate";
   ce.circuit_test=e(direction,4,{"Current OEM sensor service direction":"Synthetic current service direction","External harness / connector check result":"Synthetic passing checks","External circuit integrity / feed and return result":"Synthetic verified external circuits","Confirmed defect / location":"Synthetic affected sensor assembly"},true);
   assert.equal(analyzeDiagnosticCase({entries:ce},saved).recommendation.state,"hold");
   ce.circuit_test=e("Component fails applicable isolated test",4,data,true);
  }
  ce.circuit_isolate=e("Defect confirmed and corrected",5,{"Confirmed cause / affected assembly":"Synthetic supported assembly","Actual correction performed":"Synthetic correction"});assert.equal(r().stepId,"circuit_retest");
  ce.circuit_retest=e("Original failed test now meets OEM criteria",6,{"Original failed check":"Synthetic original result"},true);assert.equal(r().state,"hold");
  ce.circuit_retest=e("Original failed test now meets OEM criteria",6,{"Original failed check":"Synthetic original applicable check","Repeat measurement":"Synthetic passing repeat"},true);assert.equal(r().stepId,"circuit_verify");
  ce.circuit_verify=e("Cause and repair verified",7,{"Fresh scan / original fault status":"Synthetic scan"});assert.equal(r().state,"hold");
  ce.circuit_verify.measurements.mackTestEvidence.values["Completed AHI circuit / original monitor outcome"]="Synthetic monitor outcome";assert.equal(r().state,"review");
  ce.circuit_inspect=e("No visible defect; continue circuit test",8);assert.equal(r().stepId,"circuit_test");
 }
}
console.log("EXACT AHI PRESSURE FEEDBACK AND ELECTRICAL CIRCUIT REGRESSIONS PASSED");

{
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 const row=(code,status="active",controller="EMS",verified=false)=>({fault:{code,status,controller},verified}),vehicle={make:"Mack"};
 for(const [a,b] of [["P20E000","P20DE00"],["P20DA00","P20DC00"],["P20D900","P20DC00"],["P20DA00","P20D900"]]){
  const pair=[row(a),row(b)];
  assert.equal(correlateFaults(pair,vehicle)[0].status,"current");
  assert.equal(correlateFaults([pair[0],row(b,"active","ACM")],vehicle).length,0);
  assert.equal(correlateFaults([pair[0],row(b,"inactive")],vehicle).length,0);
  assert.equal(correlateFaults([pair[0],row(b,"active","EMS",true)],vehicle).length,0);
  assert.equal(correlateFaults(pair,{make:"Volvo"}).length,1);
  if(a!=="P20DA00"||b!=="P20D900")assert.equal(rankFaults(pair,vehicle)[0].fault.code,a);
 }
}

// Both makes use the same electrical evidence engine, but never each other's
// source or component-service permission. All supported exact suffixes.
{
 const {ahiElectricalCodes,ahiCircuitSupported,ahiPressureSensorCode,ahiSensorServiceDirection}=await import("../js/fault-guidance-routing.js");
 const {renderDefDecisionFlowchart,renderStepActions}=await import("../js/diagnostic-presentation.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const e=(choice,minute,values={},measured=false)=>({choice,recordedAt:new Date(Date.UTC(2026,11,20,16,minute)).toISOString(),measurements:{mackTestEvidence:{values,...(measured?{condition:"Synthetic approved test conditions",specification:"Synthetic current criterion"}:{})}}});
 for(const make of ["Mack","Volvo"])for(const [code,profile] of Object.entries(ahiElectricalCodes)){
  if(profile.mackOnly&&make==="Volvo"){assert.equal(getCircuitFaultGuidance({code,controller:"ECM"},"Volvo"),null);continue;}
  assert.equal(ahiCircuitSupported(code,make),true);
  const vehicle={make},other={make:make==="Mack"?"Volvo":"Mack"},fault={code,controller:make==="Mack"?"EMS":"ECM"},source=make==="Mack"?/MC-11013431/:/MC-10217029/,sensor=ahiPressureSensorCode(code),direct=ahiSensorServiceDirection(code,make);
  const resolved=resolveExistingFaultGuidance(fault,{vehicle}),plan=resolved.plan,step=x=>plan.steps.find(t=>t.id==="circuit_"+x),ce={},r=()=>analyzeDiagnosticCase({entries:ce},plan.steps).recommendation;
  assert.equal(resolved.route,"circuit",make+code);assert.equal(resolved.mapping.vehicleApplicability,"unconfirmed");
  assert.match(plan.sourceUrl,source);assert.equal(step("test").ahiCircuitMake,make.toLowerCase());
  if(profile.definitionConflict)assert.match(renderStepActions(step("confirm")),/suffix 13 differ/i);
  assert.equal(step("test").ahiCircuitMode,profile.mode);
  assert.match(step("test").title,new RegExp(profile.mode+"$"));
  assert.match(renderDefDecisionFlowchart(step("test")),/AHI diagnostic flowchart/);
  assert.match(renderTestVisual(step("test")),/role="img"/);
  assert.ok(mackMeasurementFields(fault,vehicle,step("test")).includes("Authorized circuit measurement / result"));
  assert.deepEqual(mackMeasurementFields(fault,other,step("test")),[]);
  assert.equal(focusedWiringTarget(vehicle,fault,step("test"))?.workflow,"general_electrical");
  assert.equal(focusedWiringTarget(other,fault,step("test")),null);
  assert.equal(resolveExistingFaultGuidance({...fault,controller:"ACM"},{vehicle}).route,"controller-review");
  assert.notEqual(getCircuitFaultGuidance({code:code.slice(0,5)},make)?.steps?.[0]?.ahiCircuitFocus,code);
  const direction="Current OEM sensor replacement direction confirmed after external checks";
  assert.equal(step("test").choices.includes(direction),direct);
  if(!direct)assert.ok(!mackMeasurementFields(fault,vehicle,step("test")).includes("Current OEM sensor service direction"));
  if(make==="Volvo"&&sensor)assert.match(renderStepActions(step("test")),/current Volvo approved sensor test/i);
  ce.circuit_confirm=e("Applicable circuit and procedure confirmed",0,{"Active / OEM Confirmed status":"Synthetic current fault","Applicable circuit / procedure reference":"Synthetic current diagram"});
  if(profile.definitionConflict){
   assert.equal(r().state,"hold");assert.ok(mackMeasurementFields(fault,vehicle,step("confirm")).includes("Exact current OEM definition / suffix"));
   ce.circuit_confirm.measurements.mackTestEvidence.values["Exact current OEM definition / suffix"]="Synthetic verified current exact definition and suffix";
  }
  ce.circuit_inspect=e("No visible defect; continue circuit test",1);assert.equal(r().stepId,"circuit_test");
  // An attempted Mack service-direction choice cannot advance in a Volvo case.
  if(!direct){
   ce.circuit_test=e(direction,2,{"Current OEM sensor service direction":"Synthetic Mack direction","External harness / connector check result":"Synthetic checked","External circuit integrity / feed and return result":"Synthetic verified external","Confirmed defect / location":"Synthetic assembly"},true);assert.equal(r().state,"hold");
  }else{
   ce.circuit_test=e(direction,2,{"Current OEM sensor service direction":"Synthetic confirmed current OEM direction"},true);assert.equal(r().state,"hold");
   ce.circuit_test=e(direction,2,{"Current OEM sensor service direction":"Synthetic confirmed current OEM direction","External harness / connector check result":"Synthetic checked","External circuit integrity / feed and return result":"Synthetic verified external","Confirmed defect / location":"Synthetic assembly"},true);assert.equal(r().stepId,"circuit_isolate");
  }
  const readings={"Authorized circuit measurement / result":"Synthetic actual localized test result","Documented test points / applicable limit":"Synthetic current reference","Confirmed defect / location":"Synthetic localized conductor"};
  ce.circuit_test=e("Harness or connector fails applicable test",3,readings,true);
  if(!sensor){assert.equal(r().state,"hold");ce.circuit_test.measurements.mackTestEvidence.values["Command / enable and actual circuit response"]="Synthetic actual command and circuit response";}
  assert.equal(r().stepId,"circuit_isolate");
  ce.circuit_isolate=e("Defect confirmed and corrected",4,{"Confirmed cause / affected assembly":"Synthetic supported defect","Actual correction performed":"Synthetic repair"});assert.equal(r().stepId,"circuit_retest");
  ce.circuit_retest=e("Original failed test now meets OEM criteria",5,{"Original failed check":"Synthetic original result","Repeat measurement":"Synthetic passing repeat measurement"},true);assert.equal(r().stepId,"circuit_verify");
  ce.circuit_verify=e("Cause and repair verified",6,{"Fresh scan / original fault status":"Synthetic fresh scan","Completed AHI circuit / original monitor outcome":"Synthetic completed monitor"});assert.equal(r().state,"review");
 }
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 for(const make of ["Mack","Volvo"]){
  const vehicle={make},row=(code,status="active",controller=make==="Mack"?"EMS":"ECM",verified=false)=>({fault:{code,status,controller},verified});
  for(const [a,b] of [["P20DA00","P20D900"],["P269A00","P269900"],["P24FB00","P24FA00"]]){
   const pair=[row(a),row(b)];
   assert.equal(correlateFaults(pair,vehicle)[0].status,"current");
   assert.equal(correlateFaults([pair[0],row(b,"active","ACM")],vehicle).length,0);
   assert.equal(correlateFaults([pair[0],row(b,"inactive")],vehicle).length,0);
   assert.equal(correlateFaults([pair[0],row(b,"active",make==="Mack"?"EMS":"ECM",true)],vehicle).length,0);
  }
  for(const [a,b] of [["P269900","P20D000"],["P269A00","P20CF7A"],["P24FA00","P24F600"],["P24FB00","P24F700"],["P20E000","P20DE00"]]){
   const pair=[row(b),row(a)];
   assert.equal(correlateFaults(pair,vehicle)[0].status,"current");assert.equal(rankFaults(pair,vehicle)[0].fault.code,a);
  }
 }
}
console.log("MACK / VOLVO AHI BRAND-SCOPED CIRCUIT AND QUEUE REGRESSIONS PASSED");

// Volvo functional candidates use Volvo evidence and independent controller scope.
{
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const vehicle={make:"Volvo"},vref="https://static.nhtsa.gov/odi/tsbs/2022/MC-10217029-0001.pdf";
 for(const code of ["P20DC00","P24F700","P24F600","P20CF7A","P20D000","P20DE00"]){
  const fault={code,controller:"ECM"},result=resolveExistingFaultGuidance(fault,{vehicle}),plan=result.plan;
  assert.equal(result.route,"functional",code);
  assert.equal(result.procedureConfidence,"source-referenced");
  assert.equal(result.mapping.controllerStatus,"candidate-match");
  assert.equal(result.mapping.exactCatalogRows,1);
  assert.equal(result.mapping.oemVerified,false);
  assert.equal(plan.sourceUrl,vref);
  assert.deepEqual(plan.relatedSources,[]);
  assert.doesNotMatch(JSON.stringify(plan),/CBR-2157|K17696792|MC-11013431/);
  assert.ok(plan.steps.every(s=>s.ahiFunctionalMake==="volvo"));
  const compare=plan.steps.find(s=>s.id.endsWith("_compare")),second=plan.steps.find(s=>s.id.endsWith("_second"));
  assert.ok(mackMeasurementFields(fault,vehicle,compare).length);
  assert.deepEqual(mackMeasurementFields(fault,{make:"Mack"},compare),[]);
  assert.deepEqual(mackMeasurementFields({...fault,controller:"ACM"},vehicle,compare),[]);
  assert.equal(resolveExistingFaultGuidance({...fault,controller:"ACM"},{vehicle}).route,"controller-review");
  assert.equal(getMackFunctionalFaultGuidance(fault,"Mack Volvo"),null);
  assert.equal(getMackFunctionalFaultGuidance({code:code.slice(0,5)},"Volvo"),null);
  assert.equal(getMackFunctionalFaultGuidance(fault,"International"),null);
  assert.equal(analyzeDiagnosticCase({entries:{[plan.steps.at(-1).id]:{choice:"Repair and original test verified"}}},plan.steps).recommendation.state,"hold");
  if(code==="P20DE00"){
   assert.equal(focusedWiringTarget(vehicle,fault,second)?.workflow,"general_electrical");
   assert.equal(focusedWiringTarget({make:"Mack"},fault,second),null);
  }
 }
}
console.log("VOLVO AHI FUNCTIONAL SOURCE, CONTROLLER, MEASUREMENT AND REPAIR-VERIFICATION REGRESSIONS PASSED");

// Exact new AHI circuit prerequisites: independent current fault and controller evidence.
{
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 for(const make of ["Mack","Volvo"]){
  const vehicle={make},row=(code,controller=make==="Mack"?"EMS":"ECM",status="active",verified=false)=>({fault:{code,controller,status},verified});
  for(const [a,b] of [["P269713","P20D000"],["P20D713","P20DC00"],["P24F813","P24F700"],["P20DD00","P20DE00"],["P20DD13","P20DE00"],["P20E013","P20DE00"]]){
   const supported=make==="Mack"||!["P20DD13","P20E013"].includes(a),pair=[row(b),row(a)];
   assert.equal(correlateFaults(pair,vehicle).length,supported?1:0);
   if(supported){assert.equal(correlateFaults(pair,vehicle)[0].status,"current");assert.equal(rankFaults(pair,vehicle)[0].fault.code,a);}
   assert.equal(correlateFaults([row(b),row(a,"ACM")],vehicle).length,0);
   assert.equal(correlateFaults([row(b),row(a,make==="Mack"?"EMS":"ECM","inactive")],vehicle).length,0);
  }
 }
}
console.log("AHI REMAINING CIRCUIT AND SCOPED PRESSURE SENSOR REGRESSIONS PASSED");

{
 const {workflows}=await import("../js/diagnostic-engine.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const flow=workflows.aftertreatment_fault,steps=flow.steps;
 const scope="after_ahi_scope",factor="after_ahi_factor",service="after_ahi_service",retest="after_ahi_retest";
 const scopeChoice=steps.find(s=>s.id===scope).choices[0],serviceChoice=steps.find(s=>s.id===service).choices[0],retestChoice=steps.find(s=>s.id===retest).choices[0];
 const attach=(record,id,choice,values={},spec="Synthetic current VIN-specific procedure",condition="Approved test condition")=>{
  const previous=Object.values(record.entries).map(e=>Date.parse(e.updatedAt)||0);
  const time=new Date(Math.max(Date.parse("2026-01-01"),...previous)+1000).toISOString();
  record.entries[id]={choice,updatedAt:time,measurements:{mackTestEvidence:{values,condition,specification:spec}}};
 };
 const all=id=>Object.fromEntries(steps.find(s=>s.id===id).ahiSymptomEvidence.map(k=>[k,"Synthetic documented observation"]));
 const makeCase=make=>{
  const record={workflowId:"aftertreatment_fault",vehicle:{make},entries:{}};
  attach(record,"complaint","Regeneration will not complete");
  attach(record,"codes","No relevant faults found after complete scan");
  return record;
 };
 const rec=record=>analyzeDiagnosticCase(record,steps).recommendation;
 const expect=(record,id,state)=>{const r=rec(record);assert.equal(r.stepId,id);assert.equal(r.state,state);};
 for(const make of ["Mack","Volvo"]){
  const record=makeCase(make);expect(record,scope,"next");
  for(const id of [scope,factor,service,retest]){
   const step=steps.find(s=>s.id===id),rows=stepBulletins(null,record.vehicle,step,flow);
   assert.equal(rows.length,1);assert.match(rows[0].url,make==="Mack"?/MC-11013431/:/MC-10217029/);
   assert.deepEqual(mackMeasurementFields(null,record.vehicle,step),step.ahiSymptomEvidence);
   assert.deepEqual(stepBulletins(null,{make:"Freightliner"},step,flow),[]);
   assert.deepEqual(stepBulletins({code:"P20DE00"},record.vehicle,step,flow),[]);
  }
  attach(record,scope,scopeChoice);expect(record,scope,"hold");
  attach(record,scope,scopeChoice,all(scope));expect(record,factor,"next");
  attach(record,factor,"Above 1.2",{"Actual AHI adaptive factor":"1.1"});expect(record,factor,"hold");
  attach(record,factor,"Above 1.2",{"Actual AHI adaptive factor":"1.2"});expect(record,factor,"hold");
  attach(record,factor,"Exactly 1.2 / boundary not defined",{"Actual AHI adaptive factor":"1.2"});expect(record,factor,"hold");
  attach(record,factor,"Above 1.2",{"Actual AHI adaptive factor":"1.35 please replace"});expect(record,factor,"hold");
  attach(record,factor,"Below 1.2",{"Actual AHI adaptive factor":"1.1"});expect(record,"data","next");
  attach(record,factor,"Above 1.2",{"Actual AHI adaptive factor":"1.35"});expect(record,service,"next");
  attach(record,"verify","Repair and verification complete");expect(record,service,"hold");
  attach(record,service,serviceChoice);expect(record,service,"hold");
  attach(record,service,serviceChoice,all(service));expect(record,retest,"next");
  attach(record,retest,retestChoice);expect(record,retest,"hold");
  attach(record,retest,"Retest inhibited, unsafe or incomplete",all(retest));expect(record,retest,"hold");
  attach(record,"verify","Repair and verification complete");expect(record,retest,"hold");
  attach(record,retest,retestChoice,all(retest));expect(record,"data","next");
  attach(record,"data","Original symptom resolved after confirmed correction");expect(record,"verify","next");
  attach(record,"verify","Repair and verification complete");expect(record,"verify","review");assert.equal(rec(record).verificationEligible,true);
  // Updated scope invalidates stale factor/repair evidence.
  attach(record,scope,scopeChoice,all(scope));expect(record,factor,"next");
  attach(record,service,serviceChoice,all(service));expect(record,factor,"hold");
  const alternate=makeCase(make);attach(alternate,scope,scopeChoice,all(scope));attach(alternate,factor,"Above 1.2",{"Actual AHI adaptive factor":"1.35"});
  attach(alternate,service,"Current OEM procedure directs another diagnostic path",{"Installed nozzle type / identity":"Documented","Current service direction and support disposition":"Current OEM directs other symptom testing"});expect(alternate,"data","next");
  const declined=makeCase(make);attach(declined,scope,"AHI branch not applicable; continue symptom diagnosis",{},"Different current OEM procedure");expect(declined,"data","next");
  const active=makeCase(make);active.entries.codes.faultCodes=[{code:"P20DD00",status:"confirmed"}];expect(active,"codes","hold");
  const unknown=makeCase(make);unknown.entries.codes.faultCodes=[{code:"P269713",status:"unknown"}];expect(unknown,"codes","hold");
  const historic=makeCase(make);historic.entries.codes.faultCodes=[{code:"P20DD00",status:"inactive"}];expect(historic,scope,"next");
  const incomplete=makeCase(make);attach(incomplete,"codes","Scan incomplete / controller not communicating");expect(incomplete,"codes","hold");
  const warning=makeCase(make);warning.entries.complaint.choice="After-treatment warning / message";expect(warning,"data","next");
  attach(warning,"data","Regeneration permission or heat response concern");expect(warning,"after_regen_isolate","next");
  attach(warning,"after_regen_isolate","Cause remains unresolved");expect(warning,"after_regen_isolate","hold");
  attach(warning,"after_regen_isolate","Defect isolated and corrected");expect(warning,"data","next");
  attach(warning,"inspection","No physical defect confirmed");expect(warning,"inspection","hold");assert.match(rec(warning).action,/symptom-based diagnostic/);assert.doesNotMatch(rec(warning).action,/primary DTC/);

 }
 expect(makeCase("Freightliner"),"data","next");
}
console.log("MACK / VOLVO AHI NO-CODE REGENERATION SYMPTOM REGRESSIONS PASSED");

{
 const {getMackFunctionalFaultGuidance}=await import("../js/mack-functional-fault-guidance.js");
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {rankFaults,correlateFaults}=await import("../js/dcc-fault-queue.js");
 const {interpretFaultCode}=await import("../js/fault-interpreter.js");
 const {renderStepActions}=await import("../js/diagnostic-presentation.js");
 const id=phase=>"functional_soot_"+phase;
 for(const make of ["Mack","Volvo"]){
  const vehicle={make,emissions:"US17+OBD16"},controller="ACM";
  const rows=["P246300","P245364"].map(code=>({fault:{code,controller,status:"active"}}));
  assert.equal(rankFaults(rows,vehicle)[0].fault.code,"P245364");
  assert.equal(correlateFaults(rows,vehicle)[0].status,"current");
  assert.equal(correlateFaults([rows[0],{fault:{...rows[1].fault,controller:"TCM"}}],vehicle).length,0);
  assert.equal(correlateFaults([rows[0],{fault:{...rows[1].fault,controller:"EMS"}}],vehicle)[0].status,"confirm-status");
  assert.equal(correlateFaults([rows[0],{fault:{...rows[1].fault,status:"inactive"}}],vehicle).length,0);
  for(const code of ["P246300","P245364"]){
   const fault={code,controller,status:"active",id:"fault1"},resolved=resolveExistingFaultGuidance(fault,{vehicle}),flow=resolved.plan;
   assert.equal(resolved.route,"functional",make+" "+code);
   assert.equal(resolved.mapping.exactCatalogRows,1);
   assert.equal(interpretFaultCode(make+" "+code).confidence,"source-referenced");
   assert.ok(flow.steps.every(s=>s.dpfFunctionalMake===make.toLowerCase()),JSON.stringify({make,code,steps:flow.steps.map(s=>[s.id,s.dpfFunctionalMake]),title:flow.title}));
   assert.match(flow.sourceUrl,/MC-10174627/);
   assert.equal(flow.relatedSources.length,make==="Mack"&&code==="P246300"?2:0);
   assert.equal(getMackFunctionalFaultGuidance({...fault,controller:"TCM"},make),null);
   assert.equal(resolveExistingFaultGuidance({...fault,controller:"TCM"},{vehicle}).route,"controller-review");
   assert.equal(getMackFunctionalFaultGuidance(fault,"Freightliner"),null);
   assert.equal(getMackFunctionalFaultGuidance({code:code.slice(0,5)},make),null);
   const step=phase=>flow.steps.find(x=>x.id===id(phase));
   assert.ok(mackMeasurementFields(fault,vehicle,step("compare")).includes("Applicable fitting / tube findings"));
   assert.deepEqual(mackMeasurementFields(fault,{make:make==="Mack"?"Volvo":"Mack"},step("compare")),[]);
   assert.match(renderStepActions(step("second")),/fitting/i);
   assert.deepEqual(stepBulletins(fault,vehicle,step("compare"),flow).map(r=>r.id),["K18013154"]);
   assert.deepEqual(stepBulletins(fault,{make:make==="Mack"?"Volvo":"Mack"},step("compare"),flow),[]);
   for(const [emissions,expected] of [["US17+OBD16","GDC17-016"],["US24","GDC25-001"],["US21",null]]){
    assert.deepEqual(stepBulletins(fault,{...vehicle,emissions},step("first"),flow).map(r=>r.id),make==="Mack"&&code==="P246300"&&expected?[expected]:[]);
   }
   const record={vehicle:{...vehicle},workflowId:"fault_"+code,activeFaultId:"fault1",entries:{scan:{faultCodes:[fault]}}};
   const put=(phase,choice,values={},full=true)=>{
    const time=new Date(Date.parse("2026-01-01")+Object.keys(record.entries).length*1000+Object.values(record.entries).reduce((a,e)=>a+(e.n||0),0)*10000).toISOString();
    const n=(record.entries[id(phase)]?.n||0)+1;
    record.entries[id(phase)]={choice,updatedAt:time,n,measurements:{mackTestEvidence:{values,condition:full?"Synthetic relevant condition":"",specification:full?"Synthetic applicable current procedure":""}}};
   };
   const rec=()=>analyzeDiagnosticCase(record,flow.steps).recommendation;
   const expect=(phase,state)=>{assert.equal(rec().stepId,id(phase),make+" "+code);assert.equal(rec().state,state,make+" "+code);};
   const fields=phase=>Object.fromEntries(mackMeasurementFields(fault,vehicle,step(phase)).map(label=>[label,"Synthetic actual recorded evidence"]));
   put("confirm","Applicable definition and test procedure confirmed");expect("confirm","hold");
   put("confirm","Applicable definition and test procedure confirmed",fields("confirm"));expect("compare","next");
   const valid=fields("compare");delete valid["Applicable fitting / tube findings"];
   put("compare","Validated pressure and soot evidence indicates restriction",valid);expect("compare","hold");
   put("compare","Validated pressure and soot evidence indicates restriction",fields("compare"));expect("first","next");
   put("compare","PTT no fault found; pressure path still needs evaluation",{"Pressure feedback / sensing passage finding":"Synthetic PTT no fault found"});expect("second","next");
   const finding=fields("second");delete finding["Applicable fitting / tube findings"];
   put("second","Defect identified by applicable tests",finding);expect("second","hold");
   put("second","Defect identified by applicable tests",fields("second"));expect("isolate","next");
   put("isolate","Defect confirmed and corrected",fields("isolate"));expect("retest","next");
   const repeat=fields("retest");delete repeat["Repeat original pressure / sensing-path result"];
   put("retest","Original condition meets applicable criteria",repeat);expect("retest","hold");
   put("retest","Original condition meets applicable criteria",fields("retest"));expect("verify","next");
   put("verify","Repair and original test verified",fields("verify"));expect("verify","review");assert.equal(rec().verificationEligible,true);
   record.vehicle.make=make==="Mack"?"Volvo":"Mack";expect("confirm","hold");
  }
 }
}
console.log("MACK / VOLVO P2463 AND P2453 PRESSURE-PATH AND SOOT SOURCE REGRESSIONS PASSED");

{
 const {workflows}=await import("../js/diagnostic-engine.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const flow=workflows.aftertreatment_fault,steps=flow.steps;
 const review="after_regen43_review",retest="after_regen43_retest",complaint="PTT Error 43 confirmed during service regeneration";
 const step=id=>steps.find(s=>s.id===id);
 const fields=id=>Object.fromEntries(step(id).regen43Evidence.map(k=>[k,"Synthetic recorded observation"]));
 const attach=(record,id,choice,values={},spec="Synthetic current VIN-specific direction",condition="Synthetic approved condition")=>{
  const time=new Date(Math.max(Date.parse("2026-01-01"),...Object.values(record.entries).map(e=>Date.parse(e.updatedAt)||0))+1000).toISOString();
  record.entries[id]={choice,updatedAt:time,measurements:{mackTestEvidence:{values,condition,specification:spec}}};
 };
 const rec=r=>analyzeDiagnosticCase(r,steps).recommendation;
 const expect=(r,id,state)=>{assert.equal(rec(r).stepId,id);assert.equal(rec(r).state,state);};
 const makeCase=make=>{const r={workflowId:"aftertreatment_fault",vehicle:{make},entries:{}};attach(r,"complaint",complaint);return r;};
 for(const make of ["Mack","Volvo"]){
  const r=makeCase(make);expect(r,"codes","next");
  attach(r,"codes","Scan incomplete / controller not communicating");expect(r,"codes","hold");
  attach(r,"codes","Active after-treatment fault(s) present; not yet diagnosed");expect(r,review,"next");
  r.entries.codes.faultCodes=[{code:"P20DD00",controller:"ACM",status:"inactive"}];
  for(const id of [review,retest]){
   assert.deepEqual(mackMeasurementFields(null,r.vehicle,step(id)),step(id).regen43Evidence);
   assert.equal(stepBulletins(null,r.vehicle,step(id),flow)[0].id,"K48942471");
   assert.deepEqual(stepBulletins({code:"P0043"},r.vehicle,step(id),flow),[]);
   assert.deepEqual(stepBulletins(null,{make:"Freightliner"},step(id),flow),[]);
  }
  attach(r,review,step(review).choices[0]);expect(r,review,"hold");
  attach(r,review,step(review).choices[1],fields(review));expect(r,review,"hold");assert.match(rec(r).action,/returned inactive/);
  attach(r,"verify","Repair and verification complete");expect(r,review,"hold");
  attach(r,review,step(review).choices[0],fields(review),"");expect(r,review,"hold");
  attach(r,review,step(review).choices[0],fields(review));expect(r,"data","next");
  attach(r,"data","Original symptom resolved after confirmed correction");expect(r,retest,"next");
  attach(r,retest,step(retest).choices[2],fields(retest));expect(r,retest,"hold");
  attach(r,retest,step(retest).choices[0]);expect(r,retest,"hold");
  attach(r,"verify","Repair and verification complete");expect(r,retest,"hold");
  attach(r,retest,step(retest).choices[0],fields(retest));expect(r,"verify","next");
  attach(r,"verify","Repair and verification complete");expect(r,"verify","review");assert.equal(rec(r).verificationEligible,true);
  attach(r,"codes","Only inactive / historic faults");expect(r,review,"next");
  attach(r,"verify","Repair and verification complete");expect(r,review,"hold");
  const alt=makeCase(make);attach(alt,"codes","No relevant faults found after complete scan");expect(alt,review,"next");
  attach(alt,review,step(review).choices[2],{"Original PTT result and VIN/build applicability":"Different current OEM direction"});expect(alt,"data","next");
  attach(alt,"inspection","Defect isolated and corrected per OEM procedure");expect(alt,retest,"next");
 }
 const other=makeCase("Freightliner");attach(other,"codes","No relevant faults found after complete scan");expect(other,"data","next");
 const normal=makeCase("Mack");normal.entries.complaint.choice="Regeneration will not complete";attach(normal,"codes","No relevant faults found after complete scan");expect(normal,"after_ahi_scope","next");
}
console.log("MACK / VOLVO PTT ERROR 43 PREREQUISITE AND RETEST REGRESSIONS PASSED");

{
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {interpretFaultCode}=await import("../js/fault-interpreter.js");
 for(const make of ["Mack","Volvo"])for(const code of ["P040100","P040200"]){
  const vehicle={make,emissions:"US17+OBD18"},fault={code,controller:"EMS"},plan=resolveExistingFaultGuidance(fault,{vehicle}).plan;
  assert.equal(plan.subsystem,code==="P040100"?"egr_insufficient_flow":"egr_excessive_flow");
  assert.match(interpretFaultCode(make+" "+code).description,code==="P040100"?/insufficient/i:/excessive/i);
  assert.equal(resolveExistingFaultGuidance({...fault,controller:"ABS"},{vehicle}).route,"controller-review");
  const id=phase=>"functional_egr_"+phase,step=phase=>plan.steps.find(s=>s.id===id(phase));
  const entry=(r,phase,choice,values={},spec="Synthetic current procedure",condition="Synthetic approved condition")=>{
   const t=new Date(Math.max(Date.parse("2026-01-01"),...Object.values(r.entries).map(v=>Date.parse(v.updatedAt)||0))+1000).toISOString();
   r.entries[id(phase)]={choice,updatedAt:t,measurements:{mackTestEvidence:{values,specification:spec,condition}}};
  };
  const all=phase=>Object.fromEntries(step(phase).egrEvidence.map(k=>[k,"Synthetic documented observation"]));
  const r={vehicle,entries:{},workflowId:"fault_guidance_egr"};
  const expect=(phase,state)=>{const rec=analyzeDiagnosticCase(r,plan.steps).recommendation;assert.equal(rec.stepId,id(phase));assert.equal(rec.state,state);return rec;};
  for(const phase of ["confirm","compare","first","second","isolate","retest","verify"]){
   assert.deepEqual(mackMeasurementFields(fault,vehicle,step(phase)),step(phase).egrEvidence);
   assert.deepEqual(mackMeasurementFields({...fault,controller:"ABS"},vehicle,step(phase)),[]);
   assert.deepEqual(stepBulletins({...fault,controller:"ABS"},vehicle,step(phase),plan),[]);
  }
  assert.equal(stepBulletins(fault,vehicle,step("compare"),plan)[0].id,"K52535491");
  const related=stepBulletins(fault,vehicle,step("second"),plan).map(x=>x.title);
  assert.equal(related.some(x=>x.includes("K86900043")),code==="P040100");
  assert.equal(related.some(x=>x.includes("GDC20-058")),code==="P040200"&&make==="Mack");
  assert.equal(stepBulletins(fault,{...vehicle,emissions:"US24"},step("second"),plan).length,1);
  entry(r,"confirm",step("confirm").choices[0]);expect("confirm","hold");
  entry(r,"confirm",step("confirm").choices[0],all("confirm"));expect("compare","next");
  entry(r,"compare",step("compare").choices[0]);expect("compare","hold");
  entry(r,"compare",step("compare").choices[0],all("compare"));expect("first","next");
  entry(r,"first","First boundary passes; second boundary needs testing");expect("first","hold");
  entry(r,"first","First boundary passes; second boundary needs testing",{"Applicable boundary test / actual result":"Synthetic first boundary passed"});expect("second","next");
  entry(r,"second","Defect identified by applicable tests",all("second"));expect("isolate","next");
  entry(r,"isolate","Defect confirmed and corrected");expect("isolate","hold");
  entry(r,"isolate","Defect confirmed and corrected",all("isolate"));expect("retest","next");
  entry(r,"retest","Original condition meets applicable criteria");expect("retest","hold");
  entry(r,"verify","Repair and original test verified",all("verify"));expect("verify","hold");
  entry(r,"retest","Original condition meets applicable criteria",all("retest"));expect("verify","next");
  entry(r,"verify","Repair and original test verified",all("verify"));assert.equal(expect("verify","review").verificationEligible,true);
  entry(r,"compare",step("compare").choices[1],all("compare"));expect("second","next");
  entry(r,"verify","Repair and original test verified",all("verify"));expect("verify","hold");
 }
}
console.log("MACK / VOLVO EGR FLOW PREREQUISITE AND INDEPENDENT VERIFICATION REGRESSIONS PASSED");

// Exact boost comparison: actual deviation vs questionable feedback and independent repeat verification.
{
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {renderTestVisual}=await import("../js/guided-test-library.js");
 const {renderStepActions}=await import("../js/diagnostic-presentation.js");
 const {correlateFaults}=await import("../js/dcc-fault-queue.js");
 for(const make of ["Mack","Volvo"])for(const code of ["P029900","P023400"]){
  const low=code==="P029900",vehicle={make,engine:make==="Mack"?"MP8":"D13",emissions:"US21+OBD22"},fault={code,controller:"EMS",status:"active"},plan=resolveExistingFaultGuidance(fault,{vehicle}).plan;
  assert.equal(plan.subsystem,low?"boost_pressure_low":"boost_pressure_high");
  assert.equal(resolveExistingFaultGuidance({...fault,controller:"ABS"},{vehicle}).route,"controller-review");
  const id=phase=>"functional_boost_"+phase,step=phase=>plan.steps.find(s=>s.id===id(phase));
  const r={vehicle,entries:{},workflowId:"fault_guidance_boost"};
  const all=phase=>Object.fromEntries(step(phase).boostEvidence.map(k=>[k,"Synthetic documented result"]));
  const values=(phase,actual=low?"100 kPa":"200 kPa",estimated="150 kPa",basis="absolute")=>({...all(phase),"Estimated boost pressure":estimated,"Actual boost pressure":actual,"Pressure basis for both readings":basis});
  const entry=(phase,choice,v={})=>{
   const t=new Date(Math.max(Date.parse("2026-01-01"),...Object.values(r.entries).map(x=>Date.parse(x.updatedAt)||0))+1000).toISOString();
   r.entries[id(phase)]={choice,updatedAt:t,measurements:{mackTestEvidence:{values:v,specification:"Synthetic current reference",condition:"Synthetic approved condition"}}};
  };
  const expect=(phase,state)=>{const rec=analyzeDiagnosticCase(r,plan.steps).recommendation;assert.equal(rec.stepId,id(phase));assert.equal(rec.state,state);return rec;};
  for(const phase of ["confirm","compare","first","second","isolate","retest","verify"]){
   assert.deepEqual(mackMeasurementFields(fault,vehicle,step(phase)),step(phase).boostEvidence);
   assert.deepEqual(mackMeasurementFields({...fault,controller:"ABS"},vehicle,step(phase)),[]);
   assert.deepEqual(stepBulletins({...fault,controller:"ABS"},vehicle,step(phase),plan),[]);
   assert.match(renderStepActions(step(phase)),/Boost diagnostic flowchart/);
  }
  assert.match(renderTestVisual(step("first")),/data-boost-focus="air-path"/);
  assert.match(renderTestVisual(step("second")),/data-boost-focus="feedback"/);
  assert.match(renderTestVisual(step("compare")),/data-boost-focus="comparison"/);
  assert.equal(stepBulletins(fault,vehicle,step("confirm"),plan)[0].id,low?"K95928350":"MY2024 EMS software");
  assert.equal(stepBulletins(fault,vehicle,step("confirm"),plan).length,low?2:1);
  assert.equal(stepBulletins(fault,{...vehicle,emissions:"US24"},step("confirm"),plan).length,1);
  assert.equal(stepBulletins(fault,vehicle,step("verify"),plan).some(x=>x.id==="Upstream DPF assessment"),low);
  entry("confirm",step("confirm").choices[0]);expect("confirm","hold");
  entry("confirm",step("confirm").choices[0],all("confirm"));expect("compare","next");
  entry("compare",step("compare").choices[0],values("compare",low?"200 kPa":"100 kPa"));expect("compare","hold");
  entry("compare",step("compare").choices[0],values("compare",low?"100 psi":"200 psi"));expect("compare","hold");
  entry("compare",step("compare").choices[0],values("compare",undefined,undefined,"unknown"));expect("compare","hold");
  entry("compare",step("compare").choices[0],values("compare"));expect("first","next");
  entry("first",step("first").choices[1],{"Applicable boundary test / actual result":"Synthetic boundary passed"});expect("second","next");
  entry("second",step("second").choices[0],all("second"));expect("isolate","next");
  entry("isolate",step("isolate").choices[0]);expect("isolate","hold");
  entry("isolate",step("isolate").choices[0],all("isolate"));expect("retest","next");
  entry("retest",step("retest").choices[0],values("retest","150 psi"));expect("retest","hold");
  entry("retest",step("retest").choices[0],values("retest","150 kPa"));expect("verify","next");
  entry("verify","Repair and original test verified",all("verify"));assert.equal(expect("verify","review").verificationEligible,true);
  entry("compare",step("compare").choices[1],all("compare"));expect("second","next");
  entry("verify","Repair and original test verified",all("verify"));expect("verify","hold");
  const pair=[{fault},{fault:{code:"P040100",controller:"EMS",status:"active"}}];
  assert.equal(correlateFaults(pair,vehicle).filter(x=>x.boostReview).length,1);
  assert.equal(correlateFaults([pair[0],{fault:{...pair[1].fault,controller:"ABS"}}],vehicle).filter(x=>x.boostReview).length,0);
 }
}
console.log("MACK / VOLVO EXACT BOOST COMPARISON, VISUAL, SOURCE AND REPAIR EVIDENCE REGRESSIONS PASSED");

// Exact VGT function test, communication and pressure reference use the same
// chronological evidence engine without making a completed routine a pass.
{
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {renderTestVisual}=await import("../js/guided-test-library.js");
 const {renderStepActions}=await import("../js/diagnostic-presentation.js");
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 for(const [make,code] of [["Mack","P004607"],["Mack","P226C00"],["Volvo","P004607"],["Volvo","P226C00"],["Mack","U010C00"],["Mack","P006964"]]){
  const vehicle={make,emissions:"US17+OBD18"},fault={code,controller:"EMS",status:"active"},plan=resolveExistingFaultGuidance(fault,{vehicle}).plan;
  const actuator=["P004607","P226C00"].includes(code),map=code==="P006964",prefix=actuator?"turbo":map?"mapCorrelation":"turboComm",id=p=>"functional_"+prefix+"_"+p,step=p=>plan.steps.find(s=>s.id===id(p));
  assert.equal(plan.steps[0].turboFocus,code);
  assert.equal(resolveExistingFaultGuidance({...fault,controller:"ABS"},{vehicle}).route,"controller-review");
  if(!actuator)assert.equal(getMackFunctionalFaultGuidance(fault,"Volvo"),null);
  const all=p=>Object.fromEntries(step(p).turboEvidence.map(k=>[k,"Synthetic documented result"]));
  const compared=(p,repeat=false)=>({...all(p),...(actuator?{"Commanded actuator position":"50 %","Actual actuator position":repeat?"50 %":"30 %"}:map?{"MAP absolute pressure":repeat?"100 kPa":"80 kPa","Barometric reference pressure":"100 kPa"}:{})});
  const r={vehicle,entries:{},workflowId:"fault_guidance_"+prefix};
  const entry=(p,choice,values={})=>{const t=new Date(Math.max(Date.parse("2026-01-01"),...Object.values(r.entries).map(x=>Date.parse(x.updatedAt)||0))+1000).toISOString();r.entries[id(p)]={choice,updatedAt:t,measurements:{mackTestEvidence:{values,condition:"Synthetic approved condition",specification:"Synthetic current OEM procedure"}}};};
  const expect=(p,state)=>{const rec=analyzeDiagnosticCase(r,plan.steps).recommendation;assert.equal(rec.stepId,id(p));assert.equal(rec.state,state);return rec;};
  for(const p of ["confirm","compare","first","second","isolate","retest","verify"]){
   assert.deepEqual(mackMeasurementFields(fault,vehicle,step(p)),step(p).turboEvidence);
   assert.deepEqual(mackMeasurementFields({...fault,controller:"ABS"},vehicle,step(p)),[]);
   assert.deepEqual(stepBulletins({...fault,controller:"ABS"},vehicle,step(p),plan),[]);
   assert.match(renderStepActions(step(p)),/Turbo and feedback diagnostic flowchart/);
   assert.match(renderTestVisual(step(p)),/role="img"/);
  }
  assert.equal(stepBulletins(fault,{...vehicle,make:make==="Mack"?"Volvo":"Mack"},step("compare"),plan).length,0);
  if(actuator){assert.ok(stepBulletins(fault,vehicle,step("compare"),plan).some(x=>x.id==="K04950238"));assert.match(renderTestVisual(step("compare")),/ILLUSTRATIVE SWEEP/);}
  if(code==="P226C00")assert.equal(stepBulletins(fault,vehicle,step("compare"),plan)[0].id,make==="Mack"?"K86094641":"K27690302");
  assert.ok(focusedWiringTarget(vehicle,fault,step(map?"second":"first")));
  assert.equal(focusedWiringTarget(vehicle,{...fault,controller:"ABS"},step(map?"second":"first")),null);
  entry("confirm",step("confirm").choices[0]);expect("confirm","hold");
  entry("confirm",step("confirm").choices[0],all("confirm"));expect("compare","next");
  entry("compare",step("compare").choices[0]);expect("compare","hold");
  if(actuator||map){entry("compare",step("compare").choices[0],all("compare"));expect("compare","hold");}
  entry("compare",step("compare").choices[0],compared("compare"));expect("first","next");
  entry("first",step("first").choices[0]);expect("first","hold");
  entry("first",step("first").choices[0],all("first"));expect("isolate","next");
  entry("isolate",step("isolate").choices[0]);expect("isolate","hold");
  entry("isolate",step("isolate").choices[0],all("isolate"));expect("retest","next");
  entry("retest",step("retest").choices[0]);expect("retest","hold");
  entry("retest",step("retest").choices[0],actuator?{...compared("retest",true),"Commanded actuator position":"graph-only"}:compared("retest",true));expect("verify","next");
  entry("verify","Repair and original test verified",all("verify"));assert.equal(expect("verify","review").verificationEligible,true);
  entry("compare",step("compare").choices[1],compared("compare",true));expect("second","next");
  entry("verify","Repair and original test verified",all("verify"));expect("verify","hold");
  const pair=[{fault},{fault:{code:"P029900",controller:"EMS",status:"active"}}];
  assert.ok(correlateFaults(pair,vehicle).some(x=>x.boostReview&&x.kind==="prerequisite"));
  assert.equal(rankFaults(pair.slice().reverse(),vehicle)[0].fault.code,code);
  assert.equal(correlateFaults([pair[0],{fault:{...pair[1].fault,controller:"ABS"}}],vehicle).filter(x=>x.boostReview).length,0);
 }
}
{
 const {rankFaults}=await import("../js/dcc-fault-queue.js");
 const vehicle={make:"Mack"},row=code=>({fault:{code,controller:"EMS",status:"active"}});
 assert.deepEqual(rankFaults(["P029900","P226C00","P006964"].map(row),vehicle).map(x=>x.fault.code),["P006964","P226C00","P029900"]);
}
console.log("EXACT VGT, ACTUATOR COMMUNICATION, MAP CORRELATION AND INDEPENDENT EVIDENCE REGRESSIONS PASSED");

// Mack historical exact reference and BARO evidence must not leak across makes,
// groups, reporting ECUs, or unrelated faults.
{
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {renderTestVisual}=await import("../js/guided-test-library.js");
 const {renderStepActions}=await import("../js/diagnostic-presentation.js");
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 for(const code of ["P064200","P064300","P065200","P222613","P222900"]){
  const vehicle={make:"Mack"},fault={code,controller:"EMS",status:"active"},plan=resolveExistingFaultGuidance(fault,{vehicle}).plan,supply=code.startsWith("P06"),high=code==="P064300",prefix=supply?"referenceSupply":"baroCircuit",id=p=>"functional_"+prefix+"_"+p,step=p=>plan.steps.find(s=>s.id===id(p));
  assert.equal(plan.steps[0].referenceFocus,code);
  assert.equal(resolveExistingFaultGuidance({...fault,controller:"ABS"},{vehicle}).route,"controller-review");
  assert.equal(getMackFunctionalFaultGuidance(fault,"Volvo"),null);
  const all=p=>Object.fromEntries(step(p).referenceEvidence.map(k=>[k,"Synthetic documented result"]));
  const values=(p,repeat=false)=>({...all(p),...(supply?{"Measured reference voltage (V)":repeat?"4.5":high?"6":"3","Applicable minimum (V)":"4","Applicable maximum (V)":"5"}:{"Reported BARO absolute pressure":repeat?"100 kPa":"80 kPa","Independent ambient absolute pressure":"100 kPa",...(repeat?{"Applicable absolute pressure difference limit":"1 kPa"}:{})})});
  const r={vehicle,entries:{},workflowId:"fault_guidance_"+prefix};
  const entry=(p,choice,values={})=>{const t=new Date(Math.max(Date.parse("2026-01-01"),...Object.values(r.entries).map(x=>Date.parse(x.updatedAt)||0))+1000).toISOString();r.entries[id(p)]={choice,updatedAt:t,measurements:{mackTestEvidence:{values,condition:"Synthetic approved condition",specification:"Synthetic current OEM procedure"}}};};
  const expect=(p,state)=>{const rec=analyzeDiagnosticCase(r,plan.steps).recommendation;assert.equal(rec.stepId,id(p),code);assert.equal(rec.state,state,code+" "+p+" "+rec.reason);return rec;};
  for(const p of ["confirm","compare","first","second","isolate","retest","verify"]){
   assert.deepEqual(mackMeasurementFields(fault,vehicle,step(p)),step(p).referenceEvidence);
   assert.deepEqual(mackMeasurementFields({...fault,controller:"ABS"},vehicle,step(p)),[]);
   assert.deepEqual(stepBulletins({...fault,controller:"ABS"},vehicle,step(p),plan),[]);
   assert.match(renderStepActions(step(p)),/Reference and barometric diagnostic flowchart/);
   assert.match(renderTestVisual(step(p)),supply?/data-illustration="reference-supply"/:/data-illustration="baro-architecture"/);
  }
  assert.equal(stepBulletins(fault,vehicle,step("compare"),plan).length,1);
  assert.equal(stepBulletins(fault,{make:"Volvo"},step("compare"),plan).length,0);
  assert.ok(focusedWiringTarget(vehicle,fault,step("first")));
  assert.equal(focusedWiringTarget(vehicle,{make:"Volvo"},step("first")),null);
  entry("confirm",step("confirm").choices[0],all("confirm"));expect("compare","next");
  entry("compare",step("compare").choices[0],all("compare"));expect("compare","hold");
  if(supply){entry("compare",step("compare").choices[0],{...values("compare"),"Measured reference voltage (V)":high?"3":"6"});expect("compare","hold");}
  entry("compare",step("compare").choices[0],values("compare"));expect("first","next");
  entry("first",step("first").choices[0]);expect("first","hold");
  entry("first",step("first").choices[0],all("first"));expect("isolate","next");
  entry("isolate",step("isolate").choices[0],all("isolate"));expect("retest","next");
  entry("retest",step("retest").choices[0],values("retest"));expect("retest","hold");
  entry("retest",step("retest").choices[0],values("retest",true));expect("verify","next");
  entry("verify","Repair and original test verified",all("verify"));assert.equal(expect("verify","review").verificationEligible,true);
  entry("compare",step("compare").choices[1],values("compare",true));expect("second","next");
  entry("verify","Repair and original test verified",all("verify"));expect("verify","hold");
  if(supply){entry("compare","No safe accessible point; current OEM source test required",{...all("compare"),"Measured reference voltage (V)":"not accessible"});expect("second","next");}
  const pair=[{fault},{fault:{code:"P029900",controller:"EMS",status:"active"}}];
  assert.ok(correlateFaults(pair,vehicle).some(x=>x.boostReview&&x.kind==="prerequisite"));
  assert.equal(rankFaults(pair.slice().reverse(),vehicle)[0].fault.code,code);
  assert.equal(correlateFaults([pair[0],{fault:{...pair[1].fault,controller:"ABS"}}],vehicle).filter(x=>x.boostReview).length,0);
 }
 for(const [make,bulletin] of [["Mack","M-265-002"],["Volvo","K50129260"]]){
  const vehicle={make},fault={code:"P029900",controller:"EMS",status:"active"},plan=resolveExistingFaultGuidance(fault,{vehicle}).plan;
  assert.ok(stepBulletins(fault,vehicle,plan.steps.find(s=>s.id==="functional_boost_first"),plan).some(x=>x.id===bulletin));
 }
}
console.log("EXACT REFERENCE GROUP AND BAROMETRIC ARCHITECTURE, CHRONOLOGICAL EVIDENCE AND CHARGE-AIR BULLETINS PASSED");

// Exact common-rail electrical candidates use shared chronology and separate
// OEM leak-test availability from evidence of actual mechanical leakage.
{
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {renderTestVisual}=await import("../js/guided-test-library.js");
 const {renderStepActions}=await import("../js/diagnostic-presentation.js");
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 const {FUEL_CIRCUIT_CODES,FUEL_DYE_PREREQUISITE_BASES}=await import("../js/fault-guidance-routing.js");
 for(const make of ["Mack","Volvo"])for(const code of Object.keys(FUEL_CIRCUIT_CODES)){
  const vehicle={make,engine:make==="Mack"?"MP8":"D13",emissions:"US17+OBD18"},fault={code,controller:"EMS",status:"active"},plan=resolveExistingFaultGuidance(fault,{vehicle}).plan,id=p=>"functional_fuelCircuit_"+p,step=p=>plan.steps.find(s=>s.id===id(p));
  assert.equal(plan.steps[0].fuelCircuitFocus,code);
  assert.equal(resolveExistingFaultGuidance({...fault,controller:"ABS"},{vehicle}).route,"controller-review");
  assert.equal(getMackFunctionalFaultGuidance(fault,"Freightliner"),null);
  if(code==="P009B13")assert.match(plan.sourceUrl,make==="Mack"?/MC-10195320/:/MC-10195311/);
  const all=p=>Object.fromEntries(step(p).fuelCircuitEvidence.map(k=>[k,k.startsWith("Original circuit test verdict")||k.startsWith("Original monitor verdict")?"pass":k.startsWith("Fresh exact DTC status")?"inactive":"Synthetic documented case-specific result"]));
  const r={vehicle,entries:{},workflowId:"fault_guidance_fuelCircuit"};
  const entry=(p,choice,values={})=>{const t=new Date(Math.max(Date.parse("2026-01-01"),...Object.values(r.entries).map(x=>Date.parse(x.updatedAt)||0))+1000).toISOString();r.entries[id(p)]={choice,updatedAt:t,measurements:{mackTestEvidence:{values,condition:"Synthetic approved condition",specification:"Synthetic current OEM procedure"}}};};
  const expect=(p,state)=>{const rec=analyzeDiagnosticCase(r,plan.steps).recommendation;assert.equal(rec.stepId,id(p),make+" "+code);assert.equal(rec.state,state,code+" "+p+" "+rec.reason);return rec;};
  for(const p of ["confirm","compare","first","second","isolate","retest","verify"]){
   assert.deepEqual(mackMeasurementFields(fault,vehicle,step(p)),step(p).fuelCircuitEvidence);
   assert.deepEqual(mackMeasurementFields({...fault,controller:"ABS"},vehicle,step(p)),[]);
   assert.deepEqual(stepBulletins({...fault,controller:"ABS"},vehicle,step(p),plan),[]);
   assert.match(renderStepActions(step(p)),/Common-rail control diagnostic flowchart/);
   assert.match(renderTestVisual(step(p)),/data-illustration="common-rail-control"/);
  }
  assert.ok(stepBulletins(fault,vehicle,step("compare"),plan).some(x=>x.id==="K12213022"));
  assert.deepEqual(stepBulletins(fault,{make:make==="Mack"?"Volvo":"Mack"},step("compare"),plan),[]);
  assert.ok(focusedWiringTarget(vehicle,fault,step("first")));
  entry("confirm",step("confirm").choices[0]);expect("confirm","hold");
  entry("confirm",step("confirm").choices[0],all("confirm"));expect("compare","next");
  entry("compare",step("compare").choices[0]);expect("compare","hold");
  entry("compare",step("compare").choices[0],all("compare"));expect("first","next");
  entry("first",step("first").choices[0]);expect("first","hold");
  entry("first",step("first").choices[0],all("first"));expect("isolate","next");
  entry("isolate",step("isolate").choices[0],all("isolate"));expect("retest","next");
  entry("retest",step("retest").choices[0]);expect("retest","hold");
  entry("retest",step("retest").choices[0],{...all("retest"),"Original circuit test verdict (pass / fail / not run)":"not run"});expect("retest","hold");
  entry("retest",step("retest").choices[0],all("retest"));expect("verify","next");
  entry("verify","Repair and original test verified",{...all("verify"),"Fresh exact DTC status (inactive / absent / active / unknown)":"active"});expect("verify","hold");
  entry("verify","Repair and original test verified",all("verify"));assert.equal(expect("verify","review").verificationEligible,true);
  entry("compare",step("compare").choices[1],all("compare"));expect("second","next");
  entry("verify","Repair and original test verified",all("verify"));expect("verify","hold");
  const pair=[{fault},{fault:{code:"P008700",controller:"EMS",status:"active"}}];
  const related=(rows,v=vehicle)=>correlateFaults(rows,v).filter(x=>x.railPrerequisite);
  assert.equal(related(pair).length,1);
  assert.equal(rankFaults(pair.slice().reverse(),vehicle)[0].fault.code,code);
  assert.equal(related([{fault:{...fault,status:"inactive"}},pair[1]]).length,0);
  assert.equal(related([{fault:{...fault,status:"unknown"}},pair[1]]).length,0);
  assert.equal(related([{fault:{...fault,controller:"ABS"}},pair[1]]).length,0);
  assert.equal(related([{fault:{...fault,reportEvidence:{reportBatchId:"a"}}},{fault:{...pair[1].fault,reportEvidence:{reportBatchId:"b"}}}]).length,0);
  assert.equal(related(pair,{make:"Freightliner"}).length,0);
 }
 // Base-only source references are advisory; no invented exact suffix path.
 const vehicle={make:"Mack"},target={fault:{code:"P008700",controller:"EMS",status:"active"}};
 for(const code of FUEL_DYE_PREREQUISITE_BASES){
  assert.equal(correlateFaults([{fault:{code,controller:"EMS",status:"active"}},target],vehicle).filter(x=>x.railPrerequisite).length,1);
  assert.equal(getMackFunctionalFaultGuidance({code,controller:"EMS"},"Mack")?.steps?.[0]?.fuelCircuitFocus,undefined);
 }
 for(const [code,phase,bulletin] of [["P008A00","first","KC-2055"],["P008700","second","K12213022"],["P228F00","second","K12213022"]]){
  const vehicle={make:"Mack"},fault={code,controller:"EMS"},plan=resolveExistingFaultGuidance(fault,{vehicle}).plan;
  assert.ok(stepBulletins(fault,vehicle,plan.steps.find(s=>s.id.endsWith("_"+phase)),plan).some(x=>x.id===bulletin));
 }
}
console.log("MACK AND VOLVO EXACT FUEL METERING / RELIEF AND LEAK-TEST PREREQUISITE REGRESSIONS PASSED");

// Mechanical common-rail paths distinguish crank pressure, physical leaks,
// software monitor disposition, and assembled-cam pumping contribution.
{
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {renderTestVisual}=await import("../js/guided-test-library.js");
 const {renderStepActions}=await import("../js/diagnostic-presentation.js");
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 const {FUEL_MECHANICAL_CODES}=await import("../js/fault-guidance-routing.js");
 for(const make of ["Mack","Volvo"])for(const [code,info] of Object.entries(FUEL_MECHANICAL_CODES)){
  const crank=info.kind==="crank",leak=info.kind==="leak",vehicle={make,engine:make==="Mack"?"MP8":"D13",emissions:"US21+OBD22"},fault={code,controller:"EMS",status:"active"},plan=resolveExistingFaultGuidance(fault,{vehicle}).plan,id=p=>"functional_fuelMechanical_"+p,step=p=>plan.steps.find(s=>s.id===id(p));
  assert.equal(plan.steps[0].fuelMechanicalFocus,code);
  assert.equal(resolveExistingFaultGuidance({...fault,controller:"ABS"},{vehicle}).route,"controller-review");
  assert.equal(getMackFunctionalFaultGuidance(fault,"Freightliner"),null);
  const all=p=>Object.fromEntries(step(p).fuelMechanicalEvidence.map(k=>[k,k.startsWith("Original independent test verdict")?"pass":k.startsWith("Original monitor disposition")?"pass":k.startsWith("Fresh exact DTC status")?"inactive":k.startsWith("Oil / fuel safety verdict")?"safe":k.startsWith("OEM monitor removal verified")?"not applicable":"Synthetic documented case-specific result"]));
  const values=(p,{repeat=false,low=false}={})=>({...all(p),...(crank&&["compare","retest"].includes(p)?{"Actual low-side fuel pressure":repeat||!low?"400 kPa":"200 kPa","Applicable low-side minimum":"300 kPa","Requested rail pressure":"500 bar","Actual rail pressure":repeat?"495 bar":"200 bar","Applicable rail minimum":"450 bar","Applicable rail tracking tolerance":"20 bar"}:{})});
  const r={vehicle,entries:{},workflowId:"fault_guidance_fuelMechanical"};
  const entry=(p,choice,values={})=>{const t=new Date(Math.max(Date.parse("2026-01-01"),...Object.values(r.entries).map(x=>Date.parse(x.updatedAt)||0))+1000).toISOString();r.entries[id(p)]={choice,updatedAt:t,measurements:{mackTestEvidence:{values,condition:"Synthetic approved condition",specification:"Synthetic current OEM procedure"}}};};
  const expect=(p,state)=>{const rec=analyzeDiagnosticCase(r,plan.steps).recommendation;assert.equal(rec.stepId,id(p),make+" "+code);assert.equal(rec.state,state,code+" "+p+" "+rec.reason);return rec;};
  for(const p of ["confirm","compare","first","second","isolate","retest","verify"]){
   assert.deepEqual(mackMeasurementFields(fault,vehicle,step(p)),step(p).fuelMechanicalEvidence);
   assert.deepEqual(mackMeasurementFields({...fault,controller:"ABS"},vehicle,step(p)),[]);
   assert.deepEqual(stepBulletins({...fault,controller:"ABS"},vehicle,step(p),plan),[]);
   assert.match(renderStepActions(step(p)),/Common-rail pressure and performance flowchart/);
   assert.match(renderTestVisual(step(p)),new RegExp('data-illustration="fuel-'+info.kind+'"'));
  }
  assert.ok(stepBulletins(fault,vehicle,step("compare"),plan).some(x=>x.id===(crank?"K40914241":leak?"K90358413":"K88992892")));
  assert.deepEqual(stepBulletins(fault,{make:make==="Mack"?"Volvo":"Mack"},step("compare"),plan),[]);
  if(crank||leak){assert.ok(stepBulletins(fault,vehicle,step("compare"),plan).some(x=>x.id==="October 2022 EMS"));assert.ok(!stepBulletins(fault,{...vehicle,emissions:"US17+OBD18"},step("compare"),plan).some(x=>x.id==="October 2022 EMS"));}
  if(crank||!leak)assert.ok(focusedWiringTarget(vehicle,fault,step(crank?"second":"first")));
  else assert.equal(focusedWiringTarget(vehicle,fault,step("first")),null);
  entry("confirm",step("confirm").choices[0],all("confirm"));expect("compare","next");
  entry("compare",step("compare").choices[0]);expect("compare","hold");
  if(crank){entry("compare",step("compare").choices[0],values("compare"));expect("compare","hold");entry("compare",step("compare").choices[0],{...values("compare",{low:true}),"Actual rail pressure":"200 kPa"});expect("compare","hold");}
  entry("compare",step("compare").choices[0],values("compare",{low:true}));expect("first","next");
  entry("first",step("first").choices[0]);expect("first","hold");
  entry("first",step("first").choices[0],all("first"));expect("isolate","next");
  entry("isolate",step("isolate").choices[0],all("isolate"));expect("retest","next");
  entry("retest",step("retest").choices[0],{...values("retest",{repeat:true}),"Original independent test verdict (pass / fail / not run)":"not run"});expect("retest","hold");
  if(crank){entry("retest",step("retest").choices[0],values("retest"));expect("retest","hold");entry("retest",step("retest").choices[0],{...values("retest",{repeat:true}),"Actual rail pressure":"460 bar"});expect("retest","hold");}
  if(leak){entry("retest",step("retest").choices[0],{...values("retest"),"Oil / fuel safety verdict (safe / unsafe / unresolved)":"unsafe"});expect("retest","hold");}
  entry("retest",step("retest").choices[0],values("retest",{repeat:true}));expect("verify","next");
  const removed={...all("verify"),"Fresh exact DTC status (inactive / absent / active / unknown)":"absent","Original monitor disposition (pass / fail / incomplete / removed by OEM)":"removed by OEM"};
  entry("verify","Repair and original test verified",removed);expect("verify","hold");
  if(leak){entry("verify","Repair and original test verified",{...removed,"OEM monitor removal verified (yes / no / not applicable)":"yes"});assert.equal(expect("verify","review").verificationEligible,true);}
  else{entry("verify","Repair and original test verified",{...all("verify"),"Original monitor disposition (pass / fail / incomplete / removed by OEM)":"removed by OEM"});expect("verify","hold");}
  entry("verify","Repair and original test verified",all("verify"));assert.equal(expect("verify","review").verificationEligible,true);
  entry("compare",step("compare").choices[1],values("compare"));expect("second","next");
  entry("verify","Repair and original test verified",all("verify"));expect("verify","hold");
  if(crank){entry("compare","Pressure feedback unavailable or implausible; current sensor test needed",all("compare"));expect("second","next");}
  if(!leak){const upstream={fault:{code:crank?"P008A00":info.channel==="B"?"P025900":info.channel==="D"?"P2A1900":"P2A2100",controller:"EMS",status:"active"}},pair=[{fault},upstream];assert.ok(correlateFaults(pair,vehicle).some(x=>x.fuelMeteringReview));assert.equal(rankFaults(pair,vehicle)[0].fault.code,upstream.fault.code);assert.equal(correlateFaults([{fault},{fault:{...upstream.fault,controller:"ABS"}}],vehicle).filter(x=>x.fuelMeteringReview).length,0);}
 }
}
console.log("MACK AND VOLVO CRANK PRESSURE, INDEPENDENT LEAK VERDICT AND CAM METERING REGRESSIONS PASSED");

// Volvo exact common-rail pressure candidates use the existing visual and
// decision paths, without Mack-specific campaigns, filter warnings or filings.
{
 const {resolveExistingFaultGuidance:resolve}=await import("../js/fault-procedure-selection.js");
 const {mackCommonRailReferenceScope:scope}=await import("../js/fault-guidance-routing.js");
 const {mackMeasurementFields:fields,volvoPressureRetestComplete:complete,assessIndividualReading}=await import("../js/mack-measurement-profiles.js");
 const {stepBulletins}=await import("../js/dcc-step-bulletins.js");
 const vehicle={make:"Volvo",model:"VNL",engine:"D13",year:"2019",emissions:"US17+OBD16"};
 assert.equal(scope(vehicle).k010Candidate,true);
 for(const patch of [{engine:"X15"},{model:"Unlisted"},{emissions:"US24"},{year:"2017"}])assert.equal(scope({...vehicle,...patch}).k010Candidate,false);
 for(const code of ["P008A00","P008700","P016F00","P228F00"]){
  const fault={code,controller:"EMS",status:"active"},mapping=resolve(fault,{vehicle});
  assert.equal(mapping.mapping.exactCatalogRows,1);assert.equal(mapping.procedureConfidence,"source-referenced");assert.equal(mapping.applicability,"unconfirmed");
  const plan=mapping.plan;assert.equal(plan.commonRailMake,"volvo");
  assert.equal(mapping.mapping.controllerStatus,"candidate-match");
  assert.equal(resolve({...fault,controller:"ABS"},{vehicle}).route,"controller-review");
  assert.equal(resolve({...fault,code:code.slice(0,5)},{vehicle}).mapping.exactCatalogRows,0);
  const refs=[plan.sourceUrl,...plan.relatedSources.map(x=>x.url)];
  assert.ok(!refs.some(url=>/10195320|10243451|10189863|11040311|11023377/.test(url)));
  const primerRows=(f,v,step=plan.steps[0])=>stepBulletins(f,v,step,plan).filter(r=>r.id==="CBR-2606-1");
  const primerExpected=["P008A00","P016F00"].includes(code);
  const early=primerRows(fault,vehicle);
  assert.equal(early.length,primerExpected?1:0);
  if(primerExpected){
   assert.equal(early[0].url,"https://oemdtc.com/tsb/11040297/");
   assert.match(early[0].scope,/US17 onward/);
   assert.match(early[0].action,/no automatic correction or test credit/);
   for(const patch of [{emissions:"US16"},{emissions:""},{year:"2016"},{model:"VHD"},{engine:"X15"},{engine:""},{engineMake:"Cummins"}]){
    assert.deepEqual(primerRows(fault,{...vehicle,...patch}),[],JSON.stringify(patch));
   }
   for(const changed of [{controller:""},{controller:"ABS"},{code:code.slice(0,5)},{code:code.slice(0,-2)+"01"},{code:"P00BA00"}]){
    assert.deepEqual(primerRows({...fault,...changed},vehicle),[],JSON.stringify(changed));
   }
   for(const later of plan.steps.slice(1))assert.deepEqual(primerRows(fault,vehicle,later),[],later.id);
  }
  const compare=plan.steps.find(s=>s.id===(code==="P016F00"?"p016f_low_side":code==="P228F00"?"functional_regulator_compare":"functional_fuel_compare"));
  assert.ok(fields(fault,vehicle,compare).length>=5);assert.match(renderTestVisual(compare),/role="img"/);
  assert.deepEqual(fields(fault,{make:"Detroit Diesel"},compare),[]);
  assert.deepEqual(stepBulletins(fault,{make:"Mack"},plan.steps[0],plan),[]);
 }
 const primary={code:"P016F00",controller:"EMS",status:"active"},related={code:"P009B13",controller:"EMS",status:"active"};
 const plan=resolve(primary,{vehicle}).plan;
 const rec=analyzeDiagnosticCase({vehicle,entries:{codes:{faultCodes:[primary,related]},p016f_confirm:{choice:"P009B-13 is also active; diagnose EPRV circuit first"}}},plan.steps).recommendation;
 assert.equal(rec.stepId,"p016f_eprv_scope");assert.match(rec.action,/Volvo FSB/);assert.doesNotMatch(rec.action,/S7567|85156544|85156014/);
 const values={"Actual low-side fuel pressure":"400 kPa","Applicable low-side pressure limit":"300 kPa minimum","Engine operating state / test conditions":"synthetic same condition","Documented low-side test point":"synthetic documented point","OEM procedure / specification reference":"synthetic OEM procedure","Requested rail pressure":"500 bar","Actual rail pressure":"495 bar","Applicable rail tracking tolerance":"20 bar","Original pressure test verdict":"pass"};
 const e={condition:"synthetic same condition",specification:"synthetic OEM procedure",values,comparison:{sameCondition:true},individualAssessment:{label:"Actual low-side fuel pressure",...assessIndividualReading("400 kPa","kpa",300,"","synthetic OEM procedure","synthetic same condition",true)}};
 assert.equal(complete("P008700",{mackTestEvidence:e}),true);
 assert.equal(complete("P008700",{mackTestEvidence:{...e,values:{...values,"Actual rail pressure":"400 bar"}}}),false);
 assert.equal(complete("P008700",{mackTestEvidence:{...e,comparison:{sameCondition:false}}}),false);
 assert.equal(complete("P008700",{}),false);
 console.log("VOLVO EXACT COMMON-RAIL PRESSURE ROUTING, SOURCE SCOPE, AND NUMERICAL RETEST REGRESSIONS PASSED");
}


// Complaint-led handoffs select existing electrical workflows from exact
// saved observations, not complaint wording or an unsupported scan inference.
{
 const {createSymptomDiagnosticHandoff,symptomHandoffAction,symptomHandoffMarkup,symptomHandoffCodes,isValidHandoff,matchesHandoffVehicle}=await import("../js/diagnostic-handoff.js");
 const now=Date.UTC(2026,11,21),vehicle={make:"Mack",model:"Anthem",year:"2026",vinLast6:"123456"};
 const fault={code:"U010000",controller:"ACM",status:"active"};
 const hard={id:"synthetic-start",workflowId:"hard_start",status:"in-progress",vehicle,complaint:"Extended cranking",entries:{
  hard_start_scope:{choice:"Normal crank speed; eventually starts",measurements:{actual:"Synthetic prior observation"},faultCodes:[fault]},
  hard_start_crank:{choice:"Cranking speed below applicable criteria",measurements:{actual:"Synthetic speed"},faultCodes:[fault,{code:"U100687",controller:"CCIOM",status:"unknown"}]},
  "fault_guidance_other::functional_compare":{choice:"Unrelated result",notes:"Unrelated fixture finding",faultCodes:[{code:"P040100",controller:"EMS",status:"inactive"}]},
  "superseded::old":{faultCodes:[{code:"P000000"}],notes:"Archived fixture"}
 }};
 const original=structuredClone(hard),step={id:"hard_start_crank"};
 assert.match(symptomHandoffAction(hard,step),/Starting system/);
 const transfer=createSymptomDiagnosticHandoff(hard,step,now);
 assert.deepEqual(hard,original,"source case not modified");
 assert.ok(isValidHandoff(transfer,"wiringhound",now));
 assert.ok(matchesHandoffVehicle(transfer,{vehicle}));
 assert.ok(!matchesHandoffVehicle(transfer,{vehicle:{...vehicle,vinLast6:"000000"}}));
 assert.equal(transfer.symptom.workflow,"starting_system");
 assert.equal(transfer.rows.find(r=>r.stage==="hard_start_crank").observation,"Cranking speed below applicable criteria");
 assert.deepEqual(symptomHandoffCodes(transfer,"starting_system"),["U010000","U100687","P040100"]);
 assert.deepEqual(symptomHandoffCodes(transfer,"j1939_network"),[]);
 assert.doesNotMatch(JSON.stringify(transfer),/Unrelated fixture finding|Archived fixture|P000000/);
 assert.match(symptomHandoffMarkup(transfer,"starting_system"),/no receiving test is complete/i);
 assert.equal(symptomHandoffMarkup(transfer,"j1939_network"),"");
 assert.equal(createSymptomDiagnosticHandoff(hard,{id:"hard_start_scope"},now),null);
 const slowScope={...hard,entries:{hard_start_scope:{choice:"Slow crank or no starter engagement"}}};
 assert.equal(createSymptomDiagnosticHandoff(slowScope,{id:"hard_start_scope"},now).symptom.workflow,"starting_system");
 assert.equal(createSymptomDiagnosticHandoff({...slowScope,activeFaultId:"different"},{id:"hard_start_scope"},now),null);
 assert.equal(createSymptomDiagnosticHandoff({...slowScope,status:"confirmed"},{id:"hard_start_scope"},now),null);
 assert.equal(createSymptomDiagnosticHandoff({...slowScope,entries:{hard_start_scope:{...slowScope.entries.hard_start_scope,skipped:true}}},{id:"hard_start_scope"},now),null);
 const crank={...hard,workflowId:"crank_no_start",entries:{codes:{choice:"One or more controllers not communicating",faultCodes:[fault]}}};
 const network=createSymptomDiagnosticHandoff(crank,{id:"codes"},now);
 assert.ok(isValidHandoff(network,"wiringhound",now));
 assert.equal(network.symptom.workflow,"j1939_network");
 assert.match(symptomHandoffAction(crank,{id:"codes"}),/Data link \/ controller communication/);
 for(const choice of ["Scan incomplete","No relevant faults found","Relevant active faults present"])assert.equal(createSymptomDiagnosticHandoff({...crank,entries:{codes:{choice}}},{id:"codes"},now),null);
 for(const choice of ["Engine does not actually crank","Cranking speed below applicable specification"]){
  const r={...crank,entries:{...crank.entries,enable:{choice}}};
  assert.equal(createSymptomDiagnosticHandoff(r,{id:"enable"},now).symptom.workflow,"starting_system");
 }
 const slow={...crank,entries:{...crank.entries,enable:{choice:"Cranking speed below applicable specification"}}};
 assert.equal(createSymptomDiagnosticHandoff(slow,{id:"sync_isolate"},now).symptom.workflow,"starting_system");
 assert.equal(createSymptomDiagnosticHandoff({...slow,entries:{...slow.entries,sync_isolate:{choice:"Speed or synchronization cause corrected"}}},{id:"sync_isolate"},now),null);
 assert.equal(createSymptomDiagnosticHandoff({...slow,entries:{enable:{choice:"Engine physically turns; scan shows no engine speed"}}},{id:"sync_isolate"},now),null);
 for(const altered of [
  {...network,symptom:{...network.symptom,workflow:"starting_system"}},
  {...network,symptom:{...network.symptom,stage:"enable"}},
  {...network,rows:network.rows.map(row=>row.stage==="codes"?{...row,observation:"Scan incomplete"}:row)},
  {...network,rows:[...network.rows,network.rows[0]]},
  {...network,availability:{workflow:"j1939_network"}},
  {...network,symptom:null}
 ])assert.equal(isValidHandoff(altered,"wiringhound",now),false);
 assert.equal(isValidHandoff(network,"wiringhound",now+10*60*1000+1),false);
 // Consolidating the scan cannot silently lose the 41st distinct code.
 const codes=Array.from({length:41},(_,i)=>({code:"P"+i.toString(16).padStart(4,"0").toUpperCase()+"00",status:"unknown"}));
 const larger={...crank,entries:{codes:{choice:"One or more controllers not communicating",faultCodes:codes}}};
 const largerTransfer=createSymptomDiagnosticHandoff(larger,{id:"codes"},now);
 assert.equal(symptomHandoffCodes(largerTransfer,"j1939_network").length,41);
}
console.log("COMPLAINT-LED STARTING AND CONTROLLER AVAILABILITY HANDOFF REGRESSIONS PASSED");

 
// Sender-to-receiver round trips use canonical current procedure metadata,
// not guessed ID-only steps. Saved data remains reference-only and scoped.
{
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const {createFocusedDiagnosticHandoff,isValidHandoff,handoffReferenceMarkup}=await import("../js/diagnostic-handoff.js");
 const {faultFlowKey}=await import("../js/fault-evidence-scope.js");
 const {FUEL_CIRCUIT_CODES,FUEL_MECHANICAL_CODES}=await import("../js/fault-guidance-routing.js");
 const cases=[];
 for(const make of ["Mack","Volvo"]){
  for(const code of ["P20E000","P20DA00","P20D900"])cases.push([make,code,"EMS",["circuit_inspect","circuit_test"]]);
  cases.push([make,"P20DE00","EMS",["functional_ahiPressure_second"]]);
  for(const code of Object.keys(FUEL_CIRCUIT_CODES))cases.push([make,code,"EMS",["functional_fuelCircuit_first","functional_fuelCircuit_second"]]);
  for(const [code,info] of Object.entries(FUEL_MECHANICAL_CODES))if(info.kind!=="leak")cases.push([make,code,"EMS",["functional_fuelMechanical_"+(info.kind==="crank"?"second":"first")]]);
  for(const code of ["P004607","P226C00"])cases.push([make,code,"EMS",["functional_turbo_first"]]);
  cases.push([make,"P20E892","ACM",["def_pressure_pump","def_pressure_feedback"]]);
 }
 cases.push(["Mack","U010C00","EMS",["functional_turboComm_first","functional_turboComm_second"]],["Mack","P006964","EMS",["functional_mapCorrelation_second"]]);
 for(const code of ["P064200","P064300","P065200","P222613","P222900"]){
  const supply=code.startsWith("P06"),prefix=supply?"functional_referenceSupply_":"functional_baroCircuit_";
  cases.push(["Mack",code,"EMS",supply?[prefix+"first",prefix+"second"]:[prefix+"first"]]);
 }
 for(const [code,controller] of [["P202D00","ACM"],["SPN4374FMI0","SA 61"],["SPN5392FMI31","SA 61"]])cases.push(["Mack",code,controller,["def_pressure_pump","def_pressure_feedback"]]);
 let tested=0;
 for(const [make,code,controller,expectedSteps] of cases){
  const vehicle={make,model:make==="Mack"?"Anthem":"VNL",year:"2019",engine:make==="Mack"?"MP8":"D13",emissions:"US17+OBD2018"},fault={id:"roundtrip",code,controller,status:"active"},plan=resolveExistingFaultGuidance(fault,{vehicle}).plan,workflowId=faultFlowKey(fault);
  const owned=plan.steps.filter(step=>focusedWiringTarget(vehicle,fault,step)).map(s=>s.id);
  assert.deepEqual(owned,expectedSteps,make+" "+code);
  for(const id of expectedSteps){
   const step=plan.steps.find(s=>s.id===id);
   const record={id:"synthetic-case",vehicle,workflowId,activeFaultId:fault.id,guidedFaultFlows:{[workflowId]:plan},entries:{scan:{faultCodes:[fault]},[workflowId+"::"+id]:{choice:"Synthetic source observation",measurements:{actual:"Synthetic recorded measurement"}},unrelated:{notes:"Do not transfer this unrelated test"}}};
   const before=JSON.stringify(record),ref=createFocusedDiagnosticHandoff(record,step,1000);
   assert.ok(ref,make+" "+code+" "+id);
   assert.ok(isValidHandoff(ref,"wiringhound",1001),make+" "+code+" "+id);
   assert.equal(ref.focus.reportedCode,code);assert.equal(ref.focus.controller,controller);
   assert.equal(ref.focus.workflow,["P004607","P226C00"].includes(code)?"electronic_actuator":code==="P006964"?"sensor_circuit":"general_electrical");
   assert.ok(ref.rows.some(row=>row.measurements.some(pair=>pair[1]==="Synthetic recorded measurement")));
   assert.doesNotMatch(JSON.stringify(ref),/Do not transfer this unrelated test/);
   assert.match(handoffReferenceMarkup(ref),/No receiving-workflow tests have been marked complete/);
   assert.equal(JSON.stringify(record),before);
   const changedReporter={...ref,focus:{...ref.focus,controller:"ABS"},rows:ref.rows.map(row=>({...row,faults:row.faults.map(f=>({...f,controller:"ABS"}))}))};
   for(const altered of [
    {...ref,focus:{...ref.focus,controller:"ABS"}},
    changedReporter,
    {...ref,focus:{...ref.focus,reportedCode:"P000000"}},
    {...ref,focus:{...ref.focus,stepId:"unrelated"}},
    {...ref,focus:{...ref.focus,reason:"Changed decision"}},
    {...ref,vehicle:{...vehicle,make:"Freightliner"}},
    {...ref,rows:ref.rows.map(row=>({...row,faults:[]}))},
    {...ref,focus:{...ref.focus,status:"inactive"}},
    {...ref,sourceCaseId:""}
   ])assert.equal(isValidHandoff(altered,"wiringhound",1001),false,make+" "+code+" "+id);
   assert.equal(isValidHandoff(ref,"wiringhound",601001),false);
   if(step.defElectricalFocus){
    assert.match(ref.focus.reason,/only if.*support electrical investigation/i);
    for(const wrong of [{...fault,controller:""},{...fault,controller:"ABS"},{...fault,status:"inactive"},{...fault,status:"unknown"},{...fault,code:"P20E8"}])assert.equal(focusedWiringTarget(vehicle,wrong,step),null);
    assert.equal(focusedWiringTarget({...vehicle,make:make==="Mack"?"Volvo":"Mack"},fault,step),null);
    assert.equal(focusedWiringTarget(vehicle,fault,{...step,defDeliveryBranch:false}),null);
   }
   tested++;
  }
 }
 console.log("FOCUSED DCC TO WIRINGHOUND ROUND-TRIP REGRESSIONS PASSED: "+tested+" supported steps");
}

{
 const fault={code:"P20E800",controller:"ACM"};
 const vehicle={make:"Mack"};
 const plan=getDefPressureGuidance(fault,vehicle.make);
 assert.equal(plan.sourceUrl,undefined);
 assert.equal(plan.relatedSources,undefined);
 const test=plan.steps.find(s=>s.id==="def_pressure_test");
 assert.equal(test.defDeliveryFocus,"P20E800");
 for(const [choice,target] of [["Pressure builds slowly or fails to build","def_pressure_supply"],["Pressure builds but cannot be maintained","def_pressure_leak"],["Pressure reading implausible","def_pressure_feedback"],["Dosing test abnormal","def_pressure_dosing"],["Pump speed or command response abnormal","def_pressure_pump"]]){
  assert.equal(test.transitions[choice],target);
  assert.ok(plan.steps.some(s=>s.id===target));
 }
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 assert.ok(mackMeasurementFields(fault,vehicle,test).includes("Original fault-specific repeat result"));
 assert.ok(mackMeasurementFields(fault,vehicle,plan.steps.find(s=>s.id==="def_pressure_isolate")).includes("Actual correction performed"));
 assert.equal(getDefPressureGuidance({code:"P20E800"},vehicle.make).steps.some(s=>s.defDeliveryBranch),false);
}

// Mack high low-side pressure pair and related historical sensor-open evidence.
{
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 const v={make:"Mack"};
 const row=(code,controller,status,reported,batch="a")=>({fault:{code,controller,status,reportEvidence:{status:reported,reportBatchId:batch}}});
 const a=row("P008B00","EMS","unknown","active"),b=row("SPN 94 FMI 16","SA 0","unknown","active"),c=row("P253913","EMS","inactive","inactive"),sim=row("B150E09","TGW","unknown","active");
 const group=rows=>correlateFaults(rows,v).find(p=>p.kind==="low-side-pressure-review");
 const result=group([a,b,c,sim]);assert.equal(result.status,"confirm-status");assert.deepEqual(result.codes,["P008B00","SPN94FMI16","P253913"]);assert.match(result.reason,/historical/);
 assert.equal(rankFaults([sim,c,b,a],v)[0].fault.code,b.fault.code);
 assert.equal(group([a,b,{...c,fault:{...c.fault,reportEvidence:{status:"inactive",reportBatchId:"b"}}}]).faults.length,2);
 assert.equal(group([a,b,{...b}]),undefined);
 assert.equal(group([a,{...b,fault:{...b.fault,controller:"TECU"}}]),undefined);
 assert.equal(group([a,{...b,fault:{...b.fault,reportEvidence:{status:"active",reportBatchId:"b"}}}]),undefined);
 assert.equal(correlateFaults([a,b,c],{make:"Volvo"}).some(p=>p.kind==="low-side-pressure-review"),false);
 assert.equal(group([a,{...b,fault:{...b.fault,status:"inactive"}}]),undefined);
 const live=[a,b].map(r=>({fault:{...r.fault,status:"active",reportEvidence:undefined}}));
 assert.equal(group(live).status,"current");
}

// Exact, anonymized open-circuit profiles and linked saved-case round trips.
{
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const {createFocusedDiagnosticHandoff,linkDccCheckpoint,createWiringReturn,isValidHandoff,attachWiringReturn,returnedHoundMarkup}=await import("../js/diagnostic-handoff.js");
 const {faultFlowKey}=await import("../js/fault-evidence-scope.js");
 const {circuitFaultRecommendation}=await import("../js/fault-guidance-routing.js");
 const {renderTestVisual}=await import("../js/guided-test-library.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const vehicle={make:"Mack",model:"Anthem",year:"2023",engine:"MP8",vinLast6:"654321"};
 for(const [code,controller,houndWorkflow] of [["P20B113","ACM","general_electrical"],["SPN3363FMI5","SA 61","general_electrical"],["P24AE13","EMS","smart_sensor"]]){
  const fault={id:"fault-one",code,controller,status:"active"},plan=resolveExistingFaultGuidance(fault,{vehicle}).plan,workflowId=faultFlowKey(fault),step=plan.steps[0];
  assert.equal(step.openCircuitFocus,code);
  assert.match(step.title,/Inspect.*connector and harness/i);
  assert.match(renderTestVisual(step),code==="P20B113"?/def-coolant-valve/:/open-circuit-boundary/);
  if(code==="P20B113")assert.deepEqual(mackMeasurementFields(fault,vehicle,step),[]);else assert.ok(mackMeasurementFields(fault,vehicle,step).length>=2);
  assert.equal(circuitFaultRecommendation({entries:{}},plan.steps,step,step.choices[0]).stepId,"circuit_isolate");
  assert.equal(circuitFaultRecommendation({entries:{}},plan.steps,step,step.choices[1]).stepId,code==="P20B113"?"circuit_valve_coil":"circuit_test");
  assert.equal(circuitFaultRecommendation({entries:{}},plan.steps,step,step.choices[2]).state,"hold");
  assert.equal(focusedWiringTarget(vehicle,fault,step).workflow,houndWorkflow);
  for(const wrong of [{...fault,status:"inactive"},{...fault,status:"unknown"},{...fault,controller:"ABS"},{...fault,controller:""}])assert.equal(focusedWiringTarget(vehicle,wrong,step),null);
  assert.equal(focusedWiringTarget({...vehicle,make:"Volvo"},fault,step),null);
  const record={id:"test-dcc",vehicle,workflowId,activeFaultId:fault.id,updatedAt:"2026-01-01T00:00:00.000Z",currentStep:0,guidedFaultFlows:{[workflowId]:plan},entries:{scan:{faultCodes:[fault]},independent:{notes:"Preserve other investigation"}}};
  const snapshot=linkDccCheckpoint(createFocusedDiagnosticHandoff(record,step,1000),record,step);
  assert.ok(isValidHandoff(snapshot,"wiringhound",1000));
  const {focusedOpenCircuitHoundPlan}=await import("../js/diagnostic-handoff.js");
  const focused=focusedOpenCircuitHoundPlan({vehicle,workflowId:houndWorkflow,handoffReference:snapshot});
  assert.deepEqual(focused.steps.map(s=>s.id),plan.steps.map(s=>s.id));
  assert.deepEqual(focused.steps.map(s=>s.choices),plan.steps.map(s=>s.choices));
  const hound={id:"test-hound",vehicle,workflowId:houndWorkflow,handoffReference:snapshot,entries:{trace:{choice:"Harness open found",measurements:{actual:"Synthetic trace measurement"},notes:"Synthetic isolated finding"}},rootCause:"Synthetic cause",verification:"pending"};
  // A saved Hound case can be returned even after the original transport expired.
  const returned=createWiringReturn(hound,700000);
  assert.ok(isValidHandoff(returned,"dcc",700000));
  assert.equal(isValidHandoff(returned,"dcc",1300001),false);
  assert.equal(createWiringReturn({...hound,vehicle:{...vehicle,vinLast6:"111111"}}),null);
  assert.equal(isValidHandoff({...returned,returnTo:null},"dcc",700000),false);
  const before=JSON.stringify(record);
  const attached=attachWiringReturn(returned,record,step);
  assert.deepEqual(attached.entries,record.entries);
  assert.equal(attached.id,record.id);
  assert.equal(attached.currentStep,record.currentStep);
  assert.equal(JSON.stringify(record),before);
  assert.match(returnedHoundMarkup(attached),/Synthetic trace measurement/);
  assert.match(returnedHoundMarkup(attached),/reference only/i);
  assert.equal(returnedHoundMarkup({...attached,activeFaultId:"other"}),"");
  assert.equal(attachWiringReturn(returned,attached,step).returnedHoundFindings.length,1);
  for(const changed of [{...record,id:"other"},{...record,updatedAt:"newer"},{...record,activeFaultId:"other"},{...record,currentStep:1},{...record,workflowId:"other"},{...record,vehicle:{...vehicle,year:"2024"}}])assert.equal(attachWiringReturn(returned,changed,step),null);
  assert.equal(attachWiringReturn(returned,record,{id:"other"}),null);
 }
}
console.log("OPEN-CIRCUIT PROFILES AND ORIGINAL DCC CHECKPOINT RETURN REGRESSIONS PASSED");

// P20B113: technician evidence determines the failed harness section; no
// inferred pinout, numeric threshold, completed repair, or case-wide clearance.
{
 const {getCircuitFaultGuidance,circuitFaultRecommendation,refreshValveCircuitPlan,visibleCircuitChoices,valveInspectionStep}=await import("../js/fault-guidance-routing.js");
 const {mackMeasurementFields,renderMackMeasurements}=await import("../js/mack-measurement-profiles.js");
 const {focusedOpenCircuitHoundPlan,prepareFocusedOpenCircuitHound,focusedOpenCircuitVisual,previousGenericCircuitFindings,createFocusedDiagnosticHandoff}=await import("../js/diagnostic-handoff.js");
 const {faultFlowKey}=await import("../js/fault-evidence-scope.js");
 const fault={id:"isolated-open",code:"P20B113",controller:"ACM",status:"active"},vehicle={make:"Mack"};
 const plan=getCircuitFaultGuidance(fault,"Mack"),steps=plan.steps,at=phase=>steps.find(s=>s.id==="circuit_"+phase);
 const rec={entries:{}},answer=(phase,choice)=>circuitFaultRecommendation(rec,steps,at(phase),choice);
 const evidence=(phase,choice,values,time)=>{rec.entries["circuit_"+phase]={choice,measurements:{mackTestEvidence:{values,condition:"Synthetic approved isolated test",specification:"Synthetic applicable reference"}},updatedAt:new Date(time).toISOString()};};
 const {valvePinFields:f,valvePinChoices:choices,evaluateValvePinTest,valveCoilRows}=await import("../js/def-heater-valve-tests.js");
 assert.deepEqual(steps.slice(0,4).map(s=>s.id),["circuit_confirm","circuit_valve_coil","circuit_valve_control","circuit_valve_supply"]);
 assert.ok(valveInspectionStep(at("confirm")));
 assert.deepEqual(visibleCircuitChoices(at("confirm")),["Connector or harness defect found","No visible damage","Inspection incomplete"]);
 assert.equal(renderMackMeasurements(fault,vehicle,at("confirm")),"");
 assert.equal(answer("confirm","Connector or harness defect found").stepId,"circuit_isolate");
 assert.equal(answer("confirm","No visible damage").stepId,"circuit_valve_coil");
 assert.equal(answer("confirm","Inspection incomplete").state,"hold");
 assert.equal(answer("confirm","Documented circuit identified; no visible damage").stepId,"circuit_valve_coil");
 const coil={[f.confirmation]:"Confirmed",[f.reading]:"11.3",[f.temperature]:"20"};
 const control={[f.confirmation]:"Confirmed",[f.reading]:"2 MΩ",[f.max]:"1"};
 const supply={[f.confirmation]:"Confirmed",[f.reading]:"0.2",[f.max]:"1"};
 assert.equal(valveCoilRows.length,12);
 assert.deepEqual(evaluateValvePinTest(at("valve_coil"),coil),{reading:11.3,min:10.7,max:11.9,verdict:"within"});
 assert.equal(evaluateValvePinTest(at("valve_unknown"),coil),null);
 assert.equal(evaluateValvePinTest(at("valve_coil"),{...coil,[f.temperature]:"21"}),null);
 assert.equal(evaluateValvePinTest(at("valve_coil"),{...coil,[f.temperature]:"21",[f.min]:"10.7",[f.max]:"12"}).verdict,"within");
 assert.equal(evaluateValvePinTest(at("valve_control"),{...control,[f.confirmation]:""}),null);
 assert.equal(evaluateValvePinTest(at("valve_control"),{...control,[f.reading]:"OL"}).verdict,"outside");
 assert.equal(evaluateValvePinTest(at("valve_control"),{...control,[f.max]:""}),null);
 for(const reading of ["OL","ol","open"]){
  assert.equal(evaluateValvePinTest(at("valve_control"),{...control,[f.reading]:reading,[f.max]:""}).verdict,"outside");
  assert.equal(evaluateValvePinTest(at("valve_control"),{...control,[f.reading]:reading,[f.max]:"",[f.confirmation]:""}),null);
 }
 assert.equal(answer("valve_coil",choices[0]).state,"hold");
 assert.equal(answer("valve_control",choices[1]).stepId,"circuit_valve_coil");
 evidence("confirm","No visible damage",{},500);
 evidence("valve_coil",choices[0],coil,1000);
 assert.equal(answer("valve_coil",choices[0]).stepId,"circuit_valve_control");
 evidence("valve_control",choices[1],control,1100);
 assert.equal(answer("valve_control",choices[1]).stepId,"circuit_valve_supply");
 evidence("valve_supply",choices[0],supply,1200);
 assert.equal(answer("valve_supply",choices[0]).stepId,"circuit_valve_control_chassis");
 assert.match(answer("valve_supply",choices[0]).reason,/FCUT 8/);
 evidence("valve_supply",choices[1],{...supply,[f.reading]:"OL"},1300);
 assert.match(answer("valve_supply",choices[1]).reason,/FCUT 8.*FCUT 12/);
 evidence("valve_control",choices[0],{...control,[f.reading]:"0.2"},1100);
 evidence("valve_supply",choices[0],supply,1200);
 assert.equal(answer("valve_supply",choices[0]).stepId,"circuit_valve_command");
 evidence("valve_control",choices[1],control,1100);
 for(const [phase,points] of [["valve_coil",/component terminals 1 and 4/],["valve_control",/ACM A137 pin 4.*Y81 harness pin 1/],["valve_supply",/ACM A137 pin 62.*Y81 harness pin 4/]]){
  assert.match(at(phase).instruction,points);
  const markup=renderMackMeasurements(fault,vehicle,at(phase),{},{compact:true});
  assert.match(markup,/Measured resistance/);assert.match(markup,/current vehicle-specific reference confirmed/);
  assert.doesNotMatch(markup,/Documented test points \/ OEM limit/);
 }
 const {valveBranchState,valveContactField,valveContactChoices,valveIsolationLead}=await import("../js/def-heater-valve-tests.js");
 assert.equal(answer("isolate","Defect confirmed and corrected").stepId,"circuit_valve_control_chassis");
 assert.equal(answer("valve_control_chassis",choices[1]).state,"hold");
 const chassisOpen={[f.confirmation]:"Confirmed",[f.reading]:"ol"};
 evidence("valve_control_chassis",choices[1],{...control,[f.max]:""},1900);
 assert.match(answer("valve_control_chassis",choices[1]).action,/applicable maximum for this numeric resistance/);
 evidence("valve_control_chassis",choices[0],chassisOpen,1950);
 assert.equal(answer("valve_control_chassis",choices[0]).state,"hold");
 assert.match(answer("valve_control_chassis",choices[0]).action,/Select Outside applicable limits/);
 evidence("valve_control_chassis",choices[1],chassisOpen,2000);
 assert.equal(answer("valve_control_chassis",choices[1]).stepId,"circuit_valve_control_scr");
 assert.match(answer("valve_control_chassis",choices[1]).reason,/chassis harness.*replace the affected harness/);
 assert.match(answer("valve_control_chassis",choices[1]).action,/chassis harness.*replace the affected harness.*remaining indicated boundary/);
 assert.match(valveIsolationLead(rec.entries),/chassis harness.*replace the affected harness/);
 evidence("valve_control_scr",choices[0],supply,2100);
 assert.equal(answer("valve_control_scr",choices[0]).stepId,"circuit_isolate");
 assert.match(valveIsolationLead(rec.entries),/ACM A137 pin 4 → FCUT chassis pin 8/);
 assert.match(valveIsolationLead(rec.entries),/Record the actual correction/);
 const snapshot=structuredClone(rec.entries);
 // Both conductors: independent chassis and SCR tests on each, no shortcut.
 evidence("valve_supply",choices[1],{...supply,[f.reading]:"OL"},2200);
 assert.equal(valveBranchState(rec.entries).next,"circuit_valve_control_chassis","Changing an original reading invalidates old isolation results");
 evidence("valve_control_chassis",choices[1],control,2300);
 evidence("valve_control_scr",choices[0],supply,2400);
 assert.equal(answer("valve_control_scr",choices[0]).stepId,"circuit_valve_supply_chassis");
 evidence("valve_supply_chassis",choices[0],supply,2500);
 assert.equal(answer("valve_supply_chassis",choices[0]).stepId,"circuit_valve_supply_scr");
 evidence("valve_supply_scr",choices[0],supply,2600);
 assert.equal(answer("valve_supply_scr",choices[0]).stepId,"circuit_valve_supply_contact");
 assert.equal(answer("valve_supply_contact",valveContactChoices[1]).state,"hold");
 evidence("valve_supply_contact",valveContactChoices[0],{[valveContactField]:"Synthetic confirmed damaged mating terminal"},2700);
 assert.equal(answer("valve_supply_contact",valveContactChoices[0]).stepId,"circuit_isolate");
 assert.match(valveIsolationLead(rec.entries),/FCUT pin 12 mating terminals/);
 // Supply-only failure: do not show control steps; each failing half is retained.
 rec.entries=structuredClone(snapshot);
 evidence("valve_control",choices[0],supply,2800);
 evidence("valve_supply",choices[1],{...supply,[f.reading]:"OL"},2900);
 assert.equal(answer("valve_supply",choices[1]).stepId,"circuit_valve_supply_chassis");
 assert.equal(answer("retest","Original failed test now meets OEM criteria").state,"hold");
 assert.equal(answer("verify","Cause and repair verified").state,"hold");
 evidence("valve_supply_chassis",choices[1],chassisOpen,3000);
 evidence("valve_supply_scr",choices[1],chassisOpen,3100);
 assert.equal(answer("valve_supply_scr",choices[1]).stepId,"circuit_isolate");
 assert.deepEqual(valveBranchState(rec.entries).targets,["ACM A137 pin 62 → FCUT chassis pin 12","FCUT SCR pin 12 → Y81 harness pin 4"]);
 evidence("valve_supply_chassis",choices[0],supply,3200);
 assert.deepEqual(valveBranchState(rec.entries).targets,["FCUT SCR pin 12 → Y81 harness pin 4"]);
 // Coil failure uses a component-only branch, no harness split.
 rec.entries=structuredClone(snapshot);
 evidence("valve_coil",choices[1],{...coil,[f.reading]:"OL"},2200);
 evidence("valve_control",choices[0],supply,2300);
 evidence("valve_supply",choices[0],supply,2400);
 assert.equal(answer("valve_supply",choices[0]).stepId,"circuit_valve_coil_confirm");
 evidence("valve_coil_confirm",choices[0],coil,2500);
 assert.equal(answer("valve_coil_confirm",choices[0]).state,"hold");
 evidence("valve_coil_confirm",choices[1],{...coil,[f.reading]:"OL"},2600);
 assert.equal(answer("valve_coil_confirm",choices[1]).stepId,"circuit_isolate");
 assert.match(valveIsolationLead(rec.entries),/Y81 isolated coil/);
 rec.entries=snapshot;
 assert.equal(answer("isolate","Defect confirmed; repair pending").state,"hold");
 assert.equal(answer("isolate","Defect confirmed and corrected").state,"hold");
 const corrected="Defect confirmed and corrected";
 evidence("isolate",corrected,{"Failed measurement / localized defect":"Separated control wire","Actual correction":"Synthetic authorized repair"},3000);
 assert.equal(answer("isolate",corrected).stepId,"circuit_retest");
 const pass="Original failed test now meets OEM criteria";
 assert.equal(answer("retest",pass).state,"hold");
 evidence("retest",pass,{"Original failed check":"High resistance","Repeat result":"Pass","Repeat feed conductor result":"Meets criterion","Repeat control conductor result":"Meets criterion"},4000);
 assert.equal(answer("retest",pass).stepId,"circuit_verify");
 assert.equal(answer("verify","Cause and repair verified").state,"hold");
 evidence("verify","Cause and repair verified",{"Authorized functional test / monitor result":"Synthetic completed test","Fresh exact fault status":"Synthetic fresh scan; no recurring selected fault"},5000);
 assert.equal(answer("verify","Cause and repair verified").state,"review");
 assert.equal(answer("verify","Fault remains or returns").stepId,"circuit_isolate");
 assert.equal(answer("retest","Original failure remains").stepId,"circuit_isolate");
 for(const [phase,labels] of [["isolate",["Failed measurement / localized defect","Actual correction"]],["retest",["Repeat feed conductor result","Repeat control conductor result"]]])for(const label of labels)assert.ok(mackMeasurementFields(fault,vehicle,at(phase)).includes(label));
 const old={...plan,routingVersion:7};
 assert.equal(refreshValveCircuitPlan(old,plan),old);
 assert.equal(refreshValveCircuitPlan(plan,plan),plan);
 const record={id:"synthetic",vehicle,workflowId:faultFlowKey(fault),activeFaultId:fault.id,entries:{scan:{faultCodes:[fault]}},guidedFaultFlows:{[faultFlowKey(fault)]:plan}};
 const ref=createFocusedDiagnosticHandoff(record,at("confirm"),1000);
 const hound={id:"hound",vehicle,workflowId:"general_electrical",handoffReference:ref,currentStep:1,entries:{protection:{choice:"Old generic result",measurements:{actual:"Old reading"}}}};
 const projected=prepareFocusedOpenCircuitHound(hound);
 assert.equal(hound.currentStep,0);
 assert.equal(hound.focusedOpenCircuit,3);
 assert.equal(hound.entries.protection.choice,"Old generic result");
 assert.deepEqual(projected.steps.map(s=>s.id),steps.map(s=>s.id));
 assert.deepEqual(projected.steps.map(s=>s.choices),steps.map(s=>s.choices));
 assert.match(projected.steps.find(s=>s.id==="circuit_valve_control").copy,/ACM A137 pin 4/);
 assert.match(projected.steps.find(s=>s.id==="circuit_valve_control_chassis").copy,/FCUT chassis pin 8/);
 for(const step of projected.steps){
  const visual=focusedOpenCircuitVisual(step);
  if(valveInspectionStep(step)||step.id==="circuit_isolate"){assert.equal(visual,"");continue;}
  if(step.id.startsWith("circuit_valve_")&&step.id!=="circuit_valve_command"){assert.match(visual,/valve-pinpoint/);continue;}
  assert.match(visual,/Record exact pins &amp; readings/);
  assert.ok(visual.indexOf('data-circuit-id="def-coolant-valve"')>=0&&visual.indexOf('data-circuit-id="def-coolant-valve"')<visual.indexOf('<details'));
  assert.match(visual,/data-wire="control-upstream"/);
  assert.match(visual,/data-wire="feed-upstream"/);
 }
 assert.match(previousGenericCircuitFindings(hound,projected.steps),/Old reading/);
 assert.equal(projected.steps.some(s=>s.id==="protection"),false);
 hound.currentStep=3;assert.equal(prepareFocusedOpenCircuitHound(hound).steps[3].id,"circuit_valve_supply");assert.equal(hound.currentStep,3);
 assert.equal(focusedOpenCircuitHoundPlan({...hound,vehicle:{make:"Volvo"}}),null);
 assert.equal(focusedOpenCircuitHoundPlan({...hound,workflowId:"light_inop"}),null);
 assert.equal(prepareFocusedOpenCircuitHound({...hound,focusedOpenCircuit:undefined,status:"completed"}),null);
 const {analyzeDiagnosticCase}=await import("../js/diagnostic-brain.js");
 const houndTest={...hound,entries:{...hound.entries,...Object.fromEntries(Object.entries(rec.entries).filter(([k])=>k==="circuit_confirm"||k.startsWith("circuit_valve_")))}};
 assert.equal(analyzeDiagnosticCase(houndTest,projected.steps).recommendation.stepId,"circuit_isolate");
 const {archiveFaultPlanEntries}=await import("../js/fault-evidence-scope.js");
 const preserved={entries:{"fault::circuit_valve_control":snapshot.circuit_valve_control,"fault::circuit_isolate":{notes:"Legacy combined entry"}}};
 archiveFaultPlanEntries(preserved,"fault",8,["circuit_valve_control"]);
 assert.deepEqual(preserved.entries["fault::circuit_valve_control"],snapshot.circuit_valve_control);
 assert.equal(preserved.entries["superseded::8::fault::circuit_isolate"].notes,"Legacy combined entry");
 const migrated8={...hound,focusedOpenCircuit:2,currentStep:5,entries:{...snapshot,circuit_isolate:{choice:"Old combined test"}}};
 prepareFocusedOpenCircuitHound(migrated8);assert.equal(migrated8.focusedOpenCircuit,3);assert.equal(migrated8.entries.circuit_isolate,undefined);assert.ok(migrated8.entries.circuit_valve_control);assert.equal(projected.steps[migrated8.currentStep].id,"circuit_valve_control_chassis");
 const migrated={...hound,focusedOpenCircuit:1,entries:{circuit_test:{choice:"Old combined check",notes:"Preserve old test"}},currentStep:2};
 prepareFocusedOpenCircuitHound(migrated);
 assert.equal(migrated.currentStep,0);
 assert.equal(migrated.focusedOpenCircuit,3);
 assert.equal(migrated.entries.circuit_test,undefined);
 assert.match(previousGenericCircuitFindings(migrated,projected.steps),/Preserve old test/);
 assert.doesNotMatch(getCircuitFaultGuidance({code:"SPN3363FMI5",controller:"SA 61"},"Mack").steps.find(s=>s.id==="circuit_test").instruction,/First compare end-to-end/);
}
console.log("P20B113 FIELD-BASED CIRCUIT ISOLATION AND REPAIR VERIFICATION REGRESSIONS PASSED");
