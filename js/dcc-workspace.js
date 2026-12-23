import {mountApprovedSpecLimits} from "./electrical-measurement-evidence.js";
import {dccRecordIssue,loadCaseRecords,persistCaseRecords,readCaseRows,caseStorageWarning,relatedCaseRecords} from "./case-history-integrity.js";

import {escapeHtml as safe} from "./html-escape.js";
import {workflows,createSession,recordStep,evaluateSession,exportSession} from "./diagnostic-engine.js";
import {classifyDiagnosticComplaint} from "./diagnostic-complaint-engine.js";
import {unexpectedShutdownWorkflow} from "./diagnostic-unexpected-shutdown.js";
workflows.unexpected_shutdown=unexpectedShutdownWorkflow;
import {findSimilarDiagnosticCases} from "./diagnostic-similar-cases.js";
import {analyzeDiagnosticCase} from "./diagnostic-brain.js";
import {interpretFaultCode,searchFaultSuggestions} from "./fault-interpreter.js";
import {faultKey,parseFaultIntake,rankFaults,collectCaseFaults,correlateFaults,correlateReportEvents,sharedInspectionReference,sharedPowerReferences,aftertreatmentReferences,fuelSupplyReferences,correctCaseFaultIdentity} from "./dcc-fault-queue.js";
import {renderStepBulletins,stepBulletins} from "./dcc-step-bulletins.js";
import {searchPublicBulletins,libraryLeadHref,publicBulletinUrl,mountReviewedBulletins,mountBulletinSearch,diagnosticStepReference,matchCatalogBulletins,catalogSymptomCandidates} from "./shared-bulletin-research.js";
import {faultEntryKey,faultOutcome,isFaultInvestigation,prepareFaultEvidence,archiveFaultPlanEntries,isDirectFaultEntry,faultFlowKey} from "./fault-evidence-scope.js";
import {resolveExistingFaultGuidance,procedureSourceEvidence} from "./fault-procedure-selection.js";
import {classifyFaultGuidanceSystem,ahiMake} from "./fault-guidance-routing.js";
import {extractFaultReport,parseFaultReportText,findFaultDuplicates,findLegacyReportRepairs,sanitizeFaultDescription} from "./fault-report-importer.js";
import {saveFaultSubmission,exportFaultSubmissions,getFaultSubmissionCount} from "./fault-submissions.js";
import {bindVehicleIdentity} from "./vehicle-identity-ui.js";
import {mountDccIntake} from "./dcc-intake-navigation.js";
import {mountVehicleArchitecturePanel} from "./vehicle-architecture-panel.js";
import {bindHandoffSender,mountHandoffIntake,handoffReferenceMarkup,sendIntakeHandoff,symptomHandoffAction} from "./diagnostic-handoff.js";
import {focusedHandoffMarkup} from "./focused-electrical-handoff.js";
import {applyVehiclePrefill,rememberVehiclePrefill,bindVehiclePrefillControls} from "./vehicle-intake-prefill.js";
import {fuelIsolationChoices} from "./fuel-isolation-guidance.js";
import {renderTestVisual,renderFuelDiagnosticVisual} from "./guided-test-library.js";
import {renderOptionalTraining} from "./contextual-training.js";
import {renderStepActions,renderEgtMeasurementPanel,bindEgtMeasurementPanel,readEgtMeasurements,downloadJson as download,renderRecommendationEvidence} from "./diagnostic-presentation.js";
import {mackMeasurementFields,renderMackMeasurements,readMackMeasurements,bindMackMeasurements} from "./mack-measurement-profiles.js";
import {recordedVehicleMarkup} from "./recorded-vehicle-markup.js";
import {MACK_UQLS_YELLOW_CODES} from "./oem-fault-guidance.js";
const $=id=>document.getElementById(id), STORE="ironknuckle.sessions.v1";
let heldSessions=[],localStoreUnreadable=false;
let sessions=load(),active=null,stepIndex=0;
bindVehicleIdentity();
mountVehicleArchitecturePanel("vehicleArchitecturePanel");
applyVehiclePrefill();
bindVehiclePrefillControls();
const takeDiagnosticHandoff=mountHandoffIntake("dcc");
const resetDccIntake=mountDccIntake();
bindHandoffSender("dcc",()=>active,()=>workflows[active?.workflowId]?.steps?.[stepIndex]);
function normalizeDccSession(row){if(!row||row.product==="IronKnuckle WiringHound")return row;let next=row;if(next.workflowId==="power_loss")next={...next,workflowId:"engine_power_loss"};if(next.workflowId==="crank_no_start"&&Number(next.workflowVersion||0)<2){const currentStep=Number(next.currentStep)||0;next={...next,currentStep:currentStep>=3?currentStep+2:currentStep,workflowVersion:2}}return next}
function load(){const result=loadCaseRecords(STORE,item=>!dccRecordIssue(item)&&!!savedDccFlow(normalizeDccSession(item)),normalizeDccSession);heldSessions=result.held;localStoreUnreadable=result.unreadable;return result.accepted}
function relatedDiagnosticCases(){const saved=readCaseRows("ironknuckle.wiringhound.cases.v2").rows,cloud=window.IronKnuckleCloud?.getCases?.()||[];return relatedCaseRecords([sessions,saved,cloud],normalizeDccSession)}
function persist(){localStoreUnreadable=!persistCaseRecords(STORE,sessions,heldSessions,localStoreUnreadable);renderHistory()}

const intakeStatuses=new Map();
const intakeControllers=new Map();
$("dccComplaintChoices").addEventListener("click",event=>{const b=event.target.closest("[data-dcc-complaint]");if(!b)return;const field=$("complaint");if(field.value.trim()&&field.value!==b.dataset.dccComplaint&&!confirm("Replace the existing complaint with this selection?"))return;field.value=b.dataset.dccComplaint;field.dispatchEvent(new Event("input",{bubbles:true}));});
$("complaint").addEventListener("input",()=>{$("dccComplaintChoices").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.dccComplaint===$("complaint").value)));});
let intakeReportCandidates=[];
let intakeReportBatchId="";
const intakeReportEvidence=new Map();
const intakeRowKey=f=>JSON.stringify([faultKey(f.code),String(f.controller||"").trim().toUpperCase()]);
const planRowKey=row=>row.intakeKey;
function updateIntakeReportSelection(){
 const selected=$("intakeReportReview").querySelectorAll("[data-intake-report-index]:checked").length;
 const notice=$("intakeCarryNotice");
 notice.textContent=intakeReportCandidates.length?selected+" of "+intakeReportCandidates.length+" report faults selected. Start diagnostics carries these into the case automatically.":"";
 notice.hidden=!notice.textContent;
 const summary=$("intakeReportSelection");if(summary)summary.textContent=selected+" of "+intakeReportCandidates.length+" selected";
}
function reportReviewBlock(message){
 $("intakeReportStatus").textContent=message;
 const notice=$("intakeCarryNotice");notice.textContent=message;notice.hidden=false;
 $("intakeReportReview").closest("details").open=true;
 $("intakeReportStatus").scrollIntoView({block:"center",behavior:"instant"});
 return false;
}
$("readIntakeReport").addEventListener("click",async()=>{
 const file=$("intakeReportFile").files[0],button=$("readIntakeReport"),status=$("intakeReportStatus"),review=$("intakeReportReview");
 if(!file){status.textContent="Choose a report first.";return;}
 if(file.size>25*1024*1024){status.textContent="Choose a report under 25 MB.";return;}
 button.disabled=true;review.replaceChildren();intakeReportCandidates=[];updateIntakeReportSelection();
 try{
 const result=await extractFaultReport(file,{onProgress:message=>status.textContent=message});
 intakeReportBatchId=globalThis.crypto?.randomUUID?.()||String(Date.now())+"-"+Math.random();
 intakeReportCandidates=parseFaultReportText(result.text).filter(row=>{const parsed=parseFaultIntake(row.code);return parsed.codes.length===1&&!parsed.unrecognized.length;});
 intakeReportCandidates=rankFaults(intakeReportCandidates.map(row=>({fault:{...row,status:"unknown",reportEvidence:{...row,reportBatchId:intakeReportBatchId}},row})),intakeVehicleContext()).map(({row,reason})=>({...row,reason}));
 status.textContent=intakeReportCandidates.length+" candidates · check the codes to retain. Start diagnostics automatically adds the checked codes. Report status is not current scan status.";
 review.innerHTML=(intakeReportCandidates.length?'<div class="ik-report-review-actions"><b id="intakeReportSelection" aria-live="polite"></b><button type="button" class="btn" id="applyIntakeReport">Add reviewed faults &amp; show plan</button></div>':"")+intakeReportCandidates.map((row,i)=>{const e=row;return '<fieldset class="ik-intake-group ik-report-candidate" data-report-row="'+i+'"><legend><label><input type="checkbox" data-intake-report-index="'+i+'" checked> '+safe(row.code)+'</label></legend><p class="small">'+safe(row.description||"Definition needs review")+'</p><small>'+safe(row.controller||"Controller unknown")+' · report '+safe(row.reportedSection||row.status)+' · '+safe(row.reason)+'</small><details class="ik-report-metadata"><summary>Report details / edit</summary><div class="ik-report-fields">'+[["controller","Reporting controller"],["occurrenceCount","Occurrence count"],["firstOccurrence","First occurrence (report time)"],["lastOccurrence","Last occurrence (report time)"]].map(([key,label])=>'<div class="field"><label>'+label+'<input data-report-field="'+key+'" value="'+safe(e[key])+'"></label></div>').join("")+'<label>Reported status<select data-report-field="status">'+["unknown","active","inactive","intermittent","confirmed"].map(v=>'<option '+(v===e.status?"selected":"")+'>'+v+'</option>').join("")+'</select></label></div></details></fieldset>';}).join("");
 updateIntakeReportSelection();
 }catch(error){status.textContent="Unable to read report: "+String(error.message||error);}
 finally{button.disabled=false;$("intakeReportFile").value="";}
});
$("intakeReportReview").addEventListener("change",event=>{
 if(event.target.matches("[data-intake-report-index]"))updateIntakeReportSelection();
});
function applyReviewedIntakeReport({scroll=false,allowEmpty=false}={}){
 if($("readIntakeReport").disabled)return reportReviewBlock("Wait for the report to finish reading before starting diagnostics.");
 if($("intakeReportFile").files.length)return reportReviewBlock("Read the selected report before starting diagnostics, or remove the file.");
 if(!intakeReportCandidates.length)return true;
 const review=$("intakeReportReview");
 const rows=[...review.querySelectorAll("[data-intake-report-index]:checked")].map(el=>({
  row:intakeReportCandidates[Number(el.dataset.intakeReportIndex)],
  fields:Object.fromEntries([...el.closest("fieldset").querySelectorAll("[data-report-field]")].map(f=>[f.dataset.reportField,f.value.trim()]))
 })).filter(({row})=>row);
 if(!rows.length&&!allowEmpty)return reportReviewBlock("Select the codes you want to retain.");
 // Validate the complete reviewed selection before modifying any intake records.
 for(const {fields} of rows){
  if(fields.occurrenceCount&&!/^\d{1,9}$/.test(fields.occurrenceCount))return reportReviewBlock("Enter a whole nonnegative occurrence count or leave it blank.");
 }
 for(const {row,fields} of rows){
  const key=intakeRowKey({code:row.code,controller:fields.controller});
  if(!intakeReportEvidence.has(key)){
   const simpleKey=faultKey(row.code);
   if(intakeStatuses.has(simpleKey)&&(!intakeControllers.get(simpleKey)||intakeControllers.get(simpleKey).trim().toUpperCase()===fields.controller.trim().toUpperCase()))intakeStatuses.set(key,intakeStatuses.get(simpleKey));
   intakeReportEvidence.set(key,{code:row.code,...fields,description:sanitizeFaultDescription(row.description),reportedSection:fields.status===row.status?row.reportedSection:"",source:"reviewed report metadata",reportBatchId:intakeReportBatchId,currentStatusVerified:false});
  }
 }
 const field=$("intakeFaultCodes"),existing=parseFaultIntake(field.value),keys=new Set(existing.codes.map(faultKey)),added=rows.map(({row})=>row.code).filter(code=>{const key=faultKey(code);if(keys.has(key))return false;keys.add(key);return true;});
 field.value=[field.value.trim(),...added].filter(Boolean).join("\n");field.dispatchEvent(new Event("input",{bubbles:true}));
 $("intakeReportStatus").textContent=rows.length?rows.length+" reviewed report faults retained in the diagnostic plan. Confirm current status before testing.":"No report faults selected; manually entered faults are unchanged.";
 review.replaceChildren();intakeReportCandidates=[];updateIntakeReportSelection();
 if(scroll)$("intakeFaultPlan").scrollIntoView({block:"start",behavior:"instant"});
 return true;
}
$("intakeReportReview").addEventListener("click",event=>{
 if(event.target.id==="applyIntakeReport")applyReviewedIntakeReport({scroll:true});
});

function eventTimingVisual(event){
 return event.matches.map(m=>{
 const first=m.earlier===1?event.faults[1]:event.faults[0],second=m.earlier===1?event.faults[0]:event.faults[1];
 const label=m.field==="firstOccurrence"?"First occurrence":"Last occurrence";
 return '<div class="case-card"><small>'+safe(label)+'</small><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b>'+safe(first.code)+'</b><span aria-hidden="true">—</span><span>'+safe(m.seconds===0?"Same reported time":m.seconds+" seconds later")+'</span><span aria-hidden="true">—</span><b>'+safe(second.code)+'</b></div></div>';
 }).join("");
}
function correlationMarkup(items,vehicle,allowAvailabilityHandoff=false){
 const pairs=correlateFaults(items,vehicle);
 const events=correlateReportEvents(items);
 if(!pairs.length&&!events.length)return "";
 return '<details class="review-fields ik-fault-correlation"><summary>Possible fault relationships · '+(pairs.length+events.length)+'</summary><p class="small">Advisory only. All faults remain separate; other faults may be independent.</p>'+pairs.map((pair,pairIndex)=>'<article class="case-card"><b>'+safe(pair.faults.map(f=>pair.availabilityTarget?f.code+" · "+f.controller:f.code).join(" + "))+'</b><p>'+safe(pair.title)+'</p><small>'+safe(pair.reason)+(pair.status==="confirm-status"?" Confirm reporting controllers, current fault status and applicability before prioritizing.":"")+'</small>'+(allowAvailabilityHandoff&&pair.availabilityTarget&&pair.faults.length<=40?'<div class="actions"><button type="button" class="btn" data-ik-handoff data-ik-availability-handoff="'+pairIndex+'">Investigate '+safe(pair.availabilityTarget)+' availability in WiringHound</button></div>':"")+'</article>').join("")+events.map(event=>'<article class="case-card"><b>'+safe(event.faults.map(f=>f.code).join(" ↔ "))+'</b><p>'+safe(event.title)+'</p><small>'+safe(event.matches.map(m=>(m.field==="firstOccurrence"?"First":"Last")+" occurrence: "+m.seconds+" s apart").join(" · "))+'</small>'+eventTimingVisual(event)+'<p>'+safe(event.reason)+'</p></article>').join("")+'</details>';
}
function aftertreatmentReferenceMarkup(step){
 const refs=aftertreatmentReferences(active,step);
 if(!refs.length)return "";
 return '<details class="details-card ik-shared-inspection"><summary>Earlier aftertreatment evidence · '+refs.length+'</summary><div class="details-inner"><p class="small">Context only. Confirm the same installed system, applicable procedure and monitor conditions, particularly across different reporting controllers. DEF pressure is not dosing quantity; NOx sensor evaluation is not an SCR conversion verdict. If still applicable, record the source code and test date with your independently confirmed observation; otherwise repeat the test. No result is copied or automatically passed.</p>'+refs.map(ref=>'<article class="case-card"><b>'+safe(ref.sourceCode)+' · '+safe(ref.controller)+'</b><small>'+safe(ref.stage)+' · '+safe(ref.recordedAt)+'</small><dl>'+ref.readings.map(([label,value])=>'<dt>'+safe(label)+'</dt><dd>'+safe(value)+'</dd>').join("")+'</dl><p class="small">'+safe(ref.condition)+' · '+safe(ref.specification)+'</p></article>').join("")+'</div></details>';
}
function sharedInspectionMarkup(step){
 const ref=sharedInspectionReference(active,step);
 if(!ref)return "";
 return '<section class="case-card ik-shared-inspection"><b>Previous inspection available · '+safe(ref.sourceCode)+'</b><p>'+safe(ref.observation)+'</p><p>'+safe(ref.notes)+'</p><small>'+safe(ref.controller)+' · '+safe(ref.recordedAt)+'</small><p class="small">Confirm the same installed component, OEM procedure, conditions and no intervening changes. If still applicable, record your own observation with the source code and date in the notes. Otherwise repeat the inspection. No fault or test is automatically passed.</p></section>';
}
function sharedPowerReferenceMarkup(step){
 const refs=sharedPowerReferences(active,step);
 if(!refs.length)return "";
 return '<details class="details-card ik-shared-inspection" open><summary>Earlier power-supply test · '+refs.length+'</summary><div class="details-inner"><p class="small">Reference only. Confirm the same documented circuit, test point, key/load conditions and applicable procedure, with no intervening change. Repeat if uncertain. Record an independent observation; no controller or fault is automatically passed.</p>'+refs.map(ref=>'<article class="case-card"><b>'+safe(ref.sourceCode)+' · '+safe(ref.controller)+'</b><small>'+safe(ref.recordedAt)+'</small><dl>'+ref.readings.map(([label,value])=>'<dt>'+safe(label)+'</dt><dd>'+safe(value)+'</dd>').join("")+'</dl><p class="small">'+safe(ref.condition)+' · '+safe(ref.specification)+'</p></article>').join("")+'</div></details>';
}
function fuelReferenceMarkup(step){
 const refs=fuelSupplyReferences(active,step);
 if(!refs.length)return "";
 return '<details class="details-card ik-shared-inspection" open><summary>Earlier low-side fuel test · '+refs.length+'</summary><div class="details-inner"><p class="small">Same case only. Compare the exact point, procedure, operating state and original fault conditions before reusing a reading. A cold first crank is not interchangeable with a warm restart or loaded test.</p>'+refs.map(ref=>'<article class="case-card"><b>'+safe(ref.source)+'</b><p><strong>'+safe(ref.pressure)+'</strong> · Recorded limit: '+safe(ref.limit)+'</p><small>'+safe(ref.point)+' · '+safe(ref.condition)+' · '+safe(ref.specification)+'</small><p class="small">'+safe([ref.soak,ref.attempt,ref.buildTime,ref.observation,ref.recordedAt].filter(Boolean).join(" · "))+'</p></article>').join("")+(refs.length===1?'<button type="button" class="btn" id="useFuelReference">Review and reuse readings</button><p id="fuelReferenceStatus" class="small" role="status">Copies only the recorded low-side data into this test, after your applicability confirmation. Select your own observation; no test is automatically passed.</p>':'<p class="caution">Multiple earlier results exist. Compare their conditions and repeat the applicable test if they conflict; no result has been selected automatically.</p>')+'</div></details>';
}
function reuseFuelReference(step){
 const refs=fuelSupplyReferences(active,step),status=$("fuelReferenceStatus");
 if(refs.length!==1||!status)return;
 const ref=refs[0],panel=$("work").querySelector(".ik-mack-readings"),inputs=[...(panel?.querySelectorAll("[data-mack-reading]")||[])];
 const find=label=>inputs.find(el=>el.dataset.mackReading===label);
 const pressure=find("Actual low-side fuel pressure")||find("Low-side fuel pressure");
 const pairs=[[pressure,ref.pressure],[find("Applicable low-side pressure limit"),ref.limit],[find("Engine operating state / test conditions"),ref.condition],[find("Documented low-side test point"),ref.point],[find("OEM procedure / specification reference"),ref.specification]];
 if(pairs.some(([el])=>!el)){status.textContent="This test does not have matching low-side capture fields; review the source manually.";return;}
 if(inputs.some(el=>el.value.trim())||panel.querySelector("#mackTestCondition")?.value.trim()||panel.querySelector("#mackTestSpec")?.value.trim()||$("measurements").value.trim()||$("notes")?.value.trim()||document.querySelector('input[name="choice"]:checked')){status.textContent="Existing test evidence or an observation is present. Review the earlier result manually; nothing was overwritten.";return;}
 if(!confirm("Confirm the same installed engine and current OEM procedure, test point, equipment, operating load/RPM, temperature and soak/first-start conditions where relevant, with no intervening changes. If any condition differs or the required test is not equivalent, cancel and repeat the applicable test. Reuse only the recorded readings, not the earlier observation?"))return;
 for(const [label,value] of [["Time parked / temperature",ref.soak],["First crank / subsequent attempt",ref.attempt],["Time to build supply pressure",ref.buildTime]])if(find(label)&&value)pairs.push([find(label),value]);
 pairs.push([panel.querySelector("#mackTestCondition"),ref.extraCondition||ref.condition+"; "+ref.point],[panel.querySelector("#mackTestSpec"),ref.extraSpecification||ref.specification]);
 for(const [el,value] of pairs){if(!el)continue;el.value=value;el.dispatchEvent(new Event("input",{bubbles:true}));}
 const notes=$("notes");notes.value=[notes.value.trim(),"[Fuel test reference: "+ref.source+" · "+ref.key+" · "+ref.recordedAt+"] Technician confirmed equivalent test conditions and no intervening changes; readings reused as reference. Record this investigation's own observation."].filter(Boolean).join("\n");
 status.textContent="Low-side readings copied with source details. Review them and record your own observation. No rail-pressure result or pass status was copied.";
}
function intakeVehicleContext(){return {year:$("year").value,make:$("make").value,model:$("model").value,engine:$("engine").value,engineMake:$("engineMake").value,transmissionMake:$("transmissionMake").value,transmissionModel:$("transmissionModel").value,emissions:$("emissions").value};}
function intakePlan(){
 const parsed=parseFaultIntake($("intakeFaultCodes").value);
 const items=parsed.codes.flatMap(code=>{
 const reports=[...intakeReportEvidence.entries()].filter(([,e])=>faultKey(e.code)===faultKey(code));
 const key=faultKey(code),controller=intakeControllers.get(key)||"";
 const manual={intakeKey:key,fault:{code,controller,status:intakeStatuses.get(key)||"unknown"}};
 if(reports.length){
  const reported=reports.map(([reportKey,e])=>({intakeKey:reportKey,fault:{code,controller:e.controller,description:e.description,status:intakeStatuses.get(reportKey)||"unknown",reportEvidence:e}}));
  // Do not lose a manually entered identity from a different reporting controller.
  if(controller&&!reports.some(([,e])=>e.controller.trim().toUpperCase()===controller.trim().toUpperCase()))reported.push(manual);
  return reported;
 }
 return [manual];
 });
 const vehicle=intakeVehicleContext();
 return {...parsed,ranked:rankFaults(items,vehicle).map(row=>({...row,mapping:resolveExistingFaultGuidance(row.fault,{vehicle}).mapping}))};
}
function renderIntakeFaultPlan(preserveRows=false){
 const box=$("intakeFaultPlan"),plan=intakePlan();
 const valid=new Set(plan.ranked.map(planRowKey));for(const key of intakeControllers.keys())if(!valid.has(key))intakeControllers.delete(key);for(const key of intakeStatuses.keys())if(!valid.has(key))intakeStatuses.delete(key);for(const key of intakeReportEvidence.keys())if(!valid.has(key))intakeReportEvidence.delete(key);
 const markup=(plan.unrecognized.length?'<p class="caution">Review unrecognized entry: '+safe(plan.unrecognized.join(" · "))+'</p>':"")+(plan.ranked.length?'<section class="ik-fault-plan"><h3>Suggested diagnostic order · '+plan.ranked.length+'</h3><p class="small">Advisory order, not a confirmed cause. Verify current scan status and safety concerns first.</p>'+plan.ranked.map((row,i)=>'<article class="ik-plan-row"><div><b>'+(i+1)+'. '+safe(row.fault.code)+'</b><small>'+safe(row.fault.description||row.definition.description||"Definition not confirmed")+'</small><small>'+safe(row.reason)+'</small>'+(row.fault.reportEvidence?'<small>Report: '+safe(row.fault.reportEvidence.reportedSection||row.fault.reportEvidence.status)+' · current status below</small>':"")+'<small data-mapping-status="'+safe(row.mapping.status)+'">'+safe(row.mapping.label)+'</small></div><label>Controller<input data-intake-controller="'+safe(planRowKey(row))+'" value="'+safe(row.fault.controller||"")+'" placeholder="If known" '+(row.fault.reportEvidence?'readonly':'')+'></label><label>Status<select data-intake-status="'+safe(planRowKey(row))+'">'+["unknown","active","confirmed","intermittent","inactive"].map(status=>'<option value="'+status+'" '+(row.fault.status===status?"selected":"")+'>'+status+'</option>').join("")+'</select></label><button type="button" class="btn" data-intake-launch="'+safe(planRowKey(row))+'" '+(plan.unrecognized.length?"disabled":"")+'>Diagnose</button></article>').join("")+'<button type="button" class="btn primary" id="startRecommendedFault" '+(plan.unrecognized.length?"disabled":"")+'>Start recommended fault → '+safe(plan.ranked[0].fault.code)+'</button>'+correlationMarkup(plan.ranked,{make:$("make").value})+'</section>':"");
 if(!preserveRows){box.innerHTML=markup;return;}
 // Keep existing controls alive while a controller edit commits. In particular,
 // a blur must not destroy the button or select the technician just clicked.
 const next=document.createElement("div");next.innerHTML=markup;
 const section=box.querySelector(".ik-fault-plan"),fresh=next.querySelector(".ik-fault-plan");
 if(!section||!fresh){box.innerHTML=markup;return;}
 const existing=new Map([...section.querySelectorAll(".ik-plan-row")].map(row=>[row.querySelector("[data-intake-launch]").dataset.intakeLaunch,row]));
 const incoming=[...fresh.querySelectorAll(".ik-plan-row")];
 if(existing.size!==incoming.length||incoming.some(row=>!existing.has(row.querySelector("[data-intake-launch]").dataset.intakeLaunch))){box.innerHTML=markup;return;}
 for(const row of incoming){const old=existing.get(row.querySelector("[data-intake-launch]").dataset.intakeLaunch);old.firstElementChild.innerHTML=row.firstElementChild.innerHTML;}
 const recommended=section.querySelector("#startRecommendedFault"),freshRecommended=fresh.querySelector("#startRecommendedFault");
 recommended.textContent=freshRecommended.textContent;recommended.disabled=freshRecommended.disabled;
 const correlation=section.querySelector(".ik-fault-correlation"),freshCorrelation=fresh.querySelector(".ik-fault-correlation");
 if(correlation&&freshCorrelation){freshCorrelation.open=correlation.open;correlation.replaceWith(freshCorrelation);}
 else if(correlation)correlation.remove();else if(freshCorrelation)section.append(freshCorrelation);
 // Rank labels and recommendation update immediately; keep physical row order
 // stable during editing so a pending pointer action cannot select another fault.
}

$("intakeFaultPlan").addEventListener("change",event=>{const controller=event.target.closest("[data-intake-controller]");if(controller&&!controller.readOnly){intakeControllers.set(controller.dataset.intakeController,controller.value.trim());renderIntakeFaultPlan(true);return;}const el=event.target.closest("[data-intake-status]");if(!el)return;intakeStatuses.set(el.dataset.intakeStatus,el.value);renderIntakeFaultPlan();});
$("intakeFaultPlan").addEventListener("click",event=>{const button=event.target.closest("[data-intake-launch],#startRecommendedFault");if(!button)return;const plan=intakePlan();if(plan.unrecognized.length)return;start(button.dataset.intakeLaunch||"",button.id==="startRecommendedFault");});
["intakeFaultCodes","make","model","year","engine","engineMake","emissions","transmissionMake","transmissionModel"].forEach(id=>{ $(id).addEventListener("input",()=>renderIntakeFaultPlan()); if(id!=="intakeFaultCodes"&&id!=="make")$(id).addEventListener("change",()=>renderIntakeFaultPlan()); });
$("make").addEventListener("change",()=>renderIntakeFaultPlan());
document.addEventListener("ironknuckle:vehicle-prefilled",()=>renderIntakeFaultPlan());
const dccCategories=["Engine performance","Engine diagnostics","Aftertreatment","Drivetrain"];const groups=new Map();Object.entries(workflows).filter(([id,w])=>dccCategories.includes(w.category)).forEach(([id,w])=>{if(!groups.has(w.category)){const g=document.createElement("optgroup");g.label=w.category;groups.set(w.category,g);$("workflow").append(g)}const o=document.createElement("option");o.value=id;o.textContent=w.title;groups.get(w.category).append(o)});function updateWorkflowRecommendation(){const complaint=$("complaint").value.trim(),requested=$("workflow").value||"auto",detected=classifyDiagnosticComplaint(complaint),chosen=requested==="auto"?detected:null;const box=$("workflowRecommendation");if(!complaint){box.textContent="Enter the customer complaint and IronKnuckle will recommend a focused diagnostic path. You can override it when needed.";return}if(chosen?.route==="wiringhound"){box.innerHTML="<strong>Recommended: WiringHound</strong> — "+safe(chosen.reason)+" Starting this investigation will carry the complaint and vehicle details into WiringHound."}else if(chosen){box.innerHTML="<strong>Recommended: "+safe(chosen.label)+"</strong> — "+safe(chosen.reason)}else{const flow=workflows[requested];box.innerHTML="<strong>Manual selection: "+safe(flow?.title||requested)+"</strong> — Automatic complaint routing is overridden for this case."}}$("complaint").addEventListener("input",()=>{updateWorkflowRecommendation();renderSimilarCases()});$("workflow").addEventListener("change",()=>{updateWorkflowRecommendation();renderSimilarCases()});["make","model","engine","year","intakeFaultCodes"].forEach(id=>$(id).addEventListener("input",renderSimilarCases));$("similarCasesList").addEventListener("click",event=>{const button=event.target.closest("[data-similar-open]");if(!button)return;const item=relatedDiagnosticCases().find(s=>String(s.id)===button.dataset.similarOpen);if(!item)return;const localCase=sessions.find(s=>s.id===item.id);if(localCase){active=localCase;restoreFaultGuidanceFlows(active);stepIndex=Math.min(active.currentStep||0,(workflows[active.workflowId]?.steps?.length||1)-1);renderWork();renderHistory();$("work").scrollIntoView({behavior:"smooth",block:"start"});return}if(item.product==="IronKnuckle WiringHound"||!workflows[item.workflowId]){location.href="./wiringhound.html?caseId="+encodeURIComponent(item.id);return}const rawCloudCase=window.IronKnuckleCloud?.getCases?.().find(s=>String(s.id)===button.dataset.similarOpen);const cloudCase=normalizeDccSession(rawCloudCase);if(cloudCase){window.dispatchEvent(new CustomEvent("ironknuckle:open-case",{detail:{cloudId:cloudCase.cloudId||null,raw:cloudCase}}));$("work").scrollIntoView({behavior:"smooth",block:"start"});return}location.href="./wiringhound.html?caseId="+encodeURIComponent(item.id)});updateWorkflowRecommendation();renderSimilarCases();
function renderSimilarCases(){
 const complaint=$("complaint").value.trim(),box=$("similarCases"),list=$("similarCasesList"),count=$("similarCasesCount");
 if(!complaint||complaint.length<8){box.hidden=true;list.innerHTML="";return}
 const detected=classifyDiagnosticComplaint(complaint),requested=$("workflow").value||"auto";
 const workflowId=requested==="auto"?detected.workflowId:requested;
 const selectedCategory=workflows[workflowId]?.category||"";const system=detected.route==="wiringhound"||/electrical|network/i.test(selectedCategory)?"electrical":"powertrain";
 const intakeCodes=parseFaultIntake($("intakeFaultCodes").value).codes;
 const current={complaint,workflowId,system,faultCodes:intakeCodes,vehicle:{make:$("make").value,model:$("model").value,engine:$("engine").value,year:$("year").value}};
 const matches=findSimilarDiagnosticCases(current,relatedDiagnosticCases(),workflows).slice(0,3);
 box.hidden=false;
 count.textContent=matches.length+" MATCH"+(matches.length===1?"":"ES");
 if(!matches.length){list.innerHTML='<p class="small">No close matches in your saved cases yet. IronKnuckle will keep checking as you add vehicle details.</p>';return}
 list.innerHTML=matches.map(match=>{
  const status=match.fieldReference?"REPORTED FIELD OUTCOME · REFERENCE ONLY":match.verified?"TECHNICIAN-VERIFIED":"OUTCOME NOT VERIFIED";
  const cause=match.verified&&match.rootCause?'<p class="outcome"><b>Recorded cause:</b> '+safe(match.rootCause)+'</p>':"";
  const repair=(match.verified||match.fieldReference)&&match.repairPerformed?'<p class="outcome"><b>Repair:</b> '+safe(match.repairPerformed)+'</p>':"";
  return '<article class="similar-case"><div class="similar-case-top"><b>'+safe(match.title)+'</b><span class="case-status">'+status+'</span></div><p><b>Original complaint:</b> '+safe(match.complaint)+'</p>'+cause+repair+'<p>'+safe(match.matchReason)+'</p>'+(match.fieldReference?"":'<div class="case-actions"><button class="btn" type="button" data-similar-open="'+safe(match.id)+'">Open saved case</button></div>')+'</article>';
 }).join("");
}
function deleteDiagnosticCase(id){const s=sessions.find(x=>x.id===id);if(!s)return;const vehicle=[s.vehicle.year,s.vehicle.make,s.vehicle.model,s.vehicle.engineMake,s.vehicle.engine].filter(Boolean).join(" ")||"this investigation";if(!confirm("Permanently delete "+vehicle+" from this browser's Diagnostic Command Center library?\n\nExport the case first if you may need it later. This does not delete a separate WiringHound or cloud copy."))return;sessions=sessions.filter(x=>x.id!==id);if(active?.id===id){active=null;stepIndex=0;$("work").innerHTML='<div class="empty">Case deleted. Open another case or start a new investigation.</div>'}persist();}
function renderHistory(){const warning=$("dccLocalCaseWarning");if(warning){warning.hidden=!heldSessions.length&&!localStoreUnreadable;warning.textContent=caseStorageWarning(heldSessions.length,localStoreUnreadable);}const box=$("history"),q=($("librarySearch")?.value||"").toLowerCase().trim(),filter=$("libraryFilter")?.value||"all";box.innerHTML="";const rows=sessions.slice().sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt)).filter(s=>{const hay=[s.vehicle.year,s.vehicle.make,s.vehicle.model,s.vehicle.engineMake,s.vehicle.engine,s.vehicle.emissions,s.complaint,s.rootCause,s.repairPerformed,s.workflowId,...Object.values(s.entries||{}).flatMap(e=>[e.choice,e.notes,JSON.stringify(e.measurements||{}),JSON.stringify(e.faultCodes||[])])].join(" ").toLowerCase();return (!q||hay.includes(q))&&(filter==="all"||s.status===filter)});$("libraryCount").textContent=sessions.length+" CASE"+(sessions.length===1?"":"S");if(!rows.length){box.innerHTML='<p class="small">'+(sessions.length?'No cases match this search/filter.':'No saved cases yet. Start an investigation and save your first step.')+'</p>';return}rows.forEach(s=>{const card=document.createElement("article");card.className="case-card"+(active?.id===s.id?" active":"");const vehicle=[s.vehicle.year,s.vehicle.make,s.vehicle.model,s.vehicle.engine].filter(Boolean).join(" ")||"Vehicle details not entered";const date=new Date(s.updatedAt).toLocaleString();const faultSummary=Object.values(s.entries||{}).flatMap(e=>e.faultCodes||[]).map(f=>f.code).filter(Boolean);card.innerHTML='<div class="case-card-head"><b>'+safe(vehicle)+'</b><span class="case-status">'+safe((s.status||"in-progress").replaceAll("-"," "))+'</span></div><p>'+safe(workflows[s.workflowId]?.title||s.workflowId)+' · '+safe(date)+'</p><p>'+safe(s.complaint||"No complaint description")+'</p>'+(s.rootCause?'<p><b>Cause:</b> '+safe(s.rootCause)+'</p>':'')+(faultSummary.length?'<p><b>Faults:</b> '+safe(faultSummary.join(', '))+'</p>':'')+'<div class="case-actions"><button class="btn" data-open="'+safe(s.id)+'">Open case</button><button class="btn" data-export="'+safe(s.id)+'">Export</button><button class="btn danger" data-delete="'+safe(s.id)+'" aria-label="Delete case">Delete</button></div>';card.querySelector("[data-open]").onclick=()=>{if(!resumeSavedDcc(s)){alert("This saved case needs review before its diagnostic workflow can be opened.");return;}renderWork();renderHistory()};card.querySelector("[data-export]").onclick=()=>download("ironknuckle-case-"+s.id+".json",exportSession(s));card.querySelector("[data-delete]").onclick=()=>deleteDiagnosticCase(s.id);box.append(card)})}
function start(directKey="",recommended=false){if(typeof directKey!=="string")directKey="";const selectedBefore=intakePlan().ranked.find(row=>row.intakeKey===directKey);if(!applyReviewedIntakeReport({allowEmpty:true}))return;rememberVehiclePrefill();const plan=intakePlan();if(recommended)directKey=plan.ranked[0]?.intakeKey||"";if(directKey&&!plan.ranked.some(row=>row.intakeKey===directKey)){const matches=selectedBefore?plan.ranked.filter(row=>faultKey(row.fault.code)===faultKey(selectedBefore.fault.code)&&(!selectedBefore.fault.controller||row.fault.controller.trim().toUpperCase()===selectedBefore.fault.controller.trim().toUpperCase())):[];if(matches.length!==1){alert("The reviewed report changed the fault identities. Select the intended fault from the updated plan.");return;}directKey=matches[0].intakeKey;}if(plan.unrecognized.length){alert("Review the unrecognized fault input before starting.");$("intakeFaultCodes").focus();return}if(!directKey&&plan.ranked.length&&$("workflow").value==="auto"&&(!$("complaint").value.trim()||$("complaint").value.trim()==="Engine fault code"))directKey=plan.ranked[0].intakeKey;const complaint=$("complaint").value.trim()||(directKey?"Fault investigation — "+plan.codes.join(", "):"");if(!complaint){alert("Enter the customer complaint first so IronKnuckle can build the diagnostic path.");$("complaint").focus();return}const detected=classifyDiagnosticComplaint(complaint),requested=$("workflow").value||"auto";if(!directKey&&requested==="auto"&&detected.route==="wiringhound"){openWiringWithComplaint();return}const workflowId=directKey?"check_engine_light":requested==="auto"?detected.workflowId:requested;active=createSession({year:$("year").value,make:$("make").value,model:$("model").value,engine:$("engine").value,engineMake:$("engineMake").value,transmissionMake:$("transmissionMake").value,transmissionModel:$("transmissionModel").value,emissions:$("emissions").value,vinLast6:$("vin").value,complaint,workflowId});const intakeCodes=plan.codes;if(intakeCodes.length){const firstStep=workflows[workflowId]?.steps?.[0];if(firstStep){active.entries[firstStep.id]={choice:"",measurements:{},notes:"Fault codes entered during investigation intake.",faultCodes:plan.ranked.map(row=>({id:"fault-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8),...row.fault,source:"intake"})),recordedAt:new Date().toISOString()};}}const handoff=takeDiagnosticHandoff(active);if(handoff)active.handoffReference=handoff;active.workflowGeneratedFromComplaint=!directKey&&requested==="auto";active.workflowReason=detected.reason;active.detectedWorkflow=detected.workflowId;stepIndex=0;sessions.push(active);saveCurrent();if(directKey){const selectedIndex=plan.ranked.findIndex(x=>x.intakeKey===directKey);const row=collectCaseFaults(active)[selectedIndex];if(row){launchFaultGuidanceFor(row.stepId,row.index);return}}renderWork()}
function saveCurrent(){if(!active)return;active.updatedAt=new Date().toISOString();const i=sessions.findIndex(s=>s.id===active.id);if(i>=0)sessions[i]=active;else sessions.push(active);persist();if(window.IronKnuckleCloud?.saveCase)window.IronKnuckleCloud.saveCase(active)}
let editingFaultIndex=null;
function currentGuidedFault(){
 const id=active?.activeFaultId;
 if(!id)return null;
 for(const [stepId,record] of Object.entries(active.entries||{})){
  if(!isDirectFaultEntry(stepId))continue;
  const index=(record?.faultCodes||[]).findIndex(item=>item.id===id);
  if(index>=0)return {fault:record.faultCodes[index],stepId,index};
 }
 return null;
}
function faultResearchMarkup({identityOnly=false}={}){
 const found=currentGuidedFault();if(!found)return "";
 const {fault}=found,flow=workflows[active.workflowId]||{};
 const research=active.faultResearch?.[fault.id]||{};
 const normalizeFaultCode=value=>String(value||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 const isMackP016F=normalizeFaultCode(fault.code)==="P016F00"&&flow.steps?.[0]?.id==="p016f_confirm";
 const isMackUqls=Object.hasOwn(MACK_UQLS_YELLOW_CODES,normalizeFaultCode(fault.code))&&String(active?.vehicle?.make||"").toLowerCase().includes("mack");
 const relatedStatusCodes=isMackUqls?Object.keys(MACK_UQLS_YELLOW_CODES):["P016F00","P008700","P228F00","P009B13"];
 const primaryP016f=collectCaseFaults(active).map(row=>row.fault).filter(item=>relatedStatusCodes.includes(normalizeFaultCode(item.code)));
 const controllerEditor=item=>'<div class="field"><label for="guided-controller-'+safe(item.id)+'">Reporting controller from scan</label><input id="guided-controller-'+safe(item.id)+'" data-guided-controller-input="'+safe(item.id)+'" value="'+safe(item.controller||"")+'" placeholder="e.g. EMS or ACM" autocomplete="off"><button class="btn" type="button" data-save-guided-controller="'+safe(item.id)+'">Save reporting controller</button></div>';
 // Keep the ordinary identity control below the current test heading; only the existing related-status card stays in the fault header.
 if(identityOnly)return (isMackP016F||isMackUqls)?"":'<details class="details-card ik-controller-details" '+(flow.steps?.[0]?.id==="functional_procedure_controller_review"?"open":"")+'><summary>Confirm fault identity from scan</summary><div class="details-inner">'+controllerEditor(fault)+'</div></details>';
 const statusEditor=(isMackP016F||isMackUqls)?'<article class="case-card"><b>Confirm related fault status from the current scan</b>'+primaryP016f.map(item=>'<div class="field"><label>'+safe(item.code)+' · '+safe(item.controller||"Controller not specified")+'</label><select data-guided-fault-status="'+safe(item.id||"")+'"><option value="unknown" '+((item.status||"unknown")==="unknown"?"selected":"")+'>Unknown</option><option value="active" '+(item.status==="active"?"selected":"")+'>Active</option>'+(isMackUqls?'<option value="confirmed" '+(item.status==="confirmed"?"selected":"")+'>Confirmed (OEM status)</option>':"")+'<option value="intermittent" '+(item.status==="intermittent"?"selected":"")+'>Intermittent</option><option value="inactive" '+(item.status==="inactive"?"selected":"")+'>Inactive / historic</option></select>'+controllerEditor(item)+'</div>').join("")+'<p class="small">'+(isMackUqls?"Confirm the original scan status of the listed UQLS faults here. Preserve the separate repeat-test and post-repair scans in their test stages.":"Related fault statuses do not need to be marked active to continue. Confirm them only when choosing a related-code branch.")+'</p></article>':"";
 const evidence=procedureSourceEvidence(flow);
 const mapping=resolveExistingFaultGuidance(fault,active).mapping;
 const sourceLabels={
  "primary-reference":"Linked procedure reference — applicability not verified",
  "related-reference-only":"Related references only — exact procedure not verified",
  "recorded-reference-only":"Recorded reference / case evidence — procedure not verified",
  "no-procedure-reference":"No curated procedure reference — use current OEM information"
 };
 const relatedLinks=evidence.related.map(source=>'<li><a href="'+safe(source.url)+'" target="_blank" rel="noopener noreferrer">'+safe(source.title||"Open related reference")+' ↗</a>'+(source.note?'<p class="small">'+safe(source.note)+'</p>':"")+'</li>').join("");
 const sourceLinks=(evidence.primary&&!evidence.related.some(source=>source.url===evidence.primary.url)?'<p><a class="btn" href="'+safe(evidence.primary.url)+'" target="_blank" rel="noopener noreferrer">Open original reference ↗</a></p>':"")+(relatedLinks?'<ul>'+relatedLinks+'</ul>':"");
 const known='<article class="case-card"><b>'+(evidence.status==="primary-reference"?"CODE-SPECIFIC OEM REFERENCES":"PROCEDURE SOURCE EVIDENCE")+'</b><p class="small" data-procedure-source-status="'+safe(evidence.status)+'">'+safe(sourceLabels[evidence.status])+'</p><p class="small" data-mapping-status="'+safe(mapping.status)+'"><b>Mapping:</b> '+safe(mapping.label)+'</p><p class="small">'+safe(mapping.scopeNote)+'</p>'+(mapping.missing.length?'<p class="small">Confirm: '+safe(mapping.missing.map(x=>({modelYear:"model year",engineManufacturer:"engine manufacturer",engineModel:"engine model",emissionsFamily:"emissions family",reportingController:"reporting controller"})[x]||x).join(", "))+'</p>':"")+
 (evidence.status!=="no-procedure-reference"&&flow.sourceTitle?'<p>'+safe(flow.sourceTitle)+'</p>':"")+(evidence.status!=="no-procedure-reference"&&flow.sourceReference?'<p>'+safe(flow.sourceReference)+'</p>':"")+(flow.applicability?'<p><b>Applicability:</b> '+safe(flow.applicability)+'</p>':"")+(flow.caution?'<p class="caution">'+safe(flow.caution)+'</p>':"")+sourceLinks+'<p class="small">A fault definition or linked reference does not establish a verified procedure. Confirm current VIN/build, emissions, system configuration and applicable OEM test information.</p></article>';
 const matches=(research.results||[]).slice(0,5).map((item,index)=>publicBulletinUrl(item.url)?'<article class="case-card"><b>'+safe(item.title||item.host||"Public source")+'</b><p class="small">'+safe(item.sourceType||"Public web result")+' · '+safe(item.host||"")+'</p><p>'+safe(item.snippet||"Open the source to inspect its contents.")+'</p><p class="caution"><b>POSSIBLE SOURCE MATCH — NOT YET VERIFIED.</b> Search relevance does not prove that this document contains a procedure for this exact fault or applies to this truck.</p><div class="case-actions"><a class="btn" href="'+safe(item.url)+'" target="_blank" rel="noopener noreferrer">Open source ↗</a><button class="btn" type="button" data-attach-public-source="'+index+'">Attach to case</button> <a class="btn" href="'+safe(libraryLeadHref(item,active.vehicle,fault.code))+'" target="_blank" rel="noopener noreferrer">Save to Technical Library ↗</a></div></article>':"").join("");
 let state="";
 if(research.status==="searching")state='<p class="small" role="status">Searching public OEM bulletin indexes for '+safe(fault.code)+'…</p>';
 else if(research.status==="complete")state=research.searchStatus==="provider-unavailable"?'<p class="caution" role="status">The automated search providers did not return a usable response. This is not evidence that no bulletin exists.</p>':research.searchStatus==="no-results"?'<p class="small" role="status">The search providers returned no indexed matches. Zero results do not mean no bulletin exists.</p>':'<p class="small" role="status">'+(research.results?.length||0)+' possible public source(s) returned by '+safe(research.searchProvider||"the public search providers")+'. Search results are leads, not validated service instructions.</p>';
 else if(research.status==="error")state='<p class="small" role="status">Public source search could not complete: '+safe(research.error||"Unknown search error")+'</p>';
 else state='<p class="small" role="status">Public bulletin search has not run yet.</p>';
 const providerDetails=(research.providerDiagnostics||[]).map(item=>'<p class="small">'+safe(item.provider)+': '+Number(item.successful||0)+'/'+Number(item.attempted||0)+' requests successful; '+Number(item.resultCount||0)+' results.</p>').join("");
 const fallback=research.status==="complete"&&!(research.results||[]).length&&research.fallbackSearchUrl?'<p class="caution">The automated index returned no matches. Try a broader web search; zero results do not mean no bulletin exists.</p><p><a class="btn" href="'+safe(research.fallbackSearchUrl)+'" target="_blank" rel="noopener noreferrer">Open broader web search ↗</a></p>':"";
 const description=fault.description||interpretFaultCode([active.vehicle?.make,fault.code].filter(Boolean).join(' ')).description;
 const definition=description?'<p>'+safe(description)+'</p>':'<p class="small">No confirmed code definition is stored. Confirm the OEM definition before choosing a component.</p>';
 return '<section class="step-focus ik-fault-heading" id="fault-research"><div class="eyebrow">SELECTED FAULT</div><h2>'+safe(fault.code)+' · '+safe(!fault.status||fault.status==="unknown"?"Scan status not recorded": "Scan status: "+fault.status).toUpperCase()+'</h2>'+definition+(fault.controller?'<p class="small">Reporting controller: '+safe(fault.controller)+'</p>':'')+statusEditor+'<details class="details-card ik-source-details"><summary>OEM references &amp; source search</summary><div class="details-inner">'+(known||"")+'<div class="case-card" id="fault-source-results"><b>PUBLIC OEM SOURCE SEARCH</b>'+state+providerDetails+(matches||'<p class="small">No possible public matches are displayed yet. A missing search result does not mean no bulletin exists.</p>')+fallback+'<button class="btn" type="button" id="retryFaultSourceSearch">Search public sources again</button> <a class="btn" href="./technical-library.html?category=technical_bulletin" target="_blank" rel="noopener noreferrer">Open saved bulletins ↗</a></div></div></details></section>';
}
function refreshFaultSourceResults(){
 const target=$("fault-source-results");if(!target)return;
 const template=document.createElement("template");template.innerHTML=faultResearchMarkup();
 const next=template.content.querySelector("#fault-source-results");
 if(next)target.replaceWith(next);
}
async function searchPublicBulletinsForActiveFault(force=false){
 const found=currentGuidedFault();if(!found)return;
 const {fault}=found,make=String(active?.vehicle?.make||"").trim(),year=String(active?.vehicle?.year||"").trim(),model=String(active?.vehicle?.model||"").trim();
 if(!make){active.faultResearch=active.faultResearch||{};active.faultResearch[fault.id]={status:"error",error:"Add the vehicle manufacturer to the case before searching."};saveCurrent();refreshFaultSourceResults();return;}
 active.faultResearch=active.faultResearch||{};
 const prior=active.faultResearch[fault.id];
 if(!force&&prior?.status==="complete"&&Date.now()-Date.parse(prior.searchedAt||"")<86400000)return;
 active.faultResearch[fault.id]={status:"searching",results:[]};saveCurrent();refreshFaultSourceResults();
 try{
  const payload=await searchPublicBulletins({make,year,model},fault.code);
  if(active?.activeFaultId!==fault.id)return;
  active.faultResearch[fault.id]={status:"complete",results:Array.isArray(payload.results)?payload.results:[],searchedAt:payload.searchedAt,searchProvider:payload.searchProvider,searchStatus:payload.searchStatus,providerDiagnostics:Array.isArray(payload.providerDiagnostics)?payload.providerDiagnostics:[],fallbackSearchUrl:payload.fallbackSearchUrl};
  saveCurrent();refreshFaultSourceResults();
 }catch(error){
  if(active?.activeFaultId!==fault.id)return;
  active.faultResearch[fault.id]={status:"error",error:error.message||String(error),searchedAt:new Date().toISOString()};
  saveCurrent();refreshFaultSourceResults();
 }
}
function launchFaultGuidanceFor(stepId,faultIndex){
 const list=active?.entries?.[stepId]?.faultCodes||[],fault=list[faultIndex];
 if(!fault)throw new Error("Fault is no longer attached to this case.");
 if(!fault.id)fault.id="fault-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8);
 const manufacturer=String(active?.vehicle?.make||"").trim();
 const catalogDefinition=interpretFaultCode((manufacturer?manufacturer+" ":"")+fault.code);
 if(catalogDefinition.status==="oem-documented"&&(!fault.description||/no additional information/i.test(fault.description))){
  fault.description=catalogDefinition.description;
  fault.confidence=catalogDefinition.confidence||"unverified";
  fault.source=catalogDefinition.source||"";
  fault.sourceUrl=catalogDefinition.sourceUrl||"";
 }
 const flowId=faultFlowKey(fault);
 prepareFaultEvidence(active);
 const plan=faultGuidancePlan(fault);
 active.guidedFaultFlows=active.guidedFaultFlows||{};
 if(!active.guidedFaultFlows[flowId])active.guidedFaultFlows[flowId]=plan;
 workflows[flowId]=active.guidedFaultFlows[flowId];
 if(!isFaultInvestigation(active)){active.returnWorkflowId=active.workflowId;active.returnStepIndex=stepIndex;}
 if(!isFaultInvestigation(active)&&active.verification==="verified"){active.previousCaseOutcome={rootCause:active.rootCause||"",repairPerformed:active.repairPerformed||"",verification:active.verification};active.verification="pending";}
 active.faultEvidenceVersion=1;active.activeFaultId=fault.id;active.workflowId=flowId;active.currentStep=0;
 active.status="in-progress";active.finishedEarly=false;stepIndex=0;saveCurrent();renderWork();$("work").scrollIntoView({block:"start",behavior:"instant"});
 if(!active.faultResearch?.[fault.id]?.status)searchPublicBulletinsForActiveFault();
}
function launchFaultGuidance(button){
 const current=workflows[active?.workflowId]?.steps?.[stepIndex];
 launchFaultGuidanceFor(button.dataset.faultStep||faultEntryKey(active,current?.id),Number(button.dataset.diagnoseFault));
}
$("work").addEventListener("change",event=>{
 const statusSelect=event.target.closest("[data-guided-fault-status]");
 if(!statusSelect)return;
 const id=statusSelect.dataset.guidedFaultStatus;
 const fault=collectCaseFaults(active).map(row=>row.fault).find(item=>item.id===id);
 if(!fault)return;
 // A live-status edit is not a test result. Preserve unsaved first-stage
 // observations across the refresh and keep the report evidence unchanged.
 const liveEditor=statusSelect.id==="ikLiveScanStatus";
 const draft=liveEditor?{choice:$("work").querySelector('input[name="choice"]:checked')?.value,fields:["measurements","notes"].map(id=>({id,value:$(id)?.value,open:$(id)?.closest("details")?.open}))}:null;
 fault.status=statusSelect.value;
 if(fault.status==="unknown")delete fault.statusObservedAt;else fault.statusObservedAt=new Date().toISOString();
 saveCurrent();
 renderWork();
 if(draft){
  for(const radio of $("work").querySelectorAll('input[name="choice"]'))radio.checked=radio.value===draft.choice;
  for(const field of draft.fields){const control=$(field.id);if(control&&field.value!==undefined){control.value=field.value;const details=control.closest("details");if(details)details.open=Boolean(field.open);}}
  $("ikLiveScanStatus")?.focus({preventScroll:true});
 }
});
$("work").addEventListener("click",async event=>{
 const saveController=event.target.closest("[data-save-guided-controller]");
 if(saveController){
  const row=collectCaseFaults(active).find(row=>row.fault.id===saveController.dataset.saveGuidedController);
  const input=saveController.parentElement.querySelector("[data-guided-controller-input]");
  if(!row||!input)return;
  const controller=input.value.trim(),prior=row.fault;
  if(controller.toUpperCase()===String(prior.controller||"").trim().toUpperCase())return;
  const wasActive=isCurrentlyDiagnosing(prior);
  const corrected=correctCaseFaultIdentity(active,prior,{...prior,controller},"fault-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8));
  active.entries[row.stepId].faultCodes[row.index]=corrected;
  if(wasActive){launchFaultGuidanceFor(row.stepId,row.index);return;}
  saveCurrent();renderWork();return;
 }
 const uploadBulletin=event.target.closest("#uploadActiveBulletin");
 if(uploadBulletin){
  const file=$("bulletinFile").files?.[0];
  if(!file){$("bulletinUploadStatus").textContent="Choose a bulletin file first.";return}
  if(!window.IronKnuckleCloud?.attachActiveCaseFile){$("bulletinUploadStatus").textContent="Private cloud attachment service is unavailable.";return}
  uploadBulletin.disabled=true;$("bulletinUploadStatus").textContent="Uploading bulletin privately…";
  try{
   const record=await window.IronKnuckleCloud.attachActiveCaseFile(active,file,"service_bulletin");
   active.relatedBulletins=Array.isArray(active.relatedBulletins)?active.relatedBulletins:[];
   active.relatedBulletins.push({attachmentId:record.id,number:$("bulletinNumber").value.trim(),title:$("bulletinTitle").value.trim(),source:$("bulletinSource").value.trim(),note:$("bulletinNote").value.trim(),addedAt:new Date().toISOString()});
   saveCurrent();
   $("bulletinFile").value="";$("bulletinNumber").value="";$("bulletinTitle").value="";$("bulletinSource").value="";$("bulletinNote").value="";
   $("bulletinUploadStatus").textContent="Bulletin attached to this case and synced privately.";
   renderWork();
  }catch(error){$("bulletinUploadStatus").textContent="Upload failed: "+(error.message||error)}
  finally{uploadBulletin.disabled=false}
  return;
 }
 const attachPublic=event.target.closest("[data-attach-public-source]");
 if(attachPublic){
  const found=currentGuidedFault(),items=active?.faultResearch?.[active?.activeFaultId]?.results||[],item=items[Number(attachPublic.dataset.attachPublicSource)];
  if(found&&item){
   active.relatedBulletins=Array.isArray(active.relatedBulletins)?active.relatedBulletins:[];
   if(!active.relatedBulletins.some(ref=>ref.url===item.url))active.relatedBulletins.push({url:item.url,title:item.title||"Public OEM source",source:item.host||item.sourceType,note:"Possible source match for "+found.fault.code+"; contents and vehicle applicability not yet verified.",publicSource:true,discoveredAt:new Date().toISOString()});
   saveCurrent();renderWork();
  }
  return;
 }
 if(event.target.closest("#retryFaultSourceSearch")){searchPublicBulletinsForActiveFault(true);return;}
 if(event.target.closest("#showFaultQueue,[data-show-case-faults]")){const drawer=$("work").querySelector(".ik-case-context");if(drawer){drawer.open=true;drawer.scrollIntoView({block:"start",behavior:"instant"});}return;}
 if(event.target.closest("[data-open-case-report]")){const file=$("faultReportFile");if(file){for(let node=file.parentElement;node;node=node.parentElement)if(node.tagName==="DETAILS")node.open=true;file.scrollIntoView({block:"center",behavior:"instant"});}return;}
 if(event.target.closest("[data-case-recommended]")){const next=rankFaults(collectCaseFaults(active),active.vehicle).find(row=>!row.verified&&!isCurrentlyDiagnosing(row.fault));if(next)launchFaultGuidanceFor(next.stepId,next.index);return;}
 const button=event.target.closest("[data-diagnose-fault]");
 if(button){
  event.preventDefault();
  try{launchFaultGuidance(button)}
  catch(error){const message=document.createElement("p");message.className="caution";message.setAttribute("role","alert");message.textContent="Could not start guided diagnostics: "+error.message;$("work").prepend(message);console.error("IronKnuckle guided fault launch failed",error)}
  return;
 }
 const back=event.target.closest("#returnToCase");
 if(back){
  event.preventDefault();
  const target=active?.returnWorkflowId;
  if(!target||!workflows[target]){const message=document.createElement("p");message.className="caution";message.textContent="The original investigation could not be restored. Your fault-guidance results remain saved."; $("work").prepend(message);return}
  active.workflowId=target;
  stepIndex=Math.max(0,Math.min(active.returnStepIndex||0,workflows[target].steps.length-1));
  active.currentStep=stepIndex;active.finishedEarly=false;active.status="in-progress";
  delete active.returnWorkflowId;delete active.returnStepIndex;delete active.activeFaultId;
  saveCurrent();renderWork();
 }
});
function correctLegacyEgrDefinition(fault,vehicle){
 if(fault?.source==="Imported fault report"||fault?.reportEvidence){fault.description=sanitizeFaultDescription(fault.description);if(fault.reportEvidence?.description)fault.reportEvidence.description=sanitizeFaultDescription(fault.reportEvidence.description);delete fault.sourceFile;}
 if(fault&&/\bmack\b/i.test(vehicle?.make||"")){const code=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");const old=String(fault.description||"");const stale={P226E00:/DPF.*differential pressure/i,P149600:/EGR valve actuator/i,P102A00:/fuel pressure after fuel filter/i,P020100:/injector circuit.*open|low current/i,P026300:/cylinder 1 contribution.*mechanical/i,P004600:/VGT.*performance/i,P204B00:/pressure sensor.*erratic/i,P20AA00:/dosing valve.*stuck closed/i,P20E800:/reductant pressure too low.*mechanical/i,P208000:/exhaust gas temperature.*DPF inlet/i};if(stale[code]?.test(old)){const corrected=interpretFaultCode(vehicle.make+" "+fault.code);if(corrected.status==="prototype-unverified"){fault.previousDefinition||=old;Object.assign(fault,{description:corrected.description,confidence:corrected.confidence,source:corrected.source,sourceUrl:corrected.sourceUrl||""});}}}

 if(fault&&/\bmack\b/i.test(vehicle?.make||"")){const code=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");const old=String(fault.description||"");if((code==="P24A400"&&/particulate matter|PM\s+sensor/i.test(old))||(code==="P205B64"&&/shorted? low|signal missing/i.test(old))||(code==="P205C00"&&/voltage below normal|shorted low/i.test(old))||(code==="P103100"&&/supply voltage|5v ref/i.test(old))||(code==="P102600"&&/valve timing|booster valve/i.test(old))){const corrected=interpretFaultCode(vehicle.make+" "+fault.code);if(corrected.status==="source-referenced"){fault.previousDefinition||=old;Object.assign(fault,{description:corrected.description,confidence:corrected.confidence,source:corrected.source,sourceUrl:corrected.sourceUrl});}}}

 if(!fault||!/\b(?:mack|volvo)\b/i.test(vehicle?.make||"")||String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"")!=="P040100"||!/particulate matter.*sensor/i.test(fault.description||""))return;
 const corrected=interpretFaultCode(vehicle.make+" "+fault.code);if(corrected.status!=="source-referenced")return;
 fault.previousDefinition||=fault.description;Object.assign(fault,{description:corrected.description,confidence:corrected.confidence,source:corrected.source,sourceUrl:corrected.sourceUrl});
}
function faultGuidancePlan(fault){
 correctLegacyEgrDefinition(fault,active?.vehicle);
 const selected=resolveExistingFaultGuidance(fault,active);
 if(selected.plan)return selected.plan;
 const code=String(fault.code||"").toUpperCase(),manufacturer=String(active?.vehicle?.make||"").trim(),routing=classifyFaultGuidanceSystem(fault,manufacturer),description=String(fault.description||routing.description||"").toLowerCase(),controller=String(fault.controller||"");
 const text=code+" "+description+" "+controller;
 let family,title,first,instruction,choices,secondChoices,second,secondInstruction,third,thirdInstruction;
 if(routing.system==="network"){
  family="Network / communication";title="Communication or data integrity fault";
  first="Confirm the network complaint";instruction="Record which controllers are affected, exact active and inactive network faults, source addresses, key state and whether the issue is constant or intermittent. Identify recent add-on equipment or repairs.";
  choices=["Multiple controllers affected","One controller / branch affected","Intermittent or event-related","Fault is inactive / not currently present"];
  second="Check network power, grounds and topology";secondInstruction="Use the exact vehicle network diagram and approved test points. Verify module power and grounds, network topology and termination only under the prescribed key state. Record actual readings; never resistance-test an energized network.";
  third="Isolate the affected branch methodically";thirdInstruction="Follow the OEM isolation order, one module or add-on device at a time. Repeat the same network observation after each change and document exactly what changes. Do not condemn a controller from a single communication code.";
 }else if(routing.system==="wheel_speed"){
  family="Wheel speed / ABS";title="Wheel-speed signal fault";
  first="Identify the affected wheel and fault conditions";instruction="Confirm the reporting ABS/brake controller, axle and wheel position, active status, occurrence count and event data. Compare the complaint with other wheel-speed faults and note when the fault sets.";
  choices=["Single wheel / sensor indicated","Multiple wheels affected","Fault occurs only while moving","Fault is inactive / not reproduced"];
  second="Inspect the sensor, tone ring and harness";secondInstruction="Inspect sensor mounting, air gap where applicable, tone ring/encoder condition, bearing play, connector sealing and harness routing. Compare the affected corner with a known-good equivalent.";
  third="Compare live wheel-speed data";thirdInstruction="Using the approved scan tool procedure, compare all wheel speeds during the specified safe test. Look for dropouts, spikes or implausible differences and correlate with physical inspection. Do not road-test an unsafe vehicle.";
 }else if(routing.system==="fuel_supply"&&routing.fuelArchitecture==="low_side"&&routing.failureMode!=="electrical"){
  family="Fuel supply / pressure";title="Low-pressure fuel system fault";
  first="Confirm the fuel-pressure complaint and operating conditions";instruction="Confirm the exact OEM fault definition, reporting controller, active/inactive status, occurrence count and freeze-frame data. Record engine model, model year, emissions/calibration, fuel temperature, engine speed/load and when the fault sets. Compare low-pressure supply and rail-pressure faults as separate evidence; do not assume one sensor or component is responsible.";
  choices=["Active low-pressure fault with drivability symptoms","Active low-pressure fault without obvious symptoms","Multiple related fuel-pressure faults present","Inactive / historic fault only","Definition or vehicle applicability uncertain"];
  second="Evaluate low-pressure fuel supply using the vehicle-specific procedure";secondInstruction="Use the correct OEM engine service information to identify the specified low-pressure test points, operating conditions and limits. Inspect filter condition and service history, fuel supply restrictions, suction-side air ingress, lines/fittings, tank pickup and supply-pump operation as applicable. Record actual pressure, units, engine speed/load and the exact specification source. Do not substitute a generic pressure value.";
  third="Separate a supply problem from a control or sensor-circuit problem";thirdInstruction="Compare commanded and actual fuel-pressure data with an independent mechanical pressure measurement where the OEM procedure permits. If scan data is implausible or disagrees with the mechanical reading, then follow the exact wiring diagram and pinpoint test for the pressure sensor, reference, signal and grounds. If both readings show low supply pressure, continue the fuel-delivery diagnosis rather than defaulting to an electrical path.";
  secondChoices=["Supply pressure below OEM specification","Mechanical pressure normal but scan value incorrect","Pressure changes with restriction / air ingress / supply test","Results inconclusive or test not completed"];
 }else if(routing.system==="fuel_supply"){
  family="Fuel pressure / control";title="Identify fuel system and pressure-control fault";
  first="Confirm fuel architecture and exact fault definition";instruction="Determine whether this fault concerns low-side delivery, common-rail pressure, or an electrical control circuit. Confirm the actual engine configuration and OEM procedure before testing.";choices=["Active and repeatable","Intermittent","Inactive / historic only","Definition or applicability uncertain"];
  second="Perform the applicable fuel system pinpoint test";secondInstruction="For common rail, compare commanded and actual rail pressure using approved scan data under specified conditions. For a circuit fault, verify the documented circuit and test conditions first. For low-side faults use the designated supply test. Never loosen pressurized fuel lines.";
  third="Isolate the supported fuel-system defect";thirdInstruction="Follow the engine-specific OEM procedure to distinguish delivery, pressure control, leakage or electrical feedback as applicable. Document measurements and repair only the confirmed cause.";
 }else if(routing.system==="aftertreatment"){
  family="Aftertreatment";title="After-treatment fault";
  first="Confirm fault status and after-treatment context";instruction="Record exact code, reporting controller, active/inactive status, occurrence count, derate or inducement, regeneration history and available freeze-frame data. Identify other related after-treatment faults before selecting a component.";
  choices=["Active fault with derate / warning","Active fault without drivability change","Multiple related after-treatment faults","Inactive / historic fault only"];
  second="Compare live data and operating conditions";secondInstruction="Review the relevant commanded and actual sensor values, temperatures, pressures, dosing state and regeneration status using the exact engine/calibration procedure. Compare only with OEM specifications for this vehicle.";
  third="Inspect the indicated subsystem";thirdInstruction="Use the OEM fault tree to inspect the supported sensor, pressure tubes, exhaust leaks, DEF quality/supply/dosing, connectors and harness routing as applicable. Do not force a regeneration or replace a component from the code alone.";
 }else if(routing.system==="electrical"){
  family="Electrical / sensor circuit";title="Circuit or sensor fault";
  first="Verify the exact circuit and fault conditions";instruction="Confirm the code definition, reporting controller, active status and applicable vehicle configuration. Identify the circuit from the correct wiring diagram; note related codes, symptoms and whether the fault is repeatable.";
  choices=["Fault is active and repeatable","Fault is intermittent","Only inactive / historic fault","Circuit and test procedure not yet identified"];
  second="Inspect connector, harness and circuit protection";secondInstruction="With the correct diagram, inspect the identified connector, terminal fit, corrosion, moisture, abrasion, pinching, splices and fuse/protection. Check the relevant power, ground and signal using the prescribed loaded test. Do not guess pin numbers or generic voltage/resistance limits.";
  third="Test the circuit at documented points";thirdInstruction="Follow the OEM pinpoint test. Record meter reference, key state, connected/disconnected load, test pins and actual values. Compare with the vehicle-specific specification and isolate one segment at a time.";
  }else if(["lubrication","cooling","drivetrain","braking"].includes(routing.system)){
  const plans={
   lubrication:["Engine lubrication","Confirm engine lubrication fault","Verify the engine oil level and condition as prescribed. For suspected loss of lubrication pressure, shut down safely; do not keep running the engine to reproduce a dangerous condition.","Check lubrication pressure or feedback","Use the OEM procedure to establish whether the fault concerns actual pressure or electrical feedback. Perform an authorized pressure test only when safe; record applicable limits.","Isolate lubrication defect","Follow the applicable pinpoint test for the documented fault, including sensor circuit or lubrication delivery as indicated. Do not operate with confirmed unsafe oil pressure."],
   cooling:["Cooling system","Confirm cooling-system fault","Confirm fluid level, temperature, relevant faults and safe test conditions. Allow the system to cool before opening any pressure cap.","Test the indicated cooling parameter","Compare applicable temperature, pressure or sensor data with OEM criteria. Perform only the authorized test for the identified fault; do not force overheating.","Isolate cooling-system defect","Distinguish coolant loss, flow, heat rejection, control and sensor feedback only as supported by the fault and measurements."],
   drivetrain:["Transmission / drivetrain","Confirm transmission fault and configuration","Identify the exact transmission, reporting controller, operating state and fault definition; verify applicable OEM procedure.","Compare transmission data","Use the authorized test for the indicated pressure, temperature, gear, speed, clutch or control parameter. Secure the vehicle against movement.","Isolate transmission defect","Distinguish actual mechanical/hydraulic response from input or electrical control using the exact transmission procedure. Do not assume internal failure."],
   braking:["Braking system","Confirm braking fault safely","Secure the vehicle against movement. Identify the braking architecture and reporting controller. Do not road-test a vehicle with an unresolved safety-critical braking fault.","Perform authorized stationary brake test","Follow the applicable OEM brake-system test with trained personnel and approved equipment. Record the actual pressure, sensor or control result and applicable limit.","Isolate braking-system defect","Use the exact brake-system procedure to distinguish the indicated supply, control, leakage or feedback issue. Do not bypass safety devices or return the truck to service with an unresolved braking fault."]
  };
  [family,first,instruction,second,secondInstruction,third,thirdInstruction]=plans[routing.system];title=family+" fault";choices=["Active and repeatable","Intermittent","Inactive / historic only","Definition or applicability uncertain"];
 }else if(routing.system==="air_boost"){
  family="Air / boost";title="Air-path or boost performance fault";
  first="Establish when the fault sets";instruction="Record engine load, RPM, ambient conditions, symptoms, derate, active status and freeze-frame data. Compare commanded and actual boost/airflow values under the same operating conditions.";
  choices=["Only under load","At idle / no load","Across operating range","Intermittent / not reproduced"];
  second="Inspect air and exhaust path";secondInstruction="Inspect intake restriction, charge-air piping and clamps, CAC leaks, exhaust leaks/restriction indicators and sensor connections. Use approved pressure/leak test limits for this engine.";
  third="Compare commanded and actual control";thirdInstruction="Review turbo actuator command/position and related sensor data using OEM procedures. Verify actuator setup and mechanical movement only as specified; do not infer turbo failure from the fault code alone.";
 }else{
  family="Fault-specific review";title="Verify and isolate this fault";
  first="Validate the code and complaint";instruction="Confirm the exact code format, manufacturer definition, reporting controller, active/inactive status, occurrence count and driver complaint. Check whether the code is current and repeatable.";
  choices=["Active and repeatable","Intermittent","Inactive / historic only","Definition or applicability uncertain"];
  second="Gather supporting live data";secondInstruction="Identify the data parameters and OEM pinpoint test associated with this fault. Record commanded versus actual values, operating conditions and the applicable vehicle-specific limits. Do not substitute generic thresholds.";
  third="Inspect and test the indicated system";thirdInstruction="Use the correct OEM diagnostic tree to inspect the supported system, wiring, connectors, mechanical components and related inputs. Change one variable at a time and document actual findings.";
 }
 return {title:"Diagnose "+code+" · "+title,category:family,caution:"This is an evidence-first diagnostic starting point generated from the code text and available catalog description. It is not an OEM fault tree. Verify code meaning, vehicle applicability, connector/pin information, test sequence and specifications with approved service information. A code alone does not prove a component has failed.",faultGuidance:true,routingVersion:3,system:routing.system,steps:[
  {id:"fault_confirm",title:first,instruction,test:"Code identity, reporting controller, active status and operating conditions",prompt:instruction,choices},
  {id:"fault_test",title:second,instruction:secondInstruction,test:second, prompt:secondInstruction,choices:secondChoices||["Abnormal result / discrepancy found","Test result within specification","Physical damage or connection issue found","Test not completed / information unavailable"]},
  {id:"fault_isolate",title:third,instruction:thirdInstruction,test:third,prompt:thirdInstruction,choices:["Fault isolated with repeatable evidence","Defect confirmed and corrected","Evidence points to another system","No defect isolated yet","Further OEM testing required"]},
  {id:"fault_verify",title:"Confirm cause and verify repair",instruction:"Record the physical cause only when supported by evidence, the repair performed and the before/after results. Recreate the original fault conditions where safe, rescan the reporting controller and confirm whether the fault returns.",test:"Before-and-after scan report and repeat of the original failure conditions",prompt:"Use the same operating conditions that originally set the code where safe; rescan the reporting controller and compare fault status.",choices:["Cause and repair verified","Repair complete; verification pending","Cause remains unconfirmed","Fault not currently present"],terminal:true}
 ]};
}
// A generated fault workflow belongs to the saved case, not to whatever
// workflow happens to be registered in this page's in-memory catalog.
function savedDccFlow(session){
 const id=session?.workflowId;
 if(typeof id!=="string"||session.product==="IronKnuckle WiringHound")return null;
 const generated=id.startsWith("fault_guidance_");
 const source=generated?session.guidedFaultFlows:workflows;
 const flow=source&&Object.hasOwn(source,id)?source[id]:null;
 return flow&&Array.isArray(flow.steps)&&flow.steps.length&&flow.steps.every(step=>step&&typeof step.id==="string"&&Array.isArray(step.choices))?flow:null;
}
function resumeSavedDcc(session){
 if(dccRecordIssue(session)||!savedDccFlow(session))return false;
 active=session;
 stepIndex=Math.max(0,Math.trunc(Number(session.currentStep)||0));
 restoreFaultGuidanceFlows(session);
 const flow=savedDccFlow(session);
 if(!flow){active=null;stepIndex=0;return false;}
 stepIndex=Math.min(stepIndex,flow.steps.length-1);
 return true;
}
function restoreFaultGuidanceFlows(session){
 for(const entry of Object.values(session?.entries||{}))for(const fault of entry?.faultCodes||[])correctLegacyEgrDefinition(fault,session.vehicle);
 if(prepareFaultEvidence(session)&&session===active&&isFaultInvestigation(session))stepIndex=0;
 Object.entries(session?.guidedFaultFlows||{}).forEach(([id,flow])=>{if(!flow||!Array.isArray(flow.steps))return;const fault=collectCaseFaults(session).map(row=>row.fault).find(f=>faultFlowKey(f)===id);if(flow.steps.some(s=>s.id==="fault_isolate")&&!flow.steps.find(s=>s.id==="fault_isolate").choices.includes("Defect confirmed and corrected"))flow.steps.find(s=>s.id==="fault_isolate").choices.splice(1,0,"Defect confirmed and corrected");const corrected=fault&&resolveExistingFaultGuidance(fault,session).plan;if(corrected?.routingVersion&&flow.routingVersion!==corrected.routingVersion){archiveFaultPlanEntries(session,id,flow.routingVersion);session.guidedFaultFlows[id]=corrected;flow=corrected;session.faultEvidenceReviewRequired=true;if(session.guidedFaultOutcomes?.[id]){session.supersededFaultOutcomes||={};session.supersededFaultOutcomes[id]=session.guidedFaultOutcomes[id];delete session.guidedFaultOutcomes[id];}if(session.verification==="verified")session.verification="pending";if(session.workflowId===id){session.currentStep=0;session.finishedEarly=false;session.status="in-progress";if(session===active)stepIndex=0;}}workflows[id]=flow;});
}
function isCurrentlyDiagnosing(fault){return Boolean(active?.activeFaultId&&fault?.id&&fault.id===active.activeFaultId);}
// Display the saved report separately from the technician's current scan.
function guidedScanEvidenceMarkup(step,flow){
 const found=currentGuidedFault();if(!found)return "";
 const {fault}=found,code=faultKey(fault.code),mack=String(active.vehicle?.make||"").toLowerCase().includes("mack");
 if(code==="P016F00"&&flow.steps?.[0]?.id==="p016f_confirm"||mack&&Object.hasOwn(MACK_UQLS_YELLOW_CODES,code))return "";
 // DEF electrical handoffs require a current scan status; allow confirmation at the exact electrical branch as well as intake.
 const defElectricalBranch=Boolean(step.defElectricalFocus&&step.defDeliveryBranch&&["def_pressure_feedback","def_pressure_pump"].includes(step.id));
 if(step.id!==flow.steps?.[0]?.id&&!defElectricalBranch)return "";
 const report=fault.reportEvidence;
 const reportFacts=report?[["Reported status",report.reportedSection||report.status||"unknown"],["Occurrences",report.occurrenceCount],["Last occurrence",report.lastOccurrence]].filter(([,value])=>value!==null&&value!==undefined&&value!==""):[];
 const status=fault.status||"unknown";
 const options=[["unknown","Not checked"],["active","Active"],["confirmed","Confirmed (OEM status)"],["intermittent","Intermittent"],["inactive","Inactive / historic"]];
 return '<section class="ik-scan-evidence" aria-label="Scan evidence"><div><b>Scan evidence</b>'+(report?'<dl>'+reportFacts.map(([label,value])=>'<div><dt>'+safe(label)+'</dt><dd>'+safe(value)+'</dd></div>').join("")+'</dl><small>Saved report retained. Report status is not a current scan.</small>':'<small>Record the status observed on the current scan.</small>')+'</div><div><label for="ikLiveScanStatus">Current scan status</label><select id="ikLiveScanStatus" data-guided-fault-status="'+safe(fault.id)+'">'+options.map(([value,label])=>'<option value="'+value+'" '+(status===value?"selected":"")+'>'+label+'</option>').join("")+'</select></div></section>';
}
function guidedRelatedReviewMarkup(step){
 const selected=currentGuidedFault()?.fault;if(!selected?.id)return "";
 const code=faultKey(selected.code);
 const def=step.id==="def_pressure_confirm",abs=(code==="U041500"&&["functional_network_confirm","functional_network_compare"].includes(step.id))||(["SPN790FMI9","SPN791FMI9","SPN792FMI9"].includes(code)&&["functional_wheel_confirm","functional_wheel_compare"].includes(step.id));
 if(!def&&!abs)return "";
 const rows=collectCaseFaults(active);
 // Existing correlation rules determine related candidates; retained report
 // status is kept distinct from current scan status.
 const reportRows=def?rows.filter(({fault})=>fault.status!=="inactive"&&fault.reportEvidence?.status==="active").map(row=>({...row,fault:{...row.fault,status:"unknown"}})):[];
 const groups=[...correlateFaults(rows,active.vehicle),...(def?correlateFaults(reportRows,active.vehicle):[])].filter(group=>group.kind===(def?"def-delivery-review":"abs-source-review")&&group.faults.some(f=>f.id===selected.id));
 const ids=new Set(groups.flatMap(group=>group.faults.map(f=>f.id)));ids.delete(selected.id);
 const related=rankFaults(rows,active.vehicle).filter(row=>ids.has(row.fault.id)).map(row=>({...row,index:rows.find(source=>source.fault===row.fault)?.index??row.index}));
 if(!related.length)return "";
 const title=def?"Possible related DEF faults":"Related ABS source-data review";
 const hint=def?"Review supply integrity and pressure behavior together. Confirm current status and actual system configuration; no shared cause or shared test credit is established.":"Check actual ABS availability and local wheel-speed data before judging the receiving EMS parameter. Confirm live status, installed ABS ECU and exact FMI meanings; retained report rows are historical context only. Keep each fault independent. Do not drive an unsafe vehicle.";
 return '<details class="details-card '+(def?"ik-related-def-review":"ik-related-abs-review")+'"><summary>'+title+' · '+related.length+' — '+related.map(row=>safe(row.fault.code)).join(" · ")+'</summary><div class="details-inner"><p class="small">'+hint+'</p>'+related.map(({fault,stepId,index,reason})=>'<div class="ik-related-def-row"><div><b>'+safe(fault.code)+'</b><small>'+safe(fault.controller)+' · '+safe(faultStatusLabel(fault))+'</small><small>'+safe(reason)+'</small></div><button type="button" class="btn" data-diagnose-fault="'+index+'" data-fault-step="'+safe(stepId)+'">Open fault</button></div>').join("")+'</div></details>';
}
function faultQueueShortcut(){
 const ranked=rankFaults(collectCaseFaults(active),active.vehicle);
 if(!ranked.length)return "";
 const next=ranked.find(row=>!row.verified&&!isCurrentlyDiagnosing(row.fault));
 return '<div class="ik-queue-shortcut"><button class="btn" type="button" id="showFaultQueue">Fault queue · '+ranked.length+'</button>'+(next&&!currentGuidedFault()?'<button type="button" class="btn" data-case-recommended>Review '+safe(next.fault.code)+'</button><small>'+safe(next.fault.status==="unknown"&&next.fault.reportEvidence?.status==="active"?"Report-active · verify live status":"Next suggested investigation")+'</small>':"")+'</div>';
}
function faultStatusLabel(f){return (f.status||"unknown")+(f.reportEvidence?" · report "+(f.reportEvidence.reportedSection||f.reportEvidence.status||"unknown"):"");}
function caseFaultsMarkup(){
 const faults=rankFaults(collectCaseFaults(active),active.vehicle);
 if(!faults.length)return "";
 const legacy=faults.some(({fault})=>fault.source==="Imported fault report"&&!fault.reportEvidence&&!fault.controller&&!fault.description);
 return '<div class="case-faults"><b>SUGGESTED DIAGNOSTIC ORDER</b><p class="small">Advisory only; open any fault. Verify relationships and scan status.</p>'+(legacy?'<p class="small">Older import lacks controller and report status. Read the original scan again to review corrected details for untouched faults. <button type="button" class="btn" data-open-case-report>Read report</button></p>':"")+correlationMarkup(collectCaseFaults(active),active.vehicle,true)+faults.map(({fault,stepId,index,reason,verified},order)=>'<div class="case-fault-row"><strong>'+safe(fault.code)+'</strong><small>'+safe(fault.description||interpretFaultCode([active.vehicle?.make,fault.code].filter(Boolean).join(' ')).description||'Definition not confirmed')+'</small><small>'+safe(fault.controller||"Controller not specified")+' · '+safe(faultStatusLabel(fault))+' · '+(verified?"Verified investigation":"Open investigation")+'</small><small>'+'Suggested #'+(order+1)+' · '+safe(reason)+'</small>'+(isCurrentlyDiagnosing(fault)?'<span>DIAGNOSING</span>':'<button class="btn" data-diagnose-fault="'+index+'" data-fault-step="'+safe(stepId)+'">OPEN</button>')+'</div>').join("")+'</div>';
}
function faultCodeMarkup(entry,stepId=""){
 const codes=Array.isArray(entry.faultCodes)?entry.faultCodes:[],retained=collectCaseFaults(active);
 return '<section class="fault-code-panel"><h3>FAULT CODES ATTACHED TO THIS STEP</h3><p class="small">'+(retained.length?retained.length+" case faults retained from intake or tracing. No need to reattach them at each step.":"Add or import the codes reported by the scan.")+'</p>'+(retained.length?'<button class="btn" type="button" data-show-case-faults>Open retained case faults · '+retained.length+'</button>':"")+'<div class="fault-code-list">'+(codes.length?codes.map((f,i)=>'<div class="fault-code-item"><div><b>'+safe(f.code)+'</b><small>'+safe(f.description||interpretFaultCode([active.vehicle?.make,f.code].filter(Boolean).join(' ')).description||'Definition not confirmed')+'</small><small>'+safe(f.controller||"Controller not specified")+' · '+safe(faultStatusLabel(f))+'</small></div><div class="case-actions"><button class="btn" data-diagnose-fault="'+i+'" data-fault-step="'+safe(stepId)+'">Diagnose this fault</button><button class="btn" data-edit-fault="'+i+'">Edit</button><button class="btn" data-remove-fault="'+i+'">Remove</button></div></div>').join(""):'<p class="small">'+(retained.length?"No additional codes captured at this step. Use the retained case faults above.":"No fault codes attached to this case yet.")+'</p>')+'</div><div class="fault-code-form"><input id="faultCode" placeholder="Start typing a fault code…" aria-label="Fault code" autocomplete="off"><div id="faultCodeSuggestions" class="fault-code-suggestions" role="listbox" aria-label="Matching fault codes" hidden></div><input id="faultController" placeholder="Reporting controller (optional)" aria-label="Reporting controller"><select id="faultStatus" aria-label="Fault status"><option value="active">Active</option><option value="inactive">Inactive / historic</option><option value="intermittent">Intermittent</option><option value="unknown">Unknown</option></select><button class="btn primary" id="addFaultCode">'+(editingFaultIndex===null?"Add fault code":"Save changes")+'</button></div><div id="faultInterpretation" class="fault-interpretation" aria-live="polite"><b>CODE INTERPRETATION</b><p>Enter a code to see the available interpretation.</p></div><details class="fault-importer"><summary>＋ IMPORT FAULT REPORT · PDF / PHOTO / SCREENSHOT</summary><p class="small" style="margin-top:8px">Choose a saved PDF or an image from your phone. Text is extracted in this browser; nothing is uploaded. Review every result before adding it to this investigation.</p><div class="fault-import-controls"><div class="field" style="margin:0"><label for="faultReportFile">Fault report file</label><input id="faultReportFile" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,text/plain,application/json,.pdf,.jpg,.jpeg,.png,.webp,.txt,.json"></div><button class="btn primary" id="extractFaultReport" type="button">Read report</button></div><p class="fault-import-status" id="faultImportStatus" role="status">Supports text-based PDFs and image/scanned reports. Large files may take longer.</p><div id="faultImportReview" class="fault-import-review"></div><div class="fault-import-actions" id="faultImportActions" hidden><button class="btn primary" id="addImportedFaults" type="button">Add selected faults to case</button><button class="btn primary" id="addImportedFaultsAndDiagnose" type="button">Add &amp; diagnose recommended</button><button class="btn" id="clearImportedFaults" type="button">Clear review</button></div></details><details class="review-fields"><summary>SUBMIT MISSING CODE / TECHNICIAN FINDING</summary><p class="submission-note">Saved only in this browser until you export it. This does not upload to IronKnuckle or make the entry trusted. Submissions remain pending review.</p><div class="submission-grid"><div class="field"><label for="submissionCode">Fault code / SPN</label><input id="submissionCode" placeholder="Prefills from code above"></div><div class="field"><label for="submissionType">Code family</label><select id="submissionType"><option value="unknown">Not sure</option><option value="obd2">Generic OBD-II</option><option value="j1939">J1939 SPN/FMI</option><option value="oem">OEM-specific</option></select></div><div class="field"><label for="submissionManufacturer">Manufacturer</label><input id="submissionManufacturer" placeholder="Mack, Volvo, Cummins..."></div><div class="field"><label for="submissionController">Reporting controller</label><input id="submissionController" placeholder="ECM, ACM, TCM..."></div><div class="field"><label for="submissionEngine">Engine / platform</label><input id="submissionEngine" placeholder="MP8, X15, DD15..."></div><div class="field"><label for="submissionYear">Model year</label><input id="submissionYear" inputmode="numeric" placeholder="2022"></div><div class="field wide"><label for="submissionEmissions">Emissions generation / calibration</label><input id="submissionEmissions" placeholder="EPA 2010, GHG17, calibration ID if known"></div><div class="field wide"><label for="submissionDescription">Code description (if known)</label><textarea id="submissionDescription" rows="2" placeholder="Your own words; do not paste restricted manual text."></textarea></div><div class="field wide"><label for="submissionSource">Public source / reference (optional)</label><input id="submissionSource" placeholder="Public URL, bulletin number, document title or source reference"></div><div class="field wide"><label for="submissionNotes">What did you observe?</label><textarea id="submissionNotes" rows="3" placeholder="Symptoms, active/inactive status, test conditions, measurements..."></textarea></div><div class="field"><label for="submissionCause">Confirmed cause (optional)</label><textarea id="submissionCause" rows="2" placeholder="Leave blank if unknown."></textarea></div><div class="field"><label for="submissionRepair">Repair performed (optional)</label><textarea id="submissionRepair" rows="2" placeholder="Leave blank if not verified."></textarea></div><div class="field wide"><label for="submissionVerification">Verification status</label><select id="submissionVerification"><option value="unverified">Not verified</option><option value="pending">Verification pending</option><option value="verified">Verified under original conditions</option><option value="unconfirmed">Cause not confirmed</option></select></div></div><div class="actions"><button class="btn primary" id="saveFaultSubmission" type="button">Save local submission</button><button class="btn" id="exportFaultSubmissions" type="button">Export submissions (<span id="faultSubmissionCount">0</span>)</button></div><p class="small" id="faultSubmissionStatus" role="status">No submission saved from this form yet.</p></details></section>';
}
function parseMeasurements(raw){const value=String(raw||"").trim();if(!value)return {};try{return JSON.parse(value)}catch{return {actual:value}}}
function focusDiagnosticTest(){document.querySelector("#work .step-focus:not(#fault-research)")?.scrollIntoView({block:"start",behavior:"instant"});}
function renderWork(){
 if(!active)return;
 restoreFaultGuidanceFlows(active);
 if(!document.body.classList.contains("case-active")||document.body.dataset.ikCaseId!==active.id){document.querySelector(".ik-case-tools").open=false;document.body.dataset.ikCaseId=active.id;}
 document.body.classList.add("case-active");editingFaultIndex=null;
 const flow=workflows[active.workflowId];stepIndex=Math.max(0,Math.min(stepIndex,flow.steps.length-1));const step=flow.steps[stepIndex],entryKey=faultEntryKey(active,step.id),entry=active.entries[entryKey]||{},outcome=faultOutcome(active);
 const evaluation=evaluateSession(active),brain=analyzeDiagnosticCase(active,flow.steps,{relatedCases:relatedDiagnosticCases()});
 const vehicle=[active.vehicle.year,active.vehicle.make,active.vehicle.model,active.vehicle.engine].filter(Boolean).join(" ")||"Vehicle configuration not entered";
 const requiredSteps=flow.steps.filter(s=>!s.optional);
 const recorded=requiredSteps.filter(s=>active.entries[faultEntryKey(active,s.id)]?.choice).length;
 const progress=Math.round(recorded/Math.max(1,requiredSteps.length)*100);
 const recommendation=brain.recommendation||{};
 const recommendationEvidenceMarkup=renderRecommendationEvidence(recommendation,"dcc");
 const focusedFault=currentGuidedFault()?.fault;
 // A complaint-led case can have retained scan faults before a guided fault is opened.
 // Reuse the case-code research panel; without a step reference these are reading aids only.
 const caseResearchCodes=focusedFault?[]:collectCaseFaults(active).map(({fault})=>fault.code).filter(Boolean);
 const symptomContext={workspace:"dcc",workflowId:active.workflowId,stepId:step.id};
 const caseSymptomLeads=focusedFault?[]:catalogSymptomCandidates(active.vehicle,symptomContext);
 const publishedStepRows=stepBulletins(focusedFault,active.vehicle,step,flow);
 const additionalPublishedCount=focusedFault?matchCatalogBulletins(active.vehicle,focusedFault.code,{stepReferences:publishedStepRows}).length:0;
 const libraryReferenceLabel="Technical Library references"+(additionalPublishedCount?" · "+additionalPublishedCount+" published lead"+(additionalPublishedCount===1?"":"s"):"");
 const existingMeasurements=entry.measurements||{};
 const measurementText=typeof existingMeasurements==="string"?existingMeasurements:(existingMeasurements.manualActual??(existingMeasurements.actual||existingMeasurements.raw||(Object.keys(existingMeasurements).length?JSON.stringify(existingMeasurements,null,2):"")));
 $("work").innerHTML=
 '<div class="ik-vehicle-strip">'+safe(vehicle)+'</div>'+recordedVehicleMarkup(active.vehicle)+
 '<div class="stephead"><div><div class="eyebrow">'+safe(flow.category)+'</div><div class="step-status '+(entry.choice?"":"pending")+'">'+(entry.choice?"RESULT RECORDED":"CURRENT TEST · ACTION REQUIRED")+'</div></div><span class="counter">'+(step.optional?"OPTIONAL BRANCH":"STEP "+(requiredSteps.findIndex(item=>item.id===step.id)+1)+" / "+requiredSteps.length)+'</span></div>'+
 faultResearchMarkup()+
 '<section class="step-focus ik-current-test" aria-labelledby="ikCurrentTestTitle"><div class="eyebrow">CURRENT DIAGNOSTIC TEST</div><h2 id="ikCurrentTestTitle">'+safe(step.title)+'</h2>'+faultQueueShortcut()+guidedScanEvidenceMarkup(step,flow)+guidedRelatedReviewMarkup(step)+renderStepBulletins(focusedFault,active.vehicle,step,flow,publishedStepRows)+(focusedFault?'<details class="details-card"><summary>'+safe(libraryReferenceLabel)+'</summary><div id="dccReviewedBulletins" class="case-card" aria-live="polite"></div></details>':(caseResearchCodes.length||caseSymptomLeads.length)?'<div id="dccCaseBulletinResearch" class="case-card"></div>':"")+renderTestVisual(step,active.workflowId,{fault:currentGuidedFault()?.fault,vehicle:active.vehicle,measurements:existingMeasurements})+renderStepActions(step)+renderOptionalTraining(active.workflowId,step)+(step.test&&step.test!==step.instruction?'<div class="case-card"><b>WHAT TO CHECK / MEASURE</b><p>'+safe(step.test)+'</p></div>':'')+(step.prompt&&step.prompt!==step.instruction&&step.prompt!==step.test?'<div class="case-card"><b>WHERE / HOW TO CHECK</b><p>'+safe(step.prompt)+'</p></div>':'')+'</section>'+
 faultResearchMarkup({identityOnly:true})+
 (recommendation.state==="hold"&&entry.choice?'<section class="guard" role="status"><b>Before continuing</b><p>'+safe(recommendation.reason||"Additional evidence is needed.")+'</p><p>'+safe(recommendation.action||"Review the selected observation.")+'</p></section>':"")+
 sharedInspectionMarkup(step)+sharedPowerReferenceMarkup(step)+aftertreatmentReferenceMarkup(step)+fuelReferenceMarkup(step)+focusedHandoffMarkup(active,step)+symptomHandoffAction(active,step)+renderEgtMeasurementPanel(step,existingMeasurements)+renderMackMeasurements(currentGuidedFault()?.fault,active.vehicle,step,existingMeasurements)+
 '<section class="step-result ik-test-result" aria-labelledby="ikTestResultTitle"><h3 id="ikTestResultTitle">WHAT DID YOU FIND?</h3><div class="choice-list">'+[...step.choices,...fuelIsolationChoices(active,step)].map((c,i)=>'<label class="choice"><input type="radio" name="choice" value="'+safe(c)+'" '+(entry.choice===c?"checked":"")+'><span>'+safe(c)+'</span></label>').join("")+'</div></section>'+
 '<details class="details-card"><summary>Add measurements (optional)</summary><div class="capture-card"><div class="field"><label for="measurements">Measurement / test conditions</label><textarea id="measurements" rows="2" placeholder="Example: 18.2 psi at idle, engine at operating temperature; test point...">'+safe(measurementText)+'</textarea></div><div class="small">Include units, operating state, test points and the applicable specification when relevant.</div></div></details>'+
 '<div class="ik-primary-actions"><button class="btn" id="prev" '+(stepIndex===0?"disabled":"")+'>← Previous</button><button class="btn primary" id="next">'+((step.terminal||stepIndex===flow.steps.length-1)?"Review outcome":"Save result & next →")+'</button></div>'+
 '<details class="details-card" '+(active.workflowId==="check_engine_light"&&step.id==="complaint"?"open":"")+'><summary>Fault codes / scan data</summary><div class="details-inner">'+faultCodeMarkup(entry,entryKey)+'</div></details>'+
 '<details class="details-card"><summary>Technician notes</summary><div class="details-inner"><div class="field"><label for="notes">What changed? What remains unknown?</label><textarea id="notes" rows="3" placeholder="Record observations, inspections and anything that may affect the next test...">'+safe(entry.notes||"")+'</textarea></div></div></details>'+ 
 '<details class="details-card" id="bulletinEvidence"><summary>Service bulletins / files</summary><div class="details-inner"><p class="small">Attach authorized service bulletins, campaigns or technical notices relevant to this active investigation. Files are stored privately with this case when signed in.</p><div class="field"><label for="bulletinNumber">Bulletin / campaign number</label><input id="bulletinNumber" placeholder="e.g. SB-XXXX / campaign number"></div><div class="field"><label for="bulletinTitle">Title / subject</label><input id="bulletinTitle" placeholder="Short description of the bulletin"></div><div class="field"><label for="bulletinSource">Source / publisher</label><input id="bulletinSource" placeholder="Mack / Volvo service portal, authorized source..."></div><div class="field"><label for="bulletinNote">Why it relates to this case</label><textarea id="bulletinNote" rows="2" placeholder="Relevant fault, symptom, condition or diagnostic direction"></textarea></div><div class="field"><label for="bulletinFile">Bulletin file (PDF or image, max 25 MB)</label><input id="bulletinFile" type="file" accept="application/pdf,image/jpeg,image/png,image/webp,text/plain,application/json"></div><button class="btn primary" type="button" id="uploadActiveBulletin">Attach bulletin to this case</button><p class="small" id="bulletinUploadStatus" role="status">Sign in to the private Case Vault to upload and sync attachments.</p><div id="activeBulletinList" class="library-list" style="margin-top:10px"><p class="small">Loading related bulletins…</p></div></div></details>'+

 (flow.faultGuidance?'<button class="btn ik-return-case" id="returnToCase">← Return to case faults</button>':"")+
 '<details class="ik-case-context" '+(!flow.faultGuidance&&active.workflowId==="check_engine_light"?"open":"")+'><summary>Case faults, history &amp; tools</summary><div class="guided-actions ik-secondary-actions"><button class="btn" id="finishEarly">Finish / review case</button><button class="btn" id="export">Export case</button><button class="btn" id="openVault">Case Vault</button><button class="btn" id="new">New investigation</button></div>'+
 '<section class="case-summary"><div class="case-summary-top"><strong>ACTIVE INVESTIGATION</strong><span class="status">'+safe((active.status||"in-progress").replaceAll("-"," ").toUpperCase())+'</span></div><div class="case-meta">'+safe(vehicle)+' · '+safe(flow.title)+'</div>'+(active.workflowGeneratedFromComplaint?'<div class="workflow-recommendation"><strong>PATH GENERATED FROM COMPLAINT</strong> — '+safe(active.workflowReason||'Automatic complaint classification')+'</div>':'')+'<div class="case-complaint"><b>Complaint:</b> '+safe(active.complaint||"Not recorded")+'</div><button type="button" class="btn" data-ik-handoff>Transfer saved findings to WiringHound</button>'+handoffReferenceMarkup(active.handoffReference)+caseFaultsMarkup()+(active.faultEvidenceReviewRequired?'<p class="small caution" role="status">Older fault findings had uncertain investigation identity. They remain saved for reference; repeat applicable tests before using them as proof.</p>':"")+'<div class="case-progress-label"><span>'+recorded+' of '+requiredSteps.length+' required stages recorded</span><span>'+progress+'%</span></div><div class="progress" style="margin:6px 0 0"><i style="width:'+progress+'%"></i></div></section></details>'+
 '<details class="details-card"><summary>Diagnostic reasoning / similar cases</summary><div class="details-inner"><section class="brain"><h3>IRONKNUCKLE GUIDANCE // '+safe(brain.status.replaceAll("-"," ").toUpperCase())+'</h3><p><b>Vehicle context:</b> '+safe([brain.vehicleContext.identity.year,brain.vehicleContext.identity.make,brain.vehicleContext.identity.model,brain.vehicleContext.identity.engineManufacturer,brain.vehicleContext.identity.engineModel].filter(Boolean).join(" ")||"Incomplete")+' · '+safe(brain.vehicleContext.platformName)+' · '+safe(brain.vehicleContext.identityStatus.replaceAll("-"," "))+' · OEM applicability not yet verified</p><p><b>Specialist:</b> '+safe(brain.specialist.name)+'</p><p><b>Recommended next test:</b> '+safe(recommendation.stepTitle||evaluation.nextActions.join(" ")||"Record the first observation.")+'</p><p><b>What to do:</b> '+safe(recommendation.action||evaluation.headline)+'</p><p><b>Why this recommendation:</b> '+safe(recommendation.explanation||recommendation.reason||evaluation.headline)+'</p>'+recommendationEvidenceMarkup+'<p><b>Evidence:</b> '+brain.evidence.stagesWithObservations+' observations · '+brain.evidence.stagesWithMeasurements+' measured stages · '+brain.evidence.faultCodeCount+' fault codes</p>'+(brain.vehicleContext.missing.length?'<p><b>Vehicle details still needed:</b> '+safe(brain.vehicleContext.missing.join(", "))+'</p>':"")+(brain.crossSystemSignals.length?'<div class="caution"><b>CROSS-SYSTEM REVIEW</b>'+brain.crossSystemSignals.map(x=>'<p><b>'+safe(x.title)+'</b><br>'+safe(x.action)+'</p><p class="small">Use Transfer saved findings above to continue in WiringHound.</p>').join("")+'</div>':"")+(brain.fieldCaseReferences.length?'<div class="caution"><b>RELATED FIELD OBSERVATION · REFERENCE ONLY</b>'+brain.fieldCaseReferences.map(x=>'<p><b>'+safe(x.title)+'</b><br>'+safe(x.repairPerformed)+'<br>'+safe(x.matchReason)+'</p>').join("")+'</div>':"")+(brain.verifiedCaseMatches.length?'<div class="caution"><b>SIMILAR VERIFIED CASES</b>'+brain.verifiedCaseMatches.map(x=>'<p><b>'+safe(x.title)+'</b><br>Cause: '+safe(x.rootCause)+'<br>Repair: '+safe(x.repairPerformed)+'<br>'+safe(x.matchReason)+'<br>'+safe(x.caveat)+'</p>').join("")+'</div>':'<p class="small">No closely matching verified cases found. Unrelated cases remain hidden.</p>')+'<details style="margin-top:10px"><summary class="small">Safety, specifications & guidance limitations</summary><p class="caution">'+safe(brain.caution||flow.caution)+'</p><p class="small">'+safe(brain.limitations.join(" "))+'</p></details></section></div></details>'+
 ((step.terminal||stepIndex===flow.steps.length-1)||active.finishedEarly?'<section class="review-fields"><h3>'+(flow.faultGuidance?"FAULT OUTCOME // TECHNICIAN REVIEW":"CASE OUTCOME // TECHNICIAN REVIEW")+'</h3><div class="field"><label for="rootCause">Observed / confirmed root cause</label><textarea id="rootCause" placeholder="What physical fault did you find? Leave blank if not confirmed.">'+safe(outcome.rootCause||"")+'</textarea></div><div class="field"><label for="repairPerformed">Repair performed</label><textarea id="repairPerformed" placeholder="What was repaired or replaced?">'+safe(outcome.repairPerformed||"")+'</textarea></div><div class="field"><label for="verification">Verification result</label><select id="verification"><option value="unverified" '+((outcome.verification||"unverified")==="unverified"?"selected":"")+'>Not yet verified</option><option value="pending" '+(outcome.verification==="pending"?"selected":"")+'>Verification pending</option><option value="verified" '+(outcome.verification==="verified"?"selected":"")+'>Repair verified under original conditions</option><option value="unconfirmed" '+(outcome.verification==="unconfirmed"?"selected":"")+'>Cause remains unconfirmed</option></select></div><div class="actions"><button class="btn primary" id="saveOutcome">Save case outcome</button></div></section>':"")+
 '<p class="small">Your entries are saved when you select Save result & next or save the case outcome. A recorded observation is not an automatic diagnosis.</p>';
 bindEgtMeasurementPanel($("work"));bindMackMeasurements($("work"),currentGuidedFault()?.fault,active.vehicle,step);
 mountApprovedSpecLimits($("work"),active.vehicle,diagnosticStepReference("dcc",step,flow.routingVersion||0),mackMeasurementFields(currentGuidedFault()?.fault,active.vehicle,step).map(label=>({id:label,label,unit:""})));
 const fuelReadings=$("work").querySelector(".ik-mack-readings");
 if(fuelReadings&&$("work").querySelector("[data-illustration=\"fuel-system\"]")){
  const refreshFuel=()=>{const figure=$("work").querySelector("[data-illustration=\"fuel-system\"]");if(!figure)return;const markup=renderFuelDiagnosticVisual(step,active.workflowId,{fault:currentGuidedFault()?.fault,vehicle:active.vehicle,measurements:readMackMeasurements($("work"),{},currentGuidedFault()?.fault,active.vehicle,step)});if(markup)figure.outerHTML=markup;};
  fuelReadings.addEventListener("input",refreshFuel);fuelReadings.addEventListener("change",refreshFuel);
 }
 if($("useFuelReference"))$("useFuelReference").onclick=()=>reuseFuelReference(step);
async function refreshBulletinAttachments(){
 const box=$("activeBulletinList");if(!box||!active)return;
 const metadata=Array.isArray(active.relatedBulletins)?active.relatedBulletins:[];
 const publicRefs=metadata.filter(item=>item?.url);
 const publicMarkup=publicRefs.map(item=>'<article class="case-card"><b>'+safe(item.number||item.title||"Public service reference")+'</b><p>'+safe(item.title||"Public OEM search result")+'</p>'+(item.source?'<p>Source: '+safe(item.source)+'</p>':'')+(item.note?'<p>'+safe(item.note)+'</p>':'')+'<div class="case-actions"><a class="btn" href="'+safe(item.url)+'" target="_blank" rel="noopener noreferrer">Open public source ↗</a><span class="small">Public link · verify revision and applicability</span></div></article>').join("");
 if(!window.IronKnuckleCloud?.getActiveCaseAttachments){box.innerHTML=publicMarkup||'<p class="small">Private cloud attachment service is unavailable. Your case notes remain local.</p>';return}
 try{
  const files=await window.IronKnuckleCloud.getActiveCaseAttachments(active,"service_bulletin");
  const fileMarkup=files.map(file=>{
   const detail=metadata.find(item=>item.attachmentId===file.id)||{};
   return '<article class="case-card"><b>'+safe(detail.number||file.original_name)+'</b><p>'+safe(detail.title||file.original_name)+'</p>'+(detail.source?'<p>Source: '+safe(detail.source)+'</p>':'')+(detail.note?'<p>'+safe(detail.note)+'</p>':'')+'<div class="case-actions">'+(file.signedUrl?'<a class="btn" href="'+safe(file.signedUrl)+'" target="_blank" rel="noopener noreferrer">Open bulletin</a>':'<span class="small">Preview link unavailable</span>')+'<span class="small">'+Math.ceil((file.size_bytes||0)/1024)+' KB · Private attachment</span></div></article>';
  }).join("");
  box.innerHTML=publicMarkup+fileMarkup||'<p class="small">No related bulletins attached yet.</p>';
 }catch(error){box.innerHTML=publicMarkup+'<p class="small">Could not load private attachments: '+safe(error.message||error)+'</p>'}
}
const faultPreview=()=>{const manufacturer=$("make")?.value||"";const result=interpretFaultCode((manufacturer?manufacturer+" ":"")+$("faultCode").value);$("faultInterpretation").innerHTML='<b>'+safe(result.title)+'</b><p>'+safe(result.description)+'</p>'+(result.detail?'<p>'+safe(result.detail)+'</p>':"")+(result.confidence?'<p class="source">Confidence: '+safe(result.confidence)+'</p>':"")+(result.source?'<p class="source">Source: '+safe(result.source)+'</p>':"")+(result.sourceUrl?'<p class="source"><a href="'+safe(result.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Open source reference ↗</a></p>':"")+(result.scope?'<p class="source">Scope: '+safe(result.scope)+'</p>':"")+(result.caution?'<p class="caution">'+safe(result.caution)+'</p>':"");};
 const faultInput=$("faultCode"),suggestionBox=$("faultCodeSuggestions");
 const renderFaultSuggestions=()=>{
  const query=faultInput.value.trim();
  const matches=searchFaultSuggestions(query,8);
  suggestionBox.innerHTML="";
  if(!query||!matches.length){suggestionBox.hidden=true;return;}
  const note=document.createElement("div");note.className="fault-code-suggestion-note";
  note.textContent=matches.length===8?"Matching catalog entries · showing up to 8":"Matching catalog entries";
  suggestionBox.append(note);
  matches.forEach(item=>{
   const button=document.createElement("button");button.type="button";button.className="fault-code-suggestion";button.setAttribute("role","option");
   const code=document.createElement("strong");code.textContent=item.code;
   const description=document.createElement("small");description.textContent=[item.manufacturer,item.description].filter(Boolean).join(" · ");
   button.append(code,description);
   button.addEventListener("click",()=>{
    faultInput.value=item.code;suggestionBox.hidden=true;faultPreview();
    $("submissionCode").value=item.code;
   });
   suggestionBox.append(button);
  });
  suggestionBox.hidden=false;
 };
 const publicSearchButton=$("searchPublicBulletins");
 if(publicSearchButton)publicSearchButton.onclick=async()=>{
  const code=$("faultCode").value.trim(),manufacturer=$("oemSearchMake").value.trim(),year=$("oemSearchYear").value.trim(),model=$("oemSearchModel").value.trim();
  const status=$("publicBulletinStatus"),resultsBox=$("publicBulletinResults");
  if(!code||!manufacturer){status.textContent="Enter both a fault code and manufacturer first.";return;}
  publicSearchButton.disabled=true;status.textContent="Searching public bulletin indexes…";resultsBox.replaceChildren();
  try{
   const response=await fetch("https://wpxvaqmzxhxlrutklypm.supabase.co/functions/v1/public-oem-search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({manufacturer,code,year,model})});
   const payload=await response.json();
   if(!response.ok)throw new Error(payload.error||"Public source search failed.");
   status.textContent=payload.results.length+" public result(s) found. Search provider: "+payload.searchProvider+". Results are leads, not verified service instructions.";
   payload.results.forEach(item=>{
    const card=document.createElement("article");card.className="case-card";
    const title=document.createElement("b");title.textContent=item.title||item.host||"Public result";
    const meta=document.createElement("p");meta.textContent=[item.sourceType,item.host].filter(Boolean).join(" · ");
    const snippet=document.createElement("p");snippet.textContent=item.snippet||"No search snippet available. Open the source to inspect the document.";
    const actions=document.createElement("div");actions.className="case-actions";
    const link=document.createElement("a");link.className="btn";link.href=item.url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="Open source ↗";
    const attach=document.createElement("button");attach.type="button";attach.className="btn";attach.textContent="Attach reference to case";
    attach.onclick=()=>{
     active.relatedBulletins=Array.isArray(active.relatedBulletins)?active.relatedBulletins:[];
     if(active.relatedBulletins.some(ref=>ref.url===item.url)){attach.textContent="Already attached";attach.disabled=true;return;}
     active.relatedBulletins.push({url:item.url,title:item.title||"Public service reference",source:item.host||item.sourceType,number:"",note:"Discovered from public search for "+manufacturer+" "+code+". Search snippet is not verified evidence.",searchQuery:item.query,discoveredAt:payload.searchedAt,publicSource:true});
     saveCurrent();attach.textContent="Attached to case";attach.disabled=true;refreshBulletinAttachments();
    };
    actions.append(link,attach);card.append(title,meta,snippet,actions);resultsBox.append(card);
   });
   if(!payload.results.length){
    const empty=document.createElement("p");empty.className="small";empty.textContent="No indexed results returned. Try the broader search link or check the code and manufacturer.";
    const fallback=document.createElement("a");fallback.href=payload.fallbackSearchUrl;fallback.target="_blank";fallback.rel="noopener noreferrer";fallback.textContent="Open broader web search ↗";empty.append(document.createTextNode(" "),fallback);resultsBox.append(empty);
   }
  }catch(error){status.textContent="Could not complete public search: "+(error.message||error)+". You can still search the web manually."; }
  finally{publicSearchButton.disabled=false;}
 };
 faultInput.addEventListener("input",()=>{faultPreview();renderFaultSuggestions();});
 faultInput.addEventListener("focus",renderFaultSuggestions);
 faultInput.addEventListener("keydown",event=>{
  if(event.key==="Escape")suggestionBox.hidden=true;
  if(event.key==="Enter"&&!suggestionBox.hidden){
   const first=suggestionBox.querySelector("button");if(first){event.preventDefault();first.click();}
  }
 });
 document.addEventListener("click",event=>{if(!suggestionBox.contains(event.target)&&event.target!==faultInput)suggestionBox.hidden=true;});
 faultPreview();
 let importedFaultRows=[];
 const importStatus=$("faultImportStatus"),importReview=$("faultImportReview"),importActions=$("faultImportActions");
 const clearImportReview=()=>{importedFaultRows=[];importReview.innerHTML="";importActions.hidden=true;};
 const renderImportReview=()=>{
  importReview.innerHTML="";
  importedFaultRows.forEach((row,index)=>{
   const card=document.createElement("div");card.className="fault-import-row"+(row.duplicate?" duplicate":"");
   const check=document.createElement("input");check.type="checkbox";check.dataset.importSelect=String(index);check.checked=!row.duplicate;check.disabled=!!row.duplicate;check.setAttribute("aria-label","Select "+row.code);
   const body=document.createElement("div"),title=document.createElement("b"),meta=document.createElement("div");
   title.textContent=row.code+(row.duplicate?" · ALREADY IN CASE":row.repair?" · UPDATE INCOMPLETE IMPORT":"");meta.className="row-meta";meta.textContent=row.duplicate?"Matching code/controller already exists in this investigation.":(row.repair?"Repair the earlier incomplete record · ":"")+(row.controller||"Controller unknown")+" · report "+(row.reportEvidence.reportedSection||row.reportEvidence.status)+" · "+row.reason;
   const code=document.createElement("input");code.type="text";code.value=row.code;code.dataset.importCode=String(index);code.setAttribute("aria-label","Fault code");
   const description=document.createElement("textarea");description.value=row.description||"";description.placeholder="Description from report (editable)";description.dataset.importDescription=String(index);description.setAttribute("aria-label","Fault description");
   const row2=document.createElement("div");row2.className="row2";
   const controller=document.createElement("input");controller.type="text";controller.placeholder="Controller (optional)";controller.value=row.controller||"";controller.dataset.importController=String(index);controller.setAttribute("aria-label","Controller");
   const status=document.createElement("select");status.dataset.importStatus=String(index);status.setAttribute("aria-label","Current fault status (verify live scan)");
   [["unknown","Unknown"],["active","Active"],["inactive","Inactive / historic"],["intermittent","Intermittent"]].forEach(([value,label])=>{const option=document.createElement("option");option.value=value;option.textContent=label;status.append(option)});
   status.value=row.status||"unknown";row2.append(controller,status);body.append(title,meta,code,description,row2);card.append(check,body);importReview.append(card);
  });
  importActions.hidden=!importedFaultRows.length;
 };
 $("extractFaultReport").onclick=async()=>{
  const file=$("faultReportFile").files?.[0];if(!file){importStatus.textContent="Choose a PDF or image first.";return;}
  if(file.size>20*1024*1024){importStatus.textContent="File is larger than 20 MB. Save a smaller PDF or image and try again.";return;}
  clearImportReview();$("extractFaultReport").disabled=true;
  try{
   importStatus.textContent="Reading "+file.name+"…";
   const extracted=await extractFaultReport(file,{onProgress:message=>{importStatus.textContent=message;}});
   const batchId=globalThis.crypto?.randomUUID?.()||String(Date.now())+"-"+Math.random();
   importedFaultRows=rankFaults(parseFaultReportText(extracted.text).map(row=>({fault:{...row,status:"unknown",reportEvidence:{status:row.status,reportedSection:row.reportedSection,firstOccurrence:row.firstOccurrence,lastOccurrence:row.lastOccurrence,occurrenceCount:row.occurrenceCount,code:row.code,controller:row.controller,source:"reviewed report metadata",reportBatchId:batchId,currentStatusVerified:false}}})),active.vehicle).map(({fault,reason})=>({...fault,reason}));
   const existing=collectCaseFaults(active).map(row=>row.fault);
   const duplicateIndexes=findFaultDuplicates(importedFaultRows,existing),repairs=findLegacyReportRepairs(importedFaultRows,existing);
   importedFaultRows=importedFaultRows.map((row,index)=>({...row,repair:repairs.has(index),duplicate:duplicateIndexes.has(index)&&!repairs.has(index)}));
   if(!importedFaultRows.length)importStatus.textContent="No recognizable P-codes, SPNs or SPN/FMI entries found. Try a clearer image or a PDF with selectable text.";
   else{
    renderImportReview();
    const repairCount=importedFaultRows.filter(row=>row.repair).length,newCount=importedFaultRows.filter(row=>!row.duplicate&&!row.repair).length;
    importStatus.textContent=importedFaultRows.length+" candidate(s) extracted from "+extracted.sourceKind+". "+newCount+" new; "+repairCount+" incomplete to update; "+(importedFaultRows.length-newCount-repairCount)+" duplicate(s) marked and excluded. Proposed order shown; verify present scan status.";
   }
  }catch(error){importStatus.textContent="Could not read this report: "+error.message+" You can still add codes manually.";}
  finally{$("extractFaultReport").disabled=false;}
 };
 const commitImportedFaults=(launch=false)=>{
  const selected=[...importReview.querySelectorAll("[data-import-select]:checked")].map(input=>Number(input.dataset.importSelect));
  if(!selected.length){importStatus.textContent="Select at least one new fault to add.";return;}
  const pending=[],pendingRepairs=[];
  const existing=collectCaseFaults(active).map(x=>x.fault),repairs=findLegacyReportRepairs(importedFaultRows,existing);
  for(const index of selected){
   const row=importedFaultRows[index];if(!row||row.duplicate)continue;
   const code=importReview.querySelector('[data-import-code="'+index+'"]')?.value.trim()||"";
   const parsed=parseFaultIntake(code),tuple=code.match(/^(\d{1,3})\s*\/\s*(\d{1,6})\s*\/\s*(\d{1,2})$/);
   if(!(parsed.codes.length===1&&!parsed.unrecognized.length)&&!(tuple&&+tuple[1]<=253&&+tuple[2]<=524287&&+tuple[3]<=31)){importStatus.textContent="Review the exact fault code before adding.";return;}
   const controller=importReview.querySelector('[data-import-controller="'+index+'"]')?.value.trim()||"";
   const description=sanitizeFaultDescription(importReview.querySelector('[data-import-description="'+index+'"]')?.value);
   const status=importReview.querySelector('[data-import-status="'+index+'"]')?.value||"unknown";
   const same=faultKey(code)===faultKey(row.code)&&controller.toUpperCase()===row.controller.toUpperCase();
   const repair=row.repair&&same?repairs.get(index):null;
   if(row.repair&&!repair){importStatus.textContent="The matching incomplete record or reporting identity changed. Review the report again.";return;}
   if(!repair&&findFaultDuplicates([{code,controller}],[...existing,...pending,...pendingRepairs.map(r=>r.updated)]).has(0))continue;
   const updated={id:"fault-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8),code,controller,status,description,source:"Imported fault report",...(same?{reportEvidence:row.reportEvidence}:{}),...(status!=="unknown"?{statusObservedAt:new Date().toISOString()}:{}),importedAt:new Date().toISOString()};
   if(repair)pendingRepairs.push({prior:repair,updated});else pending.push(updated);
  }
  for(const {prior,updated} of pendingRepairs)Object.assign(prior,updated);
  const list=active.entries[entryKey]?.faultCodes||[];
  active.entries[entryKey]={...(active.entries[entryKey]||entry),faultCodes:[...list,...pending]};saveCurrent();
  if(launch){const next=rankFaults(collectCaseFaults(active),active.vehicle).find(x=>!x.verified&&!isCurrentlyDiagnosing(x.fault)&&(x.fault.status==="active"||x.fault.status==="confirmed"||x.fault.status==="intermittent"||(x.fault.status==="unknown"&&x.fault.reportEvidence?.status==="active")));if(next){launchFaultGuidanceFor(next.stepId,next.index);return;}}
  renderWork();const queue=$("work").querySelector(".ik-case-context");if(queue){queue.open=true;queue.scrollIntoView({block:"start",behavior:"instant"});}
 };
 $("addImportedFaults").onclick=()=>commitImportedFaults();
 $("addImportedFaultsAndDiagnose").onclick=()=>commitImportedFaults(true);
 $("clearImportedFaults").onclick=()=>{clearImportReview();importStatus.textContent="Review cleared. The original report was not uploaded or stored.";};
 $("submissionCode").value=$("faultCode").value;
 $("faultCode").addEventListener("input",()=>{if(!$("submissionCode").dataset.edited)$("submissionCode").value=$("faultCode").value;});
 $("submissionCode").addEventListener("input",()=>{$("submissionCode").dataset.edited="1";});
 $("faultSubmissionCount").textContent=String(getFaultSubmissionCount());
 $("saveFaultSubmission").onclick=()=>{
   try{
     const item=saveFaultSubmission({
       code:$("submissionCode").value||$("faultCode").value,
       codeType:$("submissionType").value,manufacturer:$("submissionManufacturer").value,
       controller:$("submissionController").value,engineFamily:$("submissionEngine").value,
       modelYear:$("submissionYear").value,emissions:$("submissionEmissions").value,
       description:$("submissionDescription").value,source:$("submissionSource").value,
       notes:$("submissionNotes").value,rootCause:$("submissionCause").value,
       repair:$("submissionRepair").value,verification:$("submissionVerification").value
     });
     $("faultSubmissionCount").textContent=String(getFaultSubmissionCount());
     $("faultSubmissionStatus").textContent="Saved "+item.code+" locally as pending review. Export the queue to share it for review.";
   }catch(error){alert(error.message);}
 };
 $("exportFaultSubmissions").onclick=()=>download("ironknuckle-fault-submissions.json",exportFaultSubmissions());
 $("addFaultCode").onclick=()=>{
 const code=$("faultCode").value.trim();
 if(!code){alert("Enter a fault code first.");$("faultCode").focus();return}
 const list=Array.isArray(active.entries[entryKey]?.faultCodes)?active.entries[entryKey].faultCodes:[];
 const manufacturer=String(active?.vehicle?.make||"").trim();
 const interpreted=interpretFaultCode((manufacturer?manufacturer+" ":"")+code),prior=editingFaultIndex===null?null:list[editingFaultIndex];
 const item=correctCaseFaultIdentity(active,prior,{code,description:interpreted.description||"",controller:$("faultController").value.trim(),status:$("faultStatus").value,confidence:interpreted.confidence||"unverified",source:interpreted.source||"",sourceUrl:interpreted.sourceUrl||""},"fault-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,8));
 const targetIndex=editingFaultIndex===null?list.length:editingFaultIndex;
 if(editingFaultIndex===null)list.push(item);else list[editingFaultIndex]=item;
 active.entries[entryKey]={...(active.entries[entryKey]||entry),faultCodes:list};
 editingFaultIndex=null;saveCurrent();if(active.workflowId==="check_engine_light"&&step.id==="complaint"){renderWork();return}launchFaultGuidanceFor(entryKey,targetIndex);
};
document.querySelectorAll("[data-edit-fault]").forEach(button=>button.onclick=()=>{
 const item=(active.entries[entryKey]?.faultCodes||[])[Number(button.dataset.editFault)];if(!item)return;
 editingFaultIndex=Number(button.dataset.editFault);$("faultCode").value=item.code||"";$("faultController").value=item.controller||"";$("faultStatus").value=item.status||"unknown";$("addFaultCode").textContent="Save changes";faultPreview();$("faultCode").focus();
});
document.querySelectorAll("[data-remove-fault]").forEach(button=>button.onclick=()=>{
 const list=active.entries[entryKey]?.faultCodes||[];list.splice(Number(button.dataset.removeFault),1);
 if(editingFaultIndex!==null&&editingFaultIndex===Number(button.dataset.removeFault))editingFaultIndex=null;
 active.entries[entryKey].faultCodes=list;saveCurrent();renderWork();
});

 $("finishEarly").onclick=()=>{const measurements=readMackMeasurements($("work"),readEgtMeasurements($("work"),parseMeasurements($("measurements").value)),currentGuidedFault()?.fault,active.vehicle,step);const choice=document.querySelector("input[name=choice]:checked")?.value||"";recordStep(active,stepIndex,{choice,measurements,notes:$("notes").value});if(!choice){active.entries[entryKey].skipped=true;active.entries[entryKey].skippedAt=new Date().toISOString()}active.currentStep=stepIndex;active.finishedEarly=true;active.status="ready-for-review";active.conclusion="Technician finished before all suggested steps were needed.";saveCurrent();renderWork()};
$("prev").onclick=()=>{stepIndex=Math.max(0,stepIndex-1);renderWork();focusDiagnosticTest()};
$("next").onclick=()=>{const choice=document.querySelector('input[name="choice"]:checked')?.value||"";const measurements=readMackMeasurements($("work"),readEgtMeasurements($("work"),parseMeasurements($("measurements").value)),currentGuidedFault()?.fault,active.vehicle,step);recordStep(active,stepIndex,{choice,measurements,notes:$("notes").value});if(!choice){active.entries[entryKey].skipped=true;active.entries[entryKey].skippedAt=new Date().toISOString()}const wasSkipped=!choice;if(wasSkipped){active.currentStep=stepIndex;active.status="in-progress";saveCurrent();renderWork();const hint=document.createElement("p");hint.className="small";hint.textContent="Stage saved as incomplete. Select an observation when the test is complete.";hint.setAttribute("role","status");$("work").prepend(hint);return}const updatedBrain=analyzeDiagnosticCase(active,flow.steps,{relatedCases:relatedDiagnosticCases()});const recommendation=updatedBrain.recommendation||{};const targetIndex=flow.steps.findIndex(item=>item.id===recommendation.stepId);if(recommendation.state==="review"){active.status="ready-for-review";active.conclusion="Diagnostic review required; no automatic diagnosis.";}else if(recommendation.state==="hold"){active.status="in-progress";active.conclusion="Diagnostic progression held for additional evidence.";}else{active.status="in-progress";active.conclusion="Next stage selected from recorded evidence.";}stepIndex=targetIndex>=0?targetIndex:stepIndex;active.currentStep=stepIndex;saveCurrent();renderWork();focusDiagnosticTest();};
$("export").onclick=()=>download("ironknuckle-case-"+active.id+".json",exportSession(active));
if($("saveOutcome"))$("saveOutcome").onclick=()=>{
 const result={rootCause:$("rootCause").value.trim(),repairPerformed:$("repairPerformed").value.trim(),verification:$("verification").value};
 const brain=analyzeDiagnosticCase(active,flow.steps,{relatedCases:relatedDiagnosticCases()});
 const evidenceGatedSymptomCase=active.workflowId==="aftertreatment_fault"&&(Object.keys(active.entries||{}).some(id=>id.startsWith("after_ahi_"))||(ahiMake(active.vehicle?.make)&&active.entries?.complaint?.choice==="PTT Error 43 confirmed during service regeneration"));
 if(result.verification==="verified"&&(!result.rootCause||!result.repairPerformed||(evidenceGatedSymptomCase&&(brain.recommendation?.state!=="review"||brain.recommendation?.verificationEligible!==true))||((isFaultInvestigation(active)||active.workflowId==="hard_start")&&(brain.recommendation?.state!=="review"||brain.recommendation?.verificationEligible===false)))){result.verification="pending";$("verification").value="pending";alert("Record cause, repair and the applicable verification observation before marking verified.");}
 if(isFaultInvestigation(active)){active.guidedFaultOutcomes||={};active.guidedFaultOutcomes[active.workflowId]=result;active.status="in-progress";}else{Object.assign(active,result);active.status=result.verification==="verified"?"confirmed":result.verification==="unconfirmed"?"needs-more-evidence":"ready-for-review";}
 saveCurrent();alert(isFaultInvestigation(active)?"Fault outcome saved. The overall case remains open.":"Case outcome saved to the Diagnostic Case Library.");};
$("openVault").onclick=()=>{document.body.classList.remove("case-active");$("cloudVaultPanel").open=true;$("cloudVaultPanel").scrollIntoView({behavior:"smooth",block:"start"})};
$("new").onclick=()=>{active=null;document.body.classList.remove("case-active");resetDccIntake();document.querySelector(".ik-case-tools").open=true;$("work").innerHTML='<div class="empty">Start another investigation from the left panel.</div>'};
refreshBulletinAttachments();
 mountReviewedBulletins($("dccReviewedBulletins"),active.vehicle,focusedFault?.code,{currentTest:true,stepRef:diagnosticStepReference("dcc",step,flow.routingVersion||0),stepReferences:publishedStepRows});
 mountBulletinSearch($("dccCaseBulletinResearch"),active.vehicle,caseResearchCodes,null,symptomContext);
}

function openWiringWithComplaint(){if(!applyReviewedIntakeReport({allowEmpty:true}))return;const plan=intakePlan();if(plan.unrecognized.length){alert("Review unrecognized fault input before transferring.");return;}sendIntakeHandoff(plan.ranked.map(row=>row.fault))}$("start").onclick=start;$("openWiring").onclick=openWiringWithComplaint;
$("exportAll").onclick=()=>download("ironknuckle-case-library.json",JSON.stringify({product:"IronKnuckle",schemaVersion:1,exportedAt:new Date().toISOString(),sessions:[...sessions,...heldSessions]},null,2));
$("importAll").onclick=()=>$("importFile").click();
$("importFile").onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{const parsed=JSON.parse(await file.text()),incoming=Array.isArray(parsed)?parsed:parsed.sessions||(parsed.session?[parsed.session]:[]);if(!Array.isArray(incoming))throw new Error("No case list found");let added=0,rejected=0;for(const source of incoming){const item=normalizeDccSession(source);if(dccRecordIssue(item)||!savedDccFlow(item)){rejected++;continue;}if(!sessions.some(x=>x.id===item.id)){sessions.push(item);added++}}persist();alert("Imported "+added+" new case(s); "+rejected+" rejected as malformed or unsupported. Existing matching case IDs were left unchanged. Original backup is unchanged.");}catch(err){alert("Could not import this file: "+err.message)}e.target.value=""};
$("librarySearch").oninput=renderHistory;$("libraryFilter").onchange=renderHistory;
$("clearAll").onclick=()=>{if(confirm("Permanently delete all saved investigations from this browser profile? Export first if needed.")){sessions=[];heldSessions=[];localStoreUnreadable=false;active=null;document.body.classList.remove("case-active");resetDccIntake();document.querySelector(".ik-case-tools").open=true;localStorage.removeItem(STORE);renderHistory();$("work").innerHTML='<div class="empty">Local records cleared.</div>'}};

window.addEventListener("ironknuckle:open-case", event => {
  const raw = normalizeDccSession(event.detail?.raw);
  if (!raw?.id || !savedDccFlow(raw)) {
    alert("This case uses a different diagnostic workflow. Opening it in its original workspace.");
    return;
  }
  const existing = sessions.findIndex(item => item.id === raw.id);
  const copy = { ...raw, cloudId: event.detail.cloudId || raw.cloudId || null };
  if (!resumeSavedDcc(copy)) { alert("This saved case needs review before its diagnostic workflow can be opened."); return; }
  if (existing >= 0) sessions[existing] = copy; else sessions.push(copy);
  saveCurrent();
  renderWork();
  renderHistory();
});

renderHistory();
const requestedLocalCase = new URLSearchParams(location.search).get("localCaseId");
if (requestedLocalCase) {
  const saved = sessions.find(item => String(item.id) === requestedLocalCase);
  if (saved && resumeSavedDcc(saved)) {
    renderWork();
    renderHistory();
    document.getElementById("work")?.scrollIntoView({ behavior: "smooth", block: "start" });
  } else {
    $("work").textContent="Saved case could not be opened. Check the case library or export the record for review.";
  }
}

