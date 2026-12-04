/* Authored generic rear-lighting cases. Evidence is simulated, not vehicle repair data. */
(function(root){
const cases=Object.freeze([
 {id:"case-a",faults:["feed"]},
 {id:"case-b",faults:["tail","brake"]},
 {id:"case-c",faults:["feed","tail"]}
]);
const actions=Object.freeze([
 {id:"feed",label:"Correct shared supply path"},
 {id:"tail",label:"Correct tail branch return"},
 {id:"brake",label:"Correct brake branch return"}
]);
const tests=["Shared supply under requested load","Tail branch evidence","Brake branch evidence"];
function session(index){
 if(!Number.isInteger(index)||!cases[index])throw new RangeError("Unknown case");
 const remaining=new Set(cases[index].faults);let evidence=new Map(),repaired=0,needsRetest=false,verified=false;
 function symptoms(){return {tail:!remaining.has("feed")&&!remaining.has("tail"),brake:!remaining.has("feed")&&!remaining.has("brake")}}
 function observation(i){
  if(i===0)return remaining.has("feed")?"Modeled shared feed cannot support the requested load.":"Modeled shared feed supports the requested load.";
  if(remaining.has("feed"))return "Shared feed is unavailable. Branch operation cannot yet be established under load.";
  const id=i===1?"tail":"brake";return remaining.has(id)?"With shared supply established, the modeled branch return fails its loaded check.":"With shared supply established, the modeled branch operates and its return passes the loaded check.";
 }
 return {index,get evidence(){return [...evidence.entries()]},get repaired(){return repaired},get needsRetest(){return needsRetest},get verified(){return verified},get ready(){return !needsRetest&&!verified&&evidence.size===tests.length},symptoms,
 observe(i){if(needsRetest||verified||!Number.isInteger(i)||!tests[i])return null;const value=observation(i);evidence.set(i,value);return value},
 repair(id){if(!this.ready)return {ok:false,reason:"Collect all three current observations first."};if(!actions.some(a=>a.id===id))return {ok:false,reason:"Unknown correction."};
  if(remaining.has("feed")&&id!=="feed")return {ok:false,reason:"Restore the demonstrated shared supply fault, then reassess branch operation."};
  if(!remaining.has(id))return {ok:false,reason:"The current evidence does not support that correction."};
  remaining.delete(id);repaired++;evidence.clear();needsRetest=true;return {ok:true,reason:"Modeled correction applied. Retest both lamps before continuing."}},
 retest(){if(!needsRetest||verified)return null;needsRetest=false;const result=symptoms();verified=result.tail&&result.brake;return result}
 };
}
root.IronKnuckleMultiFault=Object.freeze({cases,actions,tests,session});
if(!root.document)return;const d=root.document,$=id=>d.getElementById(id);if(!$("mfCase"))return;
let index=0,run,shown;
function lamp(id,ok){$(id).textContent=ok?"ON":"OFF";$(id).dataset.state=ok?"on":"off"}
function draw(){lamp("mfTail",shown.tail);lamp("mfBrake",shown.brake);$("mfTailLamp").setAttribute("fill",shown.tail?"#70c69a":"#29343d");$("mfBrakeLamp").setAttribute("fill",shown.brake?"#70c69a":"#29343d");$("mfDiagram").setAttribute("aria-label","Shared supply and separate lighting branches. Tail "+(shown.tail?"on":"off")+", brake "+(shown.brake?"on":"off")+".");}
function sync(){const entries=run.evidence;for(const [i,b] of [...$("mfTests").querySelectorAll("button")].entries())b.disabled=run.needsRetest||run.verified||entries.some(([j])=>i===j);for(const b of $("mfActions").querySelectorAll("button"))b.disabled=!run.ready;$("mfRetest").disabled=!run.needsRetest;$("mfCount").textContent=entries.length+" / "+tests.length+" current observations";$("mfCorrections").textContent=run.repaired+" modeled correction"+(run.repaired===1?"":"s");
 const step=run.verified?3:run.needsRetest?2:run.ready?1:0;[...$("mfStages").children].forEach((el,i)=>{el.classList.toggle("academy-stage-done",i<step);if(i===step)el.setAttribute("aria-current","step");else el.removeAttribute("aria-current")});}
function start(){run=session(index);shown=run.symptoms();$("mfCase").textContent="Case "+(index+1)+" of "+cases.length;$("mfEvidence").replaceChildren();$("mfResult").textContent="Both lamps inoperative with functions requested. Gather evidence.";draw();sync();}
tests.forEach((label,i)=>{const b=d.createElement("button");b.type="button";b.textContent=label;b.onclick=()=>{const result=run.observe(i);if(result===null)return;const li=d.createElement("li");li.textContent=label+": "+result;$("mfEvidence").append(li);$("mfResult").textContent=run.ready?"Choose the correction supported by current evidence.":"Collect the remaining observations.";sync()};$("mfTests").append(b)});
actions.forEach(a=>{const b=d.createElement("button");b.type="button";b.textContent=a.label;b.onclick=()=>{const r=run.repair(a.id);$("mfResult").textContent=r.reason;if(r.ok)$("mfEvidence").replaceChildren();sync()};$("mfActions").append(b)});
$("mfRetest").onclick=()=>{const result=run.retest();if(!result)return;shown=result;draw();let saved=false;if(run.verified){let storage;try{storage=root.localStorage}catch{}saved=root.IronKnuckleAcademyProgress.recordAssessment(storage,"multi:"+cases[index].id,true)}$("mfResult").textContent=run.verified?"Case verified: both requested functions operate in the simulation."+(saved?" Passport recorded.":" Storage unavailable; not saved."):"A symptom remains. Gather fresh evidence; do not assume the first repair solved every fault.";sync()};
$("mfReset").onclick=start;$("mfNext").onclick=()=>{index=(index+1)%cases.length;start()};start();
})(window);
