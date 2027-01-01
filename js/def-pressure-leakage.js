// Original technician-first P202D00 investigation. Historical sources are
// applicability leads only; use the installed system's current test limits.
import {recordedEvidenceTime} from "./fault-evidence-scope.js";
const prefix="def_pressure_";
const repair="isolate", incomplete="Check incomplete / unsafe";
const fluid="Fluid level and condition acceptable", tank="Tank checks acceptable", filter="Filters and inlet connections acceptable", noLeak="No visible leak found";
const buildPass="Pressure builds to applicable target", holdPass="Pressure remains within applicable hold criteria";
const stage=(id,title,instruction,choices,fields=[],extra={})=>({id:prefix+id,title,instruction,choices:[...Object.keys(choices),incomplete],transitions:Object.fromEntries(Object.entries(choices).map(([c,next])=>[c,prefix+next])),defLeakStepwise:true,defDeliveryFocus:"P202D00",defLeakFields:fields,...extra});
const pressure=["Requested / actual DEF pressure with units","Test conditions / applicable build criteria"];
const retention=["Initial / retained pressure with units","Hold duration / applicable leakage criteria"];
const dose=["Measured DEF delivery / test duration","Applicable dosing criteria"];
const localized="Confirmed defect / location", correction="Actual correction performed";
export function defLeakSteps(){
 return [
 stage("fluid","Check DEF level and condition","Check actual fluid level, temperature and condition using safe accessible checks. Look for freezing, contamination or crystallization; use the approved quality check if needed.",{[fluid]:"tank","DEF level low":"isolate","DEF frozen / unavailable":"isolate","DEF contaminated or unsuitable":"isolate"},[],{repairActions:{"DEF level low":"Restore suitable DEF level and investigate the cause of abnormal loss before running the pump.","DEF frozen / unavailable":"Restore suitable liquid DEF using the approved thaw/heating procedure. Check the heating system if it fails to restore fluid availability; do not operate the pump dry or frozen.","DEF contaminated or unsuitable":"Confirm the contamination and follow the approved drain, cleaning and refill procedure. Locate its source; do not run a pressure test with unsuitable fluid."}}),
 stage("tank","Inspect tank screen, pickup and vent","Secure the vehicle, cool and depressurize per OEM procedure before access. Where fitted, check filler-neck screen, debris in tank, pickup/filter and vent for restriction.",{[tank]:"filter","Tank debris / pickup restriction found":"isolate","Tank vent restricted":"isolate"},[],{repairActions:{"Tank debris / pickup restriction found":"Locate and correct the confirmed debris or blocked pickup/filter. Clean or replace affected serviceable parts as authorized; prevent contamination.","Tank vent restricted":"Correct the confirmed tank vent restriction using current approved service direction; recheck venting and priming."}}),
 stage("filter","Inspect pump filter and inlet line","With the system safely shut down and depressurized, inspect the pump filter and inlet-line screen where fitted. Check inlet hose, connections and routing for restriction, damage or air entry.",{[filter]:"leak","Pump filter / inlet screen restricted":"isolate","Inlet hose / connection defect found":"isolate"},[],{repairActions:{"Pump filter / inlet screen restricted":"Correct the proven restriction by servicing the affected filter or screen using approved methods, then prime per OEM procedure.","Inlet hose / connection defect found":"Repair or replace the confirmed damaged or leaking inlet hose/connection using approved methods; correct routing and prime per OEM procedure."}}),
 stage("leak","Check for visible DEF leaks","Inspect tank, pump housing, hoses, fittings and dosing area for actual leakage. Deposits alone do not prove a leak. Do not run a pressure test with an unsafe leak.",{[noLeak]:"test","Visible leak located and demonstrated":"isolate"},[],{repairAction:"Trace the actual leak to its source. Repair or replace the confirmed leaking line, fitting, seal or affected assembly using approved service methods. Do not replace the doser from deposits or a visible leak alone; review applicable dosing evidence and current OEM service direction."}),
 stage("test","Run DEF pressure build test","Confirm the current vehicle-specific procedure, required prerequisites and applicable pressure criteria; address related faults that block the test. Run the approved startup/pressure-build test (PTT 2589-08-03-05 Test A only where applicable). Record pressure and compare with the current build criteria. Do not run with unsafe fluid or leakage.",{[buildPass]:"hold","Pressure builds slowly or fails to build":"supply","Pressure reading implausible":"feedback"},pressure),
 stage("hold","Run DEF pressure hold / leakage test","Use the approved pressure-retention test under the specified conditions. Compare initial and retained pressure over the prescribed duration; do not invent a pressure or time limit.",{[holdPass]:"dosing","Pressure builds but cannot be maintained":"leak_localize","Pressure reading implausible":"feedback"},retention),
 stage("leak_localize","Locate the pressure loss","With the applicable safe leakage test setup, inspect the supply/pump and delivery line, fittings and dosing area for actual leakage. Stop and depressurize per OEM procedure before handling any component.",{"External leak located and demonstrated":"isolate","No external leak located; pressure loss persists":"dosing"},[],{optional:true,repairAction:"Trace and correct the confirmed leaking line, fitting, seal or pump housing using approved methods. Do not replace a dosing valve without current applicable diagnostic evidence."}),
 stage("dosing","Run DEF dosing quantity test","If the pressure and safety prerequisites are met, run the applicable dosing quantity test (Test B where applicable). Compare collected volume and duration with current criteria. If the test is blocked, do not invent a result. Review CBR-2303 before considering valve replacement.",{"Dosing meets applicable criteria":"internal","Reduced DEF delivery measured":"internal","Dosing test not permitted; pressure loss persists":"internal"},dose,{optional:true,defLeakNoReading:["Dosing test not permitted; pressure loss persists"]}),
 stage("internal","Isolate internal leakage or dosing restriction","Use the approved isolation/leakage procedure for the installed system to distinguish dosing-valve, pump/check-valve or line leakage/restriction. Follow documented boundaries; never cap or deadhead the system unless authorized.",{"Line or connection defect proven":"isolate","Pump / internal leakage defect proven":"isolate","Dosing valve defect proven with reduced delivery":"isolate","No defect established":"intermittent"},["Isolation test / actual result"],{optional:true,repairActions:{"Line or connection defect proven":"Correct only the line or connection isolated by the approved test; repair or replace the failed line, fitting or seal as authorized.","Pump / internal leakage defect proven":"Follow the current authorized correction for the proven internal pump or check-valve defect. Replace the pump only if the applicable component test and service direction support it.","Dosing valve defect proven with reduced delivery":"Review CBR-2303 applicability and current service direction; document reduced dosing delivery and confirmed valve defect before authorized repair or replacement."}}),
 stage("supply","Run approved supply / prime test","Check actual fluid delivery and priming against the current procedure. Distinguish suction restriction and air entry from pump response.",{"Supply / prime defect proven":"isolate","Supply and prime pass; pressure still fails to build":"pump"},["Supply / prime test result and applicable criteria"],{optional:true,repairAction:"Locate and rectify the proven supply or air-entry defect, then prime and repeat the pressure test."}),
 stage("pump","Check pump command and delivery","Use the applicable pump enable, speed and loaded electrical/hydraulic checks. Confirm which boundary fails; do not replace a pump based on pressure alone.",{"Pump, control or supply defect proven":"isolate","Pump response passes; feedback suspect":"feedback","No defect established":"intermittent"},["Pump command / observed response and applicable criteria"],{optional:true,defElectricalFocus:"P202D00",defElectricalMake:"mack",defDeliveryBranch:true,repairAction:"Follow the proven electrical, supply or hydraulic boundary. Correct the localized circuit or replace the pump only when the applicable component test establishes a pump defect."}),
 stage("feedback","Check DEF pressure feedback","Compare scan pressure with the approved independent reference at matching conditions. Use the installed sensor design and documented electrical checks if readings disagree.",{"Pressure feedback defect proven":"isolate","Feedback agrees; no defect established":"intermittent"},["Reported / reference pressure and applicable criteria"],{optional:true,defElectricalFocus:"P202D00",defElectricalMake:"mack",defDeliveryBranch:true,repairAction:"Repair the localized pressure-feedback circuit or confirmed sensor defect using the appropriate procedure; do not infer a hydraulic leak from erroneous feedback."}),
 stage("intermittent","Review intermittent pressure loss","Review original event data and related faults. Reproduce the original condition safely using current service guidance. If no defect is reproducible, preserve the unresolved fault; no parts replacement is indicated.",{},[],{optional:true,choices:["Fault not reproduced — keep open","Retest needed"],transitions:{}}),
 stage("isolate","Correct the confirmed DEF defect","Follow the identified repair action. Record the actual defect/location and correction. Do not claim repair credit until the original tests are repeated.",{"Defect confirmed and corrected":"recheck"},[localized,correction],{choices:["Defect confirmed and corrected","Defect identified; repair pending","Cause remains unresolved"]}),
 stage("recheck","Recheck safe test prerequisites after repair","Confirm suitable fluid, safe connections, no unsafe leaks and OEM test prerequisites before running the pump.",{"Safe prerequisites confirmed":"retest_build"}),
 stage("retest_build","Repeat DEF pressure build test","Repeat the applicable pressure-build check after correction. Record actual pressure and applicable criteria.",{[buildPass]:"retest_hold","Pressure builds slowly or fails to build":"fluid","Pressure reading implausible":"fluid"},pressure),
 stage("retest_hold","Repeat DEF pressure hold test","Repeat the original leakage/retention evaluation and record the before/after pressure and duration.",{[holdPass]:"verify","Pressure builds but cannot be maintained":"fluid","Pressure reading implausible":"fluid"},retention),
 stage("verify","Verify P202D00 repair","Complete the original fault-specific verification, including dosing or other failed test if applicable. Capture a fresh ACM scan after the required monitor runs; a cleared code alone is not verification.",{},["Repeat original failed test / monitor result","Fresh ACM scan / P202D00 status"],{choices:["Cause and repair verified","Original fault remains or returns","Verification incomplete"],terminal:true})
 ];
}
const time=e=>e?.skipped?NaN:recordedEvidenceTime(e);
const clean=v=>typeof v==="string"&&!!v.trim();
const values=e=>e?.measurements?.mackTestEvidence?.values||{};
const match=(e,s)=>s.choices.includes(e?.choice)&&!e.skipped&&Number.isFinite(time(e));
export function defLeakRecommendation(record,steps,latest){
 const entries=record.entries||{},at=id=>steps.find(s=>s.id===id);
 const response=(id,state,reason,action)=>({stepId:id,state,reason,action});
 const go=(id,reason,action)=>response(id,"next",reason,action||at(id).instruction);
 const hold=(id,reason,action)=>response(id,"hold",reason,action||at(id).instruction);
 const first=steps[0];
 if(!first?.defLeakStepwise||![prefix+"fluid",prefix+"confirm"].includes(first.id))return null;
 let previous=-Infinity, id=first.id, repairFrom=null, visited=new Set();
 while(at(id)&&!visited.has(id)){
  visited.add(id);
  const s=at(id),e=entries[id],c=e?.choice;
  const action=id===prefix+"isolate"&&repairFrom?repairFrom.repairAction:s.instruction;
  if(!match(e,s)||time(e)<previous){
   if(latest?.step?.id===id&&(c||e?.skipped))return hold(id,"This check is incomplete or older than an upstream result.",action+" Record a current observation before continuing.");
   return go(id,"Next required diagnostic action.",action);
  }
  const required=s.defLeakNoReading?.includes(c)?[]:s.defLeakFields;
  if(c!==incomplete&&(s.transitions[c]||id===prefix+"verify"&&c==="Cause and repair verified")&&required.some(k=>!clean(values(e)[k])))return hold(id,"Record the missing test result or finding.",action+" Required: "+required.filter(k=>!clean(values(e)[k])).join("; ")+".");
  if(id===prefix+"confirm"&&c!=="Definition and applicable test confirmed")return hold(id,"Confirm the exact fault and applicable test before proceeding.",c==="Related fault requires diagnosis first"?"Diagnose the documented related prerequisite fault, then return to P202D00.":s.instruction);
  if(id===prefix+"intermittent")return c==="Retest needed"?go(prefix+"fluid","A new test is needed.","Recheck basic prerequisites before repeating the original pressure evaluation."):hold(id,"No reproducible defect established.",s.instruction);
  if(id===prefix+"isolate"&&c!=="Defect confirmed and corrected")return hold(id,"Repair remains open.",action+" Record the actual correction when completed.");
  if(id===prefix+"internal"&&c==="Dosing valve defect proven with reduced delivery"&&entries[prefix+"dosing"]?.choice!=="Reduced DEF delivery measured")return hold(id,"Reduced delivery has not been documented.", "Return to the approved dosing test when safe. Do not recommend valve replacement without applicable reduced-delivery evidence.");
  if(id===prefix+"verify"){
   if(c==="Cause and repair verified")return response(id,"review","Actual correction, repeat build and hold, original-fault verification and fresh scan recorded.","Review the physical repair and evidence before closing.");
   if(c==="Original fault remains or returns")return go(prefix+"fluid","Original fault remains; reopen diagnosis.","Recheck fluid and the repaired boundary, then repeat the pinpoint sequence.");
   return hold(id,"Verification remains incomplete.",s.instruction);
  }
  let next=s.transitions[c];
  if(id===prefix+"dosing"){
   const holdResult=entries[prefix+"hold"]?.choice;
   if(c==="Dosing meets applicable criteria"&&holdResult===holdPass)next=prefix+"intermittent";
   if(c==="Dosing test not permitted; pressure loss persists"&&holdResult!=="Pressure builds but cannot be maintained")return hold(id,"No documented pressure loss supports that branch.","Record actual dosing result if permitted, or leave the check incomplete and review the reason it cannot be run.");
  }
  if(!next)return hold(id,"This check is incomplete or unsafe.",action+" Complete it safely or obtain the current procedure; do not advance as a pass.");
  if(next===prefix+"isolate")repairFrom={repairAction:s.repairActions?.[c]||s.repairAction};
  if(next===prefix+"fluid"&&id.startsWith(prefix+"retest"))return go(next,"Original test still fails after repair.","Recheck the repaired boundary and restart the checks. Do not mark the repair verified.");
  previous=time(e);id=next;
 }
 return hold(id,"Return to the applicable test.","Review the current test result and original fault; keep the investigation open.");
}
// Only v5 -> v6 removes a question, without changing test observations or
// required evidence. Keep matching physical test records, archive the retired
// question, and resume at the first required action using the current router.
export function defLeakPreservedIds(saved,current){
 if(saved?.routingVersion!==5||current?.routingVersion!==6||saved.steps?.[0]?.id!==prefix+"confirm"||current.steps?.[0]?.id!==prefix+"fluid"||!saved.steps[0].defLeakStepwise||!current.steps[0].defLeakStepwise)return [];
 return current.steps.filter(s=>{const prior=saved.steps.find(p=>p.id===s.id&&p.defLeakStepwise&&p.defDeliveryFocus==="P202D00");return prior&&JSON.stringify(prior.choices)===JSON.stringify(s.choices)&&JSON.stringify(prior.defLeakFields)===JSON.stringify(s.defLeakFields)&&JSON.stringify(prior.transitions)===JSON.stringify(s.transitions);}).map(s=>s.id);
}
export function defLeakResumeIndex(entries,steps){
 const next=defLeakRecommendation({entries},steps)?.stepId;
 return Math.max(0,steps.findIndex(s=>s.id===next));
}
