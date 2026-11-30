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
