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
export const valvePinConfig=step=>step?.openCircuitFocus==="P20B113"?configs[step.id]:undefined;
export const valvePinLabels=step=>valvePinConfig(step)?[f.confirmation,f.reading,...(step.id==="circuit_valve_coil"?[f.temperature,f.min]:[]),f.max]:[];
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
 const coil=step.id==="circuit_valve_coil";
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
 const coil=step.id==="circuit_valve_coil";
 const input=(label,placeholder)=>'<div class="field"><label>'+esc(label)+'<input data-mack-reading="'+esc(label)+'" value="'+esc(values[label])+'" placeholder="'+esc(placeholder)+'"></label></div>';
 return '<section class="ik-mack-readings" aria-label="Test readings"><h3>Record actual test readings</h3><p class="small">Case reference only. Before measuring resistance: follow approved shutdown and isolation, verify absence of voltage, use approved probes. Never apply external power.</p><label class="small"><input type="checkbox" data-mack-reading="'+f.confirmation+'" '+(values[f.confirmation]==="Confirmed"?"checked":"")+' style="width:auto"> Installed layout, safe setup and current vehicle-specific reference confirmed</label>'+input(f.reading,"Ω, kΩ, MΩ or OL")+(coil?input(f.temperature,"Measured °C")+'<details><summary>Temperature reference (confirm applicability)</summary><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px">'+valveCoilRows.map(r=>'<small>'+r.temperature+'°C: '+r.min+'–'+r.max+' Ω</small>').join("")+'</div></details><p class="small" data-valve-range aria-live="polite">Enter measured actuator temperature to see the applicable case reference.</p><div data-valve-other-range><p class="small">For a temperature not listed, enter the current applicable limits; do not interpolate.</p>'+input(f.min,"Current applicable minimum")+input(f.max,"Current applicable maximum")+'</div>':input(f.max,"Current OEM maximum; no default"))+'</section>';
}
export function renderValvePinVisual(step){
 const cfg=valvePinConfig(step);if(!cfg)return "";
 return '<figure class="ik-test-visual" data-illustration="valve-pinpoint"><svg role="img" aria-label="'+esc(cfg.from+' to '+cfg.to+' resistance measurement')+'" viewBox="0 0 440 116" style="width:100%;max-width:470px;display:block;margin:auto"><rect width="440" height="116" rx="10" fill="#14202c"/><g font-family="system-ui,sans-serif" text-anchor="middle" fill="#e5edf5" font-size="12"><rect x="170" y="8" width="100" height="42" rx="7" fill="#253746" stroke="#f5c66a"/><text x="220" y="25" font-weight="bold">Ω meter</text><text x="220" y="40" font-size="10">Power OFF</text><path d="M194 50V66H80V78M246 50V66H360V78" fill="none" stroke="#55d6e9" stroke-width="2"/><path d="M80 82H360" stroke="#f5c66a" stroke-width="3" fill="none"/><circle cx="80" cy="82" r="5" fill="#14202c" stroke="#55d6e9" stroke-width="2"/><circle cx="360" cy="82" r="5" fill="#14202c" stroke="#55d6e9" stroke-width="2"/><text x="220" y="77" fill="#f5c66a" font-size="11">'+esc(cfg.middle)+'</text><text x="80" y="103">'+esc(cfg.from)+'</text><text x="360" y="103">'+esc(cfg.to)+'</text></g></svg><figcaption class="small">Original measurement illustration • confirm terminals on installed circuit, not a connector-face diagram.</figcaption></figure>';
}

export function bindValvePinReadings(root){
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

// Show the actual failed boundary on the isolation screen, not a generic list.
export function valveIsolationLead(entries){
 const failed=Object.keys(configs).filter(id=>{
  const e=entries[id],r=evaluateValvePinTest({id,openCircuitFocus:"P20B113"},e?.measurements?.mackTestEvidence?.values);
  return !e?.skipped&&e?.choice===valvePinChoices[1]&&r?.verdict==="outside";
 }).map(id=>configs[id]);
 return failed.length?'<p class="ik-valve-failed"><strong>Failed test boundary:</strong> '+failed.map(c=>esc(c.from+" → "+c.middle+" → "+c.to)).join("; ")+'</p>':"";
}
