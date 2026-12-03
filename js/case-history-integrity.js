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
