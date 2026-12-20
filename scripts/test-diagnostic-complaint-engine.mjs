import assert from "node:assert/strict";
import { classifyDiagnosticComplaint } from "../js/diagnostic-complaint-engine.js";
import { workflows } from "../js/diagnostic-engine.js";

const cases = [
  ["CAN network drops out and several controllers go offline", "wiringhound", ""],
  ["No crank, starter will not engage", "wiringhound", ""],
  ["Large voltage drop across the main disconnect", "wiringhound", ""],
  ["Headlights and marker lights are inoperative", "wiringhound", ""],
  ["DPF regeneration will not complete and DEF warning is on", "dcc", "aftertreatment_fault"],
  ["Transmission is stuck in gear and will not shift", "dcc", "drivetrain_fault"],
  ["Engine cranks but will not start", "dcc", "crank_no_start"],
  ["Low engine power under load with a derate", "dcc", "engine_power_loss"],
  ["Check engine light is on with an active SPN/FMI", "dcc", "check_engine_light"],
  ["Driver reports an unusual engine noise", "dcc", "complaint_triage"],
  ["Truck will not start; cranking behavior is not known", "dcc", "complaint_triage"]
];

for (const [complaint, route, workflowId] of cases) {
  const result = classifyDiagnosticComplaint(complaint);
  assert.equal(result.route, route, complaint);
  if (workflowId) {
    assert.equal(result.workflowId, workflowId, complaint);
    assert.ok(workflows[workflowId], "Workflow exists for " + complaint);
  }
  assert.ok(result.reason.length > 20, "Classifier should explain its recommendation");
}

console.log("Diagnostic complaint routing tests passed.");

assert.equal(classifyDiagnosticComplaint("Starter cranks normally but will not start").workflowId,"crank_no_start");
assert.equal(classifyDiagnosticComplaint("Normal crank but no start; battery tested").workflowId,"crank_no_start");
assert.equal(classifyDiagnosticComplaint("No-crank complaint").route,"wiringhound");

// Hard-start is a distinct engine path; explicit cranking faults stay electrical.
{
 const {analyzeDiagnosticCase}=await import("../js/diagnostic-brain.js");
 const {classifyComplaint}=await import("../js/wiringhound-complaint-engine.js");
 for(const complaint of ["Hard to Start","Hard starting when cold","Long crank after overnight parking","Extended cranking when hot","Takes several attempts to start","Slow to start after sitting"])assert.equal(classifyDiagnosticComplaint(complaint).workflowId,"hard_start",complaint);
 for(const complaint of ["Hard to start, slow crank","Cranks slowly when cold","Turns over slowly","Hard start with no crank"])assert.equal(classifyDiagnosticComplaint(complaint).route,"wiringhound",complaint);
 assert.equal(classifyComplaint("Cranks slowly when cold").id,"starting_system");
 assert.equal(classifyDiagnosticComplaint("Cranks normally but will not start").workflowId,"crank_no_start");
 const plan=workflows.hard_start,steps=plan.steps;
 const entry=(choice,minute,measurements={})=>({choice,updatedAt:"2026-12-11T12:"+String(minute).padStart(2,"0")+":00Z",measurements});
 const decide=entries=>analyzeDiagnosticCase({workflowId:"hard_start",vehicle:{make:"Mack",engine:"MP8"},entries},steps).recommendation;
 assert.equal(decide({}).stepId,"hard_start_scope");
 const scope=entry("Normal crank speed; eventually starts",0);
 assert.equal(decide({hard_start_scope:scope}).stepId,"hard_start_scan");
 assert.equal(decide({hard_start_scope:entry("Slow crank or no starter engagement",0)}).state,"hold");
 assert.match(decide({hard_start_scope:entry("Normal crank; engine never starts",0)}).action,/Cranks but will not start/i);
 const scan=entry("Scan complete; relevant faults reviewed and architecture confirmed",1);
 const crank=entry("Cranking speed, authorization and synchronization meet criteria",2);
 assert.equal(decide({hard_start_scope:scope,hard_start_scan:scan,hard_start_crank:crank}).stepId,"hard_start_fuel");
 const fuel=entry("Low-side supply delayed, low or air / restriction evidence",3);
 assert.equal(decide({hard_start_fuel:fuel}).stepId,"hard_start_isolate");
 const correction=entry("Defect confirmed and corrected",4),pass="Original start conditions reproduced; failed test and start time now meet criteria";
 assert.equal(decide({hard_start_isolate:correction}).state,"hold");
 assert.equal(decide({hard_start_fuel:fuel,hard_start_isolate:correction}).stepId,"hard_start_retest");
 assert.equal(decide({hard_start_fuel:fuel,hard_start_isolate:correction,hard_start_retest:entry(pass,5)}).state,"hold");
 const retest=entry(pass,5,{actual:"First-start repeat meets applicable procedure (fixture)",condition:"Comparable overnight soak (fixture)"});
 assert.equal(decide({hard_start_fuel:fuel,hard_start_isolate:correction,hard_start_retest:retest}).stepId,"hard_start_verify");
 assert.equal(decide({hard_start_verify:entry("Cause and repair verified",6)}).state,"hold");
 assert.equal(decide({hard_start_fuel:fuel,hard_start_isolate:correction,hard_start_retest:retest,hard_start_verify:entry("Cause and repair verified",6)}).state,"review");
 assert.equal(decide({hard_start_fuel:fuel,hard_start_isolate:correction,hard_start_retest:entry("Hard start remains or failed test remains",5)}).stepId,"hard_start_crank");
}

for(const complaint of ["EMS and ACM offline","ECM and TCM not responding","Multiple modules offline"])assert.equal(classifyDiagnosticComplaint(complaint).route,"wiringhound",complaint);

// Preserve normal-crank engine routing when communication is not reported lost.
// Explicit controller availability and actual starter engagement take priority.
for(const [complaint,route,workflow] of [
 ["Normal crank but no start; EMS and ACM offline","wiringhound",""],
 ["Cranks normally but will not start; no communication with ECM","wiringhound",""],
 ["Hard to start; unable to communicate with the ACM","wiringhound",""],
 ["Engine does not crank; EMS and ACM offline","wiringhound",""],
 ["Starter does not engage; no communication with ECM","wiringhound",""],
 ["Normal crank but no start; battery tested","dcc","crank_no_start"],
 ["Hard starting when cold","dcc","hard_start"],
 ["Check engine light is on","dcc","check_engine_light"]
]){const result=classifyDiagnosticComplaint(complaint);assert.equal(result.route,route,complaint);assert.equal(result.workflowId,workflow,complaint);}

// Neutral-lock report: preserve the complaint; missing controller data takes priority.
for(const complaint of ["Unit is stuck in neutral","Locked in neutral; active NOx sensor circuit open","Truck won’t shift out of neutral".replace("’","\x27"),"Cannot engage drive"])assert.equal(classifyDiagnosticComplaint(complaint).workflowId,"drivetrain_fault",complaint);
for(const complaint of ["Stuck in neutral; VECU missing from product data","TCM missing from controller scan"])assert.equal(classifyDiagnosticComplaint(complaint).route,"wiringhound",complaint);
assert.equal(classifyDiagnosticComplaint("VECU is not missing from product data").workflowId,"complaint_triage");

for(const complaint of ["J1587 dropout","J1708 unavailable","J2284 issue","ISO 14229 diagnostic communication","DL2 not responding","DL4 communication fault","CAN network fault","Network communication fault"])assert.equal(classifyDiagnosticComplaint(complaint).route,"wiringhound",complaint);

// An explicitly identified PTT result is not an OBD fault code.
for(const complaint of ["PTT Error 43","Premium Tech Tool error code 43","PTT Error: 43"])assert.equal(classifyDiagnosticComplaint(complaint).workflowId,"aftertreatment_fault",complaint);
for(const complaint of ["P0043","Error 43","PTT Error 430"])assert.notEqual(classifyDiagnosticComplaint(complaint).workflowId,"aftertreatment_fault",complaint);
assert.equal(classifyDiagnosticComplaint("PTT Error 43; EMS offline").route,"wiringhound");
