import assert from "node:assert/strict";
import {getGuidedTest,renderGuidedTestMarkup,renderTestVisual} from "../js/guided-test-library.js";
const network=getGuidedTest({id:"resistance"},"j1939_network");
assert.match(network.objective,/de-energized topology/i);
assert.ok(network.stop.some(x=>/energized network/i.test(x)));
const oldId=getGuidedTest({id:"resistance"},"j1939_dropout");
assert.equal(oldId.objective,network.objective);
const general=getGuidedTest({id:"drop"},"general_electrical");
assert.match(general.objective,/positive-feed loss/i);
const battery=getGuidedTest({id:"battery_baseline"},"power_loss");
assert.match(battery.where,/lead battery posts, not cable clamps/i);
const fuel=getGuidedTest({id:"fuel"},"crank_no_start");
assert.match(fuel.where,/OEM-designated low-pressure test port/i);
assert.ok(fuel.stop.some(x=>/high-pressure fuel lines/i.test(x)));
const unknown=getGuidedTest({id:"unknown",title:"Unknown test"},"unknown");
assert.ok(unknown.stop.some(x=>/stop before probing/i.test(x)));
assert.doesNotMatch(JSON.stringify(unknown),/pin\s*[0-9]+|\b\d+(?:\.\d+)?\s*(?:psi|volts?|ohms?)\b/i);
const mackFuel=getGuidedTest({id:"fault_test",title:"Evaluate low-pressure fuel supply using the Mack-specific procedure"},"fault_guidance_p008a00_0");
assert.match(mackFuel.where,/Mack\/engine service procedure/i);
assert.ok(mackFuel.stop.some(x=>/high-pressure fuel lines/i.test(x)));
const mackBranch=getGuidedTest({id:"fault_isolate",title:"Separate a supply problem from a control or sensor-circuit problem"},"fault_guidance_p008a00_0");
assert.match(mackBranch.objective,/scan-data, sensor-circuit or control discrepancy/i);
const html=renderGuidedTestMarkup({id:"load"},"light_inop");
assert.match(html,/GUIDED TEST PLAN/);
assert.match(html,/Where to test/);
assert.match(html,/Stop \/ safety checks/);
const hostile=renderGuidedTestMarkup({id:"x",title:"<img src=x>",test:"<script>bad</script>"},"unknown");
assert.doesNotMatch(hostile,/<img|<script>/);
assert.match(hostile,/&lt;script&gt;/);
console.log("Guided test library tests passed.");

assert.match(renderTestVisual({id:"baseline"},"j1939_network"),/Measure each leg separately/i);
assert.match(renderTestVisual({id:"segment"},"j1939_network"),/absence of voltage/i);
assert.match(renderTestVisual({id:"sensor_supply"},"sensor_circuit"),/supply voltage measured to documented sensor return/i);
assert.match(renderTestVisual({id:"sensor_signal"},"sensor_circuit"),/signal voltage measured to documented sensor return/i);
assert.equal(renderTestVisual({id:"sensor_supply"},"unknown"),"");
assert.equal(renderTestVisual({id:"sensor_identity"},"sensor_circuit"),"");

assert.doesNotMatch(JSON.stringify(getGuidedTest({id:"load"},"general_electrical")),/lamp commanded|command lamp|lamp specification|lamp type/i);
assert.match(getGuidedTest({id:"load"},"light_inop").conditions,/lamp/i);
assert.notEqual(getGuidedTest({id:"airfuel"},"engine_power_loss").objective,getGuidedTest({id:"airfuel"},"unknown").objective);

import {actionSentences,renderActionList,renderStepActions} from "../js/diagnostic-presentation.js";
assert.deepEqual(actionSentences("Measure 0.5 V. Never probe an energized circuit."),["Measure 0.5 V.","Never probe an energized circuit."]);
assert.match(renderActionList("<script>alert(1)</script>"),/&lt;script&gt;/);
assert.match(renderStepActions({id:"functional_egr_confirm",visualType:"egr_flow",instruction:"Full original instruction."}),/Full original instruction/);

import {egtTemperatureDifferences,convertEgtReading,renderEgtMeasurementPanel} from "../js/diagnostic-presentation.js";
assert.deepEqual(egtTemperatureDifferences({ambient:0,sensor1:"10",comparison:""}),{ambient:10,comparison:null});
assert.deepEqual(egtTemperatureDifferences({ambient:"",sensor1:"",comparison:0}),{ambient:null,comparison:null});
assert.equal(convertEgtReading(68,"F","C"),"20");
assert.equal(convertEgtReading("", "F","C"),"");
assert.equal(renderEgtMeasurementPanel({id:"functional_egt_confirm",visualType:"egt1_plausibility"}),"");
assert.match(renderEgtMeasurementPanel({id:"functional_egt_compare",visualType:"egt1_plausibility"},{temperatureComparison:{comparisonSensor:"<script>"}}),/&lt;script&gt;/);

import {mackComparisonConfig,compareMackReadings,renderMackMeasurements} from "../js/mack-measurement-profiles.js";
const compareFault={code:"P040100"},compareVehicle={make:"Mack"},compareStep={id:"functional_egr_compare"};
const cmp=mackComparisonConfig(compareFault,compareVehicle,compareStep);
const vals={"Commanded EGR valve position":"35%","Actual EGR valve position":"32%"};
assert.deepEqual(compareMackReadings(cmp,vals,true),{difference:3,unit:"%"});
assert.equal(compareMackReadings(cmp,vals,false),null);
assert.equal(compareMackReadings(cmp,{...vals,"Actual EGR valve position":"32"},true),null);
assert.equal(compareMackReadings(cmp,{...vals,"Actual EGR valve position":"32% at idle"},true),null);
assert.equal(mackComparisonConfig({code:"P010800"},compareVehicle,compareStep),null);
assert.equal(mackComparisonConfig(compareFault,{make:"Volvo"},compareStep),null);
const rp=mackComparisonConfig({code:"P008700"},compareVehicle,{id:"functional_fuel_compare"});
assert.deepEqual(compareMackReadings(rp,{"Requested rail pressure":"100 MPa","Actual rail pressure":"95 mpa"},true),{difference:5,unit:"mpa"});
assert.equal(compareMackReadings(rp,{"Requested rail pressure":"100 MPa","Actual rail pressure":"95000 kPa"},true),null);
const rpm=mackComparisonConfig({code:"P050700"},compareVehicle,{id:"functional_idle_compare"});
assert.deepEqual(compareMackReadings(rpm,{"Requested idle (rpm)":"600","Actual idle (rpm)":"650"},true),{difference:50,unit:"rpm"});
assert.match(renderMackMeasurements(compareFault,compareVehicle,compareStep,{mackTestEvidence:{values:vals,comparison:{sameCondition:true}}}),/id="mackComparable" checked/);

import {evaluateRecordedLimit,electricalReadingFields,renderElectricalReadings} from "../js/electrical-measurement-evidence.js";
const limitExample={reading:0.3,upper:0.2,source:"Synthetic example",condition:"Synthetic load and point",confirmed:true};
assert.equal(evaluateRecordedLimit(limitExample).relation,"above");
assert.equal(evaluateRecordedLimit({...limitExample,reading:0.2}).relation,"within");
assert.equal(evaluateRecordedLimit({...limitExample,reading:0,lower:0.1}).relation,"below");
for(const patch of [{confirmed:false},{source:""},{condition:""},{reading:""},{upper:"bad"},{lower:0.4},{upper:"",lower:""}])assert.equal(evaluateRecordedLimit({...limitExample,...patch}),null);
assert.equal(electricalReadingFields("j1939_network",{id:"resistance"})[0].unit,"Ω");
assert.deepEqual(electricalReadingFields("sensor_circuit",{id:"sensor_identity"}),[]);
assert.equal(renderElectricalReadings("unknown",{id:"sensor_supply"}),"");
assert.match(renderElectricalReadings("sensor_circuit",{id:"sensor_supply"},{electricalEvidence:{limit:{source:"<script>"}}}),/&lt;script&gt;/);
assert.match(renderTestVisual({id:"load"},"general_electrical"),/Conceptual loaded circuit/);

import {recordedVehicleMarkup} from "../js/recorded-vehicle-markup.js";
assert.match(recordedVehicleMarkup({engine:"MP8",emissions:"US17",vinLast6:"123456"}),/Emissions: US17/);
assert.match(recordedVehicleMarkup({engine:"<script>"}),/&lt;script&gt;/);
assert.match(recordedVehicleMarkup({engine:"MP8"}),/Missing: emissions, VIN ending/);

assert.match(renderStepActions({id:"functional_ecu_module",instruction:"Full original module instruction."}),/Full original module instruction/);

import {retestCandidates,retestDifference,renderRetestEvidence} from "../js/electrical-retest-evidence.js";
const rr={workflowId:"smart_sensor",entries:{smart_supply:{updatedAt:"2026-01-01",measurements:{electricalEvidence:{values:{supply:10,return:0}}}},unrelated:{measurements:{electricalEvidence:{values:{supply:99}}}}}};
const ss=[{id:"smart_supply",title:"Supply"},{id:"smart_verify",title:"Repeat"}];
const rc=retestCandidates(rr,ss,ss[1]);assert.equal(rc.length,2);assert.equal(rc[0].value,10);assert.deepEqual(retestDifference(rc[0],"12","same points and load",true),{before:10,after:12,change:2,unit:"V"});assert.equal(retestDifference(rc[0],"12","",true),null);assert.equal(retestDifference(rc[0],"12","same points",false),null);assert.equal(retestDifference(rc[0],"","same points",true),null);assert.equal(retestCandidates(rr,ss,ss[0]).length,0);assert.match(renderRetestEvidence(rr,ss,ss[1]),/Earlier test and reading/);assert.match(renderTestVisual({id:"smart_supply"},"smart_sensor"),/No internal resistance/);

assert.match(renderTestVisual({id:"actuator_response"},"electronic_actuator"),/Conceptual actuator command and response/);
assert.equal(electricalReadingFields("electronic_actuator",{id:"actuator_integrated"}).some(f=>f.unit==="Ω"),false);
assert.equal(electricalReadingFields("electronic_actuator",{id:"actuator_direct"}).some(f=>f.id==="coilResistance"),true);

const archivedActuator={workflowId:"electronic_actuator",entries:{actuator_integrated:{measurements:{},priorObservations:[{measurements:{electricalEvidence:{values:{supply:9}}},recordedAt:"2026-01-01"}]}}};const actuatorRetest=retestCandidates(archivedActuator,[{id:"actuator_integrated",title:"Supply"},{id:"actuator_verify",title:"Verify"}],{id:"actuator_verify"});assert.equal(actuatorRetest[0].key,"actuator_integrated:supply:prior:0");assert.equal(actuatorRetest[0].value,9);

import {parseFaultIntake,rankFaults,collectCaseFaults} from "../js/dcc-fault-queue.js";
import {stepBulletins,renderStepBulletins} from "../js/dcc-step-bulletins.js";
assert.deepEqual(parseFaultIntake("P20EE-00, P204713\nSPN 639 FMI 2 P20EE00; P0401-00"),{codes:["P20EE-00","P204713","SPN 639 FMI 2","P0401-00"],unrecognized:[]});
assert.deepEqual(parseFaultIntake("P20EE\nP20EE00; bogus").unrecognized,["bogus"]);
assert.equal(parseFaultIntake("P20EE P20EE00").codes.length,2);
assert.deepEqual(parseFaultIntake("PSID104, PSID4FMI3, SPN789FMI9").codes,["PSID104","PSID4FMI3","SPN789FMI9"]);
const queue=["P20EE00","P204713","P056200","P040100"].map(code=>({fault:{code,status:"active"}}));
assert.deepEqual(rankFaults(queue,{make:"Mack"}).map(x=>x.fault.code),["P056200","P20EE00","P204713","P040100"]);
assert.deepEqual(rankFaults(queue,{make:"Volvo"}).map(x=>x.fault.code),queue.map(x=>x.fault.code));
assert.equal(rankFaults([{fault:{code:"P056200",status:"inactive"}},...queue.slice(0,1)],{make:"Mack"})[0].fault.code,"P20EE00");
assert.equal(collectCaseFaults({entries:{scan:{faultCodes:[{id:"a",code:"P20EE00"}]},"superseded::old":{faultCodes:[{id:"b",code:"P056200"}]}}}).length,1);
const scrRefs=stepBulletins({code:"P20EE-00"},{make:"Mack"},{id:"functional_scrEfficiency_compare"});
assert.equal(scrRefs.length,3);assert.ok(scrRefs.some(x=>x.id==="M-258-041A"));assert.match(renderStepBulletins({code:"P20EE00"},{make:"Mack"},{id:"functional_scrEfficiency_compare"}),/2589-08-03-05/);
assert.deepEqual(stepBulletins({code:"P20EE"},{make:"Mack"},{id:"functional_scrEfficiency_compare"}),[]);
assert.deepEqual(stepBulletins({code:"P20EE00"},{make:"Volvo"},{id:"functional_scrEfficiency_compare"}),[]);

import {correlateFaults,sharedInspectionReference} from "../js/dcc-fault-queue.js";
import {getCircuitFaultGuidance as correlationCircuitPlan} from "../js/fault-guidance-routing.js";
const pairFaults=[{id:"a",code:"P220013",status:"active",controller:"ACM"},{id:"b",code:"P220513",status:"confirmed",controller:"ACM"},{id:"c",code:"P20EE00",status:"active"},{id:"d",code:"P040100",status:"active"}];
const pairRows=pairFaults.map(fault=>({fault}));
assert.equal(correlateFaults(pairRows,{make:"Mack"}).length,3);
assert.equal(correlateFaults(pairRows,{make:"Volvo"}).length,0);
assert.equal(correlateFaults(pairRows.slice(0,2).map(x=>({fault:{...x.fault,status:"unknown"}})),{make:"Mack"})[0]?.status,"confirm-status");
assert.equal(correlateFaults([pairRows[0],pairRows[0],pairRows[1]],{make:"Mack"}).length,0);
assert.equal(correlateFaults([pairRows[0],{fault:{...pairFaults[1],status:"inactive"}}],{make:"Mack"}).length,0);
assert.equal(correlateFaults([pairRows[0],{...pairRows[1],verified:true}],{make:"Mack"}).length,0);
const aPlan=correlationCircuitPlan(pairFaults[0],"Mack"),bPlan=correlationCircuitPlan(pairFaults[1],"Mack");
const inspect=bPlan.steps.find(s=>s.id==="circuit_inspect");
const refCase={id:"shared-inspection-fixture",vehicle:{make:"Mack"},faultEvidenceVersion:1,activeFaultId:"b",workflowId:"fault_guidance_b",guidedFaultFlows:{fault_guidance_a:aPlan,fault_guidance_b:bPlan},entries:{scan:{faultCodes:pairFaults}, "fault_guidance_a::circuit_confirm":{choice:"Applicable circuit and procedure confirmed",recordedAt:"2026-11-30T11:45:00Z"}, "fault_guidance_b::circuit_confirm":{choice:"Applicable circuit and procedure confirmed",recordedAt:"2026-11-30T12:05:00Z"}, "fault_guidance_a::circuit_inspect":{choice:"No visible defect; continue circuit test",notes:"Inspected inlet sensor connector and identified harness; no visible damage.",recordedAt:"2026-11-30T12:00:00Z"}}};
const snapshot=JSON.stringify(refCase);
assert.equal(sharedInspectionReference(refCase,inspect)?.sourceCode,"P220013");
const measuredRef=structuredClone(refCase);
delete measuredRef.entries["fault_guidance_a::circuit_inspect"].notes;
measuredRef.entries["fault_guidance_a::circuit_inspect"].measurements={mackTestEvidence:{values:{"Connector / harness finding and location":"Synthetic inlet harness inspection"}}};
assert.equal(sharedInspectionReference(measuredRef,inspect)?.notes,"Synthetic inlet harness inspection");
assert.equal(JSON.stringify(refCase),snapshot);
assert.equal(sharedInspectionReference(refCase,bPlan.steps.find(s=>s.id==="circuit_test")),null);
assert.equal(sharedInspectionReference({...refCase,faultEvidenceReviewRequired:true},inspect),null);
assert.equal(sharedInspectionReference({...refCase,guidedFaultOutcomes:{fault_guidance_a:{repairPerformed:"Harness repaired"}}},inspect),null);
assert.equal(sharedInspectionReference({...refCase,entries:{...refCase.entries,"fault_guidance_a::circuit_retest":{choice:"Retest incomplete"}}},inspect),null);
const mismatch=JSON.parse(snapshot);mismatch.entries.scan.faultCodes[1].controller="ECM";
assert.equal(sharedInspectionReference(mismatch,inspect),null);
const noNotes=JSON.parse(snapshot);noNotes.entries["fault_guidance_a::circuit_inspect"].notes="";
assert.equal(sharedInspectionReference(noNotes,inspect),null);
const historical=JSON.parse(snapshot);historical.entries.scan.faultCodes[0].status="inactive";
assert.equal(sharedInspectionReference(historical,inspect),null);
const revised=JSON.parse(snapshot);revised.guidedFaultFlows.fault_guidance_a.routingVersion=4;
assert.equal(sharedInspectionReference(revised,inspect),null);

{const {renderTestVisual}=await import("../js/guided-test-library.js");const visual=renderTestVisual({id:"start_drop"},"starting_system");if(!visual.includes('data-circuit-focus="starter-loaded-drop"')||!visual.includes("Positive path")||!visual.includes("Return path")||!visual.includes("not simultaneous"))throw new Error("Starter voltage-drop visual must distinguish separate supply and return tests");if(renderTestVisual({id:"drop"},"light_inop").includes("starter-loaded-drop"))throw new Error("Starter visual leaked into lighting workflow");}

{const visual=renderTestVisual({id:"start_control"},"starting_system");assert.match(visual,/data-circuit-focus="starter-control"/);assert.match(visual,/applicable voltage-based control test/);assert.match(visual,/Never bridge starter terminals/);assert.doesNotMatch(renderTestVisual({id:"start_control"},"light_inop"),/starter-control/);}

{for(const id of ["sensor_supply","sensor_supply_isolate","sensor_signal","sensor_signal_isolate"]){const signal=id.includes("signal"),visual=renderTestVisual({id},"sensor_circuit");assert.match(visual,new RegExp('data-wire="'+(signal?"signal":"supply")+'"[^>]*data-highlight="true"'));assert.match(visual,new RegExp('data-wire="'+(signal?"supply":"signal")+'"[^>]*data-highlight="false"'));assert.match(visual,/data-wire="return"[^>]*data-highlight="true"/);assert.match(visual,new RegExp('data-test-point="a" data-on-wire="'+(signal?"signal":"supply")+'"'));assert.match(visual,/data-test-point="r" data-on-wire="return"/);assert.match(visual,/documented return/);assert.match(visual,/never jumper/);}}


{for(const [wf,id] of [["smart_sensor","smart_supply"],["electronic_actuator","actuator_integrated"]]){const v=renderTestVisual({id},wf);assert.match(v,/data-circuit-focus="integrated-component"/);assert.match(v,/not a protocol or wire count/);assert.match(v,/Do not apply external power/);}assert.doesNotMatch(renderTestVisual({id:"actuator_direct"},"electronic_actuator"),/integrated-component/);assert.doesNotMatch(renderTestVisual({id:"sensor_supply"},"sensor_circuit"),/integrated-component/);}


// Optional training is allowlisted by exact workflow and stage; no case writes.
import {trainingForStep,renderOptionalTraining} from "../js/contextual-training.js";
for(const [workflow,id,href] of [
 ["starting_system","start_drop","./learning.html?lesson=drop"],
 ["voltage_drop","positive","./learning.html?lesson=drop"],
 ["j1939_dropout","voltage","./j1939-trainer.html"],
 ["j1939_network","resistance","./j1939-trainer.html"],
 ["light_inop","load","./chassis-lab.html"],
 ["crank_no_start","fuel","./diesel-engine-arena.html"],
 ["aftertreatment_fault","data","./live-data-lab.html?system=dpf"],
 ["aftertreatment_fault","inspection","./learning.html?system=aftertreatment"],
 ["engine_power_loss","airfuel","./live-data-lab.html?system=boost"],
 ["engine_power_loss","exhaust","./live-data-lab.html?system=dpf"],
 ["crank_no_start","injection_check","./live-data-lab.html?system=fuel"],
 ["crank_no_start","injection_isolate","./live-data-lab.html?system=fuel"],
 ["j1939_network","baseline","./academy-j1939.html"],
 ["sensor_circuit","sensor_supply","./learning.html?lesson=voltage"],
 ["sensor_circuit","sensor_signal","./live-data-lab.html?system=sensor"],
 ["power_loss","main_disconnect","./learning.html?lesson=drop"]
]){
 const step=Object.freeze({id});
 assert.equal(trainingForStep(workflow,step).href,href);
 const markup=renderOptionalTraining(workflow,step);
 assert.ok(markup.includes('href="'+href+'"'));
 assert.match(markup,/target="_blank" rel="noopener noreferrer"/);
 assert.match(markup,/Simulated training only/);
 assert.match(markup,/actual vehicle evidence/);
 assert.match(markup,/^<details class="ik-test-training"><summary>Optional training/);
 assert.equal((markup.match(/<a /g)||[]).length,1);
 assert.doesNotMatch(markup,/<details[^>]*\sopen(?:\s|=|>)/);
}
for(const [wf,id] of [["unknown","drop"],["light_inop","verify"],["starting_system","constructor"],["__proto__","drop"],["fault_guidance_p008a00_0","fault_test"]]){
 assert.equal(trainingForStep(wf,{id}),null);
 assert.equal(renderOptionalTraining(wf,{id}),"");
}


// Shared HTML escaping must preserve falsy values and encode all five HTML
// metacharacters. It is not a URL, script, CSS or arbitrary HTML sanitizer.
{
 const {escapeHtml}=await import("../js/html-escape.js");
 assert.equal(escapeHtml(null),"");assert.equal(escapeHtml(undefined),"");
 assert.equal(escapeHtml(0),"0");assert.equal(escapeHtml(false),"false");
 assert.equal(escapeHtml("<tag> & \"quote\" 'single'"),"&lt;tag&gt; &amp; &quot;quote&quot; &#39;single&#39;");
 assert.equal(escapeHtml("&amp;"),"&amp;amp;");
 assert.equal(escapeHtml("é😀"),"é😀");
 const hostile='<img src=x onerror="alert(1)">';
 const markup=recordedVehicleMarkup({engine:hostile,emissions:hostile,vinLast6:hostile});
 assert.ok(!markup.includes(hostile));
 assert.ok(markup.includes(escapeHtml(hostile)));
 const actions=renderActionList(hostile);
 assert.ok(!actions.includes(hostile));assert.ok(actions.includes(escapeHtml(hostile)));
}

// One fuel visual across existing complaint and exact-code paths; no guessed plumbing.
{
 const {fuelVisualFocus,renderFuelDiagnosticVisual}=await import("../js/guided-test-library.js");
 const {assessIndividualReading}=await import("../js/mack-measurement-profiles.js");
 const {getMackFunctionalFaultGuidance}=await import("../js/mack-functional-fault-guidance.js");
 const vehicle={make:"Mack",engine:"MP8"};
 for(const [wf,id,focus] of [["hard_start","hard_start_fuel","low"],["hard_start","hard_start_injection","injection"],["crank_no_start","fuel","low"],["crank_no_start","fuel_isolation","low"],["crank_no_start","fuel_retest","low"],["crank_no_start","injection_check","injection"],["engine_power_loss","airfuel","overview"]]){
  const visual=renderTestVisual({id},wf);
  assert.ok(visual.includes('data-fuel-focus="'+focus+'"'),id);
  assert.match(visual,/no OEM port or pin location implied/);
  assert.match(visual,/Never loosen pressurized fuel lines/);
 }
 assert.equal(renderFuelDiagnosticVisual({id:"hard_start_fuel"},"unknown"),"");
 assert.equal(renderFuelDiagnosticVisual({id:"hard_start_isolate"},"hard_start"),"");
 assert.equal(renderFuelDiagnosticVisual({id:"p016f_eprv_retest"}),"");
 assert.match(renderTestVisual({id:"p016f_low_side"}),/data-fuel-focus="low"/);
 assert.match(renderTestVisual({id:"p016f_high_side"}),/data-fuel-focus="injection"/);
 assert.match(renderTestVisual({id:"p016f_cbr_filter"}),/data-fuel-focus="inspection"/);
 const step=getMackFunctionalFaultGuidance({code:"P008700"},"Mack").steps.find(s=>s.id==="functional_fuel_compare");
 const label="Actual low-side fuel pressure",source="Synthetic fixture reference",condition="Synthetic documented test";
 const measured=(reading,confirmed=true,labelName=label,unit="psi")=>({mackTestEvidence:{values:{[labelName]:reading},condition,specification:source,individualAssessment:{label:labelName,...assessIndividualReading(reading,unit,15,null,source,condition,confirmed)}}});
 const context={fault:{code:"P008700"},vehicle,measurements:measured("10 psi")};
 const state=fuelVisualFocus(step,"fault_guidance_rail",context);
 assert.equal(state.focus,"low");assert.equal(state.assessment.relation,"below");
 assert.match(renderTestVisual(step,"fault_guidance_rail",context),/data-fuel-assessment="abnormal"/);
 assert.match(renderTestVisual(step,"fault_guidance_rail",context),/no failed component proven/);
 const high={...context,measurements:measured("10 psi",true,"Actual rail pressure")};
 assert.equal(fuelVisualFocus(step,"fault_guidance_rail",high).focus,"injection");
 for(const measurements of [measured("15 psi"),measured("10 psi",false),measured("10 psi",true,"Requested rail pressure"),measured("10 kPa")]){
  const neutral=fuelVisualFocus(step,"fault_guidance_rail",{...context,measurements});
  assert.equal(neutral.focus,"overview");assert.equal(neutral.assessment,null);
 }
 const changed=structuredClone(context);changed.measurements.mackTestEvidence.values[label]="20 psi";
 assert.equal(fuelVisualFocus(step,"fault_guidance_rail",changed).assessment,null);
 const different=structuredClone(context);different.measurements.mackTestEvidence.condition="Changed condition";
 assert.equal(fuelVisualFocus(step,"fault_guidance_rail",different).assessment,null);
 const lowPlan=getMackFunctionalFaultGuidance({code:"P008A00"},"Mack");
 const feedback=lowPlan.steps.find(s=>s.id==="functional_fuel_second");
 assert.match(renderTestVisual(feedback,"fault_guidance_low",{fault:{code:"P008A00"},vehicle}),/data-fuel-focus="feedback"/);
 const zero=fuelVisualFocus(step,"fault_guidance_rail",{...context,measurements:measured("0 psi")});
 assert.equal(zero.assessment.value,0);
}

{
 const {renderRecommendationEvidence}=await import("../js/diagnostic-presentation.js");
 const {renderTestVisual}=await import("../js/guided-test-library.js");
 const recommendation={evidenceTrail:[{stepTitle:"Supply <unsafe>",observation:"Measured & recorded",condition:"Key on",testPoints:"Connector A",actual:"0 V",faultCodes:["P056200"],notes:"<script>fixture</script>"},{stepTitle:"Incomplete reading",actual:"12 V"}]};
 for(const workspace of ["dcc","wiringhound"]){
  const markup=renderRecommendationEvidence(recommendation,workspace);
  for(const label of ["FINDINGS USED IN THIS DECISION","Condition: Key on","Test points: Connector A","Measured: 0 V","Fault codes: P056200","Details recorded; no selected observation","not independently validated measurements","Supply &lt;unsafe&gt;","Measured &amp; recorded"])assert.ok(markup.includes(label),workspace+" missing "+label);
  assert.ok(!markup.includes("<script>"));
  assert.equal(renderRecommendationEvidence({},workspace),"");
 }
 assert.match(renderTestVisual({id:"p016f_eprv_retest"}),/EPRV configuration/);
 assert.match(renderTestVisual({id:"p016f_low_side"}),/data-fuel-focus="low"/);
 assert.match(renderTestVisual({id:"p016f_high_side"}),/data-fuel-focus="injection"/);
}

// Signal visual is an illustrative active/idle comparison, not vehicle data.
{
 const guide=getGuidedTest({id:"network_signal"},"j1939_network");
 assert.match(guide.procedure.join(" "),/simultaneous/i);
 assert.match(guide.procedure.join(" "),/idle can be normal/i);
 assert.match(renderTestVisual({id:"network_signal"},"j1939_network"),/Illustration only/);
 assert.equal(electricalReadingFields("j1939_network",{id:"network_signal"}).find(f=>f.id==="scopeDominant").unit,"V");
}


// Every exact DEF delivery flowchart is a read-only projection of the live choices.
import {renderDefDecisionFlowchart} from "../js/diagnostic-presentation.js";
import {getDefPressureGuidance} from "../js/fault-guidance-routing.js";
for(const [code,controller,normal] of [
 ["P20E892","ACM","hold"],
 ["SPN4374FMI0","SA 61","def_pressure_pump"],
 ["SPN5392FMI31","SA 61","def_pressure_supply"]
]){
 const plan=getDefPressureGuidance({code,controller},"Mack");
 assert.ok(plan,code);
 const test=plan.steps.find(step=>step.id==="def_pressure_test");
 const preflight=renderStepActions(plan.steps.find(step=>step.id==="def_pressure_confirm"));
 for(const check of [/actual DEF level/i,/freezing, contamination/i,/filler-neck screen/i,/debris/i,/pump filter element/i,/inlet-line screen/i,/visible leakage/i])assert.match(preflight,check,code);
 assert.equal((preflight.match(/filler-neck screen/g)||[]).length,1,"do not duplicate recommendations");
 assert.match(renderStepActions(test),/startup \/ pressure build and hold test/);
 assert.match(renderStepActions(test),/dosing quantity test/);

 const chart=renderDefDecisionFlowchart(test);
 assert.match(chart,/Diagnostic flowchart · result → next step/);
 assert.match(chart,new RegExp('Pressure meets OEM criteria · before correction[\\s\\S]*?data-next-step="'+normal+'"'));
 assert.match(chart,/Pressure meets OEM criteria · after supported correction[\s\S]*?data-next-step="def_pressure_verify"/);
 for(const step of plan.steps.filter(s=>s.defDeliveryBranch||["def_pressure_test","def_pressure_isolate","def_pressure_verify"].includes(s.id))){
  const markup=renderDefDecisionFlowchart(step);
  assert.ok(markup,step.id);
  for(const choice of step.choices)assert.ok(markup.includes(choice),step.id+" missing "+choice);
  for(const next of Object.values(step.transitions||{}))assert.ok(markup.includes('data-next-step="'+next+'"'),step.id+" missing "+next);
  assert.match(markup,/data-next-step="hold"/);
  assert.doesNotMatch(markup,/<(?:button|input|a)\b/);
  assert.ok(renderStepActions(step).includes(markup));
 }
}
// P202D00 now uses one short action per stage, not a duplicate overview
// checklist or a misleading full flowchart on the technician's current test.
const leakPlan=getDefPressureGuidance({code:"P202D00",controller:"ACM"},"Mack");
const leakStage=id=>leakPlan.steps.find(s=>s.id==="def_pressure_"+id);
assert.equal(leakPlan.steps[0].id,"def_pressure_fluid");
assert.equal(leakStage("confirm"),undefined);
for(const [id,pattern] of [["fluid",/actual fluid level/i],["tank",/filler-neck screen/i],["filter",/inlet-line screen/i],["leak",/actual leakage/i],["test",/pressure-build test/i],["hold",/pressure-retention test/i],["dosing",/dosing quantity test/i]]){
 assert.match(renderStepActions(leakStage(id)),pattern,id);
 assert.doesNotMatch(renderStepActions(leakStage(id)),/ik-def-decision-flow|<script/i);
 assert.match(renderTestVisual(leakStage(id),"fault_guidance"),/data-illustration="def-delivery"/);
}
assert.doesNotMatch(renderStepActions(leakStage("fluid")),/filler-neck|pump filter/i);
const genericDef=getDefPressureGuidance({code:"P20E800"},"Mack");
assert.equal(renderDefDecisionFlowchart(genericDef.steps.find(s=>s.id==="def_pressure_test")),"");
assert.equal(renderDefDecisionFlowchart({id:"generic",choices:["Generic"]}),"");
const hostileDef=renderDefDecisionFlowchart({id:"def_pressure_leak",defDeliveryBranch:true,choices:["<script>"],transitions:{"<script>":"<img src=x>"}});
assert.match(hostileDef,/&lt;script&gt;/);
assert.match(hostileDef,/data-next-step="hold"/);
assert.doesNotMatch(hostileDef,/<script>|<img/);
console.log("Exact DEF decision flowchart tests passed.");

// Saved plans receive the new visible recommendations without reclassifying or erasing prior evidence.
assert.match(renderStepActions({id:"def_pressure_confirm",instruction:"Earlier confirmation."}),/filler-neck screen/);
assert.match(renderStepActions({id:"def_pressure_test",instruction:"Earlier pressure test."}),/dosing quantity test/);

// Project the existing low-level decision routes, without creating new diagnostic controls.
const levelPlan=(await import("../js/mack-functional-fault-guidance.js")).getMackFunctionalFaultGuidance({code:"P203F00"},"Mack");
for(const stage of levelPlan.steps){
 const markup=renderDefDecisionFlowchart(stage);
 assert.ok(markup);
 for(const choice of stage.choices)assert.ok(markup.includes(choice));
 assert.match(markup,/data-next-step="hold"/);
 assert.doesNotMatch(markup,/<(?:button|input|a)\b/);
}
assert.match(renderDefDecisionFlowchart(levelPlan.steps.at(-1)),/not a component repair/);

// The exact Mack doser circuit uses the existing read-only DEF decision chart.
const doserPlan=(await import("../js/fault-guidance-routing.js")).getCircuitFaultGuidance({code:"P204713"},"Mack");
for(const stage of doserPlan.steps){
 const markup=renderDefDecisionFlowchart(stage);
 assert.ok(markup,stage.id);
 for(const choice of stage.choices)assert.ok(markup.includes(choice),stage.id+" "+choice);
 for(const target of Object.values(stage.transitions))assert.ok(markup.includes('data-next-step="'+target+'"'),stage.id+" "+target);
 assert.doesNotMatch(markup,/<(?:button|input|a)\b/);
}
assert.match(renderTestVisual(doserPlan.steps.find(s=>s.id==="circuit_test")),/DEF dosing valve/);

const doserStep=doserPlan.steps.find(s=>s.id==="circuit_related");
assert.deepEqual(stepBulletins({code:"P204713"},{make:"Mack"},doserStep,doserPlan).map(x=>x.id),["K25735323"]);
assert.deepEqual(stepBulletins({code:"P204713"},{make:"Mack"},doserPlan.steps[0],doserPlan).map(x=>x.id),["GDC17-014","K25735323"]);
assert.deepEqual(stepBulletins({code:"P204713"},{make:"Volvo"},doserStep,doserPlan),[]);
assert.deepEqual(stepBulletins({code:"P204713"},{make:"Mack"},doserStep,{}),[]);

// SCR projects existing transitions into one optional chart, not a second workflow.
import {getMackFunctionalFaultGuidance} from "../js/mack-functional-fault-guidance.js";
{
 const plan=getMackFunctionalFaultGuidance({code:"P20EE00"},"Mack");
 for(const step of plan.steps){
  const chart=renderDefDecisionFlowchart(step);
  assert.match(chart,/SCR diagnostic flowchart/);
  assert.doesNotMatch(chart,/ik-def-decision-flow" open/);
  assert.ok(renderStepActions(step).includes(chart));
 }
 assert.match(renderStepActions(plan.steps.find(s=>s.id==="functional_scrEfficiency_compare")),/screens and filters/);
 assert.match(renderDefDecisionFlowchart(plan.steps.find(s=>s.id==="functional_scrEfficiency_compare")),/functional_scrEfficiency_first/);
 assert.match(renderDefDecisionFlowchart(getMackFunctionalFaultGuidance({code:"P103C00"},"Mack").steps[1]),/SCR diagnostic flowchart/);
}

// One compact, optional, read-only NOx decision chart per stage.
for(const code of ["P22FE00","P229E13","P220F93","P22A600","P22A313","P225E00"]){
 const plan=getMackFunctionalFaultGuidance({code},"Mack");
 for(const step of plan.steps){
  const chart=renderDefDecisionFlowchart(step);
  assert.match(chart,/NOx diagnostic flowchart/);
  assert.doesNotMatch(chart,/ik-def-decision-flow" open/);
  assert.ok(renderStepActions(step).includes(chart));
  assert.doesNotMatch(chart,/<(?:button|input|a)\b/);
  for(const choice of step.choices)assert.ok(chart.includes(choice),choice);
 }
 const compare=plan.steps.find(s=>s.id==="functional_outletNox_compare");
 assert.match(renderDefDecisionFlowchart(compare),/functional_outletNox_isolate/);
 assert.match(renderDefDecisionFlowchart(compare),/functional_outletNox_second/);
 assert.doesNotMatch(renderDefDecisionFlowchart(compare),/functional_outletNox_first/);
}

for(const code of ["P220013","P220513"]){
 const plan=correlationCircuitPlan({code},"Mack");
 for(const step of plan.steps){
  const chart=renderDefDecisionFlowchart(step);
  assert.match(chart,/NOx diagnostic flowchart/);
  assert.doesNotMatch(chart,/ik-def-decision-flow" open/);
  assert.ok(renderStepActions(step).includes(chart));
  assert.doesNotMatch(chart,/valve circuit|dosing operation|<button/);
  for(const choice of step.choices)assert.ok(chart.includes(choice),choice);
 }
}

for(const [code,plan] of [["P103C00",getMackFunctionalFaultGuidance({code:"P103C00"},"Mack")],["P24A400",getMackFunctionalFaultGuidance({code:"P24A400"},"Mack")],["P245213",correlationCircuitPlan({code:"P245213"},"Mack")]]){
 for(const step of plan.steps){
  const chart=renderDefDecisionFlowchart(step);
  assert.match(chart,code==="P103C00"?/SCR diagnostic flowchart/:/DPF diagnostic flowchart/);
  assert.doesNotMatch(chart,/ik-def-decision-flow" open/);
  assert.ok(renderStepActions(step).includes(chart));
  assert.doesNotMatch(chart,/<(?:button|input|a)\b/);
  for(const choice of step.choices)assert.ok(chart.includes(choice),choice);
 }
 if(code==="P103C00")assert.match(renderDefDecisionFlowchart(plan.steps.at(-1)),/normal_recovery/);
}


 // Conceptual electrical distribution visuals are shared by DCC and WiringHound.
 // They must not present universal circuit order, connector IDs, pins or limits.
 {
  const distribution=renderTestVisual({id:"main_distribution"},"power_loss");
  const controller=renderTestVisual({id:"network_feed"},"j1939_network");
  const switched=renderTestVisual({id:"ignition_feed"},"power_loss");
  const protection=renderTestVisual({id:"protection"},"light_inop");
  assert.equal(renderTestVisual({visualType:"power_distribution_path"},"no_crank_no_start"),distribution);
  assert.equal(renderTestVisual({id:"upstream_feed"},"general_electrical"),distribution);
  assert.equal(renderTestVisual({id:"protection"},"general_electrical"),protection);
  for(const [visual,focus] of [[distribution,"distribution-boundary"],[controller,"controller-feed"],[switched,"switched-feed"],[protection,"protection-boundary"]]){
   assert.ok(visual.includes('data-circuit-focus="'+focus+'"'));
   assert.match(visual,/same documented reference/i);
   assert.match(visual,/never .*bypass protection/i);
   assert.doesNotMatch(visual,/\bpin\s*\d+|\b\d+(?:\.\d+)?\s*(?:psi|volts?|ohms?)\b/i);
  }
  assert.match(distribution,/firewall pass-through if fitted/);
  assert.match(distribution,/sequential voltage readings/);
  assert.match(distribution,/not a proven defect/);
  assert.match(controller,/check documented return and wake-up separately/);
  assert.match(controller,/do not prove a shared feed/);
  assert.match(switched,/A input · B output · C downstream/);
  assert.match(switched,/Record command separately/);
  assert.match(protection,/if input is missing, trace its upstream source/);
  assert.equal(renderTestVisual({id:"ignition_feed"},"unknown"),"");
  assert.equal(renderTestVisual({id:"main_distribution"},"unknown"),"");
  for(const [scenario,id] of [["power_loss","main_distribution"],["power_loss","ignition_feed"],["j1939_network","network_feed"]]){
   assert.ok(getGuidedTest({id},scenario).procedure.some(line=>/same documented reference/i.test(line)));
  }
 }

// Original scene validation protects graph geometry and functional test-point identity.
// Diagram styling is independent of the diagnostic solver and evidence capture.
{
 const {conceptualCircuitIds,getConceptualCircuit,validateConceptualCircuit,renderCircuitIllustration}=await import("../js/circuit-illustrator.js");
 assert.equal(conceptualCircuitIds.length,36);
 for(const id of conceptualCircuitIds){
  const model=getConceptualCircuit(id),visual=renderCircuitIllustration(id);
  assert.equal(validateConceptualCircuit(model),true);
  assert.match(visual,/data-provenance="original-conceptual"/);
  assert.match(visual,/CONCEPTUAL · NOT OEM WIRING/);
  assert.match(visual,/not a proven defect/i);
  assert.doesNotMatch(visual,/\bpin\s*\d+|\b\d+(?:\.\d+)?\s*(?:volts?|ohms?|psi)\b/i);
  for(const wire of model.links)assert.ok(visual.includes('data-wire="'+wire.id+'" data-from="'+wire.from+'" data-to="'+wire.to+'"'));
  for(const p of model.points)assert.ok(visual.includes('data-test-point="'+p.id+'" data-on-wire="'+p.on+'"'));
 }
 const invalid=getConceptualCircuit("protection");invalid.links[0].to="not-present.left";
 assert.throws(()=>validateConceptualCircuit(invalid),/Unknown conceptual circuit endpoint/);
 const misplaced=getConceptualCircuit("analog-supply");misplaced.points[0].y+=1;
 assert.throws(()=>validateConceptualCircuit(misplaced),/Test point not on circuit/);
 const notReviewed=getConceptualCircuit("distribution");notReviewed.provenance="vehicle-specific";
 assert.throws(()=>validateConceptualCircuit(notReviewed),/Only original conceptual circuits/);
 assert.equal(renderCircuitIllustration("unknown"),"");
 assert.equal(renderCircuitIllustration("__proto__"),"");
 const resistance=getConceptualCircuit("can-resistance");
 assert.equal(resistance.links.find(w=>w.id==="ohm-positive").to,"high-tap.point");
 assert.equal(resistance.links.find(w=>w.id==="ohm-return").to,"low-tap.point");
 assert.match(renderCircuitIllustration("can-resistance"),/verify absence of voltage/i);
 assert.match(renderCircuitIllustration("can-resistance"),/Do not measure resistance on an energized circuit/i);
 const battery=getConceptualCircuit("battery-voltage");
 assert.equal(battery.links.find(w=>w.id==="positive-probe").to,"bank.positive");
 assert.equal(battery.links.find(w=>w.id==="negative-probe").to,"bank.negative");
 assert.match(renderTestVisual({id:"load"},"light_inop"),/data-symbol="lamp"/);
 assert.doesNotMatch(renderTestVisual({id:"load"},"general_electrical"),/data-symbol="lamp"/);
 assert.match(renderTestVisual({id:"start_battery"},"starting_system"),/data-circuit-id="battery-voltage"/);
 assert.match(renderTestVisual({id:"resistance"},"j1939_network"),/data-circuit-id="can-resistance"/);
 assert.match(renderTestVisual({id:"smart_supply"},"smart_sensor"),/data-circuit-id="smart-sensor"/);
 // A workflow identity alone does not justify a specific drawing.
 for(const [id,wf] of [["sensor_identity","sensor_circuit"],["start_battery","unrelated"],["resistance","unknown"]])assert.equal(renderTestVisual({id},wf),"");
}

{
 const {getConceptualCircuit,getCircuitEvidenceBinding}=await import("../js/circuit-illustrator.js");
 const starter=getConceptualCircuit("starter-drop");
 const dest=id=>starter.links.find(w=>w.id===id).to;
 assert.equal(dest("positive-v"),"p-in.point");
 assert.equal(dest("positive-com"),"p-out.point");
 assert.equal(dest("return-v"),"r-load.point");
 assert.equal(dest("return-com"),"r-source.point");
 const can=getConceptualCircuit("can-voltage");
 assert.equal(can.links.find(w=>w.id==="v-probe").to,"high-tap.point");
 assert.equal(can.links.find(w=>w.id==="com-probe").to,"reference.point");
 for(const [wf,id,circuit] of [
  ["starting_system","start_drop","starter-drop"],["power_loss","grounds","return-drop"],["power_loss","main_disconnect","disconnect-drop"],["light_inop","drop","loaded-drop"],
  ["j1939_network","baseline","can-voltage"],["j1939_network","network_supply","controller-supply"],["j1939_network","segment","isolated-boundary"],["smart_sensor","smart_supply_isolate","smart-sensor"],["electronic_actuator","actuator_external_isolate","actuator-external-boundary"]
 ])assert.ok(renderTestVisual({id},wf).includes('data-circuit-id="'+circuit+'"'));
 for(const [id,wf,step] of [["starter-drop","starting_system","start_drop"],["analog-signal","sensor_circuit","sensor_signal"],["disconnect-drop","power_loss","main_disconnect"],["return-drop","power_loss","grounds"],["battery-voltage","starting_system","start_battery"]]){
  const model=getConceptualCircuit(id);
  for(const targets of Object.values(getCircuitEvidenceBinding(id,wf,step)))for(const target of targets)
   assert.ok(({point:model.points,wire:model.links,component:model.nodes}[target.kind]).some(n=>n.id===target.id));
 }
 assert.equal(getCircuitEvidenceBinding("analog-supply","smart_sensor","smart_supply"),null);
 assert.equal(getCircuitEvidenceBinding("distribution","power_loss","main_distribution"),null);
 assert.equal(getCircuitEvidenceBinding("can-voltage","j1939_network","baseline"),null);
}

// New scenes are scoped to the existing diagnostic stages, not code guesses.
{
 const {getCircuitEvidenceBinding,getConceptualCircuit,renderCircuitIllustration}=await import("../js/circuit-illustrator.js");
 const {getCircuitFaultGuidance,getDefPressureGuidance}=await import("../js/fault-guidance-routing.js");
 const verify=(step,wf,id)=>assert.match(renderTestVisual(step,wf),new RegExp('data-circuit-id="'+id+'"'));
 for(const [code,id] of [["P204713","def-doser-boundary"],["P245213","dpf-pressure-circuit"],["P242A15","egt-sensor-circuit"],["P220013","nox-inlet-external"],["P220513","nox-inlet-external"]]){
  const plan=getCircuitFaultGuidance({code,controller:"ACM"},"Mack");assert.ok(plan);
  for(const step of plan.steps)verify(step,"fault_guidance_"+code,step.id==="circuit_related"?"def-doser-related":id);
 }
 for(const [make,code] of [["Mack","P20E892"],["Volvo","P20E892"]]){
  const plan=getDefPressureGuidance({code,controller:"ACM"},make);assert.ok(plan);
  verify(plan.steps.find(s=>s.id==="def_pressure_pump"),"fault_guidance_"+code,"def-pump-external");
  verify(plan.steps.find(s=>s.id==="def_pressure_feedback"),"fault_guidance_"+code,"def-pressure-feedback");
  assert.match(renderTestVisual(plan.steps.find(s=>s.id==="def_pressure_test")) ,/data-illustration="def-delivery"/);
 }
 verify({id:"p205b_connector"},"fault_guidance_P205B64","def-tank-sensor-external");
 verify({id:"functional_outletNox_compare",visualType:"outlet_nox_sensor"},"fault_guidance","nox-outlet-external");
 verify({id:"actuator_direct"},"electronic_actuator","direct-actuator-test");
 verify({id:"actuator_external_isolate"},"electronic_actuator","actuator-external-boundary");
 const direct=getConceptualCircuit("direct-actuator-test");
 assert.equal(direct.links.find(w=>w.id==="ohm-v").to,"left.point");
 assert.equal(direct.links.find(w=>w.id==="ohm-com").to,"right.point");
 assert.ok(direct.links.filter(w=>w.role.startsWith("probe")).every(w=>!w.to.startsWith("controller.")&&!w.to.startsWith("actuator.")));
 assert.match(renderCircuitIllustration("direct-actuator-test"),/only to a confirmed passive coil/i);
 assert.match(renderCircuitIllustration("direct-actuator-test"),/verify absence of voltage/i);
 assert.doesNotMatch(renderCircuitIllustration("actuator-external-boundary"),/data-symbol="meter"/);
 assert.match(renderCircuitIllustration("dpf-pressure-circuit"),/Only if powered analog is confirmed/i);
 assert.match(renderCircuitIllustration("egt-sensor-circuit"),/actual EGT sensing technology/i);
 assert.match(renderCircuitIllustration("nox-inlet-external"),/do not interchange inlet and outlet sensors/i);
 assert.equal(getConceptualCircuit("def-tank-sensor-external").points.length,0);
 assert.deepEqual(Object.keys(getCircuitEvidenceBinding("direct-actuator-test","electronic_actuator","actuator_direct")),["coil"]);
 assert.doesNotMatch(renderTestVisual({id:"def_pressure_pump"}),/data-circuit-id="def-pump-external"/);
 assert.doesNotMatch(renderTestVisual({id:"actuator_direct"},"unknown"),/data-circuit-id="direct-actuator-test"/);
}

// Interactive tracing uses the original graph and exact reading-field IDs.
{
 const {getConceptualCircuit,getCircuitMeasurementTarget}=await import("../js/circuit-illustrator.js");
 const {circuitTraceOptions}=await import("../js/electrical-measurement-evidence.js");
 const cases=[
  ["protection","light_inop","protection",["input","output"]],
  ["switched","power_loss","ignition_feed",["input","output"]],
  ["analog-supply","sensor_circuit","sensor_supply_isolate",["supply","return"]],
  ["analog-signal","sensor_circuit","sensor_signal",["signal","controller"]],
  ["integrated-actuator","electronic_actuator","actuator_integrated",["supply","return"]],
  ["controller-supply","j1939_network","network_supply",["supply","return"]],
  ["battery-voltage","starting_system","start_battery_isolate",["battery"]],
  ["battery-voltage","power_loss","battery_baseline",["rest","event"]],
  ["starter-command","starting_system","start_control",["control"]],
  ["starter-drop","starting_system","start_drop",["positive","negative"]],
  ["loaded-drop","voltage_drop","positive",["positive"]],
  ["loaded-drop","open_circuit","segment",["segment"]],
  ["loaded-drop","intermittent","isolate",["segment"]],
  ["can-resistance","j1939_network","resistance",["resistance"]],
  ["direct-actuator-test","electronic_actuator","actuator_direct",["coilResistance"]],
  ["event-boundary","intermittent","manipulate",["input","output"]],
  ["event-boundary","power_loss","intermittent_localization",["input","output","segment"]]
 ];
 for(const [scene,wf,step,metrics] of cases){
  const opts=circuitTraceOptions(scene,wf,{id:step});
  assert.deepEqual(opts.map(o=>o.id),metrics);
  const model=getConceptualCircuit(scene);
  assert.match(renderTestVisual({id:step},wf),new RegExp('data-circuit-id="'+scene+'"'));
  for(const option of opts)for(const target of option.targets)
   assert.ok(({point:model.points,wire:model.links,component:model.nodes}[target.kind]).some(n=>n.id===target.id),JSON.stringify(target));
 }
 assert.deepEqual(circuitTraceOptions("can-voltage","j1939_network",{id:"baseline"}),[]);
 assert.deepEqual(circuitTraceOptions("actuator-external-boundary","electronic_actuator",{id:"actuator_external_isolate"}),[]);
 assert.deepEqual(circuitTraceOptions("controller","j1939_network",{id:"network_feed"}),[]);
 assert.equal(getCircuitMeasurementTarget("direct-actuator-test","electronic_actuator","actuator_direct","control"),null);
 assert.equal(getCircuitMeasurementTarget("event-boundary","intermittent","verify","input"),null);
 assert.equal(getCircuitMeasurementTarget("can-resistance","j1939_network","resistance","__proto__"),null);
 assert.match(renderTestVisual({id:"manipulate"},"intermittent"),/Same reference · same event/);
}

// The original circuit model owns the four ECU voltage test variants.
{
 const {getConceptualCircuit,ecuCircuitIllustrationId,getDccVoltageTraceOptions}=await import("../js/circuit-illustrator.js");
 const {getMackFunctionalFaultGuidance}=await import("../js/mack-functional-fault-guidance.js");
 const {dccVoltageTraceOptions,dccVoltageMeasuredEvidence,assessIndividualReading,renderMackMeasurements}=await import("../js/mack-measurement-profiles.js");
 const fault={code:"P056200",controller:"ACM"},vehicle={make:"Mack"};
 const plan=getMackFunctionalFaultGuidance(fault,"Mack");assert.ok(plan);
 const battery="Battery-post voltage (V)",effective="Effective ECU voltage (V)",reported="ECU reported voltage (V)",positive="Loaded positive-side voltage drop (V)",negative="Loaded return-side voltage drop (V)";
 const cases=[["battery","battery-voltage",[battery]],["module","ecu-terminal-voltage",[battery,effective]],["supply_drop","ecu-positive-drop",[positive]],["return_drop","ecu-return-drop",[negative]],["retest","ecu-terminal-voltage",[battery,effective]]];
 const steps=Object.fromEntries(cases.map(([id])=>[id,plan.steps.find(s=>s.id==="functional_ecu_"+id)]));
 for(const [id,scene,labels] of cases){
  const step=steps[id],model=getConceptualCircuit(scene);
  assert.equal(ecuCircuitIllustrationId(step.visualType),scene);
  assert.match(renderTestVisual(step,"fault_guidance_ecu"),new RegExp('data-circuit-id="'+scene+'"'));
  const options=dccVoltageTraceOptions(fault,vehicle,step,scene);
  assert.deepEqual(options.map(o=>o.id),labels);
  assert.deepEqual(dccVoltageTraceOptions({code:"U010087"},vehicle,step,scene),[]);
  assert.deepEqual(dccVoltageTraceOptions(fault,{make:"Volvo"},step,scene),[]);
  assert.deepEqual(dccVoltageTraceOptions(fault,vehicle,step,"distribution"),[]);
  for(const o of options)for(const t of o.targets)assert.ok(({point:model.points,wire:model.links,component:model.nodes}[t.kind]).some(n=>n.id===t.id));
 }
 const module=getConceptualCircuit("ecu-terminal-voltage");
 assert.deepEqual(module.links.map(l=>[l.from,l.to]),[["battery-meter.v","bank.positive"],["battery-meter.com","bank.negative"],["ecu-meter.v","ecu.positive"],["ecu-meter.com","ecu.negative"]]);
 assert.match(renderTestVisual(steps.module,"fault_guidance_ecu"),/reported value is separate scan data/i);
 assert.equal(getConceptualCircuit("ecu-positive-drop").links.find(l=>l.id==="v-probe").to,"a.point");
 assert.equal(getConceptualCircuit("ecu-return-drop").links.find(l=>l.id==="com-probe").to,"b.point");
 assert.deepEqual(getDccVoltageTraceOptions("ecu-terminal-voltage","functional_ecu_verify"),[]);
 const e=(label,raw,unit="v",lower=10,upper=14)=>{const condition="Synthetic point and condition",specification="Synthetic source";return {values:{[label]:raw},condition,specification,individualAssessment:{label,...assessIndividualReading(raw,unit,lower,upper,specification,condition,true)}};};
 const data=e(effective,"2 V"),marked=dccVoltageMeasuredEvidence(fault,vehicle,steps.module,"ecu-terminal-voltage",data);
 assert.deepEqual(marked.targets,[{kind:"component",id:"ecu-meter"},{kind:"wire",id:"ecu-positive"},{kind:"wire",id:"ecu-com"}]);
 assert.equal(marked.reading,2);assert.equal(marked.unit,"V");
 for(const stale of [{...data,values:{[effective]:"2"}},{...data,values:{[effective]:"2 mV"}},{...data,condition:"changed"},{...data,specification:"changed"},{...data,individualAssessment:{...data.individualAssessment,value:4}},{...data,individualAssessment:{...data.individualAssessment,origin:"cached"}},e(effective,"12 V"),e(reported,"2 V"),e(positive,"2 V")])
  assert.deepEqual(dccVoltageMeasuredEvidence(fault,vehicle,steps.module,"ecu-terminal-voltage",stale),{focus:"none",targets:[]});
 assert.equal(dccVoltageMeasuredEvidence({code:"U010087"},vehicle,steps.module,"ecu-terminal-voltage",data),null);
 assert.match(renderMackMeasurements(fault,vehicle,steps.module,{mackTestEvidence:data}),/id="ikLimitConfirmed" checked/);
 assert.doesNotMatch(renderMackMeasurements(fault,vehicle,steps.module,{mackTestEvidence:{...data,values:{[effective]:"3 V"}}}),/id="ikLimitConfirmed" checked/);
 assert.equal(dccVoltageMeasuredEvidence(fault,vehicle,steps.supply_drop,"ecu-positive-drop",e(positive,"800 mV","mv","",200)).unit,"mV");
}

// Case-only valve schematic: paths are functional examples; actual endpoints
// are technician evidence, never public pin assignments or a pass criterion.
{
 const {getConceptualCircuit,validateConceptualCircuit,renderCircuitIllustration}=await import("../js/circuit-illustrator.js");
 const {sanitizeValveTrace,renderValveCircuitTrace,valveCircuitReferenceRows}=await import("../js/electrical-measurement-evidence.js");
 const {handoffMeasurementRows}=await import("../js/diagnostic-handoff.js");
 const model=getConceptualCircuit("def-coolant-valve");
 assert.ok(validateConceptualCircuit(model));
 assert.deepEqual(model.links.map(w=>w.id),["control-upstream","control-downstream","feed-upstream","feed-downstream"]);
 assert.deepEqual(model.points.map(p=>p.id),["a","b","c","d"]);
 const visual=renderCircuitIllustration("def-coolant-valve");
 assert.match(visual,/not OEM wiring/i);
 assert.match(visual,/actual pin assignments/i);
 assert.doesNotMatch(visual,/\bpin\s*\d+|\b(?:A137|Y81|FCUT)\b/);
 assert.equal(sanitizeValveTrace({source:"",segments:{bogus:{actual:"Ignored"}}}),null);
 const trace=sanitizeValveTrace({source:"Synthetic authorized reference",segments:{"control-upstream":{from:"Synthetic A",to:"Synthetic B",condition:"Synthetic isolated setup",actual:"Synthetic actual reading",pass:true},bogus:{actual:"Ignored"}},verified:true});
 assert.deepEqual(Object.keys(trace.segments),["control-upstream"]);
 assert.equal(trace.segments["control-upstream"].pass,undefined);
 assert.equal(trace.verified,undefined);
 const panel=renderValveCircuitTrace(trace);
 assert.match(panel,/Synthetic actual reading/);
 assert.doesNotMatch(renderValveCircuitTrace({source:"<script>"}),/<script>/);
 assert.match(panel,/Case circuit trace/);
 assert.match(valveCircuitReferenceRows(trace)[1][1],/Synthetic A.*Synthetic B.*Synthetic actual reading/);
 assert.deepEqual(handoffMeasurementRows({valveCircuitTrace:trace}),valveCircuitReferenceRows(trace));
}
console.log("DEF VALVE ORIGINAL TRACE / TECHNICIAN CASE EVIDENCE REGRESSIONS PASSED");
