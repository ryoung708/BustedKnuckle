// Persist all findings in the existing entries map. Generated fault test IDs are
// logical IDs only; storage keys include the specific investigation identity.
export function isFaultInvestigation(record){
 return !!record?.guidedFaultFlows?.[record.workflowId]?.faultGuidance;
}
export function faultEntryKey(record,stepId){
 return isFaultInvestigation(record)?record.workflowId+"::"+stepId:stepId;
}
export function faultOutcome(record){
 return isFaultInvestigation(record)?record.guidedFaultOutcomes?.[record.workflowId]||{}:record;
}
// Historical entries are retained for display/export, not reasoning. Repeated
// scan-reference wrapping must not turn an archived row into current evidence.
export function isArchivedFaultEntry(key){
 return String(key).replace(/^(?:scan_reference::)+/,"").startsWith("superseded::");
}
// Direct evidence is the only source of editable fault identity and measurements.
// Scan-only references remain available to currentScanFaults for reasoning.
export function isDirectFaultEntry(key){
 return !isArchivedFaultEntry(key)&&!String(key).startsWith("scan_reference::");
}
export function faultFlowKey(fault){
 return "fault_guidance_"+String(fault?.id||"").replace(/[^a-z0-9]+/gi,"_");
}
export function recordedEvidenceTime(entry){
 return Date.parse(entry?.updatedAt||entry?.recordedAt||"");
}
export function scopeFaultEvidence(record,steps){
 const original=record?.entries||{};
 const entries=Object.fromEntries(Object.entries(original).filter(([key])=>!isArchivedFaultEntry(key)));
 if(!record?.guidedFaultFlows||!Object.keys(record.guidedFaultFlows).length){
  return Object.keys(entries).length===Object.keys(original).length?record:{...record,entries};
 }
 const scoped={},allowed=new Set((steps||[]).map(s=>s.id));
 for(const id of allowed){
  const entry=entries[faultEntryKey(record,id)];
  if(entry)scoped[id]=entry;
 }
 // All scan codes remain available as shared context, but other investigations'
 // observations, notes, measurements and attachment evidence cannot pass tests.
 for(const [key,entry] of Object.entries(entries)){
  if(!entry||!Array.isArray(entry.faultCodes)||!entry.faultCodes.length)continue;
  if([...allowed].some(id=>faultEntryKey(record,id)===key))continue;
  scoped["scan_reference::"+key]={faultCodes:entry.faultCodes};
 }
 const outcome=faultOutcome(record);
 return {...record,entries:scoped,rootCause:outcome.rootCause||"",repairPerformed:outcome.repairPerformed||"",verification:outcome.verification||"unverified"};
}
export function prepareFaultEvidence(record){
 if(!record?.guidedFaultFlows||!Object.keys(record.guidedFaultFlows).length||record.faultEvidenceVersion===1)return false;
 // Earlier versions shared logical stage keys. The provenance is ambiguous,
 // even when only one flow remains. Preserve those rows, but never reuse them.
 record.faultEvidenceVersion=1;
 const legacyIds=new Set(Object.values(record.guidedFaultFlows).flatMap(flow=>(flow?.steps||[]).map(step=>step.id)));
 const ambiguous=Object.keys(record.entries||{}).some(id=>legacyIds.has(id));
 if(ambiguous){
  record.faultEvidenceReviewRequired=true;
  if(record.rootCause||record.repairPerformed||record.verification==="verified"){
   record.legacyFaultOutcome={rootCause:record.rootCause||"",repairPerformed:record.repairPerformed||"",verification:record.verification||"unverified"};
   record.rootCause="";record.repairPerformed="";record.verification="pending";record.status="in-progress";
  }
  if(isFaultInvestigation(record)){record.currentStep=0;record.finishedEarly=false;record.status="in-progress";}
 }
 return ambiguous;
}

// A revised test can retain its logical ID while changing its meaning.
// Archive superseded readings; preserve scan references but never reuse results.
export function archiveFaultPlanEntries(record,flowId,version,preserveIds=[]){
 const entries=record.entries||{},prefix=flowId+"::";
 for(const key of Object.keys(entries)){
  if(!key.startsWith(prefix)||preserveIds.includes(key.slice(prefix.length)))continue;
  const base="superseded::"+String(version??"legacy")+"::"+key;
  let archived=base,n=1;while(Object.hasOwn(entries,archived))archived=base+"::"+n++;
  entries[archived]=entries[key];delete entries[key];
 }
}

// Archived plan rows are retained for history, not current scan decisions.
export function currentScanFaults(record){
 return Object.entries(record?.entries||{}).filter(([key])=>!isArchivedFaultEntry(key)).flatMap(([,entry])=>Array.isArray(entry?.faultCodes)?entry.faultCodes:[]);
}
