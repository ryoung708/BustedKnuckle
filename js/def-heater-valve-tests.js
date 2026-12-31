// Original pinpoint workflow, based on technician-supplied case facts.
// Confirm installed circuit and current procedure; not a universal pinout.
export const valvePinChoices=["Within applicable limits","Outside applicable limits / open","Test incomplete / reference not confirmed"];
export const valvePinFields={
 confirmation:"Installed layout and test reference confirmed",
 reading:"Measured resistance (Ω)",
 temperature:"Actuator temperature (°C)",
 min:"Applicable minimum (Ω)",
 max:"Applicable maximum (Ω)"
};
const f=valvePinFields;
const configs={
 circuit_valve_coil:{title:"Measure DEF heater solenoid resistance",from:"Y81 pin 1",to:"Y81 pin 4",middle:"Isolated valve coil",instruction:"Disconnect Y81 and measure across component terminals 1 and 4. Measure actuator temperature and compare resistance with the applicable temperature-specific range."},
 circuit_valve_control:{title:"Check ACM pin 4 to DEF heater pin 1",from:"ACM A137 pin 4",to:"Y81 pin 1",middle:"FCUT pin 8 · control",instruction:"With both ends isolated and FCUT connected, measure the control conductor from ACM A137 pin 4 to Y81 harness pin 1. Compare with the applicable conductor limit."},
 circuit_valve_supply:{title:"Check ACM pin 62 to DEF heater pin 4",from:"ACM A137 pin 62",to:"Y81 pin 4",middle:"FCUT pin 12 · supply",instruction:"With both ends and any shared loads isolated as specified, FCUT connected, measure the supply conductor from ACM A137 pin 62 to Y81 harness pin 4. Compare with the applicable conductor limit. Continuity is not loaded voltage."}
};
// Derived only from the existing technician-supplied case topology.
export const valveBaseIds=["circuit_confirm","circuit_valve_coil","circuit_valve_control","circuit_valve_supply"];
export const valveSplitPhases=["control_chassis","control_scr","supply_chassis","supply_scr"];
for(const [path,acm,fc,heater] of [["control",4,8,1],["supply",62,12,4]]){
 for(const side of ["chassis","scr"]){
  const chassis=side==="chassis",from=chassis?"ACM A137 pin "+acm:"FCUT SCR pin "+fc,to=chassis?"FCUT chassis pin "+fc:"Y81 harness pin "+heater;
  configs["circuit_valve_"+path+"_"+side]={title:"Isolate "+path+" · "+(chassis?"chassis side":"SCR side"),from,to,middle:(chassis?"Chassis":"SCR")+" harness · "+path,split:true,path,side,acm,fc,heater,
   instruction:"Disconnect FCUT and isolate both ends and shared loads as prescribed. Verify zero voltage. Measure "+from+" to "+to+" using approved probes; compare with the applicable limit for this section."};
 }
}
configs.circuit_valve_coil_confirm={...configs.circuit_valve_coil,title:"Confirm isolated Y81 coil failure",instruction:"Recheck the disconnected component at terminals 1 and 4 using its measured temperature and applicable limits. Confirm probe contact and part identity before condemning the valve.",coil:true};
export const valveContactChoices=["Terminal/contact defect confirmed","No contact defect confirmed","Inspection incomplete"];
export const valveContactField="Observed terminal/contact defect";
export const valveContactConfig=step=>{
 if(step?.openCircuitFocus!=="P20B113")return null;
 const m=/^circuit_valve_(control|supply)_contact$/.exec(step.id);
 if(!m)return null;
 return {path:m[1],fc:m[1]==="control"?8:12,acm:m[1]==="control"?4:62,heater:m[1]==="control"?1:4};
};
export const valveIsolationStage=step=>!!(valvePinConfig(step)?.split||valvePinConfig(step)?.coil||valveContactConfig(step));
export const valvePinConfig=step=>step?.openCircuitFocus==="P20B113"?configs[step.id]:undefined;
export const valvePinLabels=step=>valvePinConfig(step)?[f.confirmation,f.reading,...((step.id==="circuit_valve_coil"||valvePinConfig(step)?.coil)?[f.temperature,f.min]:[]),f.max]:[];
// Exact rows supplied by the technician. No interpolation or extrapolation.
export const valveCoilRows=Array.from({length:12},(_,i)=>({temperature:-20+i*10,min:Number((8.7+i*0.5).toFixed(1)),max:Number((9.9+i*0.5).toFixed(1))}));
const number=value=>/^[-+]?\d+(?:\.\d+)?$/.test(String(value??"").trim())?Number(value):NaN;
export function valveResistance(value){
 const s=String(value??"").trim();
 if(/^(?:ol|open)$/i.test(s))return Infinity;
 const m=/^(\d+(?:\.\d+)?|\.\d+)\s*(?:(M|k)?\s*(?:Ω|ohms?))?$/i.exec(s);
 if(!m)return NaN;
 const resistance=Number(m[1])*(m[2]==="M"?1e6:m[2]==="m"?1e-3:m[2]?.toLowerCase()==="k"?1e3:1);
 return Number.isFinite(resistance)?resistance:NaN;
}
export function evaluateValvePinTest(step,values={}){
 if(!valvePinConfig(step)||values[f.confirmation]!=="Confirmed")return null;
 const reading=valveResistance(values[f.reading]);if(Number.isNaN(reading))return null;
 const coil=step.id==="circuit_valve_coil"||valvePinConfig(step)?.coil;
 // An explicit OL/open on a confirmed isolated conductor is categorical.
 // A numeric resistance (even a very high one) still requires an applicable limit.
 if(!coil&&reading===Infinity)return {reading,min:0,max:null,verdict:"outside"};
 const temp=number(values[f.temperature]),row=coil?valveCoilRows.find(r=>r.temperature===temp):null;
 if(coil&&!Number.isFinite(temp))return null;
 const min=coil?(row?.min??number(values[f.min])):0,max=row?.max??number(values[f.max]);
 if(!Number.isFinite(min)||!Number.isFinite(max)||min<0||max<min)return null;
 if(row&&((values[f.min]&&number(values[f.min])!==min)||(values[f.max]&&number(values[f.max])!==max)))return null;
 return {reading,min,max,verdict:reading>=min&&reading<=max?"within":"outside"};
}
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function renderValvePinReadings(step,values={}){
 const cfg=valvePinConfig(step);if(!cfg)return "";
 const coil=step.id==="circuit_valve_coil"||valvePinConfig(step)?.coil;
 const input=(label,placeholder)=>'<div class="field"><label>'+esc(label)+'<input data-mack-reading="'+esc(label)+'" value="'+esc(values[label])+'" placeholder="'+esc(placeholder)+'"></label></div>';
 return '<section class="ik-mack-readings" aria-label="Test readings"><h3>Record actual test readings</h3><p class="small">Case reference only. Before measuring resistance: follow approved shutdown and isolation, verify absence of voltage, use approved probes. Never apply external power.</p><label class="small"><input type="checkbox" data-mack-reading="'+f.confirmation+'" '+(values[f.confirmation]==="Confirmed"?"checked":"")+' style="width:auto"> Installed layout, safe setup and current vehicle-specific reference confirmed</label>'+input(f.reading,"Ω, kΩ, MΩ or OL")+(coil?input(f.temperature,"Measured °C")+'<details><summary>Temperature reference (confirm applicability)</summary><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px">'+valveCoilRows.map(r=>'<small>'+r.temperature+'°C: '+r.min+'–'+r.max+' Ω</small>').join("")+'</div></details><p class="small" data-valve-range aria-live="polite">Enter measured actuator temperature to see the applicable case reference.</p><div data-valve-other-range><p class="small">For a temperature not listed, enter the current applicable limits; do not interpolate.</p>'+input(f.min,"Current applicable minimum")+input(f.max,"Current applicable maximum")+'</div>':'<div data-valve-conductor-limit>'+input(f.max,"Current applicable maximum for numeric readings")+'</div>' + '<p class="small" data-valve-open-note>Confirmed OL/open: select Outside applicable limits / open. No numeric maximum is needed. Verify meter range, lead integrity and probe contact before recording an open.</p>')+'</section>';
}
export function renderValvePinVisual(step){
 const cfg=valvePinConfig(step),contact=valveContactConfig(step);if(!cfg&&!contact)return "";
 if(cfg?.split||contact){
  const c=cfg||contact,up=cfg?.side==="chassis",left=up?60:230,right=up?210:380;
  const cyan="#5cd9ec",dim="#687c8e",active="#f5c66a";
  const wire=(x,y,highlight)=>'<path d="M'+x+' 100 H'+y+'" stroke="'+(highlight?active:dim)+'" stroke-width="'+(highlight?4:2)+'" fill="none"/>';
  const dot=(x,color)=>'<circle cx="'+x+'" cy="100" r="5" stroke="#e5edf5" fill="'+color+'" stroke-width="1.5"/>';
  return '<figure class="ik-test-visual" data-illustration="valve-pinpoint" data-valve-segment="'+esc(cfg?.side||"contact")+'"><svg role="img" aria-label="'+esc(cfg?cfg.from+" to "+cfg.to:"FCUT pin "+c.fc+" terminal contact inspection")+'" viewBox="0 0 440 157" style="width:100%;max-width:540px;display:block;margin:auto"><rect width="440" height="157" rx="10" fill="#14202c"/><g fill="#e5edf5" font-family="system-ui,sans-serif" text-anchor="middle" font-size="11"><text x="60" y="87">ACM A137</text><text x="380" y="87">Y81 harness</text><text x="220" y="73" fill="'+active+'">FCUT PIN '+c.fc+(contact?" · CONTACT":" · DISCONNECTED")+'</text>'+wire(60,210,up||!!contact)+wire(230,380,!up||!!contact)+'<rect x="202" y="92" width="8" height="16" rx="2" fill="'+(up||contact?active:dim)+'"/><rect x="230" y="92" width="8" height="16" rx="2" fill="'+(!up||contact?active:dim)+'"/><text x="60" y="120">PIN '+c.acm+'</text><text x="380" y="120">PIN '+c.heater+'</text><text x="176" y="120">CHASSIS '+c.fc+'</text><text x="264" y="120">SCR '+c.fc+'</text>'+(cfg?'<rect x="170" y="7" width="100" height="38" rx="6" fill="#253746" stroke="'+active+'"/><text x="220" y="22" font-weight="bold">Ω meter</text><text x="220" y="36" font-size="10">Power OFF</text><path d="M192 45V55H'+left+'V95" stroke="#ee6060" stroke-width="2" fill="none"/><path d="M248 45V55H'+right+'V95" stroke="'+cyan+'" stroke-width="2" fill="none"/>'+dot(left,"#ee6060")+dot(right,"#18232f"):'<text x="220" y="30" fill="'+active+'">Inspect mating terminals · verify assembled path</text><circle cx="220" cy="100" r="18" fill="none" stroke="'+active+'" stroke-width="2" stroke-dasharray="3 3"/>')+'<text x="220" y="144" fill="#b6c6d4">'+(cfg?esc(cfg.middle):"Both sections passed; contact is not yet proven")+'</text></g></svg><figcaption class="small">Original test illustration · verify installed pins and approved isolation. Not a connector-face diagram.</figcaption></figure>';
 }
 return '<figure class="ik-test-visual" data-illustration="valve-pinpoint"><svg role="img" aria-label="'+esc(cfg.from+' to '+cfg.to+' resistance measurement')+'" viewBox="0 0 440 116" style="width:100%;max-width:470px;display:block;margin:auto"><rect width="440" height="116" rx="10" fill="#14202c"/><g font-family="system-ui,sans-serif" text-anchor="middle" fill="#e5edf5" font-size="12"><rect x="170" y="8" width="100" height="42" rx="7" fill="#253746" stroke="#f5c66a"/><text x="220" y="25" font-weight="bold">Ω meter</text><text x="220" y="40" font-size="10">Power OFF</text><path d="M194 50V66H80V78M246 50V66H360V78" fill="none" stroke="#55d6e9" stroke-width="2"/><path d="M80 82H360" stroke="#f5c66a" stroke-width="3" fill="none"/><circle cx="80" cy="82" r="5" fill="#14202c" stroke="#55d6e9" stroke-width="2"/><circle cx="360" cy="82" r="5" fill="#14202c" stroke="#55d6e9" stroke-width="2"/><text x="220" y="77" fill="#f5c66a" font-size="11">'+esc(cfg.middle)+'</text><text x="80" y="103">'+esc(cfg.from)+'</text><text x="360" y="103">'+esc(cfg.to)+'</text></g></svg><figcaption class="small">Original measurement illustration • confirm terminals on installed circuit, not a connector-face diagram.</figcaption></figure>';
}

export function bindValvePinReadings(root){
 const conductorLimit=root.querySelector("[data-valve-conductor-limit]");
 if(conductorLimit){
  const reading=root.querySelector('[data-mack-reading="'+f.reading+'"]');
  if(reading){
   const update=()=>{conductorLimit.hidden=valveResistance(reading.value)===Infinity;};
   reading.addEventListener("input",update);update();
  }
 }
 const status=root.querySelector("[data-valve-range]"),alternates=root.querySelector("[data-valve-other-range]");
 if(!status||!alternates)return;
 const input=root.querySelector('[data-mack-reading="'+f.temperature+'"]');
 const update=()=>{
  const temperature=number(input.value),row=valveCoilRows.find(r=>r.temperature===temperature);
  status.textContent=row?"Case reference at "+row.temperature+"°C: "+row.min+"–"+row.max+" Ω (verify applicability).":Number.isFinite(temperature)?"No exact case-reference row. Enter the applicable current limits.":"Enter the measured actuator temperature.";
  alternates.hidden=!!row||!Number.isFinite(temperature);
  for(const el of alternates.querySelectorAll("input"))el.disabled=alternates.hidden;
 };
 input.addEventListener("input",update);update();
}

// Evaluate the complete branch queue from saved measured evidence (numeric or explicit open). A revised
// upstream measurement invalidates old branch results (retained for review).
const time=e=>e?.skipped?NaN:Date.parse(e?.updatedAt||e?.recordedAt||"");
function validReading(entries,id,after=-Infinity){
 const e=entries[id],r=evaluateValvePinTest({id,openCircuitFocus:"P20B113"},e?.measurements?.mackTestEvidence?.values);
 return r&&!e?.skipped&&e?.choice===valvePinChoices[r.verdict==="within"?0:1]&&Number.isFinite(time(e))&&time(e)>=after?r:null;
}
export function valveBranchState(entries={}){
 const base=valveBaseIds.slice(1),missing=base.find(id=>!validReading(entries,id));
 if(missing)return {next:missing,targets:[],failed:[],complete:false};
 const failed=base.filter(id=>validReading(entries,id).verdict==="outside");
 const baseline=Math.max(...base.map(id=>time(entries[id])));
 const targets=[];
 for(const path of ["control","supply"]){
  if(!failed.includes("circuit_valve_"+path))continue;
  const ids=["chassis","scr"].map(side=>"circuit_valve_"+path+"_"+side);
  for(const id of ids){
   const r=validReading(entries,id,baseline);
   if(!r)return {next:id,targets,failed,complete:false};
   if(r.verdict==="outside")targets.push(configs[id].from+" → "+configs[id].to);
  }
  if(ids.every(id=>validReading(entries,id,baseline)?.verdict==="within")){
   const id="circuit_valve_"+path+"_contact",e=entries[id],v=e?.measurements?.mackTestEvidence?.values?.[valveContactField];
   if(e?.choice!==valveContactChoices[0]||!String(v||"").trim()||!(time(e)>=Math.max(...ids.map(id=>time(entries[id])))))return {next:id,targets,failed,complete:false};
   targets.push("FCUT pin "+(path==="control"?8:12)+" mating terminals");
  }
 }
 if(failed.includes("circuit_valve_coil")){
  const id="circuit_valve_coil_confirm",r=validReading(entries,id,baseline);
  if(r?.verdict!=="outside")return {next:id,targets,failed,complete:false};
  targets.push("Y81 isolated coil, pins 1–4");
 }
 return {next:failed.length?"circuit_isolate":"circuit_valve_command",targets,failed,complete:true};
}
export function valveRepairAction(target){
 const cfg=Object.values(configs).find(c=>c.split&&c.from+" → "+c.to===target);
 if(cfg)return "Trace the "+cfg.path+" conductor in the "+(cfg.side==="chassis"?"chassis":"SCR")+" harness between "+cfg.from+" and "+cfg.to+". Inspect behind FCUT, at clips and rub points and at both terminals. Locate and repair the open or high-resistance defect using the approved wiring repair method; replace the affected harness if repair is not permitted or practical.";
 if(target.startsWith("FCUT pin "))return "Correct the confirmed "+target+" defect using the approved terminal/connector repair method; recheck the assembled path.";
 if(target.startsWith("Y81 isolated coil"))return "Follow the applicable Y81 component repair/replacement procedure for the confirmed isolated coil failure; retest before verification.";
 return "";
}
export function valveIsolationLead(entries){
 const state=valveBranchState(entries);
 return state.targets.length?'<div class="ik-valve-failed"><strong>Measured / confirmed failed sections</strong><ul>'+state.targets.map(target=>'<li><strong>'+esc(target)+'</strong> — '+esc(valveRepairAction(target))+'</li>').join("")+'</ul>'+(state.complete?'Record the actual correction, then repeat the original tests.':'Continue the remaining indicated isolation checks to rule out additional defects before completing repair.')+'</div>':"";
}
export function valvePinHoldAction(step,values={},choice){
 if(values[f.confirmation]!=="Confirmed")return "Confirm installed pins, safe isolation and the current vehicle-specific reference before recording a measurement.";
 const reading=valveResistance(values[f.reading]);
 if(Number.isNaN(reading))return "Enter the actual resistance or explicit OL/open after verifying the meter and probe contact.";
 const result=evaluateValvePinTest(step,values);
 if(!result)return step.id==="circuit_valve_coil"||valvePinConfig(step)?.coil?"Record actuator temperature and the applicable coil range.":"Enter the applicable maximum for this numeric resistance. An explicit confirmed OL/open does not need a numeric maximum.";
 if(choice!==valvePinChoices[result.verdict==="within"?0:1])return "Select "+valvePinChoices[result.verdict==="within"?0:1]+" to match the measured result.";
 return "Repeat this exact isolated measurement if earlier evidence changed; record the current result.";
}
export function valveResumeIndex(entries,steps){
 const first=entries.circuit_confirm;
 const next=!first?.choice||first.skipped?"circuit_confirm":first.choice==="Connector or harness defect found"?"circuit_isolate":first.choice==="No visible damage"||first.choice==="Documented circuit identified; no visible damage"?valveBranchState(entries).next:"circuit_confirm";
 return Math.max(0,steps.findIndex(s=>s.id===next));
}
