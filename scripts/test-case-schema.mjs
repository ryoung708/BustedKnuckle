import assert from "node:assert/strict";
import { createCaseRecord } from "../js/case-schema.js";
const raw={id:"case-1",createdAt:"2026-11-16T10:00:00Z",vehicle:{year:"2022",make:"Mack",model:"Anthem",engine:"MP8"},complaint:"Intermittent J1939 dropout",workflowId:"j1939_network",status:"completed",verification:"verified",rootCause:"Chafed CAN harness",repairPerformed:"Harness repaired",entries:{baseline:{choice:"Multiple modules offline",evidence:[{name:"photo.jpg"}]}}};
const wh=createCaseRecord(raw,"wiringhound");
assert.equal(wh.caseEnvelope.schema,"ironknuckle.case");
assert.equal(wh.caseEnvelope.sourceApp,"wiringhound");
assert.equal(wh.caseEnvelope.vehicle.engine,"MP8");
assert.equal(wh.caseEnvelope.vehicleContext.identity.make,"Mack");
assert.equal(wh.caseEnvelope.vehicleContext.identity.engineModel,"MP8");
assert.equal(wh.caseEnvelope.vehicleContext.identityStatus,"incomplete");
assert.equal(wh.caseEnvelope.vehicleContext.applicabilityStatus,"unverified");
assert.equal(wh.caseEnvelope.vehicle.engineModel,"MP8");
assert.equal(wh.caseEnvelope.vehicle.vinLast6,"");
assert.equal(wh.caseEnvelope.vehicle.engineModel,"MP8","Legacy engine field remains available as engineModel.");
assert.equal(wh.caseEnvelope.vehicle.engineManufacturer,"","Unknown engine manufacturer must remain blank.");
assert.equal(wh.caseEnvelope.entryCount,1);
assert.equal(wh.caseEnvelope.evidenceCount,1);
assert.equal(wh.caseEnvelope.reviewState,"candidate_for_review");
assert.equal(wh.entries,raw.entries,"Original workspace payload remains intact");

const expanded=createCaseRecord({...raw,vehicle:{
  year:"2024",make:"Freightliner",model:"Cascadia",vin:"TESTVIN",
  engineMake:"Detroit Diesel",engineModel:"DD15",vinLast6:"A1B2C3",
  transmissionMake:"Detroit",transmissionModel:"DT12",emissionsFamily:"EPA 2024"
}},"diagnostic_command_center");
assert.equal(expanded.caseEnvelope.vehicle.engineManufacturer,"Detroit Diesel");
assert.equal(expanded.caseEnvelope.vehicle.engineModel,"DD15");
assert.equal(expanded.caseEnvelope.vehicle.vinLast6,"A1B2C3");
assert.equal("vin" in expanded.caseEnvelope.vehicle,false,"Full VIN must not be retained in the shared envelope.");
assert.equal(expanded.caseEnvelope.vehicle.transmissionManufacturer,"Detroit");
assert.equal(expanded.caseEnvelope.vehicle.transmissionModel,"DT12");
assert.equal(expanded.caseEnvelope.vehicle.emissionsFamily,"EPA 2024");
assert.equal(expanded.caseEnvelope.vehicleContext.identityStatus,"identified");
assert.equal(expanded.caseEnvelope.vehicleContext.identity.engineManufacturer,"Detroit Diesel");
assert.equal(expanded.caseEnvelope.vehicleContext.identity.vinLast6,"A1B2C3");

const dcc=createCaseRecord({...raw,verification:"unconfirmed"},"diagnostic_command_center");
assert.equal(dcc.caseEnvelope.sourceApp,"diagnostic_command_center");
assert.equal(dcc.caseEnvelope.reviewState,"unreviewed");
assert.throws(()=>createCaseRecord({}, "wiringhound"),/id is required/);
console.log("Shared case schema tests passed.");

import {createIntakeHandoff,createDiagnosticHandoff,isValidHandoff,matchesHandoffVehicle,handoffReferenceMarkup} from "../js/diagnostic-handoff.js";
const handoffCase={id:"source-1",workflowId:"starting_system",vehicle:{year:"2020",make:"Mack",model:"Anthem",engine:"MP8",vinLast6:"123456"},complaint:"No start",entries:{start_battery:{choice:"Voltage within limits under load",measurements:{actual:"Recorded loaded result"},notes:"<script>test</script>",faultCodes:[{code:"P016F00",status:"active",controller:"EMS"}],evidence:[{storage_path:"private/path"}]}}};
const transfer=createDiagnosticHandoff(handoffCase,"wiringhound","dcc",1000);
assert.equal(isValidHandoff(transfer,"dcc",1001),true);
assert.equal(isValidHandoff(transfer,"wiringhound",1001),false);
assert.equal(isValidHandoff(transfer,"dcc",601001),false);
assert.equal(matchesHandoffVehicle(transfer,handoffCase),true);
assert.equal(matchesHandoffVehicle(transfer,{vehicle:{...handoffCase.vehicle,vinLast6:"654321"}}),false);
assert.equal(transfer.rows[0].faults[0].status,"active");
assert.equal(transfer.rows[0].attachmentCount,1);
assert.doesNotMatch(JSON.stringify(transfer),/private\/path/);
assert.doesNotMatch(handoffReferenceMarkup(transfer),/<script>/);
assert.match(handoffReferenceMarkup(transfer),/Reference only/);
assert.match(handoffReferenceMarkup(transfer),/No receiving-workflow tests have been marked complete/);
assert.equal(handoffCase.entries.start_battery.choice,"Voltage within limits under load");

const intakeTransfer=createIntakeHandoff(handoffCase.vehicle,"No crank",["P016F00","P016F00","P009B13"],1000);
assert.equal(intakeTransfer.sourceCaseId,"");assert.equal(intakeTransfer.rows[0].faults.length,2);
assert.ok(intakeTransfer.rows[0].faults.every(f=>f.status==="unknown"));
assert.equal(isValidHandoff(intakeTransfer,"wiringhound",1001),true);
assert.equal(isValidHandoff(intakeTransfer,"dcc",1001),false);
assert.equal(isValidHandoff(intakeTransfer,"wiringhound",601001),false);
assert.match(handoffReferenceMarkup(intakeTransfer),/Source: unsaved intake/);

import {createFocusedDiagnosticHandoff} from "../js/diagnostic-handoff.js";
import {focusedWiringTarget} from "../js/focused-electrical-handoff.js";
const focusedCase={...handoffCase,workflowId:"fault_guidance_m",activeFaultId:"m",guidedFaultFlows:{fault_guidance_m:{faultGuidance:true,steps:[{id:"functional_mapHigh_first",title:"Isolate sensor supply or return"}]}},entries:{codes:{faultCodes:[{id:"m",code:"P0108-00",status:"active"}]}, "fault_guidance_m::functional_mapHigh_compare":{choice:"Supply abnormal",measurements:{actual:"M-specific reading"}}, "fault_guidance_other::functional_mapHigh_compare":{choice:"Other fault",measurements:{actual:"Other reading"},faultCodes:[{id:"other",code:"P0117-00"}]}}};
const focus=createFocusedDiagnosticHandoff(focusedCase,{id:"functional_mapHigh_first"},1000);
assert.equal(focus.focus.workflow,"sensor_circuit");
assert.equal(isValidHandoff(focus,"wiringhound",1001),true);
assert.match(JSON.stringify(focus),/M-specific reading/);
assert.doesNotMatch(JSON.stringify(focus),/Other reading/);
assert.match(JSON.stringify(focus),/P0117-00/);
assert.equal(isValidHandoff({...focus,focus:{...focus.focus,workflow:"light_inop"}},"wiringhound",1001),false);
assert.equal(createFocusedDiagnosticHandoff(focusedCase,{id:"functional_mapHigh_compare"},1000),null);
assert.equal(focusedWiringTarget({make:"Volvo"},{code:"P010800"},{id:"functional_mapHigh_first"}),null);
assert.equal(focusedWiringTarget({make:"Mack"},{code:"P220013"},{id:"circuit_test"}).workflow,"smart_sensor","Smart NOx sensor must not route to analog sensor testing");
assert.equal(focusedWiringTarget({make:"Mack"},{code:"P220513"},{id:"circuit_test"}).workflow,"smart_sensor");
assert.equal(focusedWiringTarget({make:"Mack"},{code:"P004600"},{id:"functional_turbo_first"}),null);

assert.equal(focusedWiringTarget({make:"Mack"},{code:"P004607"},{id:"functional_turbo_first"}).workflow,"electronic_actuator");
assert.equal(focusedWiringTarget({make:"Mack"},{code:"P204713"},{id:"circuit_test"}).workflow,"electronic_actuator");
assert.equal(focusedWiringTarget({make:"Volvo"},{code:"P204713"},{id:"circuit_test"}),null);
assert.equal(focusedWiringTarget({make:"Mack"},{code:"P004607"},{id:"functional_turbo_second"}),null);


// Saved evidence cannot silently turn into a different diagnostic workflow.
{
 const {caseRecordIssue,wiringWorkflowId,partitionCaseRecords}=await import("../js/case-history-integrity.js");
 const workflows={j1939_network:[],starting_system:[]};
 const good={id:"valid",product:"IronKnuckle WiringHound",workflowId:"starting_system",entries:{test:{faultCodes:[{code:"SPN639FMI2"}]}}};
 const bad={id:"malformed",workflowId:"starting_system",entries:{test:null}};
 const unsupported={id:"unsupported",workflowId:"future_workflow"};
 const wrongProduct={id:"dcc",product:"IronKnuckle",workflowId:"starting_system"};
 assert.equal(caseRecordIssue(good),"");
 assert.equal(wiringWorkflowId(good,workflows),"starting_system");
 assert.equal(wiringWorkflowId({...good,workflowId:"j1939_dropout"},workflows),"j1939_network");
 for(const item of [null,bad,unsupported,wrongProduct,{id:"x",workflowId:"constructor"},{id:"x",workflowId:"starting_system",entries:{x:{faultCodes:[null]}}}])assert.equal(wiringWorkflowId(item,workflows),null);
 const rows=[good,null,bad,unsupported],original=JSON.stringify(rows);
 const {accepted,held}=partitionCaseRecords(rows,c=>!!wiringWorkflowId(c,workflows));
 assert.deepEqual(accepted,[good]);assert.deepEqual(held,[null,bad,unsupported]);
 assert.equal(JSON.stringify(rows),original);
 assert.equal(caseRecordIssue({...good,entries:{x:{faultCodes:"not an array"}}}),"Malformed fault evidence");
}


// DCC supports legacy string measurements, but must not open corrupt evidence
// or mistake another workspace's case for its own.
{
 const {dccRecordIssue,partitionCaseRecords}=await import("../js/case-history-integrity.js");
 const valid={id:"dcc-valid",workflowId:"crank_no_start",vehicle:{make:"Mack"},entries:{test:{measurements:"12.4 V",faultCodes:[]}}};
 const invalid={...valid,id:"broken",entries:{test:null}};
 const foreign={...valid,product:"IronKnuckle WiringHound"};
 const generated={...valid,workflowId:"fault_guidance_example",guidedFaultFlows:{fault_guidance_example:{steps:[{id:"test",choices:["Recorded"]}]}}};
 assert.equal(dccRecordIssue(valid),"");
 assert.equal(dccRecordIssue(generated),"");
 assert.equal(dccRecordIssue({...generated,guidedFaultFlows:{fault_guidance_example:{steps:[null]}}}),"Malformed saved fault workflow");
 assert.equal(dccRecordIssue(foreign),"Different diagnostic workspace");
 assert.equal(dccRecordIssue({...valid,vehicle:null}),"Incomplete diagnostic record");
 const originals=[valid,invalid,null,foreign],snapshot=JSON.stringify(originals);
 const {accepted,held}=partitionCaseRecords(originals,item=>!dccRecordIssue(item));
 assert.deepEqual(accepted,[valid]);assert.deepEqual(held,[invalid,null,foreign]);
 assert.equal(JSON.stringify(originals),snapshot);
}

{
 const {readCaseRows,loadCaseRecords,persistCaseRecords,caseStorageWarning,relatedCaseRecords,caseRecordIssue}=await import("../js/case-history-integrity.js");
 const good={id:"current",vehicle:{make:"Mack"},entries:{},complaint:"Valid case"};
 const bad={id:"held",entries:{step:{measurements:17}}};
 const old={...good,complaint:"Older copy"};
 let value=JSON.stringify([good,bad]),writes=0;
 const storage={getItem:()=>value,setItem:(key,data)=>{writes++;value=data;}};
 const loaded=loadCaseRecords("fixture",item=>!caseRecordIssue(item),item=>({...item,normalized:true}),storage);
 assert.equal(loaded.unreadable,false);
 assert.deepEqual(loaded.accepted,[{...good,normalized:true}]);
 assert.deepEqual(loaded.held,[bad]);
 assert.equal(persistCaseRecords("fixture",loaded.accepted,loaded.held,false,storage),true);
 assert.deepEqual(JSON.parse(value),[{...good,normalized:true},bad]);
 for(const corrupt of ["{broken","{}",'"not an array"']){
  value=corrupt;
  const state=loadCaseRecords("fixture",()=>true,undefined,storage);
  assert.equal(state.unreadable,true);assert.deepEqual(state.accepted,[]);
  assert.equal(persistCaseRecords("fixture",[],[],state.unreadable,storage),false);
  assert.equal(value,corrupt);
 }
 assert.equal(writes,1);
 const denied={getItem(){throw new Error("denied");},setItem(){throw new Error("denied");}};
 assert.equal(readCaseRows("fixture",denied).unreadable,true);
 assert.equal(persistCaseRecords("fixture",[good],[bad],false,denied),false);
 assert.equal(loadCaseRecords("fixture",()=>{throw Error("invalid");},undefined,{getItem:()=>JSON.stringify([good])}).unreadable,true);
 assert.deepEqual(readCaseRows("fixture",{getItem:()=>null}),{rows:[],unreadable:false});
 assert.match(caseStorageWarning(1,true),/remain in local storage/);
 assert.match(caseStorageWarning(1,true),/not being saved/);
 assert.equal(caseStorageWarning(0,false),"");
 assert.deepEqual(relatedCaseRecords([[old,bad,null],null,[good,{id:"current",entries:7}]]),[good]);
 assert.deepEqual(relatedCaseRecords([[good],[old]]),[old]);
 assert.equal(good.normalized,undefined);
}
{
 const {downloadJson}=await import("../js/diagnostic-presentation.js");
 const previousDocument=globalThis.document,previousTimeout=globalThis.setTimeout;
 const create=URL.createObjectURL,revoke=URL.revokeObjectURL;
 const anchor={click(){this.clicked=true;}},revoked=[];
 let cleanup,blob;
 try{
  globalThis.document={createElement:tag=>{assert.equal(tag,"a");return anchor;}};
  URL.createObjectURL=value=>{blob=value;return "blob:fixture";};
  URL.revokeObjectURL=value=>revoked.push(value);
  globalThis.setTimeout=(fn,delay)=>{assert.equal(delay,1000);cleanup=fn;};
  downloadJson("case.json",'{"id":"fixture"}');
  assert.equal(anchor.download,"case.json");assert.equal(anchor.href,"blob:fixture");assert.equal(anchor.clicked,true);
  assert.equal(blob.type,"application/json");assert.equal(await blob.text(),'{"id":"fixture"}');
  assert.deepEqual(revoked,[]);cleanup();assert.deepEqual(revoked,["blob:fixture"]);
 }finally{
  if(previousDocument===undefined)delete globalThis.document;else globalThis.document=previousDocument;
  globalThis.setTimeout=previousTimeout;URL.createObjectURL=create;URL.revokeObjectURL=revoke;
 }
}


{
 const {createAvailabilityDiagnosticHandoff,availabilityHandoffCodes,availabilityHandoffMarkup}=await import("../js/diagnostic-handoff.js");
 const f=(id,code,controller,status="active",batch="scan1")=>({id,code,controller,status,reportEvidence:{reportBatchId:batch}});
 const vecu=f("vecu_1","U010087","VECU"),acm=f("acm_1","U010000","ACM","confirmed");
 const lcm1=f("lcm_1","U018287","VECU"),lcm2=f("lcm_2","U018287","IC");
 const other=f("other","P040100","EMS"),different=f("other_batch","U010000","ACM","active","scan2");
 const caseWithGroup={id:"availability-source",vehicle:{make:"Mack",year:"2024",vinLast6:"424242"},complaint:"Multiple communication faults",workflowId:"check_engine_light",
  faultEvidenceVersion:1,guidedFaultFlows:{fault_guidance_vecu_1:{faultGuidance:true,steps:[{id:"supply"}]},fault_guidance_other:{faultGuidance:true,steps:[{id:"supply"}]}},
  entries:{complaint:{faultCodes:[vecu,acm,lcm1,lcm2,other,different],notes:"Unscoped observation excluded"},
   "fault_guidance_vecu_1::supply":{choice:"Supply not established",measurements:{actual:"Targeted saved reading"},evidence:[{storage_path:"private/attachment"}],faultCodes:[other]},
   "fault_guidance_other::supply":{notes:"Other fault reading excluded"},
   "superseded::fault_guidance_vecu_1::supply":{notes:"Archived reading excluded"}}};
 const original=JSON.stringify(caseWithGroup);
 const handoff=createAvailabilityDiagnosticHandoff(caseWithGroup,0,1000);
 assert.ok(handoff);
 assert.equal(handoff.availability.target,"EMS");
 assert.equal(handoff.availability.workflow,"j1939_network");
 assert.equal(handoff.availability.scanContext,"same-import");
 assert.deepEqual(availabilityHandoffCodes(handoff),["U010087","U010000"]);
 assert.equal(handoff.rows[0].faults.length,2);
 assert.equal(handoff.rows[1].faults.length,0);
 assert.match(JSON.stringify(handoff),/Targeted saved reading/);
 assert.doesNotMatch(JSON.stringify(handoff),/P040100|U018287|Unscoped observation|Other fault reading|Archived reading|private\/attachment|reportBatchId/);
 assert.equal(JSON.stringify(caseWithGroup),original);
 assert.equal(isValidHandoff(handoff,"wiringhound",1001),true);
 assert.equal(isValidHandoff(handoff,"dcc",1001),false);
 assert.equal(isValidHandoff(handoff,"wiringhound",601001),false);
 assert.equal(matchesHandoffVehicle(handoff,{vehicle:{...caseWithGroup.vehicle,vinLast6:"123456"}}),false);
 assert.match(availabilityHandoffMarkup(handoff,"j1939_network"),/U010087 · VECU/);
 assert.match(availabilityHandoffMarkup(handoff,"j1939_network"),/live scan/);
 assert.equal(availabilityHandoffMarkup(handoff,"light_inop"),"");
 assert.match(handoffReferenceMarkup(handoff),/No receiving-workflow tests have been marked complete/);
 const lcm=createAvailabilityDiagnosticHandoff(caseWithGroup,1,1000);
 assert.equal(lcm.availability.target,"LCM");
 assert.deepEqual(availabilityHandoffCodes(lcm),["U018287"]);
 assert.equal(lcm.rows[0].faults.length,2);
 assert.equal(createAvailabilityDiagnosticHandoff(caseWithGroup,999,1000),null);
 assert.equal(createAvailabilityDiagnosticHandoff({...caseWithGroup,vehicle:{make:"Volvo"}},0,1000),null);
 const invalid=structuredClone(handoff);invalid.rows[0].faults[1].controller="VECU";
 assert.equal(isValidHandoff(invalid,"wiringhound",1001),false);
 assert.equal(isValidHandoff({...handoff,availability:{...handoff.availability,target:"LCM"}},"wiringhound",1001),false);
 assert.equal(isValidHandoff({...handoff,availability:{...handoff.availability,workflow:"light_inop"}},"wiringhound",1001),false);
 assert.equal(isValidHandoff({...handoff,focus:{}},"wiringhound",1001),false);
 const inactive=structuredClone(handoff);inactive.rows[0].faults[0].status="inactive";
 assert.equal(isValidHandoff(inactive,"wiringhound",1001),false);
 const mixed=structuredClone(handoff);mixed.rows[0].faults.push({code:"U018287",controller:"VECU",status:"active"});
 assert.equal(isValidHandoff(mixed,"wiringhound",1001),false);
 const otherBatchOnly={...caseWithGroup,entries:{complaint:{faultCodes:[vecu,different]}}};
 assert.equal(createAvailabilityDiagnosticHandoff(otherBatchOnly,0,1000),null);
 const verified={...caseWithGroup,entries:{complaint:{faultCodes:[vecu,acm]}},guidedFaultOutcomes:{fault_guidance_vecu_1:{verification:"verified"}}};
 assert.equal(createAvailabilityDiagnosticHandoff(verified,0,1000),null);
}

// One-tap resume must ignore terminal and verified cases, even if newer.
{
 const {latestUnfinishedCase}=await import("../js/case-history-integrity.js");
 const first={id:"a",status:"in-progress",updatedAt:"2026-01-01",currentStep:3};
 const latest={id:"b",status:"ready-for-review",updatedAt:"2026-02-01",currentStep:5};
 const records=[first,latest,{id:"closed",status:"confirmed",updatedAt:"2026-03-01"},{id:"verified",status:"in-progress",verification:"verified",updatedAt:"2026-04-01"},{id:"bad",status:"in-progress",updatedAt:"2026-05-01"}];
 assert.equal(latestUnfinishedCase(records,r=>r.id!=="bad"),latest);
 assert.equal(latestUnfinishedCase([records[2],records[3]]),null);
 assert.deepEqual(records.slice(0,2),[first,latest]);
}

{
 const {latestResumableCopy}=await import("../js/case-history-integrity.js");
 const browser={id:"same",status:"in-progress",updatedAt:"2026-12-20",entries:{}};
 const cloud={...browser,cloudId:"cloud",status:"completed",updatedAt:"2026-12-21"};
 const other={id:"recent",status:"in-progress",updatedAt:"2026-12-22",cloudId:"recent-cloud",currentStep:2};
 assert.equal(latestResumableCopy([browser],[cloud]),null);
 assert.equal(latestResumableCopy([browser],[{...cloud,updatedAt:browser.updatedAt}]),null);
 assert.deepEqual(latestResumableCopy([browser],[cloud,other]),{item:other,source:"private vault"});
 const recent={...browser,updatedAt:"2026-12-23"};
 assert.deepEqual(latestResumableCopy([recent],[cloud]),{item:{...recent,cloudId:"cloud"},source:"browser"});
 assert.equal(latestResumableCopy([],[other],x=>x,()=>false),null);
 assert.equal(browser.cloudId,undefined);
}
