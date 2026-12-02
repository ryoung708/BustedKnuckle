// Technician-supplied criteria, never a built-in OEM limit or automatic diagnosis.
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=x=>typeof x==="number"?Number.isFinite(x)?x:null:/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(x??"").trim())&&Number.isFinite(Number(x))?Number(x):null;
export function evaluateRecordedLimit({reading,lower,upper,source,condition,confirmed}={}){
 const x=num(reading),lo=num(lower),hi=num(upper);
 if(confirmed!==true||!String(source||"").trim()||!String(condition||"").trim()||x===null||(lo===null&&hi===null))return null;
 if((String(lower??"").trim()&&lo===null)||(String(upper??"").trim()&&hi===null)||(lo!==null&&hi!==null&&lo>hi))return null;
 return {relation:lo!==null&&x<lo?"below":hi!==null&&x>hi?"above":"within",reading:x,lower:lo,upper:hi};
}
const f=(id,label,unit)=>({id,label,unit});
const volts=(id,label)=>f(id,label,"V");
const drop=(id,label)=>f(id,label,"V");
const profiles={
 electronic_actuator:{actuator_integrated:[volts("supply","Supply at documented actuator points"),volts("return","Return measurement (specified method)")],actuator_direct:[volts("supply","Documented supply voltage"),volts("control","Control voltage only where specified"),f("coilResistance","Isolated passive coil resistance only if specified","Ω")],actuator_external_isolate:[volts("supply","Documented supply voltage"),volts("return","Return measurement (specified method)")]},
 smart_sensor:{smart_supply:[volts("supply","Supply at documented smart-sensor points"),volts("return","Return measurement (specified method)")],smart_supply_isolate:[volts("supply","Supply at documented smart-sensor points"),volts("return","Return measurement (specified method)")]},
 sensor_circuit:{
 sensor_supply:[volts("supply","Supply to documented return"),volts("return","Return measurement (specified method)")],
 sensor_supply_isolate:[volts("supply","Supply to documented return"),volts("return","Return measurement (specified method)")],
 sensor_signal:[volts("signal","Signal to documented return")],
 sensor_signal_isolate:[volts("signal","Signal to documented return"),volts("controller","Controller-end signal (same conditions)")],
 },
 starting_system:{
 start_battery:[volts("battery","Battery-post voltage during attempted crank")],
 start_battery_isolate:[volts("battery","Battery-post voltage during approved repeat test")],
 start_control:[volts("control","Starter control voltage at documented test point")],
 start_drop:[drop("positive","Loaded positive-path voltage drop"),drop("negative","Loaded return-path voltage drop")]
 },
 power_loss:{
 battery_baseline:[volts("rest","Battery-post voltage at rest"),volts("event","Battery-post voltage during event")],
 battery_connections:[drop("segment","Loaded voltage drop across selected connection")],
 main_disconnect:[volts("input","Switch input voltage"),volts("output","Switch output voltage"),drop("segment","Loaded drop across closed switch")],
 main_distribution:[volts("input","Protection / feed input voltage"),volts("output","Protection / feed output voltage")],
 grounds:[drop("segment","Loaded voltage drop across selected return path")],
 ignition_feed:[volts("input","Documented input voltage"),volts("output","Documented output voltage")]
 },
 j1939_network:{
 baseline:[volts("high","CAN H to verified reference"),volts("low","CAN L to same reference")],
 resistance:[f("resistance","Resistance across documented bus pair (isolated, de-energized)","Ω")]
 },
 light_inop:{
 protection:[volts("input","Protection input voltage"),volts("output","Protection output voltage")],
 load:[volts("supply","Loaded supply voltage"),volts("return","Return measurement (specified method)")],
 drop:[drop("segment","Loaded voltage drop across selected segment")]
 },
 general_electrical:{
 protection:[volts("input","Protection input voltage"),volts("output","Protection output voltage")],
 load:[volts("supply","Loaded supply voltage"),volts("return","Return measurement (specified method)")],
 drop:[drop("segment","Loaded voltage drop across selected segment")]
 }
};
export function electricalReadingFields(workflow,step){return profiles[workflow]?.[step?.id]||[];}
function readLimit(root){
 const get=id=>root.querySelector("#"+id);
 return {metric:get("ikLimitMetric")?.value||"",lower:get("ikLimitMin")?.value||"",upper:get("ikLimitMax")?.value||"",source:get("ikLimitSource")?.value.trim()||"",condition:get("ikLimitCondition")?.value.trim()||"",confirmed:!!get("ikLimitConfirmed")?.checked};
}
export function renderElectricalReadings(workflow,step,measurements={}){
 const fields=electricalReadingFields(workflow,step);if(!fields.length)return "";
 const evidence=measurements.electricalEvidence||{},limit=evidence.limit||{};
 return '<section class="ik-electrical-readings" aria-label="Electrical readings"><h3>Record meter readings</h3><p class="small">Use documented points and approved test conditions. Blank means not measured.</p>'+fields.map(x=>'<div class="ik-electrical-field"><label for="ikElectrical_'+x.id+'">'+esc(x.label)+'</label><input type="number" step="any" inputmode="decimal" id="ikElectrical_'+x.id+'" value="'+esc(evidence.values?.[x.id]??"")+'" placeholder="—"><span>'+esc(x.unit)+'</span></div>').join("")+'<details class="ik-limit-details" '+(limit.source?"open":"")+'><summary>Compare with my OEM specification (optional)</summary><p class="small">Enter the limit from the current vehicle-specific procedure. IronKnuckle has not independently verified your entry.</p><div class="field"><label for="ikLimitMetric">Reading to evaluate</label><select id="ikLimitMetric"><option value="">Select reading</option>'+fields.map(x=>'<option value="'+x.id+'" '+(limit.metric===x.id?"selected":"")+'>'+esc(x.label+" ("+x.unit+")")+'</option>').join("")+'</select></div><div class="ik-limit-range"><div class="field"><label for="ikLimitMin">Minimum (optional)</label><input id="ikLimitMin" type="number" step="any" value="'+esc(limit.lower??"")+'"></div><div class="field"><label for="ikLimitMax">Maximum (optional)</label><input id="ikLimitMax" type="number" step="any" value="'+esc(limit.upper??"")+'"></div></div><div class="field"><label for="ikLimitSource">OEM source / revision / page</label><input id="ikLimitSource" value="'+esc(limit.source||"")+'" placeholder="Service procedure reference"></div><div class="field"><label for="ikLimitCondition">Applicable test condition / point</label><input id="ikLimitCondition" value="'+esc(limit.condition||"")+'" placeholder="Key state, load, connector and pin"></div><label class="ik-comparison-check"><input type="checkbox" id="ikLimitConfirmed" '+(limit.confirmed===true?"checked":"")+'> I confirmed this limit applies to this vehicle, test point, condition and displayed unit.</label><output id="ikLimitResult" aria-live="polite"></output><p class="small">Comparison only. Select the actual observation separately; a reading within limits does not prove the whole circuit is good.</p></details></section>';
}
export function readElectricalEvidence(root,workflow,step){
 const panel=root.querySelector(".ik-electrical-readings"),fields=electricalReadingFields(workflow,step);
 if(!panel||!fields.length)return null;
 const values=Object.fromEntries(fields.map(x=>[x.id,num(panel.querySelector("#ikElectrical_"+x.id)?.value)]).filter(([,v])=>v!==null));
 const limit=readLimit(panel),field=fields.find(x=>x.id===limit.metric);
 const assessment=field?evaluateRecordedLimit({...limit,reading:values[field.id]}):null;
 return Object.keys(values).length||limit.metric||limit.source||limit.condition||limit.lower||limit.upper?{values,limit:{...limit,unit:field?.unit||"",origin:"technician-entered"},assessment}:null;
}
export function bindElectricalReadings(root,workflow,step,onSave){
 const panel=root.querySelector(".ik-electrical-readings");if(!panel)return;
 const refresh=()=>{
  const result=readElectricalEvidence(root,workflow,step)?.assessment;
  panel.querySelector("#ikLimitResult").textContent=result?({below:"Below",above:"Above",within:"Within"}[result.relation]+" your entered limit(s)."):"Enter a reading, valid limit, source and conditions, then confirm applicability.";
 };
 const invalidate=event=>{const id=event.target.id||"";if((id.startsWith("ikLimit")&&id!=="ikLimitConfirmed")||id.startsWith("ikElectrical_"))panel.querySelector("#ikLimitConfirmed").checked=false;refresh();};
 panel.addEventListener("input",invalidate);
 panel.addEventListener("change",invalidate);
 panel.addEventListener("change",()=>{refresh();onSave?.();});refresh();
}

export function electricalEvidenceSummary(evidence){
 const labels={supply:"Supply",return:"Return",signal:"Signal",controller:"Controller signal",battery:"Battery-post voltage",control:"Control",positive:"Positive-path drop",negative:"Return-path drop",rest:"Rest voltage",event:"Event voltage",segment:"Selected segment drop",input:"Input",output:"Output",high:"CAN H",low:"CAN L",resistance:"Bus resistance",coilResistance:"Isolated coil resistance"};
 return Object.entries(evidence?.values||{}).filter(([k,v])=>Object.hasOwn(labels,k)&&typeof v==="number"&&Number.isFinite(v)).map(([k,v])=>labels[k]+": "+v+" "+(["resistance","coilResistance"].includes(k)?"Ω":"V")).join("; ");
}
