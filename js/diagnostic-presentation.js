// Shared presentation only; preserve every original sentence and all diagnostic semantics.
const esc=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
export function actionSentences(value){
 const text=String(value??"").trim();
 if(!text)return [];
 // Split only sentence ends followed by an uppercase word. Keep decimal values,
 // identifiers, abbreviations and semicolon-linked safety conditions intact.
 return text.split(/(?<=[.!?])\s+(?=[A-Z][a-z])/).filter(Boolean);
}
export function renderActionList(value){
 const sentences=actionSentences(value);
 if(!sentences.length)return "";
 if(sentences.length===1)return '<p class="instruction">'+esc(sentences[0])+'</p>';
 return '<ol class="ik-action-list" aria-label="What to do">'+sentences.map(sentence=>'<li>'+esc(sentence)+'</li>').join("")+'</ol>';
}

const egrActions={
 functional_egr_confirm:["Check engine, emissions, turbo architecture and EMS software.","Save EGR, turbo and pressure/temperature faults with event data.","Identify the current PTT EGR analysis for this build."],
 functional_egr_compare:["Secure the truck and provide safe ventilation.","Run the approved EGR analysis under its specified conditions.","Record commanded vs. actual valve position, differential pressure, temperature and applicable turbo response."],
 functional_egr_first:["Use the flow-test results to separate valve movement from a restricted cooler or passage.","Shut down and cool the engine before inspection.","Check the applicable venturi and sensing passages; do not replace parts from the code alone."],
 functional_egr_second:["Inspect sensing tubes and ports for blockage, moisture or damage.","Compare pressure and temperature readings with the approved reference test.","Confirm sensor technology, circuit integrity and applicable software before replacement."],
 functional_egr_isolate:["Correct only the proven flow, valve, sensor, circuit or calibration defect.","Use the current OEM procedure. Never bypass or disable EGR."],
 functional_egr_retest:["Repeat the original approved test under comparable conditions.","Record before/after flow evidence, valve response and a fresh scan."],
 functional_egr_verify:["Confirm the EGR monitor completed and the original complaint is resolved.","Keep returning faults or incomplete verification open."]
};
export function renderStepActions(step={}){
 const short=egrActions[step.id];
 if(!short||step.visualType!=="egr_flow")return renderActionList(step.instruction??step.copy);
 return '<ol class="ik-action-list" aria-label="What to do">'+short.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ol><details class="ik-step-reference"><summary>Full test instructions &amp; applicability</summary>'+renderActionList(step.instruction)+'</details>';
}
