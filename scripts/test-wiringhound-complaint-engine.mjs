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
  const result=sensorRecommendation({currentStep:index,entries:{[step.id]:{choice}}},sensorSteps);
  const target=step.targets[i];
  assert.equal(result.state,target==="review"?"review":target==="hold"?"hold":"next");
  assert.equal(result.stepId,["hold","review"].includes(target)?step.id:target);
 }
}

import {smartSensorSteps,smartSensorRecommendation} from "../js/wiringhound-complaint-engine.js";
assert.equal(classifyComplaint("NOx sensor circuit fault").id,"smart_sensor");
assert.equal(classifyComplaint("PM sensor clogged tip").id,"general_electrical");
for(const [index,step] of smartSensorSteps.entries()){assert.equal(smartSensorRecommendation({currentStep:index,entries:{}},smartSensorSteps).state,"hold");for(const [i,choice] of step.choices.entries()){const target=step.targets[i];const result=smartSensorRecommendation({currentStep:index,entries:{[step.id]:{choice}}},smartSensorSteps);assert.equal(result.state,["hold","review"].includes(target)?"hold":"next");}}
const ready={smart_identity:{choice:smartSensorSteps[0].choices[0]},smart_supply:{choice:smartSensorSteps[1].choices[0]},smart_communication:{choice:smartSensorSteps[3].choices[2]},smart_verify:{choice:smartSensorSteps.at(-1).choices[0]}};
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
const route=(index,choice,entries={})=>actuatorRecommendation({currentStep:index,entries:{...entries,[actuatorSteps[index].id]:{choice}}},actuatorSteps);
assert.equal(route(0,actuatorSteps[0].choices[0]).stepId,"actuator_integrated");
assert.equal(route(0,actuatorSteps[0].choices[1]).stepId,"actuator_direct");
assert.equal(route(2,actuatorSteps[2].choices[0],ai).state,"hold");
assert.equal(route(1,actuatorSteps[1].choices[0],ad).state,"hold");
assert.equal(route(3,actuatorSteps[3].choices[0],ai).stepId,"actuator_integrated");
assert.equal(route(3,actuatorSteps[3].choices[0],ad).stepId,"actuator_direct");
assert.equal(route(4,actuatorSteps[4].choices[0],ai).state,"hold");
assert.equal(route(6,actuatorSteps[6].choices[0],ai).state,"hold");
const ar={...ai,actuator_integrated:{choice:actuatorSteps[1].choices[0]},actuator_response:{choice:actuatorSteps[4].choices[0]}};
assert.equal(route(6,actuatorSteps[6].choices[0],ar).state,"review");
assert.equal(route(6,actuatorSteps[6].choices[1],ar).stepId,"actuator_identity");

import {invalidateActuatorObservations} from "../js/wiringhound-complaint-engine.js";
const stale={entries:{actuator_integrated:{choice:"Power, return and interface meet applicable criteria",measurements:{actual:"12 V"}},actuator_response:{choice:"Command and applicable actual response meet criteria; original concern resolved"},actuator_verify:{choice:"Repair verified under original conditions",completed:true}}};invalidateActuatorObservations(stale,"actuator_component","Supported defect corrected using current OEM procedure");assert.equal(stale.entries.actuator_integrated.choice,"");assert.equal(stale.entries.actuator_verify.completed,false);assert.equal(stale.entries.actuator_integrated.priorObservations[0].measurements.actual,"12 V");

assert.deepEqual(stale.entries.actuator_integrated.measurements,{});
