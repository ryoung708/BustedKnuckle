// One measured, simultaneous two-channel CSV capture. This is an evidence
// importer, not a waveform classifier or a vehicle-specific pass/fail rule.
import {escapeHtml as esc} from "./html-escape.js";

export const MAX_SCOPE_BYTES=5*1024*1024;
export const MAX_SCOPE_ROWS=150000;
const timeFactors={s:1,ms:1e-3,us:1e-6,ns:1e-9};
const voltageFactors={V:1,mV:1e-3};
const own=(object,key)=>Object.hasOwn(object,key);
const number=value=>{
 const text=String(value??"").trim();
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text))return null;
 const n=Number(text);return Number.isFinite(n)?n:null;
};
const fail=message=>{throw new Error(message)};
function csvLine(line){
 // Scope exports use one record per line. Support ordinary quoted cells and
 // doubled quotes; reject malformed or multiline records instead of guessing.
 const cells=[];let pos=0;
 while(pos<=line.length){
  let value="";
  while(line[pos]===" "||line[pos]==="\t")pos++;
  if(line[pos]==='"'){
   pos++;let closed=false;
   while(pos<line.length){
    const c=line[pos++];
    if(c==='"'){if(line[pos]==='"'){value+='"';pos++;}else{closed=true;break;}}
    else value+=c;
   }
   if(!closed)fail("Malformed quoted CSV cell.");
   while(line[pos]===" "||line[pos]==="\t")pos++;
   if(pos<line.length&&line[pos]!==",")fail("Unexpected content after a quoted cell.");
  }else{
   const end=line.indexOf(",",pos);
   value=line.slice(pos,end===-1?line.length:end);
   if(value.includes('"'))fail("Malformed CSV quoting.");
   pos=end===-1?line.length:end;
  }
  cells.push(value.trim());
  if(pos===line.length)break;
  pos++;
 }
 return cells;
}
const normalizeUnit=v=>String(v||"").trim().replace(/^[([]|[)\]]$/g,"").trim().replace(/[µμ]/g,"u");
function headerCell(cell){
 const match=cell.match(/^(.*?)\s*(?:\(([^()]*)\)|\[([^\[\]]*)\])$/);
 return match?{label:match[1].trim(),unit:normalizeUnit(match[2]||match[3])}:{label:cell.trim(),unit:""};
}
export function parseScopeCsv(text){
 if(typeof text!=="string"||!text.trim())fail("Choose a non-empty UTF-8 waveform CSV.");
 if(new TextEncoder().encode(text).length>MAX_SCOPE_BYTES)fail("Capture exceeds 5 MB. Export a shorter single waveform; no rows were imported.");
 const lines=text.replace(/^\uFEFF/,"").trim().split(/\r\n|\n|\r/);
 if(lines.length>MAX_SCOPE_ROWS+2)fail("Capture exceeds 150,000 samples. Export a shorter single waveform.");
 const header=csvLine(lines[0]).map(headerCell);
 if(header.length<3||header.length>32||!/^time$/i.test(header[0].label))fail("Expected Time followed by at least two channel columns in one comma-separated waveform.");
 if(header.some(h=>!h.label))fail("Every column must have a header.");
 let start=1;
 const next=lines[1]?csvLine(lines[1]):[];
 // PicoScope text export: Time, Channel A, Channel B followed by (µs),(V),(V).
 if(next.length===header.length&&own(timeFactors,normalizeUnit(next[0]))){
  for(let i=0;i<header.length;i++){
   const unit=normalizeUnit(next[i]);
   if(header[i].unit&&unit&&header[i].unit!==unit)fail("Conflicting column units in the header and units row.");
   header[i].unit=header[i].unit||unit;
  }
  start=2;
 }
 if(!own(timeFactors,header[0].unit))fail("Time units must be explicit: s, ms, µs/us or ns.");
 const channels=header.map((h,index)=>({...h,index})).filter(h=>h.index>0&&own(voltageFactors,h.unit));
 if(channels.length<2)fail("At least two channels must have explicit voltage units (V or mV).");
 const rows=[];let previous=-Infinity;
 for(let i=start;i<lines.length;i++){
  const cells=csvLine(lines[i]);
  if(!lines[i].trim()||cells.length!==header.length)fail("Incomplete row or multiple waveform blocks at line "+(i+1)+". Export one complete capture.");
  const t=number(cells[0]);
  const time=t===null?NaN:t*timeFactors[header[0].unit];
  if(!Number.isFinite(time)||time<=previous)fail("Time must increase strictly for one synchronized capture (line "+(i+1)+").");
  previous=time;rows.push({time,cells,line:i+1});
 }
 if(rows.length<2||rows.length>MAX_SCOPE_ROWS)fail("A single capture must have 2–150,000 samples.");
 return {channels,rows,timeUnit:header[0].unit};
}
const fmt=n=>Number.isFinite(n)?String(Number(n.toPrecision(6))):"—";
const rangeText=r=>fmt(r.min)+" to "+fmt(r.max)+" V";
const durationText=s=>s>=1?fmt(s)+" s":s>=1e-3?fmt(s*1e3)+" ms":s>=1e-6?fmt(s*1e6)+" µs":fmt(s*1e9)+" ns";
export function analyzeScopeCapture(parsed,highIndex,lowIndex){
 if(!parsed||!Array.isArray(parsed.channels)||!Array.isArray(parsed.rows))fail("Select a valid capture first.");
 const high=parsed.channels.find(c=>c.index===highIndex),low=parsed.channels.find(c=>c.index===lowIndex);
 if(!high||!low||high.index===low.index)fail("Select two distinct, explicitly voltage-scaled channels.");
 const ranges={high:{min:Infinity,max:-Infinity},low:{min:Infinity,max:-Infinity},differential:{min:Infinity,max:-Infinity}};
 const points=[];let first=parsed.rows[0]?.time,previous=-Infinity;
 for(const row of parsed.rows){
  const h=number(row.cells[high.index]),l=number(row.cells[low.index]);
  const vh=h===null?NaN:h*voltageFactors[high.unit],vl=l===null?NaN:l*voltageFactors[low.unit],diff=vh-vl,t=row.time-first;
  if(![vh,vl,diff,t].every(Number.isFinite)||row.time<=previous)fail("Missing, nonnumeric or invalid paired sample at line "+row.line+". No samples were silently discarded.");
  previous=row.time;
  for(const [key,value] of [["high",vh],["low",vl],["differential",diff]]){
   const range=ranges[key];range.min=Math.min(range.min,value);range.max=Math.max(range.max,value);
  }
  points.push({t,h:vh,l:vl});
 }
 const duration=points.at(-1)?.t;
 if(!Number.isFinite(duration)||duration<=0||points.length<2)fail("The capture does not contain a valid time interval.");
 const ymin=Math.min(ranges.high.min,ranges.low.min),ymax=Math.max(ranges.high.max,ranges.low.max);
 if(!Number.isFinite(ymax-ymin))fail("Voltage range cannot be plotted reliably.");
 // Ranges are computed across EVERY paired row. Preview retains first/last and
 // extrema for both channels in each bucket; it is not a full-resolution trace.
 const preview=[],bucketSize=Math.max(1,Math.ceil(points.length/180));
 for(let i=0;i<points.length;i+=bucketSize){
  const end=Math.min(i+bucketSize,points.length);let hmin=i,hmax=i,lmin=i,lmax=i;
  for(let j=i+1;j<end;j++){
   if(points[j].h<points[hmin].h)hmin=j;if(points[j].h>points[hmax].h)hmax=j;
   if(points[j].l<points[lmin].l)lmin=j;if(points[j].l>points[lmax].l)lmax=j;
  }
  for(const j of [...new Set([i,hmin,hmax,lmin,lmax,end-1])].sort((a,b)=>a-b))preview.push(points[j]);
 }
 return {sampleCount:points.length,duration,timeUnit:parsed.timeUnit,
  highChannel:{label:high.label.slice(0,120),unit:high.unit,column:high.index+1},
  lowChannel:{label:low.label.slice(0,120),unit:low.unit,column:low.index+1},
  ...ranges,preview};
}
export function confirmedScopeSummary(analysis,confirmed){
 if(confirmed!==true||!analysis)fail("Confirm simultaneous acquisition and channel mapping before saving.");
 const {sampleCount,duration,timeUnit,highChannel,lowChannel,high,low,differential}=analysis;
 const summary={version:1,confirmed:true,sampleCount,duration,timeUnit,highChannel,lowChannel,high,low,differential};
 if(!scopeCaptureText(summary))fail("Capture summary is invalid.");
 return summary;
}
export function scopeCaptureText(summary){
 const s=summary;
 const validRange=r=>Number.isFinite(r?.min)&&Number.isFinite(r?.max)&&r.min<=r.max;
 const validChannel=c=>typeof c?.label==="string"&&c.label.trim()&&own(voltageFactors,c.unit)&&Number.isInteger(c.column)&&c.column>=2&&c.column<=32;
 if(s?.version!==1||s.confirmed!==true||!Number.isInteger(s.sampleCount)||s.sampleCount<2||s.sampleCount>MAX_SCOPE_ROWS||
  !Number.isFinite(s.duration)||s.duration<=0||!own(timeFactors,s.timeUnit)||!validChannel(s.highChannel)||!validChannel(s.lowChannel)||s.highChannel.column===s.lowChannel.column||
  ![s.high,s.low,s.differential].every(validRange))return "";
 return "Scope CSV · "+s.sampleCount.toLocaleString("en-US")+" paired samples · "+durationText(s.duration)+" · CAN H "+rangeText(s.high)+" · CAN L "+rangeText(s.low)+" · simultaneous H−L "+rangeText(s.differential);
}
// Preserve recent evidence when a new capture supersedes an observation.
// Retesting the pre-repair signal invalidates stale verification, not the
// technician's prior root-cause or repair narrative.
function archiveObservation(entry){
 const {priorObservations,...snapshot}=entry;
 return [...(Array.isArray(priorObservations)?priorObservations:[]),{...snapshot,recordedAt:entry.updatedAt||entry.recordedAt}].slice(-5);
}
export function applyScopeCapture(record,stepId,summary){
 if(record?.workflowId!=="j1939_network"||!["network_signal","verify"].includes(stepId)||!scopeCaptureText(summary))return false;
 record.entries ||= {};
 const entry=record.entries[stepId] ||= {choice:"",measurements:{},notes:"",faultCodes:[],evidence:[]};
 if(entry.choice||scopeCaptureText(entry.measurements?.scopeCapture))entry.priorObservations=archiveObservation(entry);
 entry.choice="";entry.completed=false;entry.measurements={...entry.measurements,scopeCapture:summary};
 if(stepId==="network_signal"){
  const old=record.entries.verify;
  if(old&&(old.choice||old.notes||Object.keys(old.measurements||{}).length)){
   record.entries.verify={...old,choice:"",completed:false,measurements:{},notes:"",priorObservations:archiveObservation(old)};
  }
 }
 if(record.verification==="verified"||record.status==="completed"){
  record.verification="pending";record.status="in-progress";record.finishedEarly=false;
 }
 return true;
}
function previewMarkup(a){
 const min=Math.min(a.high.min,a.low.min),max=Math.max(a.high.max,a.low.max),span=max-min;
 const path=key=>a.preview.map((p,i)=>(i?"L":"M")+(42+282*p.t/a.duration).toFixed(2)+" "+(span?124-96*(p[key]-min)/span:76).toFixed(2)).join(" ");
 return '<figure class="ik-scope-preview" style="margin:10px 0"><svg role="img" aria-label="Preview of imported simultaneous CAN H and CAN L samples" viewBox="0 0 340 155" style="width:100%;max-width:520px;display:block;margin:auto"><rect x="40" y="26" width="286" height="100" rx="3" fill="#111923" stroke="#526270"/><g stroke="#43515d" stroke-width=".6"><path d="M42 52H324 M42 76H324 M42 100H324 M112 28V124 M183 28V124 M254 28V124"/></g><g fill="currentColor" font-size="9"><text x="2" y="31">'+esc(fmt(max))+' V</text><text x="2" y="125">'+esc(fmt(min))+' V</text><text x="41" y="140">0</text><text x="324" y="140" text-anchor="end">'+esc(durationText(a.duration))+'</text></g><path d="'+path("h")+'" fill="none" stroke="#e7b949" stroke-width="1.5"/><path d="'+path("l")+'" fill="none" stroke="#65cf9c" stroke-width="1.5"/><g font-size="10"><text x="42" y="15" fill="#e7b949">CAN H</text><text x="104" y="15" fill="#65cf9c">CAN L</text></g></svg><figcaption class="small">Preview of mapped samples (display may be reduced; all paired rows contribute to the ranges). Full-resolution capture remains in your original file.</figcaption></figure>';
}
const savedMarkup=s=>scopeCaptureText(s)?'<div class="testbox"><b>Saved capture summary</b><p>'+esc(scopeCaptureText(s))+'</p><p class="small">H: '+esc(s.highChannel.label)+' ('+esc(s.highChannel.unit)+', column '+s.highChannel.column+') · L: '+esc(s.lowChannel.label)+' ('+esc(s.lowChannel.unit)+', column '+s.lowChannel.column+').</p></div>':"";
export function renderScopeCapturePanel(saved,earlier=null){
 return '<details class="ik-scope-capture" '+(scopeCaptureText(saved)?'open':'')+'><summary>Import measured scope CSV (optional)</summary><p class="small">One simultaneous, comma-separated waveform (Time + voltage channels; explicit units). Your file is processed locally. Only the confirmed summary is saved with the case; existing case synchronization or sharing applies to that summary. No automatic diagnosis.</p>'+ (scopeCaptureText(earlier)?'<div class="testbox"><b>Earlier capture (reference only)</b><p>'+esc(scopeCaptureText(earlier))+'</p><p class="small">Compare only if conditions, points and scope setup match.</p></div>':'')+'<div id="ikScopeSaved">'+savedMarkup(saved)+'</div><div class="field"><label for="ikScopeFile">Waveform CSV · max 5 MB / 150,000 samples</label><input id="ikScopeFile" type="file" accept=".csv,text/csv"></div><div class="field"><label for="ikScopeHigh">CAN H channel</label><select id="ikScopeHigh" disabled><option value="">Choose channel</option></select></div><div class="field"><label for="ikScopeLow">CAN L channel</label><select id="ikScopeLow" disabled><option value="">Choose channel</option></select></div><div id="ikScopePreview" aria-live="polite"></div><label class="ik-comparison-check"><input id="ikScopeConfirm" type="checkbox" disabled> I confirmed these are simultaneous CAN H/L channels from the same capture, with correct mapping and units.</label><div class="actions"><button id="ikScopeSave" class="btn" type="button" disabled>Save capture summary</button></div><p class="small" id="ikScopeStatus" role="status">Choose a CSV. Export a single waveform, not the timestamp list or an image.</p><p class="small">Saving or replacing a capture clears the stage observation for review. Global ranges are not automatically dominant/recessive values or pass/fail criteria. Record actual reference, key/traffic state, test points and the technician observation separately.</p></details>';
}
export function bindScopeCapturePanel(root,onSave){
 const panel=root.querySelector(".ik-scope-capture");if(!panel)return;
 const get=id=>panel.querySelector("#"+id),file=get("ikScopeFile"),h=get("ikScopeHigh"),l=get("ikScopeLow"),confirm=get("ikScopeConfirm"),save=get("ikScopeSave"),status=get("ikScopeStatus"),preview=get("ikScopePreview");
 let parsed=null,analysis=null,revision=0;
 const updateSave=()=>{save.disabled=!analysis||!confirm.checked;};
 function refresh(){
  analysis=null;preview.innerHTML="";confirm.checked=false;confirm.disabled=true;updateSave();
  if(!parsed||!h.value||!l.value)return;
  try{
   analysis=analyzeScopeCapture(parsed,Number(h.value),Number(l.value));confirm.disabled=false;
   const tentative={...analysis,version:1,confirmed:true};
   preview.innerHTML='<p class="small">'+esc(scopeCaptureText(tentative))+'</p>'+previewMarkup(analysis);
   status.textContent="Review both mapped channels before confirming. Nothing has been saved yet.";
  }catch(error){status.textContent=error.message;}
 }
 file.addEventListener("change",async()=>{
  const generation=++revision;
  parsed=null;analysis=null;confirm.checked=false;confirm.disabled=true;h.disabled=l.disabled=true;h.innerHTML=l.innerHTML='<option value="">Choose channel</option>';preview.innerHTML="";updateSave();
  const selected=file.files?.[0];if(!selected){status.textContent="Choose a waveform CSV.";return;}
  if(selected.size>MAX_SCOPE_BYTES){status.textContent="Capture exceeds 5 MB; export a shorter single waveform.";return;}
  status.textContent="Reading capture locally…";
  try{
   const content=await selected.text();
   if(!panel.isConnected||generation!==revision)return;
   parsed=parseScopeCsv(content);
   const options='<option value="">Choose channel</option>'+parsed.channels.map(c=>'<option value="'+c.index+'">'+esc(c.label+' ('+c.unit+', column '+(c.index+1)+')')+'</option>').join("");
   h.innerHTML=l.innerHTML=options;h.disabled=l.disabled=false;
   status.textContent="Select which exported channel actually measured CAN H and CAN L.";
  }catch(error){if(panel.isConnected&&generation===revision)status.textContent=error.message||"Could not read waveform.";}
 });
 h.addEventListener("change",refresh);l.addEventListener("change",refresh);confirm.addEventListener("change",updateSave);
 save.addEventListener("click",()=>{
  try{
   const summary=confirmedScopeSummary(analysis,confirm.checked);
   if(onSave(summary)===false){status.textContent="The current diagnostic stage changed. Reopen the applicable CAN test.";return;}
   get("ikScopeSaved").innerHTML=savedMarkup(summary);confirm.checked=false;updateSave();
   status.textContent="Capture summary saved. Review any earlier manual readings and select the actual observation; no result was inferred.";
  }catch(error){status.textContent=error.message||"Could not save capture summary.";}
 });
}
