import {parseFaultIntake,faultKey} from "./dcc-fault-queue.js";
import {isArchivedFaultEntry} from "./fault-evidence-scope.js";
// Cross-workspace reference snapshot. No original case mutation, automatic pass,
// attachment copying, URL disclosure, or new database permissions.
import {focusedHandoffContext,scopeFocusedHandoff,focusedWiringTarget} from "./focused-electrical-handoff.js";
import {renderTestVisual} from "./guided-test-library.js";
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
 const rows=Object.entries(source).filter(([key])=>key!=="mackTestEvidence"&&key!=="electricalEvidence"&&!(structured&&["actual","manualActual"].includes(key))).slice(0,20).map(([key,value])=>[clean(key,100),clean(typeof value==="object"?JSON.stringify(value):value)]).filter(([,value])=>value);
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
 return rows;
}
export function createDiagnosticHandoff(record,source,target,now=Date.now()){
 if(!record?.id||!APPS.includes(source)||!APPS.includes(target)||source===target)throw new TypeError("A saved source case and different destination are required.");
 const rows=Object.entries(record.entries||{}).filter(([key,e])=>!isArchivedFaultEntry(key)&&e&&typeof e==="object").slice(0,80).map(([id,e])=>({stage:clean(id,100),observation:clean(e.choice),measurements:handoffMeasurementRows(e.measurements),notes:clean(e.notes),faults:(Array.isArray(e.faultCodes)?e.faultCodes:[]).slice(0,40).map(f=>({code:clean(f?.code,100),controller:clean(f?.controller,100),status:clean(f?.status,50)})).filter(f=>f.code),attachmentCount:Array.isArray(e.evidence)?e.evidence.length:0}));
 return {version:1,source,target,sourceCaseId:clean(record.id,160),sourceWorkflow:clean(record.workflowId,100),createdAt:now,vehicle:identity(record.vehicle),complaint:clean(record.complaint,2000),rows};
}
export function createFocusedDiagnosticHandoff(record,step,now=Date.now()){
 const context=focusedHandoffContext(record,step);if(!context)return null;
 return {...createDiagnosticHandoff(scopeFocusedHandoff(record,context),"dcc","wiringhound",now),focus:context};
}
function validFocus(value){
 if(!value.focus)return true;
 const f=value.focus;if(value.source!=="dcc"||value.target!=="wiringhound"||!f.reportedCode)return false;
 const expected=focusedWiringTarget(value.vehicle,{code:f.reportedCode},{id:f.stepId});
 return !!expected&&expected.code===f.code&&expected.workflow===f.workflow&&expected.label===f.label&&expected.reason===f.reason;
}
export function createIntakeHandoff(vehicle,complaint,codes=[],now=Date.now()){
 const seen=new Set();
 const faults=codes.map(value=>typeof value==="string"?{code:value}:value).filter(Boolean).map(f=>({code:clean(f.code,100),controller:clean(f.controller,100),status:clean(f.status,50)||"unknown"})).filter(f=>{const key=JSON.stringify([faultKey(f.code),f.controller.toUpperCase(),f.status]);if(!f.code||seen.has(key))return false;seen.add(key);return true;}).slice(0,40);
 return {version:1,kind:"intake",source:"dcc",target:"wiringhound",sourceCaseId:"",sourceWorkflow:"",createdAt:now,vehicle:identity(vehicle),complaint:clean(complaint,2000),rows:faults.length?[{stage:"Intake scan codes",observation:"",measurements:[],notes:"",faults,attachmentCount:0}]:[]};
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
 return !!(value&&value.version===1&&APPS.includes(value.source)&&APPS.includes(target)&&value.target===target&&value.source!==target&&(value.sourceCaseId||(value.kind==="intake"&&value.source==="dcc"&&target==="wiringhound"))&&Number.isFinite(value.createdAt)&&now>=value.createdAt&&now-value.createdAt<=TTL&&value.vehicle&&Array.isArray(value.rows)&&validFocus(value));
}
export function matchesHandoffVehicle(handoff,record){
 const a=identity(handoff?.vehicle),b=identity(record?.vehicle);
 return Object.keys(a).every(k=>!a[k]||a[k].toLowerCase()===b[k].toLowerCase());
}
export function handoffCircuitReference(ref){
 if(ref?.source!=="dcc"||ref?.target!=="wiringhound"||!ref.focus||!validFocus(ref))return "";
 if(!((ref.focus.code==="P113713"&&ref.focus.stepId==="functional_load_second")||(ref.focus.code==="P113712"&&ref.focus.stepId==="functional_oilThermostatHigh_second"))||String(ref.vehicle?.year)!=="2016")return "";
 return '<section class="case-card"><b>Oil thermostat reference circuit</b><p class="small">2016 reference configuration only. Verify installed circuit and service information before testing. This is not a VIN-verified schematic.</p>'+renderTestVisual({id:ref.focus.stepId,visualType:"oil_thermostat_reference"})+'</section>';
}
export function handoffReferenceMarkup(ref){
 if(!ref||!APPS.includes(ref.source)||!Array.isArray(ref.rows))return "";
 const rows=ref.rows.filter(row=>row&&typeof row==="object").map(row=>'<article class="case-card"><b>'+esc(row.stage)+'</b>'+(row.observation?'<p>Recorded observation: '+esc(row.observation)+'</p>':"")+(Array.isArray(row.measurements)?row.measurements.filter(pair=>Array.isArray(pair)&&pair.length===2).map(([k,v])=>'<p>'+esc(k)+': '+esc(v)+'</p>').join(""):"")+(row.notes?'<p>Notes: '+esc(row.notes)+'</p>':"")+(Array.isArray(row.faults)?row.faults.filter(f=>f&&typeof f==="object").map(f=>'<p>Previous scan: '+esc(f.code)+' · '+esc(f.controller)+' · '+esc(f.status||"unknown")+'</p>').join(""):"")+(row.attachmentCount?'<p>Files remain in the original case.</p>':"")+'</article>').join("");
 return '<details class="details-card"><summary>Transferred findings — '+esc(label(ref.source))+'</summary><p class="small">Reference only. Reconfirm applicability, current fault status and test conditions. No receiving-workflow tests have been marked complete. '+(ref.sourceCaseId?'Source case: '+esc(ref.sourceCaseId):'Source: unsaved intake.')+'</p>'+(ref.focus?'<p><b>Focused fault:</b> '+esc(ref.focus.reportedCode)+' · '+esc(ref.focus.stepTitle)+' · Suggested path: '+esc(ref.focus.label)+'</p>':"")+handoffCircuitReference(ref)+rows+'</details>';
}
export function bindHandoffSender(source,getRecord,getStep){
 document.addEventListener("click",event=>{
  const button=event.target.closest?.("[data-ik-handoff]");
  if(!button)return;
  const record=getRecord();if(!record)return;
  const target=source==="dcc"?"wiringhound":"dcc";
  const focused=button.hasAttribute("data-ik-focused-handoff");
  const value=focused&&source==="dcc"?createFocusedDiagnosticHandoff(record,getStep?.()):!focused?createDiagnosticHandoff(record,source,target):null;
  if(!value)return;
  if(!confirm((value.focus?"Carry saved "+value.focus.reportedCode+" findings to the suggested "+value.focus.label+" workflow?":"Carry the saved vehicle, complaint and recorded findings to "+label(target)+"?")+" Files remain in the source case. Unsaved edits are not included."))return;
  navigateHandoff(value);
 });
}
export function mountHandoffIntake(target){
 let pending=null,accepted=null;
 if(new URLSearchParams(location.search).get("handoff")==="1"){
  try{const raw=sessionStorage.getItem(KEY);sessionStorage.removeItem(KEY);const value=JSON.parse(raw||"null");if(isValidHandoff(value,target))pending=value;}catch{}
 }
 if(!pending)return ()=>null;
 const complaint=document.getElementById("complaint");if(!complaint)return ()=>null;
 const panel=document.createElement("section");panel.className="case-card";panel.setAttribute("aria-label","Incoming diagnostic handoff");
 const heading=document.createElement("strong");heading.textContent=(pending.kind==="intake"?"Incoming complaint from ":"Incoming findings from ")+label(pending.source);
 const description=document.createElement("p");description.textContent=(pending.focus?"Focused fault "+pending.focus.reportedCode+" · Suggested workflow: "+pending.focus.label+". "+pending.focus.reason+" ":"")+[pending.vehicle.year,pending.vehicle.make,pending.vehicle.model,pending.vehicle.engine,pending.vehicle.vinLast6].filter(Boolean).join(" ")+" · "+pending.rows.length+(pending.kind==="intake"?" intake evidence groups.":" saved stages.")+" Confirm this is the correct truck before accepting.";
 const use=document.createElement("button");use.type="button";use.className="btn";use.textContent="Use transferred case details";
 const discard=document.createElement("button");discard.type="button";discard.className="btn";discard.textContent="Discard transfer";
 panel.append(heading,description,use,discard);(complaint.closest(".field")||complaint).before(panel);
 use.onclick=()=>{accepted=pending;for(const [id,key] of Object.entries(fields)){const field=document.getElementById(id);if(field){field.value=accepted.vehicle[key]||"";field.dispatchEvent(new Event("input",{bubbles:true}));field.dispatchEvent(new Event("change",{bubbles:true}));}}complaint.value=accepted.complaint;complaint.dispatchEvent(new Event("input",{bubbles:true}));if(target==="dcc"&&accepted.sourceWorkflow==="starting_system"&&accepted.rows.some(row=>row?.stage==="start_symptom"&&row.observation==="Normal crank but no start")){const picker=document.getElementById("workflow");if(picker){picker.value="crank_no_start";picker.dispatchEvent(new Event("change",{bubbles:true}));}}if(target==="wiringhound"&&accepted.focus){const picker=document.getElementById("workflowSelect");if(picker&&Array.from(picker.options).some(o=>o.value===accepted.focus.workflow)){picker.value=accepted.focus.workflow;picker.dispatchEvent(new Event("change",{bubbles:true}));}}document.dispatchEvent(new Event("ironknuckle:vehicle-prefilled"));description.textContent=accepted.focus?"Details accepted. Suggested "+accepted.focus.label+" selected; confirm or change it before starting. Findings are reference only.":"Details accepted. Verify vehicle and choose the destination workflow before starting. Findings will be linked as reference only.";use.disabled=true;};
 discard.onclick=()=>{accepted=null;pending=null;panel.remove();};
 return record=>{if(!accepted)return null;if(!isValidHandoff(accepted,target)){alert("This transfer expired. Start a new handoff; no findings were attached.");accepted=null;panel.remove();return null;}if(!matchesHandoffVehicle(accepted,record)){alert("Vehicle details changed; transferred findings were not attached. Start a new handoff if this is the same truck.");accepted=null;panel.remove();return null;}const value=accepted;accepted=null;panel.remove();return value;};
}
