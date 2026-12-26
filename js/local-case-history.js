import {caseRecordIssue,dccRecordIssue,wiringWorkflowId,readCaseRows,caseStorageWarning} from "./case-history-integrity.js";
import {workflows} from "./diagnostic-engine.js";
import {unexpectedShutdownWorkflow} from "./diagnostic-unexpected-shutdown.js";
import {escapeHtml as esc} from "./html-escape.js";
import {downloadJson} from "./diagnostic-presentation.js";
const keys=[
 {key:"ironknuckle.sessions.v1",type:"DCC",url:"./diagnostics.html",param:"localCaseId"},
 {key:"ironknuckle.wiringhound.cases.v2",type:"WiringHound",url:"./wiringhound.html",param:"caseId"}
];
const whWorkflows=Object.fromEntries(["intermittent","j1939_network","light_inop","general_electrical","power_loss","starting_system","sensor_circuit","smart_sensor","electronic_actuator"].map(id=>[id,true]));
function issueFor(item,source){
 if(source.type==="WiringHound")return caseRecordIssue(item)||(!wiringWorkflowId(item,whWorkflows)?"Unsupported electrical workflow":"");
 const issue=dccRecordIssue(item);if(issue)return issue;
 const id=item.workflowId==="power_loss"?"engine_power_loss":item.workflowId;
 return Object.hasOwn(workflows,id)||id=== "unexpected_shutdown"&&unexpectedShutdownWorkflow||id.startsWith("fault_guidance_")&&Object.hasOwn(item.guidedFaultFlows||{},id)?"":"Unsupported diagnostic workflow";
}
const $=id=>document.getElementById(id);
const box=$("localCases"),search=$("localSearch"),count=$("localCount"),sourceFilter=$("localSource"),statusFilter=$("localStatus");
let rows=[],snapshots=[];
function load(){
 snapshots=keys.map(source=>({...readCaseRows(source.key),source}));
 rows=snapshots.flatMap(({rows,source})=>rows.filter(item=>item&&typeof item==="object"&&typeof item.id==="string"&&item.id).map(item=>({item,source})));
 const warnings=snapshots.map(({rows,unreadable,source})=>{const warning=caseStorageWarning(rows.filter(item=>issueFor(item,source)).length,unreadable);return warning?source.type+": "+warning:"";}).filter(Boolean);
 $("localWarning").hidden=!warnings.length;$("localWarning").textContent=warnings.join(" ");
}
function title({item}){const v=item.vehicle||{};return [v.year,v.make||item.make,v.model||item.model,v.engine].filter(Boolean).join(" ")||String(item.complaint||"Untitled repair").slice(0,75)}
function statusOf(r){const item=r.item;if(issueFor(item,r.source))return "review";return item.verification==="verified"?"verified":item.status==="completed"||item.status==="confirmed"?"completed":["finished-early","ready-for-review","needs-more-evidence"].includes(item.status)?"followup":"open"}
function timestamp(item){const n=Date.parse(item.updatedAt||item.createdAt||"");return Number.isFinite(n)?n:null}
const statusLabels={verified:"Recorded verified",completed:"Completed",followup:"Needs follow-up",open:"In progress",review:"Needs record review"};
function exportRecord({item,source}){const envelope=source.type==="DCC"?{product:"IronKnuckle",schemaVersion:1,session:item}:{product:"IronKnuckle WiringHound",schemaVersion:2,case:item};downloadJson("ironknuckle-case-"+item.id+".json",JSON.stringify(envelope,null,2))}
function deleteRecord({item,source}){
 if(!confirm("Delete this browser's copy of the case? A separate cloud copy and its evidence are not deleted. Export a backup first if needed."))return;
 const snapshot=readCaseRows(source.key);if(snapshot.unreadable){alert("Local storage could not be read. No changes made.");return;}
 try{localStorage.setItem(source.key,JSON.stringify(snapshot.rows.filter(r=>r?.id!==item.id)));refresh()}catch{alert("Local storage could not be updated. No deletion confirmed.")}
}
function render(){
 const q=search.value.trim().toLowerCase(),source=sourceFilter.value,status=statusFilter.value;
 const visible=rows.filter(r=>(!q||JSON.stringify(r.item).toLowerCase().includes(q))&&(!source||r.source.type===source)&&(!status||statusOf(r)===status)).sort((a,b)=>(timestamp(b.item)??-Infinity)-(timestamp(a.item)??-Infinity));
 count.textContent=visible.length+" / "+rows.length+" cases";
 if(!visible.length){box.innerHTML='<div class="empty">'+(rows.length?"No local cases match that search.":"No local cases found on this browser yet.")+'</div>';return}
 box.innerHTML=visible.map((r,i)=>{
  const {item,source}=r,issue=issueFor(item,source),complaint=item.complaint||item.customerComplaint||"No complaint recorded";
  const faults=issue?[]:Object.values(item.entries||{}).flatMap(e=>e.faultCodes||[]).map(f=>f.code).filter(Boolean);
  return '<article class="case-card"><div class="case-head"><b>'+esc(title(r))+'</b><span class="status">'+esc(statusLabels[statusOf(r)])+'</span></div><p><b>'+esc(source.type)+'</b> · '+esc(complaint)+'</p>'+(faults.length?'<p>Faults: '+esc(faults.join(", "))+'</p>':'')+(!issue&&item.rootCause?'<p><b>Recorded cause:</b> '+esc(item.rootCause)+'</p>':'')+(!issue&&item.repairPerformed?'<p><b>Recorded repair:</b> '+esc(item.repairPerformed)+'</p>':'')+'<p>Last updated: '+esc(timestamp(item)===null?"Not recorded":new Date(timestamp(item)).toLocaleString())+'</p>'+(issue?'<p class="small">'+esc(issue)+'. Original record preserved; review the source backup before opening.</p>':'')+'<div class="actions">'+(issue?'':'<a class="btn" href="'+source.url+'?'+source.param+'='+encodeURIComponent(item.id)+'">Open workspace</a>')+'<button class="btn" data-export="'+i+'">Export case</button><button class="btn" data-delete="'+i+'">Delete local copy</button></div></article>';
 }).join("");
 box.querySelectorAll("[data-export]").forEach(b=>b.onclick=()=>exportRecord(visible[Number(b.dataset.export)]));
 box.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>deleteRecord(visible[Number(b.dataset.delete)]));
}
function refresh(){load();render()}
function importGroups(parsed){
 if(Array.isArray(parsed)){const groups=[[],[]];for(const item of parsed){const i=item?.product==="IronKnuckle WiringHound"||item?.caseEnvelope?.sourceApp==="wiringhound"?1:0;groups[i].push(item)}return groups}
 if(!parsed||typeof parsed!=="object")throw new Error("No case records found");
 if(parsed.product==="IronKnuckle Case Vault"&&Array.isArray(parsed.dcc)&&Array.isArray(parsed.wiringhound))return [parsed.dcc,parsed.wiringhound];
 if(Array.isArray(parsed.sessions))return [parsed.sessions,[]];
 if(Array.isArray(parsed.cases))return [[],parsed.cases];
 if(parsed.session)return parsed.product==="IronKnuckle WiringHound"?[[],[parsed.session]]:[[parsed.session],[]];
 if(parsed.case)return [[],[parsed.case]];
 throw new Error("Unsupported backup format");
}
$("exportLocal").onclick=()=>{load();if(snapshots.some(s=>s.unreadable)){alert("One or more local stores are unreadable. The backup cannot include those records; original storage is unchanged.");return}downloadJson("ironknuckle-case-vault-"+new Date().toISOString().slice(0,10)+".json",JSON.stringify({product:"IronKnuckle Case Vault",schemaVersion:1,dcc:snapshots[0].rows,wiringhound:snapshots[1].rows},null,2))};
$("importLocal").onclick=()=>$("localImportFile").click();
$("localImportFile").onchange=async e=>{
 const file=e.target.files?.[0];if(!file)return;
 try{
  const groups=importGroups(JSON.parse(await file.text()));let added=0,skipped=0,rejected=0,failed=0;
  for(let i=0;i<keys.length;i++){
   if(!groups[i].length)continue;
   const source=keys[i],snapshot=readCaseRows(source.key);
   if(snapshot.unreadable){failed+=groups[i].length;continue}
   const ids=new Set(snapshot.rows.map(r=>r?.id).filter(Boolean)),next=[...snapshot.rows];
   for(const item of groups[i]){if(issueFor(item,source)){rejected++;continue}if(ids.has(item.id)){skipped++;continue}ids.add(item.id);next.push(item)}
   try{localStorage.setItem(source.key,JSON.stringify(next));added+=next.length-snapshot.rows.length}catch{failed+=next.length-snapshot.rows.length}
  }
  refresh();alert("Imported "+added+" new case(s); "+skipped+" existing IDs unchanged; "+rejected+" unsupported or malformed; "+failed+" could not be saved. Original backup is unchanged.");
 }catch(error){alert("Could not import this file: "+error.message)}finally{e.target.value=""}
};
search.value=new URLSearchParams(location.search).get("reference")||"";
search.addEventListener("input",render);sourceFilter.addEventListener("change",render);statusFilter.addEventListener("change",render);
$("clearLocalFilters").onclick=()=>{search.value="";sourceFilter.value="";statusFilter.value="";render()};
window.addEventListener("storage",event=>{if(keys.some(k=>k.key===event.key)||event.key===null)refresh()});
refresh();
