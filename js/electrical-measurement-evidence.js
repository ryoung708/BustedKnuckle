import {escapeHtml as esc} from "./html-escape.js";
import {getCircuitEvidenceBinding,getCircuitMeasurementTarget} from "./circuit-illustrator.js";
// Technician-supplied criteria, never a built-in OEM limit or automatic diagnosis.

const num=x=>typeof x==="number"?Number.isFinite(x)?x:null:/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(x??"").trim())&&Number.isFinite(Number(x))?Number(x):null;
export function evaluateRecordedLimit({reading,lower,upper,source,condition,confirmed}={}){
 const x=num(reading),lo=num(lower),hi=num(upper);
 if(confirmed!==true||!String(source||"").trim()||!String(condition||"").trim()||x===null||(lo===null&&hi===null))return null;
 if((String(lower??"").trim()&&lo===null)||(String(upper??"").trim()&&hi===null)||(lo!==null&&hi!==null&&lo>hi))return null;
 return {relation:lo!==null&&x<lo?"below":hi!==null&&x>hi?"above":"within",reading:x,lower:lo,upper:hi};
}
const f=(id,label,unit)=>({id,label,unit});
const volts=(id,label)=>f(id,label,"V");
// Lighting and other conventional loads use the same documented test boundaries.
const loadCircuitProfile={
 protection:[volts("input","Protection input voltage"),volts("output","Protection output voltage")],
 load:[volts("supply","Loaded supply voltage"),volts("return","Return measurement (specified method)")],
 drop:[volts("segment","Loaded voltage drop across selected segment")]
 };
const profiles={
 voltage_drop:{
 positive:[volts("positive","Loaded positive-path drop at documented endpoints")],
 ground:[volts("negative","Loaded ground-return drop at documented endpoints")],
 verify:[volts("positive","Repeat loaded positive-path drop"),volts("negative","Repeat loaded ground-return drop")]
 },
 open_circuit:{supply:[volts("supply","Supply under specified load"),volts("return","Return measurement (specified method)")],segment:[volts("segment","Loaded drop across selected conductor / connection")]},
 short_power:{branches:[volts("signal","Voltage at documented isolated branch test point")],inspect:[volts("signal","Repeat documented branch voltage")]},
 short_ground:{segment:[f("resistance","Resistance to documented return only after approved isolation and absence of voltage","Ω")]},
 intermittent:{baseline:[volts("rest","Stable-state voltage at selected point"),volts("event","Failed-state voltage at same point")],manipulate:[volts("input","Upstream reference voltage during event"),volts("output","Downstream voltage during same event")],isolate:[volts("segment","Loaded drop across isolated suspect boundary")],verify:[volts("input","Repeat upstream reference voltage"),volts("output","Repeat downstream voltage"),volts("segment","Repeat loaded drop across repaired boundary")]},

 electronic_actuator:{actuator_integrated:[volts("supply","Supply at documented actuator points"),volts("return","Return measurement (specified method)")],actuator_direct:[volts("supply","Documented supply voltage"),volts("control","Control voltage only where specified"),f("coilResistance","Isolated passive coil resistance only if specified","Ω")],actuator_external_isolate:[volts("supply","Documented supply voltage"),volts("return","Return measurement (specified method)")]},
 smart_sensor:{smart_supply:[volts("supply","Supply at documented smart-sensor points"),volts("return","Return measurement (specified method)")],smart_supply_isolate:[volts("supply","Supply at documented smart-sensor points"),volts("return","Return measurement (specified method)")]},
 sensor_circuit:{
 sensor_supply:[volts("supply","Supply to documented return"),volts("return","Return measurement (specified method)")],
 sensor_supply_isolate:[volts("supply","Affected sensor supply to documented return"),volts("return","Return measurement (specified method)"),volts("source","Documented source output under comparable conditions")],
 sensor_signal:[volts("signal","Sensor-end signal to documented return"),volts("controller","Controller-end signal under the same input")],
 sensor_signal_isolate:[volts("signal","Signal to documented return"),volts("controller","Controller-end signal (same conditions)")],
 },
 starting_system:{
 start_battery:[volts("battery","Battery-post voltage during attempted crank")],
 start_battery_isolate:[volts("battery","Battery-post voltage during approved repeat test")],
 start_control:[volts("control","Starter control voltage at documented test point")],
 start_drop:[volts("positive","Loaded positive-path voltage drop"),volts("negative","Loaded return-path voltage drop")]
 },
 power_loss:{
 battery_baseline:[volts("rest","Battery-post voltage at rest"),volts("event","Battery-post voltage during event")],
 battery_connections:[volts("segment","Loaded voltage drop across selected connection")],
 main_disconnect:[volts("input","Switch input voltage"),volts("output","Switch output voltage"),volts("segment","Loaded drop across closed switch")],
 main_distribution:[volts("input","Protection / feed input voltage"),volts("output","Protection / feed output voltage")],
 grounds:[volts("segment","Loaded voltage drop across selected return path")],
 ignition_feed:[volts("input","Documented input voltage"),volts("output","Documented output voltage")],
 intermittent_localization:[volts("input","Upstream reference voltage during dropout"),volts("output","Downstream voltage during same dropout"),volts("segment","Loaded drop across documented suspect boundary")],
 verify:[volts("event","Repeat battery-post voltage under original conditions"),volts("input","Repeat upstream reference voltage"),volts("output","Repeat downstream voltage"),volts("segment","Repeat loaded drop across repaired boundary")]
 },
 j1939_network:{
 baseline:[volts("high","CAN H to documented reference (only if applicable)"),volts("low","CAN L to same reference (only if applicable)")],
 network_supply:[volts("supply","Affected controller supply at documented pin"),volts("return","Loaded return-path drop"),volts("control","Wake-up feed where applicable")],
 network_feed:[volts("input","Upstream boundary voltage"),volts("output","Downstream boundary voltage"),volts("segment","Loaded drop across selected boundary")],
 network_retest:[volts("supply","Repeat affected controller supply"),volts("return","Repeat loaded return-path drop"),volts("control","Repeat wake-up feed where applicable")],
 resistance:[f("resistance","Resistance across documented bus pair (isolated, de-energized)","Ω")],
 network_signal:[volts("scopeDominant","Dominant H−L differential (simultaneous scope)"),volts("scopeRecessive","Recessive H−L differential (simultaneous scope)")],
 verify:[volts("high","Repeat CAN H to documented reference if applicable"),volts("low","Repeat CAN L to same reference if applicable"),f("resistance","Repeat bus resistance only in approved isolated, de-energized state","Ω")]
 },
 light_inop:loadCircuitProfile,
 general_electrical:loadCircuitProfile
};
export function electricalReadingFields(workflow,step){return profiles[workflow]?.[step?.id]||[];}
function readLimit(root){
 const get=id=>root.querySelector("#"+id);
 return {metric:get("ikLimitMetric")?.value||"",lower:get("ikLimitMin")?.value||"",upper:get("ikLimitMax")?.value||"",source:get("ikLimitSource")?.value.trim()||"",condition:get("ikLimitCondition")?.value.trim()||"",confirmed:!!get("ikLimitConfirmed")?.checked};
}
// Conceptual boundaries, not vehicle topology or connector assignments.
// Highlight a test boundary only when a current technician-confirmed assessment is abnormal.
// A confirmed measurement identifies a test boundary, never a failed part.
export function electricalLocalization(workflow,step,evidence){
 const a=currentElectricalAssessment(workflow,step,evidence);
 if(!a||a.relation==="within")return null;
 const id=step?.id;
 let focus=null;
 if(workflow==="voltage_drop"||workflow==="starting_system"){
  if(a.metric==="positive")focus="feed";
  if(a.metric==="negative")focus="return";
  if(a.metric==="battery")focus="source";
 }
 if(["general_electrical","light_inop","power_loss"].includes(workflow)){
  if(id==="protection"||id==="main_distribution")focus=a.metric==="input"?"source":a.metric==="output"?"protection":null;
  if(id==="load")focus=a.metric==="supply"?"feed":a.metric==="return"?"return":null;
  if(id==="grounds")focus="return";
  if(id==="battery_baseline"&&a.metric==="event")focus="source";
  if(id==="main_disconnect")focus=a.metric==="input"?"input":a.metric==="output"?"output":a.metric==="segment"?"segment":null;
  if(id==="ignition_feed")focus=a.metric==="input"?"input":a.metric==="output"?"output":null;
 }
 if(workflow==="open_circuit"&&id==="supply")focus=a.metric==="supply"?"feed":a.metric==="return"?"return":null;
 if(workflow==="sensor_circuit"||workflow==="smart_sensor"){
  if(a.metric==="supply")focus="feed";
  if(a.metric==="return")focus="return";
  if(a.metric==="signal")focus="signal";
  if(a.metric==="controller")focus="controller";
 }
 // No topology is inferred for direct drivers, network legs, or ambiguous segments.
 return focus?{focus,label:a.label,relation:a.relation,reading:a.reading,unit:a.unit}:null;
}
const localizationWorkflows=new Set(["voltage_drop","starting_system","general_electrical","light_inop","power_loss","open_circuit","sensor_circuit","smart_sensor"]);
function boundaryLayout(workflow,id){
 if(workflow==="power_loss"&&["main_disconnect","ignition_feed"].includes(id))return {nodes:[["input","Input"],["segment",id==="main_disconnect"?"Closed switch":"Control path"],["output","Output"]],caption:"Compare documented points under the same load or event."};
 if(workflow==="sensor_circuit"||workflow==="smart_sensor"){
  if(id.includes("signal"))return {nodes:[["signal","Sensor signal"],["path","Harness path"],["controller","ECU input"]],caption:"Compare documented signal points and reference under the same input."};
  return {nodes:[["feed","Supply"],["device",workflow==="smart_sensor"?"Smart sensor":"Sensor"],["return","Return"]],caption:"Use the actual external circuit and documented test method."};
 }
 if(workflow==="starting_system"&&id.startsWith("start_battery"))return {nodes:[["source","Battery posts"],["feed","Supply path"],["device","Starter load"]],caption:"Confirm the loaded test conditions at the bank posts."};
 if(workflow==="power_loss"&&id==="battery_baseline")return {nodes:[["source","Battery posts"],["feed","Main feed"],["device","Vehicle loads"]],caption:"Compare the post reading during the actual event."};
 if((workflow==="power_loss"&&id==="main_distribution")||(["light_inop","general_electrical"].includes(workflow)&&id==="protection"))return {nodes:[["source","Protection input"],["protection","Protection output"],["device","Downstream feed"]],caption:"Compare input and output under the same load; do not bypass protection."};
 return {nodes:[["feed","Positive feed"],["device",workflow==="starting_system"?"Starter":"Connected load"],["return","Return path"]],caption:"Separate loaded feed and return tests at documented points."};
}
export function renderElectricalLocalization(workflow,step,evidence){
 if(!localizationWorkflows.has(workflow)||!electricalReadingFields(workflow,step).length)return "";
 const result=electricalLocalization(workflow,step,evidence),focus=result?.focus||"none";
 const layout=boundaryLayout(workflow,step.id);
 // Do not claim an abnormal location when the measured boundary is ambiguous.
 const nodes=layout.nodes;
 const active=nodes.some(([id])=>id===focus)?focus:"none";
 const blocks=nodes.map(([id,label],i)=>{
  const x=6+i*112,on=id===active;
  return '<g><rect x="'+x+'" y="12" width="104" height="42" rx="5" fill="'+(on?"#493017":"#202b35")+'" stroke="'+(on?"#ffb347":"#72808c")+'" stroke-width="'+(on?2.5:1)+'"/><text x="'+(x+52)+'" y="38" text-anchor="middle" font-size="11" font-weight="'+(on?"700":"500")+'" fill="#fff">'+esc(label)+'</text>'+(on?'<path d="M'+(x+46)+' 59h12l-6 7z" fill="#ffb347"/>':'')+'</g>';
 }).join("");
 return '<figure class="ik-test-visual" data-measured-boundary="'+esc(active)+'" style="margin:10px 0"><svg role="img" aria-label="Conceptual measured test boundary: '+esc(active==='none'?'not localized':nodes.find(([id])=>id===active)[1])+'" viewBox="0 0 340 72" style="width:100%;max-width:480px;display:block;margin:auto"><rect width="340" height="72" rx="7" fill="#101820"/><path d="M110 33h8 M222 33h8" stroke="#a0adb8" stroke-width="2" stroke-dasharray="2 2"/>'+blocks+'</svg><figcaption class="small">'+(active!=="none"?'<strong>'+esc(result.label+": "+result.reading+" "+result.unit+" — "+result.relation+" entered limit")+'</strong>. '+esc(layout.caption)+' Highlight is a test boundary, not a proven failed part.':"No confirmed abnormal reading mapped to this boundary.")+' Conceptual only; not a VIN-specific wiring diagram.</figcaption></figure>';
}

// Both points must belong to a documented feed boundary with a common
// applicable voltage criterion. Never share limits across supply vs return,
// analog signal vs reference, CAN legs, or uncertain driver architecture.
const pairedFeedStages=new Set([
 "light_inop:protection","general_electrical:protection",
 "power_loss:main_disconnect","power_loss:main_distribution",
 "power_loss:intermittent_localization","intermittent:manipulate",
 "j1939_network:network_feed"
]);
function supportsPairedFeed(workflow,step){return pairedFeedStages.has(workflow+":"+step?.id);}
function pairedFeedDraft(workflow,step,evidence){
 if(!supportsPairedFeed(workflow,step))return null;
 const primary=currentElectricalAssessment(workflow,step,evidence);
 if(!primary||!["input","output"].includes(primary.metric)||primary.unit!=="V")return null;
 const fields=electricalReadingFields(workflow,step),limit=evidence.limit;
 const assessments=["input","output"].map(metric=>{
  const field=fields.find(f=>f.id===metric&&f.unit==="V");
  const reading=evidence.values?.[metric];
  if(!field||typeof reading!=="number"||!Number.isFinite(reading))return null;
  const assessed=evaluateRecordedLimit({...limit,reading});
  return assessed?{...assessed,metric,label:field.label,unit:"V"}:null;
 });
 if(assessments.some(a=>!a))return null;
 // Bind confirmation to the *current* readings and scope. This prevents old
 // saved confirmations from being silently reused after any of these changes.
 const signature=JSON.stringify([workflow,step.id,primary.metric,primary.unit,primary.lower,primary.upper,
  String(limit.source??"").trim(),String(limit.condition??"").trim(),...assessments.map(a=>a.reading)]);
 return {signature,assessments};
}
export function confirmPairedFeed(workflow,step,evidence,confirmed){
 const draft=confirmed===true?pairedFeedDraft(workflow,step,evidence):null;
 return draft?{confirmed:true,signature:draft.signature}:null;
}
export function pairedFeedReview(workflow,step,evidence){
 const draft=pairedFeedDraft(workflow,step,evidence);
 if(!draft||evidence.pairComparison?.confirmed!==true||evidence.pairComparison.signature!==draft.signature)return null;
 const [input,output]=draft.assessments;
 let status,title,action;
 if(input.relation==="within"&&output.relation==="below"){
  status="downstream";title="Input within criterion · output below";
  action="Prioritize the documented boundary between the two points. Repeat the applicable loaded drop across the selected segment, then narrow to individual connections. Verify command and return as applicable; never bypass protection or bridge a switch.";
 }else if(input.relation==="below"&&output.relation==="below"){
  status="upstream";title="Both points below criterion";
  action="Check the documented upstream source and feed under the same fault condition first. Compare with the source reference and localize the upstream loss; retest the downstream path separately. A second defect is still possible.";
 }else if(input.relation==="within"&&output.relation==="within"){
  status="within";title="Both readings within entered criterion";
  action="Neither point is outside the entered bounds under this condition. Continue the applicable command, return, load and event checks; this comparison alone does not establish circuit integrity or repair verification.";
 }else{
  status="reconcile";title="Mixed or high readings · reconcile test setup";
  action="Recheck the actual feed direction, reference, expected voltage, circuit state and event timing. Account for documented alternate paths or backfeed before localizing a defect. Repeat approved measurements at the verified points.";
 }
 return {...draft,status,title,action};
}
function pairedFeedMarkup(workflow,step,evidence){
 if(!supportsPairedFeed(workflow,step))return "";
 return '<div class="ik-paired-feed"><label class="ik-comparison-check"><input type="checkbox" id="ikPairConfirmed" '+(pairedFeedReview(workflow,step,evidence)?"checked":"")+'> Both readings are from the same documented feed boundary, reference, load and event (if intermittent), and this exact voltage criterion applies to both points.</label><div id="ikPairResult" aria-live="polite"></div></div>';
}
function renderPairedFeedReview(review){
 if(!review)return "";
 return '<div class="ik-paired-result" data-pair-status="'+esc(review.status)+'"><h4>'+esc(review.title)+'</h4><div class="ik-paired-values">'+review.assessments.map((a,i)=>'<div data-pair-point="'+a.metric+'" data-pair-relation="'+a.relation+'"><span>'+ (i?"Output":"Input")+'</span><strong>'+esc(a.reading+' V')+'</strong><small>'+esc(a.relation==='within'?'Within entered bounds':a.relation==='below'?'Below entered limit':'Above entered limit')+'</small></div>').join("")+'</div><p><strong>Next check:</strong> '+esc(review.action)+'</p><p class="small">Conditional guidance only; no proven failed part or automatic observation.</p></div>';
}

export function renderElectricalReadings(workflow,step,measurements={}){
 const fields=electricalReadingFields(workflow,step);if(!fields.length)return "";
 const evidence=measurements.electricalEvidence||{},limit=evidence.limit||{};
 return '<section class="ik-electrical-readings" aria-label="Electrical readings"><h3>'+ (step?.id==="network_signal"?"Record scope readings (optional)":"Record meter readings")+'</h3><p class="small">Use documented points and approved test conditions. Blank means not measured.</p>'+fields.map(x=>'<div class="ik-electrical-field"><label for="ikElectrical_'+x.id+'">'+esc(x.label)+'</label><input type="number" step="any" inputmode="decimal" id="ikElectrical_'+x.id+'" value="'+esc(evidence.values?.[x.id]??"")+'" placeholder="—"><span>'+esc(x.unit)+'</span></div>').join("")+'<details class="ik-limit-details" '+(limit.source?"open":"")+'><summary>Compare with my OEM specification (optional)</summary><p class="small">Enter the limit from the current vehicle-specific procedure. IronKnuckle has not independently verified your entry.</p><div class="field"><label for="ikLimitMetric">Reading to evaluate</label><select id="ikLimitMetric"><option value="">Select reading</option>'+fields.map(x=>'<option value="'+x.id+'" '+(limit.metric===x.id?"selected":"")+'>'+esc(x.label+" ("+x.unit+")")+'</option>').join("")+'</select></div><div class="ik-limit-range"><div class="field"><label for="ikLimitMin">Minimum (optional)</label><input id="ikLimitMin" type="number" step="any" value="'+esc(limit.lower??"")+'"></div><div class="field"><label for="ikLimitMax">Maximum (optional)</label><input id="ikLimitMax" type="number" step="any" value="'+esc(limit.upper??"")+'"></div></div><div class="field"><label for="ikLimitSource">OEM source / revision / page</label><input id="ikLimitSource" value="'+esc(limit.source||"")+'" placeholder="Service procedure reference"></div><div class="field"><label for="ikLimitCondition">Applicable test condition / point</label><input id="ikLimitCondition" value="'+esc(limit.condition||"")+'" placeholder="Key state, load, connector and pin"></div><label class="ik-comparison-check"><input type="checkbox" id="ikLimitConfirmed" '+(limit.confirmed===true?"checked":"")+'> I confirmed this limit applies to this vehicle, test point, condition and displayed unit.</label><output id="ikLimitResult" aria-live="polite"></output>'+pairedFeedMarkup(workflow,step,evidence)+'<p class="small">Comparison only. Select the actual observation separately; a reading within limits does not prove the whole circuit is good.</p></details>'+'<div data-electrical-localization>'+renderElectricalLocalization(workflow,step,evidence)+'</div></section>';
}
export function readElectricalEvidence(root,workflow,step){
 const panel=root.querySelector(".ik-electrical-readings"),fields=electricalReadingFields(workflow,step);
 if(!panel||!fields.length)return null;
 const values=Object.fromEntries(fields.map(x=>[x.id,num(panel.querySelector("#ikElectrical_"+x.id)?.value)]).filter(([,v])=>v!==null));
 const limit=readLimit(panel),field=fields.find(x=>x.id===limit.metric);
 const assessment=field?evaluateRecordedLimit({...limit,reading:values[field.id]}):null;
 const evidence={values,limit:{...limit,unit:field?.unit||"",origin:"technician-entered"},assessment};
 const pair=confirmPairedFeed(workflow,step,evidence,panel.querySelector("#ikPairConfirmed")?.checked);
 if(pair)evidence.pairComparison=pair;
 return Object.keys(values).length||limit.metric||limit.source||limit.condition||limit.lower||limit.upper?evidence:null;
}
// Only exact scene/step pairs can mark a point. Use the same current assessment
// as the measurement panel, never an observation, cached outcome or fault code.
export function circuitMeasuredEvidence(circuitId,workflow,step,evidence){
 const binding=getCircuitEvidenceBinding(circuitId,workflow,step?.id);
 if(!binding)return null;
 const result=currentElectricalAssessment(workflow,step,evidence);
 const pair=pairedFeedReview(workflow,step,evidence);
 if(pair){
  const marked=pair.assessments.flatMap(a=>{
   const target=a.relation!=="within"?getCircuitMeasurementTarget(circuitId,workflow,step?.id,a.metric):null;
   return target?[{...a,...target}]:[];
  });
  if(marked.length)return {...marked[0],focus:marked.length>1?"paired-feed":marked[0].focus,targets:marked.flatMap(a=>a.targets),comparisons:marked};
  return {focus:"none",targets:[]};
 }
 const target=result&&result.relation!=="within"?getCircuitMeasurementTarget(circuitId,workflow,step?.id,result.metric):null;
 return target?{...result,...target}:{focus:"none",targets:[]};
}
// Only actual reading fields for this exact step are selectable. No mapping
// for ambiguous driver control, a CAN leg not shown by the meter, or an
// unrelated reading such as an alternate sensor's supply.
export function circuitTraceOptions(circuitId,workflow,step){
 return electricalReadingFields(workflow,step).flatMap(field=>{
  const target=getCircuitMeasurementTarget(circuitId,workflow,step?.id,field.id);
  return target?[{...field,...target}]:[];
 });
}
const targetAttributes={point:"data-test-point",wire:"data-wire",component:"data-component"};
function markCircuitTargets(figure,targets,attribute){
 figure.querySelectorAll("["+attribute+"]").forEach(el=>el.removeAttribute(attribute));
 for(const target of targets){
  const attr=targetAttributes[target.kind];
  if(!attr)continue;
  figure.querySelectorAll("["+attr+"]").forEach(el=>{if(el.getAttribute(attr)===target.id)el.setAttribute(attribute,"true");});
 }
}
// Shared by Hound's numeric readings and DCC's explicit-unit fields.
export function paintCircuitMeasurement(figure,result){
 markCircuitTargets(figure,result?.targets||[],"data-measured-reading");
 figure.querySelector(".ik-circuit-measurement-note")?.remove();
 figure.dataset.measuredBoundary=result?.focus||"none";
 if(result?.targets?.length){
  const note=figure.ownerDocument.createElement("p");
  note.className="ik-circuit-measurement-note";
  note.textContent=(result.comparisons||[result]).map(a=>a.label+": "+a.reading+" "+a.unit+" — "+a.relation+" your entered limit.").join(" ")+" Violet marks the recorded test boundary, not a proven failed part.";
  figure.querySelector("figcaption")?.append(note);
 }
}
function updateCircuitMeasurement(root,workflow,step,evidence){
 const figure=root.querySelector(".ik-current-test .ik-circuit-illustration");
 if(!figure)return false;
 const result=circuitMeasuredEvidence(figure.dataset.circuitId,workflow,step,evidence);
 if(!result)return false;
 paintCircuitMeasurement(figure,result);
 return true;
}
// Trace selection never records evidence or influences the diagnostic engine.
export function mountCircuitTraceControls(figure,panel,options,{readingText,fieldIdentity,controlId="ikCircuitTrace",onSelect,onUserSelect,clickTargets=false,initialValue="",selectionLabel="Trace a meter reading",statusPrefix="Cyan: selected · Violet: confirmed abnormal. "}){
 if(!figure||!panel||!options.length)return ()=>{};
 const control=figure.ownerDocument.createElement("div");
 control.className="ik-circuit-trace";
 control.innerHTML='<label for="'+esc(controlId)+'">'+esc(selectionLabel)+'</label><select id="'+esc(controlId)+'"><option value="">Select example test boundary</option>'+options.map(o=>'<option value="'+esc(o.id)+'">'+esc(o.displayLabel||o.label)+'</option>').join("")+'</select><p class="small ik-circuit-trace-status" aria-live="polite"></p>';
 figure.prepend(control);
 const select=control.querySelector("select"),status=control.querySelector("p");
 let unmappedFocus=false;
 const refresh=()=>{
  const option=options.find(o=>o.id===select.value);
  markCircuitTargets(figure,option?.targets||[],"data-trace-selected");
  onSelect?.(option?.id||"");
  if(!option){status.textContent=unmappedFocus?"No example mapped for this reading. Use the documented test points.":"Select a reading to highlight its example boundary.";return;}
  const value=readingText(option);
  const measured=value==null||value===""?"No reading entered.":"Entered: "+value+".";
  status.textContent=statusPrefix+measured;
 };
 select.value=initialValue;
 select.addEventListener("change",()=>{unmappedFocus=false;refresh();if(select.value)onUserSelect?.(select.value);});
 if(clickTargets){
  figure.addEventListener("click",event=>{
   const target=event.target.closest?.("[data-wire],[data-test-point],[data-component]");
   if(!target)return;
   const option=options.find(o=>o.targets?.some(t=>target.getAttribute(targetAttributes[t.kind])===t.id));
   if(option){select.value=option.id;unmappedFocus=false;refresh();onUserSelect?.(option.id);}
  });
 }
 panel.addEventListener("focusin",event=>{
  const metric=fieldIdentity(event.target);
  if(metric!=null){unmappedFocus=!options.some(o=>o.id===metric);select.value=unmappedFocus?"":metric;refresh();}
 });
 refresh();
 return refresh;
}
// The optional case trace records technician-entered reference labels and
// readings, never publishes OEM wiring or infers circuit/repair status.
const valveTraceOptions=[
 {id:"control-upstream",label:"Control · source to connector",targets:[{kind:"wire",id:"control-upstream"},{kind:"point",id:"a"}]},
 {id:"control-downstream",label:"Control · connector to valve",targets:[{kind:"wire",id:"control-downstream"},{kind:"point",id:"b"}]},
 {id:"feed-upstream",label:"Feed · source to connector",targets:[{kind:"wire",id:"feed-upstream"},{kind:"point",id:"c"}]},
 {id:"feed-downstream",label:"Feed · connector to valve",targets:[{kind:"wire",id:"feed-downstream"},{kind:"point",id:"d"}]},
 {id:"valve",label:"Valve · approved component test",targets:[{kind:"component",id:"valve"}]}
];
const traceFields=[["from","Documented from endpoint"],["to","Documented to endpoint / reference"],["condition","Test method / key state / temperature"],["actual","Actual result and units"]];
const traceText=v=>String(v??"").trim().slice(0,500);
export function sanitizeValveTrace(value){
 const source=traceText(value?.source),segments={};
 for(const option of valveTraceOptions){
  const row=Object.fromEntries(traceFields.map(([key])=>[key,traceText(value?.segments?.[option.id]?.[key])]).filter(([,v])=>v));
  if(Object.keys(row).length)segments[option.id]=row;
 }
 return source||Object.keys(segments).length?{source,segments}:null;
}
export function renderValveCircuitTrace(saved){
 const trace=sanitizeValveTrace(saved)||{source:"",segments:{}};
 return '<section class="ik-valve-trace" aria-label="Case circuit trace"><h3>Document actual circuit test points</h3><p class="small">Select a boundary above. Enter the actual documented endpoints, test conditions and measured result. Private case evidence only; the illustration remains conceptual.</p><div class="field"><label for="ikValveSource">Applicable circuit / procedure reference</label><input id="ikValveSource" maxlength="500" value="'+esc(trace.source)+'" placeholder="Reference ID and vehicle applicability"></div>'+valveTraceOptions.map(option=>'<div data-valve-segment="'+option.id+'" hidden><h4>'+esc(option.label)+'</h4>'+traceFields.map(([key,label])=>'<div class="field"><label for="ikValve_'+option.id+'_'+key+'">'+esc(label)+'</label><input id="ikValve_'+option.id+'_'+key+'" data-valve-field="'+key+'" maxlength="500" value="'+esc(trace.segments[option.id]?.[key]||"")+'" placeholder="'+esc(key==="actual"?"Measured value or observation only":key==="condition"?"Use applicable approved setup":"Documented connector / terminal")+'"></div>').join("")+'</div>').join("")+'<p class="small" data-valve-count aria-live="polite"></p></section>';
}
export function readValveCircuitTrace(root){
 const panel=root.querySelector(".ik-valve-trace");if(!panel)return null;
 const segments={};
 panel.querySelectorAll("[data-valve-segment]").forEach(row=>{segments[row.dataset.valveSegment]=Object.fromEntries([...row.querySelectorAll("[data-valve-field]")].map(el=>[el.dataset.valveField,el.value]));});
 return sanitizeValveTrace({source:panel.querySelector("#ikValveSource")?.value,segments});
}
export function valveCircuitReferenceRows(value){
 const trace=sanitizeValveTrace(value);if(!trace)return [];
 const rows=trace.source?[["Valve circuit reference (technician-entered)",trace.source]]:[];
 for(const option of valveTraceOptions){
  const row=trace.segments[option.id];if(row)rows.push([option.label,traceFields.map(([k,label])=>row[k]?label+": "+row[k]:"").filter(Boolean).join(" · ")]);
 }
 return rows;
}
export function bindValveCircuitTrace(root,onSave){
 const figure=root.querySelector('[data-circuit-id="def-coolant-valve"]'),panel=root.querySelector(".ik-valve-trace");
 if(!figure||!panel)return;
 const show=id=>panel.querySelectorAll("[data-valve-segment]").forEach(row=>row.hidden=row.dataset.valveSegment!==id);
 const count=()=>{const trace=readValveCircuitTrace(root),n=Object.keys(trace?.segments||{}).length;panel.querySelector("[data-valve-count]").textContent=n+" of "+valveTraceOptions.length+" boundaries have recorded details. No test is automatically passed.";};
 const saved=readValveCircuitTrace(root),detail=panel.closest("details.ik-focused-circuit-visual");
 const refresh=mountCircuitTraceControls(figure,panel,valveTraceOptions,{
  controlId:"ikValveTrace",selectionLabel:"Select a circuit segment or valve",clickTargets:true,initialValue:valveTraceOptions.find(o=>saved?.segments[o.id])?.id||(detail?"":valveTraceOptions[0].id),
  onSelect:show,onUserSelect:()=>{if(detail)detail.open=true;},statusPrefix:"Cyan: selected boundary only. ",
  readingText:o=>{
   const row=panel.querySelector('[data-valve-segment="'+o.id+'"]'),field=key=>row?.querySelector('[data-valve-field="'+key+'"]')?.value.trim();
   const ends=[field("from"),field("to")].filter(Boolean).join(" → ");
   return [ends,field("actual")].filter(Boolean).join(" · ");
  },
  fieldIdentity:el=>el.closest?.("[data-valve-segment]")?.dataset.valveSegment
 });
 figure.classList.add("ik-valve-schematic");
 panel.addEventListener("input",()=>{refresh();count();});
 panel.addEventListener("change",()=>{refresh();count();onSave?.();});
 count();
}
function mountCircuitTrace(root,workflow,step,panel){
 const figure=root.querySelector(".ik-current-test .ik-circuit-illustration");
 if(!figure)return ()=>{};
 const shortLabels={input:"Upstream / input voltage",output:"Downstream / output voltage",supply:"Supply voltage",return:"Return measurement",signal:"Sensor-end signal",controller:"Controller-end signal",battery:"Battery-post voltage",rest:"Rest voltage",event:"Event voltage",positive:"Positive-path drop",negative:"Return-path drop",segment:"Selected segment drop",control:"Starter control voltage",resistance:"Isolated CAN pair (Ω)",coilResistance:"Isolated passive coil (Ω)"};
 const options=circuitTraceOptions(figure.dataset.circuitId,workflow,step).map(o=>({...o,displayLabel:shortLabels[o.id]}));
 return mountCircuitTraceControls(figure,panel,options,{
  readingText:o=>{const value=num(panel.querySelector("#ikElectrical_"+o.id)?.value);return value===null?null:value+" "+o.unit;},
  fieldIdentity:el=>el.id?.startsWith("ikElectrical_")?el.id.slice("ikElectrical_".length):null
 });
}
export function bindElectricalReadings(root,workflow,step,onSave){
 const panel=root.querySelector(".ik-electrical-readings");if(!panel)return;
 const refreshTrace=mountCircuitTrace(root,workflow,step,panel);
 const refresh=()=>{
  const evidence=readElectricalEvidence(root,workflow,step),result=evidence?.assessment;
  const localization=panel.querySelector("[data-electrical-localization]");
  const mapped=updateCircuitMeasurement(root,workflow,step,evidence);
  refreshTrace();
  if(localization)localization.innerHTML=mapped?"":renderElectricalLocalization(workflow,step,evidence);
  panel.querySelector("#ikLimitResult").textContent=result?({below:"Below",above:"Above",within:"Within"}[result.relation]+" your entered limit(s)."):"Enter a reading, valid limit, source and conditions, then confirm applicability.";
  const pairCheck=panel.querySelector("#ikPairConfirmed"),pairResult=panel.querySelector("#ikPairResult");
  if(pairCheck&&pairResult){
   const available=Boolean(pairedFeedDraft(workflow,step,evidence));
   pairCheck.disabled=!available;
   if(!available)pairCheck.checked=false;
   pairResult.innerHTML=renderPairedFeedReview(pairedFeedReview(workflow,step,evidence))||'<p class="small">'+(available?"Confirm the shared condition and criterion to compare both points.":"Enter both voltages, then confirm an applicable input or output limit.")+'</p>';
  }
 };
 const invalidate=event=>{
  const id=event.target.id||"",pair=panel.querySelector("#ikPairConfirmed");
  if((id.startsWith("ikLimit")&&id!=="ikLimitConfirmed")||id.startsWith("ikElectrical_")){
   panel.querySelector("#ikLimitConfirmed").checked=false;
   if(pair)pair.checked=false;
  }
  if(id==="ikLimitConfirmed"&&!event.target.checked&&pair)pair.checked=false;
  refresh();
 };
 panel.addEventListener("input",invalidate);
 panel.addEventListener("change",invalidate);
 // Stage-level condition/point changes also invalidate the paired confirmation;
 // the ordinary stage save handler persists this state.
 for(const id of ["condition","testPoints"]){
  const el=root.querySelector("#"+id);
  el?.addEventListener("input",()=>{const pair=panel.querySelector("#ikPairConfirmed");if(pair){pair.checked=false;refresh();}});
  el?.addEventListener("change",()=>{const pair=panel.querySelector("#ikPairConfirmed");if(pair){pair.checked=false;refresh();}});
 }
 panel.addEventListener("change",()=>{refresh();onSave?.();});refresh();
}

// Recompute only the selected, confirmed reading. Never trust a cached assessment,
// a mismatched metric/unit, or an entry belonging to another test boundary.
export function currentElectricalAssessment(workflow,step,evidence){
 const limit=evidence?.limit;
 if(!limit||limit.origin!=="technician-entered")return null;
 const field=electricalReadingFields(workflow,step).find(x=>x.id===limit.metric&&x.unit===limit.unit);
 if(!field||typeof evidence.values?.[field.id]!=="number")return null;
 const assessment=evaluateRecordedLimit({...limit,reading:evidence.values[field.id]});
 return assessment?{...assessment,metric:field.id,label:field.label,unit:field.unit}:null;
}
export function electricalMeasurementDirection(workflow,step,choice,evidence){
 const pair=pairedFeedReview(workflow,step,evidence);
 const primary=currentElectricalAssessment(workflow,step,evidence);
 if(!pair)return electricalAssessmentDirection(workflow,step,choice,primary);
 const conflict=pair.assessments.map(a=>electricalAssessmentDirection(workflow,step,choice,a)).find(Boolean);
 if(!String(choice||"").trim()&&pair.status!=="within")return {reason:pair.title+". Select an observation only after confirming the result.",action:pair.action};
 // A paired comparison never selects an observation; a contradictory pass
 // remains held by the same existing observation/evidence gate.
 return conflict?{reason:conflict.reason,action:pair.action+" Reconcile the selected observation."}:null;
}
function electricalAssessmentDirection(workflow,step,choice,a){
 const id=step?.id,answer=String(choice||"").trim().toLowerCase();
 if(!a)return null;
 if(workflow==="j1939_network"&&id==="resistance"&&((answer==="lower than expected"&&a.relation!=="below")||(answer==="higher than expected / open"&&a.relation!=="above")))return {reason:"The selected resistance direction conflicts with the confirmed reading and applicable criterion.",action:"Reconcile the actual finite reading, units, connected topology and confirmed criterion. Record OL as an observation rather than inventing a numeric value."};
 if(a.relation==="within")return null;
 // Exact pass observations only; an adverse number never identifies a component.
 const branchPass={
  protection:["input and output feed appear correct","power present at input and output","feed appears correct"],
  load:["correct supply and ground present","correct power and ground"],
  drop:["both paths within specification"]
 };
 const powerPass={
  battery_baseline:["battery-post voltage stays stable during the event"],
  battery_connections:["connection checks are within applicable limits","all battery connections pass"],
  main_disconnect:["switch path remains stable during event"],
  main_distribution:["main distribution feed remains stable","distribution remains stable"],
  grounds:["ground paths remain within applicable limits","all primary grounds pass"],
  ignition_feed:["switched feeds remain stable during event","ignition and run feeds stable"],
  verify:["repair verified; original dropout no longer occurs","repair verified under original conditions","repair verified","failure no longer occurs"]
 };
 const dropPass={positive:["positive path within specification","positive-path defect repaired; retest passed"],ground:["ground path within specification","ground-path defect repaired; retest passed"],verify:["repair verified","repair verified under original conditions","failure no longer occurs"]};
 const specialistPass={
  starting_system:{start_battery:["voltage within limits under load"],start_battery_isolate:["battery condition acceptable"],start_control:["control signal present"],start_drop:["both paths within limits under load"]},
  sensor_circuit:{sensor_supply:["supply and return meet oem criteria"],sensor_signal:["signal and data meet oem criteria"]},
  smart_sensor:{smart_supply:["supply and return meet oem criteria"]},
  electronic_actuator:{actuator_integrated:["power, return and interface meet applicable criteria"],actuator_direct:["direct-control circuit meets applicable criteria"]}
 };
 const repeatPass=["repair verified under original conditions","repair verified","failure no longer occurs"];
 const networkPass={resistance:["resistance meets documented specification for this setup","approximately 60ω under this test setup","matches vehicle-specific expectation"],network_supply:["all affected controller supplies and grounds meet oem criteria"],network_retest:["supplies and grounds pass; original communication fault resolved","supplies and grounds pass; communication fault remains"],network_signal:["signal matches documented active-traffic criteria"],verify:[...repeatPass,"repair verified; original signal abnormality corrected"]};
 let pass=workflow==="general_electrical"||workflow==="light_inop"?branchPass[id]:workflow==="power_loss"?powerPass[id]:workflow==="voltage_drop"?dropPass[id]:workflow==="j1939_network"?networkPass[id]:workflow==="intermittent"&&id==="verify"?repeatPass:specialistPass[workflow]?.[id];
 // Stable voltage is not necessarily adequate voltage; a rest reading alone
 // cannot contradict the reported event. Limit the battery rule to event evidence.
 if(workflow==="power_loss"&&id==="battery_baseline"&&a.metric!=="event")pass=null;
 // Other workflows receive advisory direction for measurements without an observation.
 // Partial-pass claims must also agree with the applicable confirmed reading.
 if(workflow==="sensor_circuit"){
  const partial=id==="sensor_supply"&&a.metric==="return"&&answer==="supply abnormal; return meets criteria"
   ||id==="sensor_supply_isolate"&&a.metric==="source"&&answer==="source meets criteria; affected branch remains abnormal"
   ||id==="sensor_signal"&&a.metric==="signal"&&answer==="sensor-end signal meets criteria; controller-end signal differs"
   ||id==="sensor_signal"&&["signal","controller"].includes(a.metric)&&answer==="both signal points meet criteria; scan value disagrees";
  if(partial)pass=[...(pass||[]),answer];
 }
 if(answer&&!(pass||[]).includes(answer))return null;
 const specialistAction=workflow==="starting_system"&&id==="start_control"?"Reconcile the measured starter-control signal with its documented signal type, applicable limit and actual start command at the same test point. Do not bridge terminals or infer a failed starter.":workflow==="starting_system"&&id==="start_drop"?(a.metric==="positive"?"Divide the documented positive starter feed into loaded test segments.":"Divide the documented starter return path into loaded test segments."):workflow==="starting_system"&&id.startsWith("start_battery")?"Repeat the approved loaded battery test at the bank posts; distinguish battery condition from excessive starter load.":workflow==="sensor_circuit"&&id==="sensor_signal"?"Compare the documented signal to the receiving-controller reading and applicable transfer function at the same known input.":workflow==="sensor_circuit"||workflow==="smart_sensor"||workflow==="electronic_actuator"?"Repeat the applicable measurement at the documented component boundary; distinguish supply, return, control and device-specific test requirements. Do not jumper circuits or assume a pinout.":null;
 const powerAction=workflow==="power_loss"?(
  id==="battery_baseline"?"Recheck voltage at the battery posts under the actual event load; confirm bank configuration and source condition.":
  id==="battery_connections"?"Measure the affected post, clamp, interconnect or termination separately under the same load.":
  id==="main_disconnect"?(a.metric==="input"?"Trace the feed upstream of the disconnect; compare the input with battery-post voltage during the same event.":a.metric==="output"?"Compare the disconnect input and output during the same event, then measure the closed switch and its terminations separately. Do not bridge the switch.":"Repeat the loaded drop directly across the closed switch and each termination separately. Do not bridge the switch."):
  id==="main_distribution"?(a.metric==="input"?"Trace upstream toward the documented source and junctions; compare the protection input with the battery reference during the same load. Never bypass protection.":"Compare the protection input and output under the same load; trace the documented device and its connections. Never bypass protection."):
  id==="grounds"?"Divide the documented return path into individual loaded ground segments; repeat the drop at each connection.":
  id==="ignition_feed"?(a.metric==="input"?"Trace the documented upstream ignition feed and enable conditions before blaming the output device.":"Compare the relay or controller input, command and output during the same dropout; establish the failing boundary before replacement."):
  id==="intermittent_localization"||id==="verify"?"Repeat the same documented monitoring points under the original safe event conditions; distinguish the upstream reference from the downstream feed and isolate the changed boundary.":null):null;
 const networkAction=workflow==="j1939_network"?(["network_supply","network_feed","network_retest"].includes(id)?"Recheck the specific controller supply, loaded return or wake-up reading at the documented boundary under the same fault condition. Reconcile the confirmed limit and observation before proceeding.":a.metric==="resistance"?"Recheck the actual topology, connected terminators and approved de-energized measurement setup; use the applicable vehicle-specific resistance criterion, not a universal value.":"Repeat the approved powered network observation at the same verified reference and operating conditions; confirm controller availability independently."):null;
 const where=powerAction||networkAction||specialistAction|| (workflow==="voltage_drop"&&id==="positive"?"Divide the positive feed at documented endpoints and repeat the loaded drop at each segment.":workflow==="voltage_drop"&&id==="ground"?"Divide the return path at documented grounds and connectors and repeat under the same load.":id==="protection"||id==="main_distribution"?"Compare the documented input and output under the same load; trace the exact boundary. Never bypass protection.":id==="load"?"Separate supply and return checks at the documented connected load; establish which side fails under load.":workflow==="short_ground"?"Confirm the documented legitimate return paths and safe isolation before judging continuity.":workflow==="short_power"?"Compare expected circuit state and normal backfeed using the approved isolation sequence; do not infer a short from voltage alone.":workflow==="intermittent"?"Capture the same reference point and affected signal during the event; localize one boundary at a time.":"Recheck the documented test point, applicable limit and operating condition; isolate the affected boundary and repeat the measurement.");
 return {reason:a.label+" is "+a.relation+" the confirmed entered limit. "+(answer?"The selected observation needs reconciliation.":"Select an observation only after confirming the result."),action:where+" No component defect or completed repair is established by this reading alone."};
}

export function electricalEvidenceSummary(evidence,workflow,stepId){
 const labels={supply:"Supply",return:"Return",signal:"Signal",controller:"Controller signal",battery:"Battery-post voltage",control:"Control",positive:"Positive-path drop",negative:"Return-path drop",rest:"Rest voltage",event:"Event voltage",segment:"Selected segment drop",input:"Input",output:"Output",high:"CAN H",low:"CAN L",scopeDominant:"Dominant scope H−L",scopeRecessive:"Recessive scope H−L",resistance:workflow==="j1939_network"&&["resistance","verify"].includes(stepId)?"Bus resistance":workflow==="short_ground"&&stepId==="segment"?"Resistance to documented return":"Resistance",coilResistance:"Isolated coil resistance"};
 return Object.entries(evidence?.values||{}).filter(([k,v])=>Object.hasOwn(labels,k)&&typeof v==="number"&&Number.isFinite(v)).map(([k,v])=>labels[k]+": "+v+" "+(["resistance","coilResistance"].includes(k)?"Ω":"V")).join("; ");
}


// Existing approved OEM Specs records are a private source for the existing
// technician-confirmed limit controls. No automatic observation or pass.
const specText=v=>String(v??"").trim();
const specKey=v=>specText(v).toLowerCase().replace(/\s+/g," ");
const specUnit=v=>specKey(v).replace(/^(?:ω|ohms)$/,"ohm");
export function specVehicleScope(vehicle={}){
 return {make:specText(vehicle.make),model:specText(vehicle.model),year:specText(vehicle.year||vehicle.modelYear),engine:specText(vehicle.engineModel||vehicle.engine),emissions:specText(vehicle.emissionsFamily||vehicle.emissions)};
}
export function specTestLink(vehicle,stepRef,field){
 const v=specVehicleScope(vehicle);
 return "./oem-specification-assistant.html?"+new URLSearchParams({...v,workspace:stepRef.workspace,step:stepRef.stepId,testRevision:stepRef.testRevision,metric:field.id,measurement:field.label,unit:field.unit||""});
}
export function specLinkRequest(search){
 const p=new URLSearchParams(search),get=k=>specText(p.get(k));
 const scope=Object.fromEntries(["make","model","year","engine","emissions"].map(k=>[k,get(k)]));
 const link={workspace:get("workspace"),stepId:get("step"),testRevision:get("testRevision"),metric:get("metric"),measurement:get("measurement"),unit:get("unit"),scope};
 return ["dcc","wiringhound"].includes(link.workspace)&&/^[a-zA-Z0-9_:-]{1,100}$/.test(link.stepId)&&/^[0-9a-f]{8}$/.test(link.testRevision)&&link.metric&&link.measurement&&Object.values(scope).every(Boolean)&&/^\d{4}$/.test(scope.year)?link:null;
}
export function matchApprovedSpecLimits(records,documents,owner,vehicle,stepRef,fields){
 const v=specVehicleScope(vehicle),matches=[];
 if(!owner||!stepRef||!Object.values(v).every(Boolean)||!/^\d{4}$/.test(v.year))return matches;
 const docs=new Map((documents||[]).filter(d=>d.owner_id===owner).map(d=>[d.id,d]));
 for(const row of records||[]){
  const link=row.applicability?.diagnosticLink,source=docs.get(row.source_document_id);
  if(row.owner_id!==owner||row.status!=="approved"||!row.reviewed_at||!link||row.engine_serial_range||row.source_type!=="technical_library"||!source||!["oem_service_info","oem_bulletin"].includes(source.source_type)||source.tags?.includes("public-source-link"))continue;
  if(!specText(row.source_revision)||specKey(row.source_revision)!==specKey(source.revision)||!source.extracted_at||link.extractedAt!==source.extracted_at||!specText(row.source_page)||!specText(row.test_conditions)||!specText(row.test_location)||!specText(row.source_title)||!specText(row.source_excerpt))continue;
  if([["make",row.manufacturer],["model",row.vehicle_model],["year",row.model_year],["engine",row.engine_family]].some(([key,value])=>specKey(v[key])!==specKey(value)))continue;
  if(Object.keys(v).some(key=>specKey(v[key])!==specKey(link.scope?.[key])))continue;
  if(link.workspace!==stepRef.workspace||link.stepId!==stepRef.stepId||link.testRevision!==stepRef.testRevision)continue;
  const field=fields.find(f=>f.id===link.metric&&specKey(f.label)===specKey(row.measurement_name)&&specKey(f.label)===specKey(link.measurement));
  const unit=specUnit(row.unit);
  if(!field||!["v","mv","psi","kpa","mpa","bar","ohm","a","ma"].includes(unit)||(field.unit&&specUnit(field.unit)!==unit)||(link.unit&&specUnit(link.unit)!==unit))continue;
  const lower=num(row.minimum_value),upper=num(row.maximum_value);
  if((lower===null&&upper===null)||(row.minimum_value!=null&&lower===null)||(row.maximum_value!=null&&upper===null)||(lower!==null&&upper!==null&&lower>upper))continue;
  matches.push({id:row.id,metric:field.id,label:field.label,unit,lower,upper,source:"OEM Specs record "+row.id+" · rev "+row.source_revision+" · "+row.source_page,condition:row.test_conditions+" · "+row.test_location});
 }
 // Conflicting/duplicate reviewed records must be resolved in OEM Specs, not
 // silently selected by recency. No values from ambiguous groups.
 return matches.filter(m=>matches.filter(x=>x.metric===m.metric).length===1);
}
let specPanelRequest=null,specAuthInstalled=false;
export function mountApprovedSpecLimits(root,vehicle,stepRef,fields){
 const panel=root?.querySelector(".ik-mack-readings,.ik-electrical-readings");
 if(!panel||!stepRef||!fields.length)return;
 const limit=panel.querySelector(".ik-limit-details");if(!limit)return;
 const box=document.createElement("div");box.className="testbox";box.setAttribute("aria-live","polite");limit.prepend(box);
 const request={box,owner:null,token:0};specPanelRequest=request;
 const valid=()=>specPanelRequest===request&&box.isConnected;
 const links=()=>'<p class="small">No automatic limit is assumed. Link an approved source to this exact test in OEM Specs.</p>'+fields.map(f=>'<p><a href="'+esc(specTestLink(vehicle,stepRef,f))+'" target="_blank" rel="noopener noreferrer">'+esc(f.label)+' · OEM Specs ↗</a></p>').join("");
 box.innerHTML='<b>Reviewed OEM specifications</b>'+links();
 import("./supabase-client.js").then(async({supabase:client})=>{
  if(!valid())return;
  if(!specAuthInstalled){specAuthInstalled=true;client.auth.onAuthStateChange((event,session)=>{const current=specPanelRequest;if(current?.box.isConnected&&(event==="SIGNED_OUT"||current.owner!==session?.user?.id)){current.token++;current.box.replaceChildren();current.box.textContent="Specification references cleared after account change. Reopen this test to retrieve your records.";}});}
  const token=++request.token;
  try{
   const session=await client.auth.getSession();const owner=session.data?.session?.user?.id;
   if(!valid()||token!==request.token||!owner)return;request.owner=owner;
   const {data:records,error}=await client.from("oem_specification_records").select("id,owner_id,status,reviewed_at,manufacturer,vehicle_model,model_year,engine_family,engine_serial_range,measurement_name,unit,minimum_value,maximum_value,test_conditions,test_location,source_type,source_document_id,source_revision,source_page,source_title,source_excerpt,applicability").eq("owner_id",owner).eq("status","approved").eq("manufacturer",vehicle.make).limit(200);
   if(error)throw error;
   const ids=[...new Set((records||[]).filter(r=>r.owner_id===owner&&r.source_document_id).map(r=>r.source_document_id))];
   let docs=[];if(ids.length){const response=await client.from("technical_documents").select("id,owner_id,source_type,revision,extracted_at,tags").eq("owner_id",owner).in("id",ids);if(response.error)throw response.error;docs=response.data||[];}
   const matches=matchApprovedSpecLimits(records,docs,owner,vehicle,stepRef,fields);
   const current=await client.auth.getSession();if(!valid()||token!==request.token||current.data?.session?.user?.id!==owner)return;
   box.innerHTML='<b>Reviewed OEM specifications · '+matches.length+'</b>'+matches.map((m,i)=>'<p>'+esc(m.label+" · "+[m.lower!==null?"min "+m.lower:"",m.upper!==null?"max "+m.upper:""].filter(Boolean).join(" / ")+" "+m.unit)+'</p><button type="button" class="btn" data-spec-limit="'+i+'">Use reviewed limit</button>').join("")+links();
   box.querySelectorAll("[data-spec-limit]").forEach(button=>button.onclick=()=>{
    if(!valid()||token!==request.token)return;
    const m=matches[Number(button.dataset.specLimit)];if(!m)return;
    const mack=panel.classList.contains("ik-mack-readings");
    const pairs=mack?[["ikLimitReading",m.metric],["ikLimitUnit",m.unit],["ikLimitLower",m.lower],["ikLimitUpper",m.upper],["mackTestSpec",m.source],["mackTestCondition",m.condition]]:[["ikLimitMetric",m.metric],["ikLimitMin",m.lower],["ikLimitMax",m.upper],["ikLimitSource",m.source],["ikLimitCondition",m.condition]];
    if(pairs.some(([id])=>!panel.querySelector("#"+id)))return;
    if(pairs.some(([id])=>panel.querySelector("#"+id).value.trim())&&!confirm("Replace the entered limit/reference fields? Actual readings and observations will not be changed."))return;
    if(!confirm("Use this reviewed private specification? Verify current revision, exact vehicle, test point and conditions before confirming the comparison."))return;
    for(const [id,value] of pairs){const el=panel.querySelector("#"+id);el.value=value??"";el.dispatchEvent(new Event("input",{bubbles:true}));}
    panel.querySelector("#ikLimitConfirmed").checked=false;panel.querySelector("#ikLimitConfirmed").dispatchEvent(new Event("change",{bubbles:true}));
   });
  }catch{if(valid()&&token===request.token)box.innerHTML='<b>Reviewed specification retrieval unavailable</b>'+links();}
 }).catch(()=>{});
}
