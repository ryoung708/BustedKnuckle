import assert from "node:assert/strict";
import {workflows,createSession,recordStep,evaluateSession,exportSession} from "../js/diagnostic-engine.js";

assert.ok(Object.keys(workflows).length>=8);
assert.ok(workflows.engine_power_loss,"DCC low-power/derate path must remain a powertrain workflow");
assert.equal(workflows.power_loss,undefined,"The WiringHound whole-vehicle power-loss ID must not collide with DCC workflows");

const s=createSession({workflowId:"j1939_dropout",make:"Example"});
assert.equal(evaluateSession(s).status,"in-progress");

recordStep(s,0,{choice:"Multiple modules offline",notes:"baseline"});
assert.equal(s.entries.baseline.choice,"Multiple modules offline");

recordStep(s,1,{choice:"Both legs collapse / drop out",measurements:{canH:"0.4V",canL:"0.3V"}});
assert.match(evaluateSession(s).nextActions.join(" "),/add-on network devices/i);
assert.match(exportSession(s),/"schemaVersion": 1/);

// A final verification entry must not complete a case when required stages are skipped.
const incomplete=createSession({workflowId:"j1939_dropout",make:"Example"});
recordStep(incomplete,0,{choice:"Multiple modules offline"});
recordStep(incomplete,1,{choice:"Both legs collapse / drop out"});
const last=workflows.j1939_dropout.steps.length-1;
recordStep(incomplete,last,{choice:"Repair verified under original conditions"});
const incompleteResult=evaluateSession(incomplete);
assert.equal(incompleteResult.status,"in-progress");
assert.equal(incompleteResult.completed,3);
assert.equal(incompleteResult.total,workflows.j1939_dropout.steps.length);

// Complete each required stage in order before recording final verification.
for(let index=2;index<last;index+=1) {
  const step=workflows.j1939_dropout.steps[index];
  recordStep(s,index,{choice:step.choices[0],notes:"Recorded for workflow progression."});
}
recordStep(s,last,{choice:"Repair verified under original conditions"});
const completedResult=evaluateSession(s);
assert.equal(completedResult.status,"ready-for-review");
assert.equal(completedResult.completed,workflows.j1939_dropout.steps.length);

// A completed workflow with an unconfirmed cause must still require more evidence.
const unconfirmed=createSession({workflowId:"j1939_dropout",make:"Example"});
for(let index=0;index<last;index+=1) {
  const step=workflows.j1939_dropout.steps[index];
  recordStep(unconfirmed,index,{choice:step.choices[0]});
}
recordStep(unconfirmed,last,{choice:"Cause remains unconfirmed"});
assert.equal(evaluateSession(unconfirmed).status,"needs-more-evidence");

console.log("Diagnostic engine tests passed.");

for (const choice of ["Repair not verified","Cause unverified","Repair verified incorrectly"]) {
  recordStep(s,last,{choice});
  assert.equal(evaluateSession(s).status,"needs-more-evidence",choice);
}

const edited=createSession({workflowId:"crank_no_start"});
const first=workflows.crank_no_start.steps[0];
edited.entries[first.id]={choice:"",evidence:[{id:"existing-evidence"}],faultCodes:[{code:"P016F00"}],skipped:true};
recordStep(edited,0,{choice:first.choices[0]});
assert.equal(edited.entries[first.id].evidence[0].id,"existing-evidence");
assert.equal(edited.entries[first.id].faultCodes[0].code,"P016F00");
assert.equal(edited.entries[first.id].skipped,false);

import {faultEntryKey,scopeFaultEvidence,prepareFaultEvidence,faultOutcome,archiveFaultPlanEntries} from "../js/fault-evidence-scope.js";
import {analyzeDiagnosticCase} from "../js/diagnostic-brain.js";
const faultPlan={faultGuidance:true,steps:[
{id:"fault_confirm",title:"Confirm",choices:["Active and repeatable"]},
{id:"fault_test",title:"Test",choices:["Abnormal result / discrepancy found"]},
{id:"fault_isolate",title:"Isolate",choices:["Defect confirmed and corrected"]},
{id:"fault_verify",title:"Verify",choices:["Cause and repair verified"],terminal:true}]};
const multi=createSession({workflowId:"fault_guidance_A"});
multi.guidedFaultFlows={fault_guidance_A:faultPlan,fault_guidance_B:faultPlan};
workflows.fault_guidance_A=faultPlan;workflows.fault_guidance_B=faultPlan;
multi.entries.complaint={faultCodes:[{code:"P0299",status:"active"},{code:"P0234",status:"active"}]};
multi.faultEvidenceVersion=1;
recordStep(multi,0,{choice:"Active and repeatable"});
recordStep(multi,1,{choice:"Abnormal result / discrepancy found",measurements:{actual:"A-specific reading"}});
recordStep(multi,2,{choice:"Defect confirmed and corrected"});
multi.guidedFaultOutcomes={fault_guidance_A:{rootCause:"A-specific cause",repairPerformed:"A repair",verification:"verified"}};
assert.equal(faultEntryKey(multi,"fault_test"),"fault_guidance_A::fault_test");
assert.equal(scopeFaultEvidence(multi,faultPlan.steps).entries.fault_test.measurements.actual,"A-specific reading");
multi.workflowId="fault_guidance_B";multi.currentStep=0;
assert.equal(scopeFaultEvidence(multi,faultPlan.steps).entries.fault_test,undefined);
assert.equal(scopeFaultEvidence(multi,faultPlan.steps).entries.fault_isolate,undefined);
assert.equal(analyzeDiagnosticCase(multi,faultPlan.steps).recommendation.stepId,"fault_confirm");
assert.equal(evaluateSession(multi).completed,0);
assert.equal(faultOutcome(multi).verification,undefined);
assert.equal(Object.values(scopeFaultEvidence(multi,faultPlan.steps).entries).flatMap(e=>e.faultCodes||[]).length,2);
recordStep(multi,1,{choice:"Abnormal result / discrepancy found",measurements:{actual:"B-specific reading"}});
assert.equal(multi.entries["fault_guidance_A::fault_test"].measurements.actual,"A-specific reading");
assert.equal(multi.entries["fault_guidance_B::fault_test"].measurements.actual,"B-specific reading");
const old={...multi,faultEvidenceVersion:undefined,currentStep:3,entries:{fault_test:{choice:"Abnormal result / discrepancy found",notes:"Ambiguous old finding"}},verification:"verified",rootCause:"Old cause",repairPerformed:"Old repair"};
assert.equal(prepareFaultEvidence(old),true);
assert.equal(old.currentStep,0);
assert.equal(old.entries.fault_test.notes,"Ambiguous old finding");
assert.equal(scopeFaultEvidence(old,faultPlan.steps).entries.fault_test,undefined);
assert.equal(old.legacyFaultOutcome.rootCause,"Old cause");
assert.equal(old.verification,"pending");
assert.equal(prepareFaultEvidence(old),false);
delete workflows.fault_guidance_A;delete workflows.fault_guidance_B;

const archivedRecord={entries:{"fault_guidance_A::circuit_test":{choice:"Old generic observation",faultCodes:[{code:"P245213"}]},"fault_guidance_B::circuit_test":{choice:"Keep sibling"}},guidedFaultFlows:{fault_guidance_A:faultPlan},workflowId:"fault_guidance_A"};
archiveFaultPlanEntries(archivedRecord,"fault_guidance_A",4);
assert.equal(archivedRecord.entries["fault_guidance_A::circuit_test"],undefined);
assert.equal(archivedRecord.entries["superseded::4::fault_guidance_A::circuit_test"].choice,"Old generic observation");
assert.equal(archivedRecord.entries["fault_guidance_B::circuit_test"].choice,"Keep sibling");
// History is preserved, but the live projection must not expose archived scan codes.
assert.equal(archivedRecord.entries["superseded::4::fault_guidance_A::circuit_test"].faultCodes[0].code,"P245213");
assert.equal(Object.values(scopeFaultEvidence(archivedRecord,[{id:"circuit_test"}]).entries).flatMap(e=>e.faultCodes||[]).length,0);
archivedRecord.entries.scan={faultCodes:[{code:"P029900",status:"active"}]};
assert.deepEqual(Object.values(scopeFaultEvidence(archivedRecord,[{id:"circuit_test"}]).entries).flatMap(e=>e.faultCodes||[]),[{code:"P029900",status:"active"}]);
