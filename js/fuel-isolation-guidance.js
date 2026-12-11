import {recordedEvidenceTime} from "./fault-evidence-scope.js";
// Advisory discriminators inside existing isolation stages. None is a diagnosis,
// a passed test, or a repair. Preserve existing workflow/step IDs.
const low=[
 ["Pressure builds slowly after parking / prime retention concern","Compare the first approved supply test after the original parking interval with a comparable repeat attempt. Use the engine-specific prime-retention / leak-back procedure at documented points; separate an empty supply path from air entry or slow pump response. A better second start alone does not prove a check valve."],
 ["Air ingress indicated by an applicable test","Use the approved air-in-fuel / sealing test. Check documented suction-side connections, filter seals and supply line segments in the prescribed order. Record which isolated boundary changes the result; no visible external leak does not exclude air ingress."],
 ["Restriction indicated by an applicable test","Use the specified restriction or differential test at the documented boundaries and operating load. Separate tank pickup/vent, supply line and filter restrictions; do not infer a plugged filter from low outlet pressure alone."],
 ["Supply pump delivery remains abnormal after inlet checks","Confirm the applicable inlet supply, restrictions, air ingress and pump drive or command prerequisites; compare the prescribed delivery test with the engine-specific limit. Do not condemn a pump before these conditions are established."],
 ["Low-side findings conflict or conditions differ","Repeat the appropriate test at the same documented points with comparable conditions, equipment and current OEM criteria. Preserve both results and distinguish first crank from warm or loaded operation."]
];
const high=[
 ["Injection enable missing or delayed","Use approved live data to identify the controller's inhibit reason, speed/synchronization and relevant enable inputs. Do not bypass an interlock or infer a pressure-generation fault from an inhibited command."],
 ["Actual rail pressure builds slowly / falls behind target","For confirmed common rail only, compare synchronized requested and actual data during the original condition. Verify low-side delivery and valid feedback before authorized pressure generation, control and leakage tests. Never loosen pressurized fuel lines."],
 ["Pressure feedback implausible or disagrees with approved reference","Use the applicable pressure-sensor plausibility and circuit procedure. Compare independent approved reference data where specified, then verify documented supply, return and signal. Do not substitute an arbitrary gauge or replace the sensor on a code alone."],
 ["Pressure control or learning abnormal with valid feedback","Confirm the installed architecture and applicable command, actual response and learning criteria. Use authorized control and leakage tests after verifying supply and feedback. A learned correction alone does not identify a regulator failure."],
 ["Injection data incomplete or architecture uncertain","Identify the installed injection system and obtain current applicable procedure and data. Do not assume common rail or use generic pressure thresholds."]
];
const norm=s=>String(s||"").trim().toLowerCase();
const time=recordedEvidenceTime;
// The same exact observations drive the isolation choices and correction gate.
export const hardStartFailures=Object.freeze({
 hard_start_crank:Object.freeze({choice:"start authorization or synchronization delayed / abnormal",boundary:"other"}),
 hard_start_fuel:Object.freeze({choice:"low-side supply delayed, low or air / restriction evidence",boundary:"low"}),
 hard_start_injection:Object.freeze({choice:"injection enable or delivery delayed / abnormal",boundary:"high"}),
 hard_start_other:Object.freeze({choice:"applicable test identifies abnormality",boundary:"other"})
});
export function recordedHardStartFailures(entries={}){
 return Object.keys(hardStartFailures).filter(id=>norm(entries[id]?.choice)===hardStartFailures[id].choice);
}
function hardStartBoundary(record){
 const failures=recordedHardStartFailures(record.entries);
 if(failures.length===1)return hardStartFailures[failures[0]].boundary;
 if(failures.length<2||failures.some(id=>!Number.isFinite(time(record.entries[id]))))return null;
 failures.sort((a,b)=>time(record.entries[b])-time(record.entries[a]));
 return time(record.entries[failures[0]])===time(record.entries[failures[1]])?null:hardStartFailures[failures[0]].boundary;
}
function options(record,step){
 const id=step?.id;
 if(record.workflowId==="hard_start"&&id==="hard_start_isolate"){
  const boundary=hardStartBoundary(record);
  return boundary==="low"?low:boundary==="high"?high:[];
 }
 if(record.workflowId==="crank_no_start")return id==="fuel_isolation"?low:id==="injection_isolate"?high:[];
 if(id==="p016f_low_side_isolate")return low;
 if(id==="p016f_high_side_isolate")return high;
 if(step?.visualType==="fuel_pressure_boundary"){
  if(["functional_fuel_first","functional_regulator_first"].includes(id))return low;
  if(id==="functional_regulator_second")return high;
  if(id==="functional_fuel_second")return /low.side pressure feedback/i.test(step.title||"")?high.filter(([label])=>label.startsWith("Pressure feedback")):high;
 }
 return [];
}
export function fuelIsolationChoices(record,step){return options(record,step).map(([label])=>label);}
export function fuelIsolationRecommendation(record,step,choice){
 const match=options(record,step).find(([label])=>norm(label)===norm(choice));
 if(!match)return null;
 return {stepId:step.id,state:"hold",reason:"This finding identifies a test direction, not a confirmed failed component or completed repair.",action:match[1]+" Record the result and applicable specification before selecting a confirmed correction."};
}
