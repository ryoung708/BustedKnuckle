import {interpretFaultCode} from "./fault-interpreter.js";
export const faultKey=value=>String(value||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
// Accept compact codes or scan-style code lists; report unmatched text, never
// infer an omitted FMI or suffix. Repeated exact codes are collapsed at intake only.
export function parseFaultIntake(text){
 const input=String(text||"").trim(),codes=[],unrecognized=[],seen=new Set();
 const pattern=/\b(?:[PBCU][0-9A-F]{4}(?:[-_ ]?[0-9A-F]{2})?|(?:SPN|PSID|PPID|SID|PID)\s*\d+(?:\s*[/_-]?\s*FMI\s*\d{1,2})?)(?=$|[\s,;|])/gi;
 let end=0;
 function gap(value){const clean=value.replace(/^[\s,;|]+|[\s,;|]+$/g,"");if(clean)unrecognized.push(clean);}
 for(const m of input.matchAll(pattern)){gap(input.slice(end,m.index));end=m.index+m[0].length;const code=m[0].toUpperCase().replace(/\s+/g," "),key=faultKey(code);if(!seen.has(key)){seen.add(key);codes.push(code);}}
 gap(input.slice(end));return {codes,unrecognized};
}
const upstream=new Set(["P040100","P004607","P008A00","P008700","P016F00","P228F00","P20DC00","P245213","P24A400","P208064","P242A15","P010800","P011700","P220013","P220513","P204713","P203F00","P205C00","P205B64","P204364","P205A13","P206B64","P206C00","P206A13","P203C00","P203A13"]);
const supply=new Set(["P056200","SPN639FMI2","U010087","PSID201FMI9","PSID204FMI9"]);
export function rankFaults(items,vehicle={}){
 const mack=/\bmack\b/i.test(vehicle.make||""),scr=mack&&items.some(x=>faultKey(x.fault.code)==="P20EE00"&&x.fault.status!=="inactive");
 return items.map((item,index)=>{
  const f=item.fault,key=faultKey(f.code),status=f.status||"unknown";
  const definition=interpretFaultCode([vehicle.make,f.code].filter(Boolean).join(" "));
  let priority=20,reason="No established dependency; review alongside the complaint.";
  if(mack&&supply.has(key)){priority=0;reason="Check possible shared supply or communication fault before relying on affected data.";}
  else if(scr&&upstream.has(key)){priority=10;reason="Potential upstream or DEF/NOx prerequisite to SCR assessment; confirm relationship on this truck.";}
  else if(scr&&key==="P20EE00"){priority=30;reason="Evaluate applicable upstream, DEF delivery and NOx concerns before judging SCR efficiency.";}
  if(status==="inactive"){priority+=100;reason="Historical code; review event evidence and current OEM status guidance. "+reason;}
  else if(status==="unknown"){priority+=40;reason="Status unknown — confirm scan before testing. "+reason;}
  else if(status==="intermittent"){priority+=15;reason="Intermittent — capture event conditions. "+reason;}
  if(item.verified){priority+=1000;reason="Prior investigation verified; recheck if the fault returns.";}
  return {...item,definition,priority,reason,index};
 }).sort((a,b)=>a.priority-b.priority||a.index-b.index);
}
export function collectCaseFaults(record){
 return Object.entries(record?.entries||{}).filter(([k])=>!k.startsWith("superseded::")&&!k.startsWith("scan_reference::")).flatMap(([stepId,e])=>(e?.faultCodes||[]).map((fault,index)=>({fault,stepId,index,verified:record.guidedFaultOutcomes?.["fault_guidance_"+String(fault.id||"").replace(/[^a-z0-9]+/gi,"_")]?.verification==="verified"})));
}
