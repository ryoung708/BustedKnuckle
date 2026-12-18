import assert from "node:assert/strict";
import {parseScopeCsv,analyzeScopeCapture,confirmedScopeSummary,scopeCaptureText,renderScopeCapturePanel,applyScopeCapture} from "../js/can-scope-capture.js";
import {canScopeEvidenceAllowed,recommendNextStep} from "../js/wiringhound-decision-engine.js";
import {analyzeDiagnosticCase} from "../js/diagnostic-brain.js";

// Synthetic data: offset timestamps and mixed explicit units. The H−L
// maximum must use same-row pairs, NOT H maximum minus independent L minimum.
const csv="\uFEFFTime, Channel A, Channel B, Math\r\n(µs), (V), (mV), (A)\r\n-2, 2.5, 2500, 1\r\n-1, 3.5, 2400, 2\r\n0, 2.9, 1000, 3\r\n1, 2.5, 2500, 1\r\n";
const parsed=parseScopeCsv(csv);
assert.equal(parsed.timeUnit,"us");assert.equal(parsed.channels.length,2);
const a=analyzeScopeCapture(parsed,1,2);
assert.equal(a.sampleCount,4);
assert.ok(Math.abs(a.duration-3e-6)<1e-14);
assert.deepEqual(a.high,{min:2.5,max:3.5});
assert.deepEqual(a.low,{min:1,max:2.5});
assert.ok(Math.abs(a.differential.max-1.9)<1e-12);
assert.equal(a.differential.min,0);
const swapped=analyzeScopeCapture(parsed,2,1);
assert.ok(Math.abs(swapped.differential.min+1.9)<1e-12);
assert.equal(swapped.differential.max,0);
assert.throws(()=>analyzeScopeCapture(parsed,1,1),/distinct/);
assert.throws(()=>analyzeScopeCapture(parsed,1,3),/distinct/);
assert.throws(()=>confirmedScopeSummary(a,false),/Confirm/);
const saved=confirmedScopeSummary(a,true);
assert.match(scopeCaptureText(saved),/4 paired samples/);
assert.match(scopeCaptureText(saved),/simultaneous H−L 0 to 1.9 V/);
assert.ok(!Object.hasOwn(saved,"preview")&&!Object.hasOwn(saved,"rows"));
assert.equal(scopeCaptureText({...saved,confirmed:false}),"");
assert.equal(scopeCaptureText({...saved,differential:{min:3,max:1}}),"");
assert.equal(scopeCaptureText({...saved,highChannel:saved.lowChannel}),"");
assert.match(renderScopeCapturePanel(saved),/Saved capture summary/);
assert.match(renderScopeCapturePanel(null,saved),/Earlier capture \(reference only\)/);
const hostile={...saved,highChannel:{...saved.highChannel,label:"<img src=x onerror=alert(1)>"}};
assert.ok(renderScopeCapturePanel(hostile).includes("&lt;img"));
assert.ok(!renderScopeCapturePanel(hostile).includes("<img src=x"));
const inline=parseScopeCsv('"Time (ms)","CAN,H (V)","CAN ""L"" (V)"\n0,1e0,2.5\n0.25,3,1.2');
assert.equal(inline.channels[0].label,"CAN,H");assert.equal(inline.channels[1].label,'CAN "L"');
assert.equal(analyzeScopeCapture(inline,1,2).duration,0.00025);
for(const bad of [
 "Time,A,B\n0,1,2\n1,2,1",
 "Time (s),A (V),B (A)\n0,1,2\n1,2,1",
 "Time (s),A (V),B (V)\n0,1,2\n0,2,1",
 "Time (s),A (V),B (V)\n0,1,2\n1,2,1\n0,2,1",
 "Time (s),A (V),B (V)\n0,1,2\n1,2",
 "Time (s),A (V),B (V)\n0,1,2\n\n1,2,1",
 "Time (s),A (V),B (V)\n(ms),(V),(V)\n0,1,2\n1,2,1",
 "Waveform,Capture timestamp,Trigger timestamp\n0,1,2\n1,2,1",
 "Time (s),A (V),B (V)\n0,1,2\nTime,A,B\n0,2,1",
 "Time (s),A (V),B (V)\n0,1,2\n",
])assert.throws(()=>parseScopeCsv(bad),undefined,bad);
const missing=parseScopeCsv("Time (s),A (V),B (V)\n0,1,2\n1,,3");
assert.throws(()=>analyzeScopeCapture(missing,1,2),/Missing, nonnumeric/);
const spikeRows=["Time (ms),A (V),B (V)",...Array.from({length:1800},(_,i)=>i+","+(i===921?10:2.5)+","+(i===915?-3:2.5))].join("\n");
const spike=analyzeScopeCapture(parseScopeCsv(spikeRows),1,2);
assert.equal(spike.high.max,10);assert.equal(spike.low.min,-3);
assert.ok(spike.preview.some(p=>p.h===10)&&spike.preview.some(p=>p.l===-3));
assert.ok(spike.preview.length<spike.sampleCount);
assert.throws(()=>parseScopeCsv("x".repeat(5*1024*1024+1)),/5 MB/);

// The same current diagnostic path is used; an import is not a choice or a pass.
const steps=["baseline","network_supply","network_identity","resistance","network_signal","addon","verify"].map(id=>({id,title:id}));
const entry=(choice,n)=>({choice,updatedAt:"2026-12-18T12:0"+n+":00Z"});
const record={workflowId:"j1939_network",currentStep:4,entries:{
 network_supply:entry("All affected controller supplies and grounds meet OEM criteria",1),
 network_identity:entry("CAN pair, topology and resistance procedure confirmed",2),
 resistance:entry("Resistance meets documented specification for this setup",3),
 network_signal:{choice:"",measurements:{scopeCapture:saved},updatedAt:"2026-12-18T12:04:00Z"}
}};
assert.equal(canScopeEvidenceAllowed(record,"network_signal"),true);
assert.equal(canScopeEvidenceAllowed(record,"verify"),false);
assert.equal(canScopeEvidenceAllowed({...record,workflowId:"general_electrical"},"network_signal"),false);
assert.equal(canScopeEvidenceAllowed({...record,entries:{...record.entries,network_identity:entry("Other documented data-link method confirmed",2)}},"network_signal"),false);
assert.equal(canScopeEvidenceAllowed({...record,entries:{...record.entries,network_supply:entry("All affected controller supplies and grounds meet OEM criteria",5)}},"network_signal"),false);
const hold=recommendNextStep(record,steps);
assert.equal(hold.state,"hold");assert.equal(hold.stepId,"network_signal");
const brain=analyzeDiagnosticCase(record,steps);
assert.equal(brain.evidence.stagesWithMeasurements,1);
assert.match(brain.recommendation.evidenceTrail.at(-1).actual,/4 paired samples/);
record.entries.network_signal.choice="Signal matches documented active-traffic criteria";
assert.equal(canScopeEvidenceAllowed(record,"verify"),true);
assert.equal(recommendNextStep(record,steps).stepId,"addon");
console.log("Measured CAN scope CSV evidence tests passed.");

const prior={...record,status:"completed",verification:"verified",rootCause:"Synthetic defect",repairPerformed:"Synthetic correction",entries:{...record.entries,network_signal:{...record.entries.network_signal,completed:true},verify:{choice:"Repair verified under original conditions",notes:"Old test evidence",measurements:{actual:"Old repeat"},completed:true,updatedAt:"2026-12-18T12:06:00Z"}}};
assert.equal(applyScopeCapture(prior,"network_signal",saved),true);
assert.equal(prior.entries.network_signal.choice,"");
assert.equal(prior.entries.network_signal.priorObservations.at(-1).choice,"Signal matches documented active-traffic criteria");
assert.equal(prior.entries.verify.choice,"");assert.deepEqual(prior.entries.verify.measurements,{});
assert.equal(prior.entries.verify.priorObservations.at(-1).notes,"Old test evidence");
assert.equal(prior.verification,"pending");assert.equal(prior.status,"in-progress");
assert.equal(prior.rootCause,"Synthetic defect");
assert.equal(applyScopeCapture(prior,"resistance",saved),false);
assert.equal(applyScopeCapture(prior,"verify",{...saved,confirmed:false}),false);
