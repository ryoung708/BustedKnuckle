import {valvePinConfig,valveContactConfig,valveBaseIds,valveResumeIndex} from "./def-heater-valve-tests.js";
import {valveInspectionStep} from "./fault-guidance-routing.js";
import {parseFaultIntake,faultKey,collectCaseFaults,correlateFaults} from "./dcc-fault-queue.js";
import {isArchivedFaultEntry,faultFlowKey,isDirectFaultEntry} from "./fault-evidence-scope.js";
// Cross-workspace reference snapshots. A linked return appends reference-only
// findings to the original unchanged DCC checkpoint; no automatic pass,
// attachment copying, URL disclosure, or new database permissions.
import {focusedHandoffContext,scopeFocusedHandoff,focusedWiringTarget} from "./focused-electrical-handoff.js";
import {renderTestVisual} from "./guided-test-library.js";
import {renderValveCircuitTrace,valveCircuitReferenceRows} from "./electrical-measurement-evidence.js";
import {resolveExistingFaultGuidance} from "./fault-procedure-selection.js";
const KEY="ironknuckle.diagnostic-handoff.v1";
const TTL=10*60*1000;
const APPS=["dcc","wiringhound"];
const fields={year:"year",make:"make",model:"model",engineMake:"engineMake",engine:"engine",transmissionMake:"transmissionMake",transmissionModel:"transmissionModel",emissions:"emissions",vin:"vinLast6"};
const clean=(value,max=1000)=>String(value??"").trim().slice(0,max);
const esc=value=>clean(value,5000).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const label=app=>app==="dcc"?"Diagnostic Command Center":"WiringHound";
function identity(v={}){return {year:clean(v.year,20),make:clean(v.make,100),model:clean(v.model,100),engineMake:clean(v.engineMake||v.engineManufacturer,100),engine:clean(v.engine||v.engineModel,100),transmissionMake:clean(v.transmissionMake||v.transmissionManufacturer,100),transmissionModel:clean(v.transmissionModel||v.transmission,100),emissions:clean(v.emissions||v.emissionsFamily,100),vinLast6:clean(v.vinLast6,6)};}
export function handoffMeasurementRows(measurements){
 const source=measurements&&typeof measurements==="object"?measurements:{};
 const structured=source.mackTestEvidence;
 const electrical=source.electricalEvidence;
 const rows=Object.entries(source).filter(([key])=>key!=="mackTestEvidence"&&key!=="electricalEvidence"&&key!=="valveCircuitTrace"&&!(structured&&["actual","manualActual"].includes(key))).slice(0,20).map(([key,value])=>[clean(key,100),clean(typeof value==="object"?JSON.stringify(value):value)]).filter(([,value])=>value);
 if(structured&&typeof structured==="object"){
 if(source.manualActual)rows.push(["Manual observation",clean(source.manualActual)]);
 for(const [key,value] of Object.entries(structured.values||{}).slice(0,20))if(clean(value))rows.push([clean(key,100),clean(value)]);
 if(clean(structured.condition))rows.push(["Condition / point",clean(structured.condition)]);
 if(clean(structured.specification))rows.push(["Specification / reference",clean(structured.specification)]);
 if(structured.resistanceAssessment)rows.push(["Source resistance assessment",clean(JSON.stringify(structured.resistanceAssessment))]);
 if(structured.resistanceReference)rows.push(["Source resistance reference",clean(structured.resistanceReference)]);
 if(structured.comparison)rows.push(["Source comparison",clean(JSON.stringify(structured.comparison))]);
 const assessment=structured.individualAssessment;
 if(assessment?.origin==="technician-entered"&&["within","above","below"].includes(assessment.relation)&&Object.hasOwn(structured.values||{},assessment.label)&&Number.isFinite(assessment.value)&&assessment.source&&assessment.condition){
  const bounds=[assessment.lower==null?"not set":assessment.lower,assessment.upper==null?"not set":assessment.upper];
  rows.push(["Source reading assessment (reference only)",clean(assessment.label+": "+assessment.value+" "+assessment.unit+" · "+assessment.relation+" entered limits ("+bounds.join(" to ")+" "+assessment.unit+")")]);
  rows.push(["Assessment source / condition",clean(assessment.source+" · "+assessment.condition)]);
 }
 if(!Object.keys(structured.values||{}).length&&source.actual&&!source.manualActual)rows.push(["Recorded actual",clean(source.actual)]);
 }
 if(electrical&&typeof electrical==="object"){
 const labels={supply:"Supply",return:"Return",signal:"Signal",controller:"Controller signal",battery:"Battery-post voltage",control:"Control",positive:"Positive-path drop",negative:"Return-path drop",rest:"Rest voltage",event:"Event voltage",segment:"Selected segment drop",input:"Input",output:"Output",high:"CAN H",low:"CAN L",resistance:"Bus resistance",coilResistance:"Isolated coil resistance"};
 for(const [key,value] of Object.entries(electrical.values||{}))if(Object.hasOwn(labels,key)&&typeof value==="number"&&Number.isFinite(value))rows.push([labels[key],value+" "+(["resistance","coilResistance"].includes(key)?"Ω":"V")]);
 const limit=electrical.limit||{};
 if(limit.condition)rows.push(["Electrical test condition / point",clean(limit.condition)]);
 if(limit.source)rows.push(["Electrical specification / reference",clean(limit.source)]);
 if(electrical.assessment&&limit.confirmed===true&&Object.hasOwn(labels,limit.metric))rows.push(["Source electrical assessment",clean(labels[limit.metric]+": "+electrical.assessment.relation+" entered limits ("+String(limit.lower===""||limit.lower==null?"not set":limit.lower)+" to "+String(limit.upper===""||limit.upper==null?"not set":limit.upper)+" "+String(limit.unit||"")+")")]);
 }
 rows.push(...valveCircuitReferenceRows(source.valveCircuitTrace).map(([key,value])=>[clean(key,100),clean(value,2000)]));
 return rows;
}
export function createDiagnosticHandoff(record,source,target,now=Date.now()){
 if(!record?.id||!APPS.includes(source)||!APPS.includes(target)||source===target)throw new TypeError("A saved source case and different destination are required.");
 const rows=Object.entries(record.entries||{}).filter(([key,e])=>!isArchivedFaultEntry(key)&&e&&typeof e==="object").slice(0,80).map(([id,e])=>({stage:clean(id,100),observation:clean(e.choice),measurements:handoffMeasurementRows(e.measurements),notes:clean(e.notes),faults:(Array.isArray(e.faultCodes)?e.faultCodes:[]).slice(0,40).map(f=>({code:clean(f?.code,100),controller:clean(f?.controller,100),status:clean(f?.status,50)})).filter(f=>f.code),attachmentCount:Array.isArray(e.evidence)?e.evidence.length:0}));
 return {version:1,source,target,sourceCaseId:clean(record.id,160),sourceWorkflow:clean(record.workflowId,100),createdAt:now,vehicle:identity(record.vehicle),complaint:clean(record.complaint,2000),rows};
}
export function createFocusedDiagnosticHandoff(record,step,now=Date.now()){
 const context=focusedHandoffContext(record,step);if(!context)return null;
 const snapshot={...createDiagnosticHandoff(scopeFocusedHandoff(record,context),"dcc","wiringhound",now),focus:context};
 return validFocus(snapshot)?snapshot:null;
}
// Use the same exact target groups as the DCC queue; the group is not a
// diagnosis. Forward only the selected scan and uniquely scoped fault tests.
const availabilityWorkflow="j1939_network";
const availabilityLabel="Data link / controller communication";
const availabilityStage="Related reported communication faults";
export function createAvailabilityDiagnosticHandoff(record,pairIndex,now=Date.now()){
 if(!record?.id||!Number.isInteger(pairIndex)||pairIndex<0)return null;
 const direct=collectCaseFaults(record);
 const pair=correlateFaults(direct,record.vehicle)[pairIndex];
 if(!pair?.availabilityTarget||pair.faults.length>40)return null;
 const entries={availability_scan:{faultCodes:pair.faults}};
 const prefixOwners=new Map();
 for(const {fault} of direct){
  if(!fault.id)continue;
  const prefix=faultFlowKey(fault);
  prefixOwners.set(prefix,(prefixOwners.get(prefix)||0)+1);
 }
 // Only current version, uniquely identified, explicitly scoped guided tests
 // are eligible. Complaint-level and other-fault observations stay in DCC.
 if(record.faultEvidenceVersion===1){
  for(const f of pair.faults){
   const prefix=faultFlowKey(f),flow=record.guidedFaultFlows?.[prefix];
   if(!f.id||prefixOwners.get(prefix)!==1||!flow?.faultGuidance)continue;
   for(const step of flow.steps||[]){
    const key=prefix+"::"+step.id,e=record.entries?.[key];
    if(!e||!isDirectFaultEntry(key))continue;
    entries[key]={...e,faultCodes:[]};
   }
  }
 }
 const snapshot=createDiagnosticHandoff({...record,entries},"dcc","wiringhound",now);
 snapshot.rows[0].stage=availabilityStage;
 snapshot.availability={target:pair.availabilityTarget,workflow:availabilityWorkflow,scanContext:pair.faults[0].reportEvidence?"same-import":"manual-current"};
 return validAvailability(snapshot)?snapshot:null;
}
function validAvailability(value){
 if(!value.availability)return true;
 const a=value.availability;
 if(value.source!=="dcc"||value.target!=="wiringhound"||!value.sourceCaseId||value.focus||value.kind||a.workflow!==availabilityWorkflow||!["same-import","manual-current"].includes(a.scanContext)||!Array.isArray(value.rows)||value.rows.length>80)return false;
 const scan=value.rows[0];
 if(scan?.stage!==availabilityStage||!Array.isArray(scan.faults)||scan.faults.length>40||!value.rows.every((r,i)=>r&&Array.isArray(r.faults)&&(i===0||r.faults.length===0)))return false;
 // Revalidate the exact code/reporter/status combinations after serialization.
 // The source snapshot has already isolated a single report batch; raw batch
 // identifiers are deliberately not transferred to the destination.
 const groups=correlateFaults(scan.faults.map(f=>({fault:f})),value.vehicle).filter(g=>g.availabilityTarget);
 return groups.length===1&&groups[0].availabilityTarget===a.target&&groups[0].faults.length===scan.faults.length;
}
export function availabilityHandoffCodes(ref){
 return ref?.availability&&validAvailability(ref)?[...new Set(ref.rows[0].faults.map(f=>f.code))]:[];
}
function availabilityAdvice(ref){
 return "Confirm "+ref.availability.target+" availability and the reporting controllers in a live scan. If offline, check documented module feeds, returns and wake-up before identifying and testing the affected link. Do not assume the same bus or a failed module.";
}
export function availabilityHandoffMarkup(ref,workflowId){
 if(!ref?.availability||!validAvailability(ref)||workflowId!==availabilityWorkflow)return "";
 return '<section class="ik-focused-handoff"><b>Controller availability lead: '+esc(ref.availability.target)+'</b><p class="small">'+esc(ref.rows[0].faults.map(f=>f.code+" · "+f.controller).join(" / "))+'</p><p class="small">'+esc(availabilityAdvice(ref))+'</p></section>';
}
// Complaint-led cross-workspace paths are based on saved, exact observations,
// not the free-text complaint, a code alone or an inferred diagnosis.
const symptomPaths=[
 {sourceWorkflow:"hard_start",stage:"hard_start_scope",observation:"Slow crank or no starter engagement",workflow:"starting_system",label:"Starting system"},
 {sourceWorkflow:"hard_start",stage:"hard_start_crank",observation:"Cranking speed below applicable criteria",workflow:"starting_system",label:"Starting system"},
 {sourceWorkflow:"crank_no_start",stage:"enable",observation:"Engine does not actually crank",workflow:"starting_system",label:"Starting system"},
 {sourceWorkflow:"crank_no_start",stage:"enable",observation:"Cranking speed below applicable specification",workflow:"starting_system",label:"Starting system"},
 {sourceWorkflow:"crank_no_start",stage:"codes",observation:"One or more controllers not communicating",workflow:"j1939_network",label:"Data link / controller communication"}
];
const symptomScanStage="Retained case scan codes";
function symptomPath(sourceWorkflow,stage,observation){
 return symptomPaths.find(p=>p.sourceWorkflow===sourceWorkflow&&p.stage===stage&&p.observation===observation);
}
function symptomLead(record,step){
 if(!record?.id||record.activeFaultId||record.status==="confirmed"||!step?.id)return null;
 let stage=step.id;
 // The existing slow-crank branch advances to speed/sync isolation. The
 // recorded low-speed observation remains the basis, until correction.
 if(record.workflowId==="crank_no_start"&&stage==="sync_isolate"){
  if(["Speed or synchronization cause corrected","Defect corrected; engine starts under original conditions"].includes(record.entries?.sync_isolate?.choice))return null;
  if(record.entries?.enable?.choice!=="Cranking speed below applicable specification")return null;
  stage="enable";
 }
 const entry=record.entries?.[stage];
 return entry&&!entry.skipped?symptomPath(record.workflowId,stage,entry.choice)||null:null;
}
export function symptomHandoffAction(record,step){
 const lead=symptomLead(record,step);
 return lead?'<section class="case-card ik-focused-handoff"><b>Continue the saved investigation</b><p class="small">Transfer this observation and retained scan to the existing '+esc(lead.label)+' workflow. Receiving tests start unrecorded.</p><button type="button" class="btn" data-ik-handoff data-ik-symptom-handoff>Continue in WiringHound · '+esc(lead.label)+'</button></section>':"";
}
export function createSymptomDiagnosticHandoff(record,step,now=Date.now()){
 const lead=symptomLead(record,step);if(!lead)return null;
 // Preserve only the relevant complaint stages plus retained direct scan
 // codes. Other guided tests, superseded findings and files stay in DCC.
 const contextStages=lead.stage==="hard_start_crank"?["hard_start_scope","hard_start_scan"]:lead.stage==="enable"?["codes"]:[];
 const entries={};
 for(const stage of [...contextStages,lead.stage]){
  const entry=record.entries?.[stage];if(entry&&!entry.skipped)entries[stage]={...entry,faultCodes:[]};
 }
 const seen=new Set();
 const codes=collectCaseFaults(record).map(({fault})=>fault).filter(f=>{
  const key=JSON.stringify([faultKey(f.code),String(f.controller||"").trim().toUpperCase(),String(f.status||"")]);
  if(!f.code||seen.has(key))return false;seen.add(key);return true;
 });
 // Respect the existing handoff payload bounds without losing codes just
 // because multiple direct scan entries were consolidated.
 if(codes.length>(80-Object.keys(entries).length)*40)return null;
 for(let offset=0;offset<codes.length;offset+=40)entries[symptomScanStage+(offset?" "+(offset/40+1):"")]={faultCodes:codes.slice(offset,offset+40)};
 const snapshot=createDiagnosticHandoff({...record,entries},"dcc","wiringhound",now);
 snapshot.symptom={stage:lead.stage,observation:lead.observation,workflow:lead.workflow,label:lead.label};
 return validSymptom(snapshot)?snapshot:null;
}
function validSymptom(value){
 if(!Object.hasOwn(value,"symptom"))return true;
 const s=value.symptom;
 if(!s||value.source!=="dcc"||value.target!=="wiringhound"||!value.sourceCaseId||value.focus||value.availability||value.kind||!Array.isArray(value.rows)||value.rows.length>80)return false;
 const expected=symptomPath(value.sourceWorkflow,s.stage,s.observation);
 const evidence=value.rows.filter(row=>row?.stage===s.stage);
 return !!expected&&expected.workflow===s.workflow&&expected.label===s.label&&evidence.length===1&&evidence[0].observation===s.observation;
}
export function symptomHandoffCodes(ref,workflowId){
 if(!ref?.symptom||!validSymptom(ref)||ref.symptom.workflow!==workflowId)return [];
 return [...new Set(ref.rows.filter(row=>row?.stage===symptomScanStage||/^Retained case scan codes [2-9][0-9]*$|^Retained case scan codes 1[0-9]+$/.test(row?.stage||"")).flatMap(row=>(Array.isArray(row.faults)?row.faults:[]).map(f=>f?.code).filter(Boolean)))];
}
export function symptomHandoffMarkup(ref,workflowId){
 if(!ref?.symptom||!validSymptom(ref)||ref.symptom.workflow!==workflowId)return "";
 return '<section class="ik-focused-handoff"><b>Transferred complaint observation</b><p class="small">'+esc(ref.symptom.observation)+'</p><p class="small">Reconfirm the current symptom and applicable test conditions. Prior findings are reference only; no receiving test is complete.</p></section>';
}
function validFocus(value){
 if(!value.focus)return true;
 const f=value.focus;
 if(value.source!=="dcc"||value.target!=="wiringhound"||!value.sourceCaseId||!f.reportedCode||!f.stepId||!Array.isArray(value.rows)||value.availability||value.symptom||value.kind)return false;
 // Re-resolve the exact current procedure. An ID-only placeholder loses the
 // make, code, controller and component metadata that newer guided steps use.
 // The originating scan must still contain the same reported identity; this is
 // a reference consistency check, not proof of a completed receiving test.
 const fault={code:clean(f.reportedCode,100),controller:clean(f.controller,100),status:clean(f.status,50)||"unknown"};
 const sameScan=value.rows.some(row=>Array.isArray(row?.faults)&&row.faults.some(saved=>faultKey(saved?.code)===faultKey(fault.code)&&clean(saved?.controller,100).toUpperCase()===fault.controller.toUpperCase()&&(clean(saved?.status,50)||"unknown").toLowerCase()===fault.status.toLowerCase()));
 if(!sameScan)return false;
 try{
  const {plan}=resolveExistingFaultGuidance(fault,{vehicle:value.vehicle});
  const steps=plan?.steps?.filter(step=>step.id===f.stepId)||[];
  if(steps.length!==1)return false;
  const expected=focusedWiringTarget(value.vehicle,fault,steps[0]);
  return !!expected&&expected.code===f.code&&expected.workflow===f.workflow&&expected.label===f.label&&expected.reason===f.reason;
 }catch{return false;}
}
export function createIntakeHandoff(vehicle,complaint,codes=[],now=Date.now()){
 const seen=new Set();
 const faults=codes.map(value=>typeof value==="string"?{code:value}:value).filter(Boolean).map(f=>({code:clean(f.code,100),controller:clean(f.controller,100),status:clean(f.status,50)||"unknown"})).filter(f=>{const key=JSON.stringify([faultKey(f.code),f.controller.toUpperCase(),f.status]);if(!f.code||seen.has(key))return false;seen.add(key);return true;}).slice(0,40);
 return {version:1,kind:"intake",source:"dcc",target:"wiringhound",sourceCaseId:"",sourceWorkflow:"",createdAt:now,vehicle:identity(vehicle),complaint:clean(complaint,2000),rows:faults.length?[{stage:"Intake scan codes",observation:"",measurements:[],notes:"",faults,attachmentCount:0}]:[]};
}
// Link only a saved DCC checkpoint. Returning evidence must never advance tests
// or replace a newer/changed source case. The link stays in private case data.
function validOrigin(o){
 return !!(o&&typeof o.caseId==="string"&&o.caseId&&typeof o.workflowId==="string"&&o.workflowId&&typeof o.stepId==="string"&&o.stepId&&Number.isInteger(o.stepIndex)&&o.stepIndex>=0&&typeof o.faultId==="string"&&typeof o.revision==="string"&&o.revision);
}
function validReturnLink(value){
 if(!Object.hasOwn(value,"returnTo"))return value.kind!=="return";
 const o=value.returnTo;if(!validOrigin(o))return false;
 if(value.kind==="return")return value.source==="wiringhound"&&value.target==="dcc"&&!value.focus&&!value.availability&&!value.symptom;
 return value.source==="dcc"&&value.target==="wiringhound"&&value.kind!=="intake"&&o.caseId===value.sourceCaseId&&o.workflowId===value.sourceWorkflow&&(!value.focus||value.focus.stepId===o.stepId);
}
export function linkDccCheckpoint(snapshot,record,step){
 if(!snapshot||snapshot.source!=="dcc"||snapshot.target!=="wiringhound"||!step?.id||!record?.updatedAt)return snapshot;
 const returnTo={caseId:record.id,workflowId:record.workflowId,stepId:step.id,stepIndex:record.currentStep,faultId:record.activeFaultId||"",revision:record.updatedAt};
 const linked={...snapshot,returnTo};
 return validReturnLink(linked)?linked:snapshot;
}
export function createWiringReturn(record,now=Date.now()){
 const ref=record?.handoffReference;
 if(!record?.id||!ref?.returnTo||!validReturnLink(ref)||ref.source!=="dcc"||ref.target!=="wiringhound"||!matchesHandoffVehicle(ref,record))return null;
 const value={...createDiagnosticHandoff(record,"wiringhound","dcc",now),kind:"return",returnTo:ref.returnTo,vehicle:ref.vehicle};
 const outcome=[["Reported cause",record.rootCause],["Repair recorded",record.repairPerformed],["Source verification status",record.verification]].filter(([,v])=>clean(v)).map(([k,v])=>[k,clean(v)]);
 if(outcome.length&&value.rows.length<80)value.rows.push({stage:"WiringHound case outcome",observation:"",measurements:outcome,notes:"",faults:[],attachmentCount:0});
 return value;
}
export function matchesDccCheckpoint(value,record,step){
 const o=value?.returnTo;
 return !!(value?.kind==="return"&&validReturnLink(value)&&record&&step&&o.caseId===record.id&&o.workflowId===record.workflowId&&o.stepId===step.id&&o.stepIndex===record.currentStep&&o.faultId===(record.activeFaultId||"")&&o.revision===record.updatedAt&&matchesHandoffVehicle(value,record)&&matchesHandoffVehicle(record,value));
}
export function attachWiringReturn(value,record,step){
 if(!matchesDccCheckpoint(value,record,step))return null;
 const previous=Array.isArray(record.returnedHoundFindings)?record.returnedHoundFindings:[];
 return {...record,returnedHoundFindings:[...previous.filter(r=>r?.sourceCaseId!==value.sourceCaseId),value]};
}
export function returnedHoundMarkup(record){
 const refs=(Array.isArray(record?.returnedHoundFindings)?record.returnedHoundFindings:[]).filter(r=>r?.kind==="return"&&validReturnLink(r)&&r.returnTo.caseId===record.id&&r.returnTo.workflowId===record.workflowId&&r.returnTo.faultId===(record.activeFaultId||"")&&matchesHandoffVehicle(r,record)&&matchesHandoffVehicle(record,r));
 return refs.length?'<section class="ik-focused-handoff"><b>Returned WiringHound findings</b><p class="small">Use the recorded circuit findings to choose the next DCC test. Results are reference only; confirm current fault status and repair verification here.</p>'+refs.map(handoffReferenceMarkup).join("")+'</section>':"";
}
function navigateHandoff(value){
 try{sessionStorage.setItem(KEY,JSON.stringify(value));location.href=(value.target==="dcc"?"./diagnostics.html":"./wiringhound.html")+"?handoff=1";return true;}
 catch{alert("Could not prepare the transfer in this browser. Existing cases are unchanged.");return false;}
}
export function sendIntakeHandoff(faults){
 const vehicle=Object.fromEntries(Object.entries(fields).map(([id,key])=>[key,document.getElementById(id)?.value||""]));
 const complaint=document.getElementById("complaint")?.value||"";
 const parsed=parseFaultIntake(document.getElementById("intakeFaultCodes")?.value||"");
 if(parsed.unrecognized.length){alert("Review unrecognized fault input before transferring.");return false;}
 const codes=Array.isArray(faults)?faults:parsed.codes;
 return navigateHandoff(createIntakeHandoff(vehicle,complaint,codes));
}
export function isValidHandoff(value,target,now=Date.now()){
 return !!(value&&value.version===1&&APPS.includes(value.source)&&APPS.includes(target)&&value.target===target&&value.source!==target&&(value.sourceCaseId||(value.kind==="intake"&&value.source==="dcc"&&target==="wiringhound"))&&Number.isFinite(value.createdAt)&&now>=value.createdAt&&now-value.createdAt<=TTL&&value.vehicle&&Array.isArray(value.rows)&&validFocus(value)&&validAvailability(value)&&validSymptom(value)&&validReturnLink(value));
}
export function matchesHandoffVehicle(handoff,record){
 const a=identity(handoff?.vehicle),b=identity(record?.vehicle);
 return Object.keys(a).every(k=>!a[k]||a[k].toLowerCase()===b[k].toLowerCase());
}
// A validated open-circuit transfer uses the exact existing DCC plan as
// Hound's primary steps and decision vocabulary, not a generic checklist.
export function focusedOpenCircuitHoundPlan(record){
 const ref=record?.handoffReference;
 if(!ref?.focus||ref.focus.workflow!==record.workflowId||!validFocus(ref)||!matchesHandoffVehicle(ref,record))return null;
 const fault={code:ref.focus.reportedCode,controller:ref.focus.controller,status:ref.focus.status};
 const {plan}=resolveExistingFaultGuidance(fault,{vehicle:record.vehicle});
 if(!plan?.steps?.[0]?.openCircuitFocus)return null;
 const valveTitles={circuit_confirm:"Inspect DEF heater valve connector and harness",circuit_inspect:"Inspect DEF heater valve connector and harness",circuit_test:"Compare feed and control conductor continuity",circuit_isolate:"Confirm and correct the localized defect",circuit_retest:"Retest both conductors",circuit_verify:"Verify valve operation and rescan"};
 return {fault,routingVersion:plan.routingVersion,steps:plan.steps.map(step=>({...step,title:step.openCircuitFocus==="P20B113"?valveTitles[step.id]||step.title:step.title,kicker:"FAULT CIRCUIT · "+ref.focus.reportedCode,copy:step.instruction,prompt:step.instruction,condition:"",test:step.title})),initialStep:Math.max(0,plan.steps.findIndex(step=>step.id===ref.focus.stepId))};
}
// Existing generic findings remain attached as reference, never credit for a
// focused test. Completed historic cases retain their original workflow.
export function prepareFocusedOpenCircuitHound(record){
 const plan=focusedOpenCircuitHoundPlan(record);
 if(!plan||(!record.focusedOpenCircuit&&record.status==="completed"))return null;
 const valve=plan.fault.code.replace(/[^a-z0-9]/gi,"").toUpperCase()==="P20B113",version=valve?3:1;
 if(valve&&[1,2].includes(record.focusedOpenCircuit)){
  if(record.status==="completed")return null;
  for(const [id,e] of Object.entries(record.entries||{}))if(id.startsWith("circuit_")&&(record.focusedOpenCircuit===1||!valveBaseIds.includes(id))){
   let archive="superseded::valve_v"+(record.focusedOpenCircuit===1?7:8)+"::"+id;while(Object.hasOwn(record.entries,archive))archive+="_previous";
   record.entries[archive]=e;delete record.entries[id];
  }
  record.currentStep=record.focusedOpenCircuit===2?valveResumeIndex(record.entries||{},plan.steps):0;record.focusedOpenCircuit=version;
 }
 if(!record.focusedOpenCircuit){record.focusedOpenCircuit=version;record.currentStep=valve?0:plan.initialStep;}
 return plan;
}
export function focusedOpenCircuitVisual(step,measurements={}){
 if(!step?.openCircuitFocus)return "";
 if(valveInspectionStep(step))return "";
 if(step.openCircuitFocus==="P20B113"&&step.id==="circuit_isolate")return "";
 if(step.openCircuitFocus!=="P20B113"||valvePinConfig(step)||valveContactConfig(step))return renderTestVisual(step);
 // The relevant schematic is always visible. Only detailed data entry is optional.
 return renderTestVisual(step)+'<details class="ik-focused-circuit-visual"><summary>Record exact pins &amp; readings (optional)</summary>'+renderValveCircuitTrace(measurements.valveCircuitTrace)+'</details>';
}
export function previousGenericCircuitFindings(record,steps){
 if(!record?.focusedOpenCircuit)return "";
 const ids=new Set(steps.map(step=>step.id));
 const rows=Object.entries(record.entries||{}).filter(([id,e])=>!ids.has(id)&&e&&(e.choice||e.notes||handoffMeasurementRows(e.measurements).length||e.faultCodes?.length||e.evidence?.length));
 if(!rows.length)return "";
 return '<details class="ik-case-context"><summary>Earlier general electrical findings (reference only)</summary><p class="small">Preserved from before the fault-specific path. These observations do not pass any focused test.</p>'+rows.map(([id,e])=>'<article class="case-card"><b>'+esc(id.replaceAll("_"," "))+'</b>'+(e.choice?'<p>'+esc(e.choice)+'</p>':"")+handoffMeasurementRows(e.measurements).map(([k,v])=>'<p>'+esc(k)+': '+esc(v)+'</p>').join("")+(e.notes?'<p>'+esc(e.notes)+'</p>':"")+(e.faultCodes?.length?'<p>Recorded faults: '+esc(e.faultCodes.map(f=>f.code).join(", "))+'</p>':"")+(e.evidence?.length?'<p>Files remain in the saved case export.</p>':"")+'</article>').join("")+'</details>';
}
export function handoffCircuitReference(ref){
 if(ref?.source!=="dcc"||ref?.target!=="wiringhound"||!ref.focus||!validFocus(ref))return "";
 if(!((ref.focus.code==="P113713"&&ref.focus.stepId==="functional_load_second")||(ref.focus.code==="P113712"&&ref.focus.stepId==="functional_oilThermostatHigh_second"))||String(ref.vehicle?.year)!=="2016")return "";
 return '<section class="case-card"><b>Oil thermostat reference circuit</b><p class="small">2016 reference configuration only. Verify installed circuit and service information before testing. This is not a VIN-verified schematic.</p>'+renderTestVisual({id:ref.focus.stepId,visualType:"oil_thermostat_reference"})+'</section>';
}
export function handoffReferenceMarkup(ref){
 if(!ref||!APPS.includes(ref.source)||!Array.isArray(ref.rows))return "";
 const rows=ref.rows.filter(row=>row&&typeof row==="object").map(row=>'<article class="case-card"><b>'+esc(row.stage)+'</b>'+(row.observation?'<p>Recorded observation: '+esc(row.observation)+'</p>':"")+(Array.isArray(row.measurements)?row.measurements.filter(pair=>Array.isArray(pair)&&pair.length===2).map(([k,v])=>'<p>'+esc(k)+': '+esc(v)+'</p>').join(""):"")+(row.notes?'<p>Notes: '+esc(row.notes)+'</p>':"")+(Array.isArray(row.faults)?row.faults.filter(f=>f&&typeof f==="object").map(f=>'<p>Previous scan: '+esc(f.code)+' · '+esc(f.controller)+' · '+esc(f.status||"unknown")+'</p>').join(""):"")+(row.attachmentCount?'<p>Files remain in the original case.</p>':"")+'</article>').join("");
 return '<details class="details-card"><summary>Transferred findings — '+esc(label(ref.source))+'</summary><p class="small">Reference only. Reconfirm applicability, current fault status and test conditions. No receiving-workflow tests have been marked complete. '+(ref.sourceCaseId?'Source case: '+esc(ref.sourceCaseId):'Source: unsaved intake.')+'</p>'+(ref.focus?'<p><b>Focused fault:</b> '+esc(ref.focus.reportedCode)+' · '+esc(ref.focus.stepTitle)+' · Suggested path: '+esc(ref.focus.label)+'</p>':"")+(ref.availability&&validAvailability(ref)?'<p><b>Controller availability lead:</b> '+esc(ref.availability.target)+' · '+esc(availabilityLabel)+'. '+esc(availabilityAdvice(ref))+'</p>':"")+(ref.symptom&&validSymptom(ref)?'<p><b>Complaint observation:</b> '+esc(ref.symptom.observation)+' · Suggested path: '+esc(ref.symptom.label)+'</p>':"")+handoffCircuitReference(ref)+rows+'</details>';
}
export function bindHandoffSender(source,getRecord,getStep){
 document.addEventListener("click",event=>{
  const button=event.target.closest?.("[data-ik-handoff]");
  if(!button)return;
  const record=getRecord();if(!record)return;
  const target=source==="dcc"?"wiringhound":"dcc";
  const focused=button.hasAttribute("data-ik-focused-handoff");
  const availability=button.hasAttribute("data-ik-availability-handoff");
  const symptom=button.hasAttribute("data-ik-symptom-handoff");
  let value=button.hasAttribute("data-ik-return-handoff")&&source==="wiringhound"?createWiringReturn(record):symptom&&source==="dcc"&&!focused&&!availability?createSymptomDiagnosticHandoff(record,getStep?.()):!symptom&&availability&&source==="dcc"?createAvailabilityDiagnosticHandoff(record,Number(button.dataset.ikAvailabilityHandoff)):!symptom&&focused&&source==="dcc"?createFocusedDiagnosticHandoff(record,getStep?.()):!focused&&!availability&&!symptom?createDiagnosticHandoff(record,source,target):null;
  if(source==="dcc")value=linkDccCheckpoint(value,record,getStep?.());
  if(!value){if(button.hasAttribute("data-ik-return-handoff"))alert("Cannot link this trace to its original DCC investigation. Saved findings remain in WiringHound.");else if(focused||availability||symptom)alert("This saved fault or finding is no longer eligible for the selected transfer. Review the current fault and observation.");return;}
  if(!confirm((value.kind==="return"?"Return the saved circuit findings to the original DCC investigation?":value.availability?"Carry the saved "+value.availability.target+" communication findings to the data-link investigation?":value.focus?"Carry saved "+value.focus.reportedCode+" findings to the suggested "+value.focus.label+" workflow?":value.symptom?"Carry the saved complaint observation and retained scan to the "+value.symptom.label+" workflow?":"Carry the saved vehicle, complaint and recorded findings to "+label(target)+"?")+" Files remain in the source case. Unsaved edits are not included."))return;
  navigateHandoff(value);
 });
}
export function mountHandoffIntake(target,{onReturn}={}){
 let pending=null,accepted=null;
 if(new URLSearchParams(location.search).get("handoff")==="1"){
  try{const raw=sessionStorage.getItem(KEY);sessionStorage.removeItem(KEY);const value=JSON.parse(raw||"null");if(isValidHandoff(value,target))pending=value;}catch{}
 }
 if(!pending)return ()=>null;
 const complaint=document.getElementById("complaint");if(!complaint)return ()=>null;
 const panel=document.createElement("section");panel.className="case-card";panel.setAttribute("aria-label","Incoming diagnostic handoff");
 const heading=document.createElement("strong");heading.textContent=(pending.kind==="intake"?"Incoming complaint from ":"Incoming findings from ")+label(pending.source);
 const description=document.createElement("p");description.textContent=(pending.availability?"Controller availability lead: "+pending.availability.target+" · Suggested workflow: "+availabilityLabel+". "+availabilityAdvice(pending)+" ":pending.focus?"Focused fault "+pending.focus.reportedCode+" · Suggested workflow: "+pending.focus.label+". "+pending.focus.reason+" ":pending.symptom?"Saved observation: "+pending.symptom.observation+" · Suggested workflow: "+pending.symptom.label+". ":"")+[pending.vehicle.year,pending.vehicle.make,pending.vehicle.model,pending.vehicle.engine,pending.vehicle.vinLast6].filter(Boolean).join(" ")+" · "+pending.rows.length+(pending.kind==="intake"?" intake evidence groups.":" saved stages.")+" Confirm this is the correct truck before accepting.";
 const use=document.createElement("button");use.type="button";use.className="btn";use.textContent=pending.kind==="return"?"Resume original DCC investigation":"Use transferred case details";
 const discard=document.createElement("button");discard.type="button";discard.className="btn";discard.textContent="Discard transfer";
 panel.append(heading,description,use,discard);(complaint.closest(".field")||complaint).before(panel);
 use.onclick=()=>{if(pending.kind==="return"){
  if(!isValidHandoff(pending,target)||!onReturn?.(pending)){description.textContent="Unable to resume the original checkpoint. It may have changed, expired or be unavailable in this browser. Your WiringHound findings remain in the saved source case; nothing was applied.";return;}
  pending=null;panel.remove();return;
 }accepted=pending;for(const [id,key] of Object.entries(fields)){const field=document.getElementById(id);if(field){field.value=accepted.vehicle[key]||"";field.dispatchEvent(new Event("input",{bubbles:true}));field.dispatchEvent(new Event("change",{bubbles:true}));}}complaint.value=accepted.complaint;complaint.dispatchEvent(new Event("input",{bubbles:true}));if(target==="dcc"&&accepted.sourceWorkflow==="starting_system"&&accepted.rows.some(row=>row?.stage==="start_symptom"&&row.observation==="Normal crank but no start")){const picker=document.getElementById("workflow");if(picker){picker.value="crank_no_start";picker.dispatchEvent(new Event("change",{bubbles:true}));}}if(target==="wiringhound"&&(accepted.focus||accepted.availability||accepted.symptom)){const workflow=accepted.focus?.workflow||accepted.availability?.workflow||accepted.symptom?.workflow;const picker=document.getElementById("workflowSelect");if(picker&&Array.from(picker.options).some(o=>o.value===workflow)){picker.value=workflow;picker.dispatchEvent(new Event("change",{bubbles:true}));}}document.dispatchEvent(new Event("ironknuckle:vehicle-prefilled"));description.textContent=accepted.availability?"Details accepted. Data link / controller communication selected; confirm or change the workflow before starting. Recheck the scan; no test is complete.":accepted.focus||accepted.symptom?"Details accepted. Suggested "+(accepted.focus?.label||accepted.symptom.label)+" selected; confirm or change it before starting. Findings are reference only.":"Details accepted. Verify vehicle and choose the destination workflow before starting. Findings will be linked as reference only.";use.disabled=true;};
 discard.onclick=()=>{accepted=null;pending=null;panel.remove();};
 return record=>{if(!accepted)return null;if(!isValidHandoff(accepted,target)){alert("This transfer expired. Start a new handoff; no findings were attached.");accepted=null;panel.remove();return null;}if(!matchesHandoffVehicle(accepted,record)){alert("Vehicle details changed; transferred findings were not attached. Start a new handoff if this is the same truck.");accepted=null;panel.remove();return null;}const value=accepted;accepted=null;panel.remove();return value;};
}
