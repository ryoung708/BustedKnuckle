// Storage-boundary checks: reject malformed evidence without changing it.
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
export function caseRecordIssue(item,{allowLegacyMeasurements=false}={}){
 if(!record(item)||typeof item.id!=="string"||!item.id.trim())return "Missing case identity";
 if(item.vehicle!=null&&!record(item.vehicle))return "Malformed vehicle context";
 for(const key of ["complaint","status","verification"])if(item[key]!=null&&typeof item[key]!=="string")return "Malformed "+key;
 if(item.entries!=null&&!record(item.entries))return "Malformed evidence entries";
 for(const entry of Object.values(item.entries||{})){
  if(!record(entry))return "Malformed evidence entry";
  if(entry.measurements!=null&&!record(entry.measurements)&&!(allowLegacyMeasurements&&typeof entry.measurements==="string"))return "Malformed measurements";
  if(entry.faultCodes!=null&&(!Array.isArray(entry.faultCodes)||entry.faultCodes.some(f=>!record(f))))return "Malformed fault evidence";
 }
 return "";
}
export function wiringWorkflowId(item,workflows){
 if(caseRecordIssue(item))return null;
 if(item.product&&item.product!=="IronKnuckle WiringHound")return null;
 const id=item.workflowId==="j1939_dropout"?"j1939_network":item.workflowId;
 return typeof id==="string"&&Object.hasOwn(workflows,id)?id:null;
}
export function partitionCaseRecords(items,accept){
 const accepted=[],held=[];
 for(const item of items) (accept(item)?accepted:held).push(item);
 return {accepted,held};
}

export function dccRecordIssue(item){
 const issue=caseRecordIssue(item,{allowLegacyMeasurements:true});
 if(issue)return issue;
 if(item.product==="IronKnuckle WiringHound"||item.caseEnvelope?.sourceApp==="wiringhound")return "Different diagnostic workspace";
 if(!record(item.vehicle)||!record(item.entries))return "Incomplete diagnostic record";
 if(typeof item.workflowId!=="string"||!item.workflowId)return "Missing diagnostic workflow";
 if(item.guidedFaultFlows!=null&&!record(item.guidedFaultFlows))return "Malformed fault workflow catalog";
 for(const [id,flow] of Object.entries(item.guidedFaultFlows||{})){
  if(!id.startsWith("fault_guidance_")||!record(flow)||!Array.isArray(flow.steps)||!flow.steps.length||flow.steps.some(step=>!record(step)||typeof step.id!=="string"||!Array.isArray(step.choices)))return "Malformed saved fault workflow";
 }
 return "";
}

 // One storage boundary for both diagnostic workspaces. Fail closed on corrupt
 // or inaccessible data; never replace an unreadable store with an empty one.
export function readCaseRows(key,storage){
 try{
  const rows=JSON.parse((storage??globalThis.localStorage).getItem(key)||"[]");
  return Array.isArray(rows)?{rows,unreadable:false}:{rows:[],unreadable:true};
 }catch{return {rows:[],unreadable:true};}
}
export function loadCaseRecords(key,accept,normalize=item=>item,storage){
 const {rows,unreadable}=readCaseRows(key,storage);
 if(unreadable)return {accepted:[],held:[],unreadable:true};
 try{
  const {accepted,held}=partitionCaseRecords(rows,accept);
  return {accepted:accepted.map(normalize),held,unreadable:false};
 }catch{return {accepted:[],held:[],unreadable:true};}
}
export function persistCaseRecords(key,accepted,held,unreadable,storage){
 if(unreadable)return false;
 try{
  (storage??globalThis.localStorage).setItem(key,JSON.stringify([...accepted,...held]));
  return true;
 }catch{return false;}
}
export function caseStorageWarning(heldCount,unreadable){
 return [
  heldCount?heldCount+" stored record(s) need review and were excluded from diagnostics. They remain in local storage and library exports.":"",
  unreadable?"Local storage unavailable or unreadable; changes are not being saved to this browser. Export your current library before leaving.":""
 ].filter(Boolean).join(" ");
}
// Read-only retrieval: filter malformed records, preserve original objects,
// and prefer the last valid copy of a case in the caller's explicit order.
export function relatedCaseRecords(groups,normalize=item=>item){
 const unique=new Map();
 for(const group of groups){
  if(!Array.isArray(group))continue;
  for(const item of group){
   if(caseRecordIssue(item,{allowLegacyMeasurements:true}))continue;
   const normalized=normalize(item);
   if(normalized?.id)unique.set(normalized.id,normalized);
  }
 }
 return [...unique.values()];
}

// Resume only incomplete investigations. Terminal, verified and archived
// records remain searchable in Case Vault but are never auto-selected.
export function latestUnfinishedCase(rows,accept=()=>true){
 const open=new Set(["in-progress","ready-for-review","needs-more-evidence","finished-early","draft"]);
 let latest=null,latestTime=-Infinity;
 for(const item of rows){
  if(!item||item.verification==="verified"||!open.has(item.status||"in-progress")||!accept(item))continue;
  const time=Date.parse(item.updatedAt||item.createdAt||"");
  const rank=Number.isFinite(time)?time:-Infinity;
  if(!latest||rank>latestTime){latest=item;latestTime=rank;}
 }
 return latest;
}

// Deduplicate before filtering terminal cases. An older unfinished copy must
// not revive a newer completed repair. Ties prefer a terminal copy, then the
// local copy (unsynced evidence may exist); retain the matching cloud identity.
export function latestResumableCopy(local,cloud,normalize=item=>item,accept=()=>true){
 const rows=new Map(),time=r=>{const t=Date.parse(r.updatedAt||r.createdAt||"");return Number.isFinite(t)?t:-Infinity;};
 for(const [group,isLocal] of [[cloud,false],[local,true]]){
  for(const source of group||[]){
   if(!source||!accept(source))continue;
   const item=normalize(source);if(!item?.id||!accept(item))continue;
   const previous=rows.get(item.id);
   const tied=previous&&time(item)===time(previous.item),terminal=!latestUnfinishedCase([item]),previousTerminal=previous&&!latestUnfinishedCase([previous.item]);
   if(!previous||time(item)>time(previous.item)||tied&&(terminal&&!previousTerminal||terminal===previousTerminal&&isLocal)){
    rows.set(item.id,{item:{...item,cloudId:item.cloudId||previous?.item.cloudId||null},isLocal});
   }else if(item.cloudId&&!previous.item.cloudId)previous.item={...previous.item,cloudId:item.cloudId};
  }
 }
 const candidate=latestUnfinishedCase([...rows.values()].map(r=>r.item));
 if(!candidate)return null;
 return {item:candidate,source:rows.get(candidate.id).isLocal?"browser":"private vault"};
}
