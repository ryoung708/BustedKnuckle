import assert from "node:assert/strict";
import {findSimilarDiagnosticCases} from "../js/diagnostic-similar-cases.js";
import {workflows} from "../js/diagnostic-engine.js";

const current = {complaint:"Large voltage drop across the main disconnect switch",system:"electrical",vehicle:{make:"Mack",model:"Anthem",engine:"MP8"}};
const candidates = [
  {id:"a",complaint:"Voltage drop across main disconnect under load",workflowId:"voltage_drop",vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},status:"confirmed",rootCause:"High resistance at disconnect",repairPerformed:"Replaced damaged disconnect"},
  {id:"b",complaint:"Transmission stuck in gear and will not shift",workflowId:"drivetrain_fault",vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},status:"confirmed",rootCause:"Shift actuator issue",repairPerformed:"Repaired actuator"},
  {id:"c",complaint:"Large voltage drop across main disconnect",workflowId:"voltage_drop",vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},status:"in-progress",rootCause:"",repairPerformed:""}
];
const codeMatch=findSimilarDiagnosticCases({...current,faultCodes:["SPN 5246 FMI 0"]},[
  {id:"d",complaint:"Unrelated symptom text",workflowId:"voltage_drop",vehicle:{make:"Volvo",model:"VNL",engine:"D13"},entries:{step:{faultCodes:[{code:"SPN 5246 FMI 0"}]}}}
],workflows);
assert.equal(codeMatch.length,1,"Exact fault-code matches should be found even when complaint wording differs.");
assert.match(codeMatch[0].matchReason,/Matching SPN\/code/);

const codeOnly=findSimilarDiagnosticCases({system:"electrical",faultCodes:[{code:"SPN 168",fmi:"0",controller:"VECU"}]},[
  {id:"code-only",workflowId:"j1939_network",entries:{step:{faultCodes:[{code:"168",fmi:"0",controller:"VECU"}]}}}
],workflows);
assert.equal(codeOnly.length,1,"A code-only lookup should find a saved case without complaint text.");
assert.match(codeOnly[0].matchReason,/168.*FMI 0.*vecu/i);
const partialQualifier=findSimilarDiagnosticCases({system:"electrical",faultCodes:[{code:"SPN 168",fmi:"0",controller:"VECU"}]},[
  {id:"partial-qualifier",workflowId:"j1939_network",entries:{step:{faultCodes:[{code:"SPN 168"}]}}}
],workflows);
assert.equal(partialQualifier.length,1,"An SPN-only record may still be a useful partial match.");
assert.match(partialQualifier[0].matchReason,/not recorded on both cases/i,"The result must disclose when FMI/controller context is missing from one case.");

const wrongFmi=findSimilarDiagnosticCases({system:"electrical",faultCodes:[{code:"SPN 168",fmi:"0",controller:"VECU"}]},[
  {id:"wrong-fmi",workflowId:"j1939_network",entries:{step:{faultCodes:[{code:"SPN 168",fmi:"5",controller:"VECU"}]}}}
],workflows);
assert.equal(wrongFmi.length,0,"Different known FMIs must not be treated as an exact match.");

const wrongController=findSimilarDiagnosticCases({system:"electrical",faultCodes:[{code:"SPN 168",fmi:"0",controller:"VECU"}]},[
  {id:"wrong-controller",workflowId:"j1939_network",entries:{step:{faultCodes:[{code:"SPN 168",fmi:"0",controller:"ACM"}]}}}
],workflows);
assert.equal(wrongController.length,0,"Different known reporting controllers must not be treated as an exact match.");

const matches=findSimilarDiagnosticCases(current,candidates,workflows);
assert.equal(matches.length,2);
assert.equal(matches[0].id,"a");
assert.equal(matches[0].verified,true);
assert.equal(matches[1].id,"c");
assert.equal(matches[1].verified,false);
assert.equal(findSimilarDiagnosticCases({...current,complaint:"noise"},candidates,workflows).length,0);
const generationMatches=findSimilarDiagnosticCases({complaint:"Intermittent power loss and network dropout",system:"electrical",vehicle:{year:"2022",make:"Mack",model:"Anthem",engineMake:"Mack",engine:"MP8",transmissionMake:"Mack",transmissionModel:"mDRIVE",emissions:"US17"}},[
  {id:"same-generation",complaint:"Intermittent power loss and network dropout",workflowId:"j1939_network",vehicle:{year:"2022",make:"Mack",model:"Anthem",engineMake:"Mack",engine:"MP8",transmissionMake:"Mack",transmissionModel:"mDRIVE",emissions:"US17"}},
  {id:"other-year",complaint:"Intermittent power loss and network dropout",workflowId:"j1939_network",vehicle:{year:"2018",make:"Mack",model:"Anthem",engineMake:"Mack",engine:"MP8"}},
  {id:"same-badge-other-engine",complaint:"Intermittent power loss and network dropout",workflowId:"j1939_network",vehicle:{year:"2022",make:"Mack",model:"Anthem",engineMake:"Cummins",engine:"X15"}}
],workflows);
assert.equal(generationMatches[0].id,"same-generation");
assert.equal(generationMatches[0].vehicleMatch.sameVehicleGeneration,true);
const crossVehicle=findSimilarDiagnosticCases({system:"electrical",faultCodes:["SPN 168 FMI 0"],vehicle:{year:"2022",make:"Mack",model:"Anthem",engineMake:"Mack",engine:"MP8"}},[
 {id:"cross-platform",workflowId:"j1939_network",vehicle:{year:"2024",make:"Freightliner",model:"Cascadia",engineMake:"Detroit Diesel",engine:"DD15"},entries:{scan:{faultCodes:[{code:"SPN 168 FMI 0"}]}}}
],workflows);
assert.equal(crossVehicle.length,1);
assert.match(crossVehicle[0].matchReason,/Cross-vehicle code match only/i);
console.log("Complaint-intake similar-case tests passed.");

// Corrected codes are historical, not fault matches in complaint intake.
for(const key of ["superseded::fault-identity::old","scan_reference::superseded::old","scan_reference::scan_reference::superseded::old"]){
 const old={faultCodes:[{code:"SPN 168",fmi:"0",controller:"VECU"}]};
 const input={system:"electrical",faultCodes:[{code:"SPN 168",fmi:"0",controller:"VECU"}]};
 const candidate={id:"old",workflowId:"j1939_network",entries:{[key]:old}};
 assert.equal(findSimilarDiagnosticCases(input,[candidate],workflows).length,0);
 assert.equal(findSimilarDiagnosticCases({system:"electrical",entries:{[key]:old}},[{...candidate,entries:{scan:old}}],workflows).length,0);
 assert.equal(findSimilarDiagnosticCases(input,[{...candidate,entries:{...candidate.entries,scan:old}}],workflows).length,1);
 assert.equal(candidate.entries[key],old);
}

// Field observations are distinct from verified private cases and require specific evidence.
{
 const {radarFieldCaseReference}=await import("../js/diagnostic-similar-cases.js");
 const {classifyDiagnosticComplaint}=await import("../js/diagnostic-complaint-engine.js");
 const {classifyComplaint}=await import("../js/wiringhound-complaint-engine.js");
 const {radarNetworkPattern,correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 const vehicle={make:"Mack",model:"Anthem",emissions:"US21"};
 const complaint="When front radar is plugged in it won't go into gear";
 const active=[{fault:{code:"U0010-88",controller:"ECM",status:"active"}},{fault:{code:"U103F87",controller:"VECU",status:"confirmed"}}];
 assert.equal(classifyDiagnosticComplaint(complaint).workflowId,"drivetrain_fault");
 assert.equal(classifyComplaint(complaint).id,"j1939_network");
 const pattern=radarNetworkPattern(active,vehicle);assert.ok(pattern);assert.equal(pattern.status,"current");
 assert.ok(correlateFaults(active,vehicle).some(p=>p.title===pattern.title));
 assert.equal(rankFaults(active,vehicle)[0].priority,0);
 for(const rows of [active.slice(0,1),[...active,active[0]],[active[0],{fault:{...active[1].fault,controller:"ECM"}}],[active[0],{fault:{...active[1].fault,status:"inactive"}}],[active[0],{fault:{...active[1].fault,status:"unknown"}}],[active[0],{...active[1],verified:true}]])assert.equal(radarNetworkPattern(rows,vehicle),null);
 assert.equal(radarNetworkPattern(active,{make:"Volvo"}),null);
 const current={vehicle,complaint,entries:{codes:{faultCodes:active.map(x=>x.fault)}}};
 const field=radarFieldCaseReference(current);assert.equal(field.verified,false);assert.equal(field.fieldReference,true);assert.equal(field.rootCause,"");assert.match(field.repairPerformed,/gear engagement returned/);
 assert.equal(findSimilarDiagnosticCases(current,[])[0].id,field.id);
 assert.ok(radarFieldCaseReference({...current,complaint:"Stuck in neutral"}));
 assert.equal(radarFieldCaseReference({...current,complaint:"ABS warning"}),null);
 assert.equal(radarFieldCaseReference({...current,vehicle:{make:"Volvo"}}),null);
 assert.equal(radarFieldCaseReference({...current,complaint:"Stuck in neutral",entries:{superseded:{}, "superseded::codes":current.entries.codes}}),null);
}


 // Numeric FMI zero is a real qualifier, not an absent field.
 for(const [inputFmi,savedFmi] of [[0,"0"],["0",0],[0,0],[0,5],[5,0]]){
  const input={system:"electrical",faultCodes:[{code:"SPN 168",fmi:inputFmi,controller:"VECU"}]};
  const saved={id:"numeric-fmi",workflowId:"j1939_network",faultCodes:[{code:"SPN 168",fmi:savedFmi,controller:"VECU"}]};
  const matches=findSimilarDiagnosticCases(input,[saved],workflows);
  assert.equal(matches.length,String(inputFmi)===String(savedFmi)?1:0);
  if(matches.length)assert.equal(matches[0].faultMatches[0].fmiConfirmed,true);
 }
