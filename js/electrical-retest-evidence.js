import {electricalReadingFields} from "./electrical-measurement-evidence.js";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const number=x=>String(x??"").trim()!==""&&Number.isFinite(Number(x))?Number(x):null;
const terminal={sensor_circuit:"sensor_review",smart_sensor:"smart_verify",electronic_actuator:"actuator_verify",starting_system:"start_verify",power_loss:"verify",j1939_network:"verify",light_inop:"verify",general_electrical:"verify"};
export function retestCandidates(record,steps,current){
 if(terminal[record?.workflowId]!==current?.id)return [];
 return steps.filter(s=>s.id!==current.id).flatMap(s=>{
 const e=record.entries?.[s.id];if(!e)return [];
 const snapshots=[{suffix:"",measurements:e.measurements,recordedAt:e.updatedAt},...(Array.isArray(e.priorObservations)?e.priorObservations:[]).map((p,i)=>({...p,suffix:":prior:"+i}))];
 return snapshots.flatMap(p=>{const values=p.measurements?.electricalEvidence?.values||{};
 return electricalReadingFields(record.workflowId,s).filter(f=>typeof values[f.id]==="number"&&Number.isFinite(values[f.id])).map(f=>({key:s.id+":"+f.id+p.suffix,stage:s.id,title:s.title+(p.suffix?" (earlier attempt)":""),metric:f.id,label:f.label,unit:f.unit,value:values[f.id],recordedAt:p.recordedAt||"",condition:p.measurements?.electricalEvidence?.limit?.condition||p.measurements?.condition||"",testPoints:p.measurements?.testPoints||""}));});
 });
}
export function retestDifference(baseline,repeat,condition,confirmed){
 const after=number(repeat);
 if(!baseline||!Number.isFinite(baseline.value)||after===null||!String(condition||"").trim()||confirmed!==true)return null;
 const difference=after-baseline.value;
 return Number.isFinite(difference)?{before:baseline.value,after,change:Number(difference.toFixed(6)),unit:baseline.unit}:null;
}
export function renderRetestEvidence(record,steps,step,measurement={}){
 if(terminal[record?.workflowId]!==step?.id)return "";
 const candidates=retestCandidates(record,steps,step),prior=measurement.retestEvidence||{},snapshot=prior.baseline;
 if(!candidates.length&&!snapshot)return "";
 const list=snapshot?[snapshot,...candidates.filter(x=>x.key!==snapshot.key)]:candidates;
 return '<details class="ik-retest-panel" '+(snapshot?"open":"")+'><summary>Compare earlier and repeat meter readings (optional)</summary><p class="small">Select an earlier recorded reading. Confirm it was taken before correction, then repeat the same documented test. Selecting a reading does not mark verification complete.</p><div class="field"><label for="ikRetestBaseline">Earlier test and reading</label><select id="ikRetestBaseline"><option value="">Choose recorded reading</option>'+list.map(x=>'<option value="'+esc(x.key)+'" '+(snapshot?.key===x.key?"selected":"")+'>'+esc(x.title+" · "+x.label+" · "+x.value+" "+x.unit)+'</option>').join("")+'</select></div><p class="small" id="ikRetestPrior"></p><div class="field"><label for="ikRetestRepeat">Repeat reading (same unit)</label><input id="ikRetestRepeat" type="number" step="any" inputmode="decimal" value="'+esc(prior.repeat??"")+'"></div><div class="field"><label for="ikRetestCondition">Repeat test conditions / exact points</label><input id="ikRetestCondition" value="'+esc(prior.condition||"")+'" placeholder="Load, key state, documented connector and points"></div><label class="ik-comparison-check"><input id="ikRetestConfirmed" type="checkbox" '+(prior.confirmed===true?"checked":"")+'> Earlier reading predates correction; repeat uses comparable conditions, points and units.</label><output id="ikRetestDifference" aria-live="polite"></output><p class="small">Change alone is not proof of repair. Use current OEM criteria and record the actual verification result.</p></details>';
}
export function readRetestEvidence(root,record,steps,step){
 const panel=root.querySelector(".ik-retest-panel");if(!panel)return null;
 const get=id=>panel.querySelector("#"+id),key=get("ikRetestBaseline").value;
 const saved=record.entries?.[step.id]?.measurements?.retestEvidence?.baseline;
 const baseline=key?(saved?.key===key?saved:retestCandidates(record,steps,step).find(x=>x.key===key)):null;
 const repeat=get("ikRetestRepeat").value,condition=get("ikRetestCondition").value.trim(),confirmed=get("ikRetestConfirmed").checked;
 if(!baseline)return null;
 return {baseline:{...baseline},repeat,condition,confirmed,comparison:retestDifference(baseline,repeat,condition,confirmed)};
}
export function bindRetestEvidence(root,record,steps,step,onSave){
 const panel=root.querySelector(".ik-retest-panel");if(!panel)return;
 const refresh=()=>{
 const data=readRetestEvidence(root,record,steps,step),base=data?.baseline,comparison=data?.comparison;
 panel.querySelector("#ikRetestPrior").textContent=base?"Earlier: "+base.value+" "+base.unit+" · "+[base.condition,base.testPoints].filter(Boolean).join(" · "):"Choose an earlier reading from this investigation.";
 panel.querySelector("#ikRetestDifference").textContent=comparison?"Earlier "+comparison.before+" "+comparison.unit+" → repeat "+comparison.after+" "+comparison.unit+" · change "+(comparison.change>0?"+":"")+comparison.change+" "+comparison.unit:"Enter the repeat reading and conditions, then confirm comparable tests.";
 };
 panel.addEventListener("input",e=>{if(["ikRetestBaseline","ikRetestCondition"].includes(e.target.id))panel.querySelector("#ikRetestConfirmed").checked=false;refresh();});
 panel.addEventListener("change",()=>{refresh();onSave?.();});refresh();
}
