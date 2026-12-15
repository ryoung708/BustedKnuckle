// One selection chain shared by DCC launch, saved-path restoration and coverage audit.
// Existing specialist builders remain the owners of their procedures. This does not
// certify a procedure or infer applicability from a code match.
import {getMackP205B64Guidance,mackProcedureController} from "./oem-fault-guidance.js";
import {getMackFunctionalFaultGuidance,getCaseDefinitionReviewGuidance} from "./mack-functional-fault-guidance.js";
import {getP016F00Guidance,getCircuitFaultGuidance,getDefPressureGuidance} from "./fault-guidance-routing.js";

// Source evidence is independent of the fault definition and vehicle scope.
 // A link is a review lead, not proof that the complete procedure was verified.
 function publicReferenceUrl(value){
  if(typeof value!=="string"||!value.trim())return false;
  try{const url=new URL(value);return url.protocol==="https:"&&Boolean(url.hostname)&&!url.username&&!url.password;}catch{return false;}
 }
 export function procedureSourceEvidence(plan){
  const flow=plan||{};
  const reviewOnly=["functional_legacy_definition","functional_procedure_controller_review"].includes(flow.steps?.[0]?.id);
  const primary=!reviewOnly&&String(flow.sourceTitle||"").trim()&&publicReferenceUrl(flow.sourceUrl)?{title:flow.sourceTitle,url:flow.sourceUrl}:null;
  const related=reviewOnly?[]:(Array.isArray(flow.relatedSources)?flow.relatedSources:[]).filter(source=>source&&publicReferenceUrl(source.url));
  const status=primary?"primary-reference":related.length?"related-reference-only":!reviewOnly&&String(flow.sourceTitle||flow.sourceReference||"").trim()?"recorded-reference-only":"no-procedure-reference";
  return {status,primary,related,procedureConfidence:primary?"source-referenced":"unverified",applicability:"unconfirmed"};
 }
 
export function resolveExistingFaultGuidance(fault={},record={}){
 const vehicle=record.vehicle||{},make=vehicle.make||"";
 const controller= /\bmack\b/i.test(make)?mackProcedureController(fault):{status:"not-assessed"};
 if(controller.status==="conflict"){
  const reason=controller.basis==="catalog-candidate"?"The reporting ECU differs from the existing catalog candidate ("+controller.allowed.join(" / ")+"). This is a source-coverage gap, not proof that the fault is invalid. Confirm the exact reporting ECU, code suffix and VIN/build in the current OEM source; correct the scan entry only if it was entered incorrectly. Continue independent symptom diagnosis if needed.":"The reported controller does not match the reporting-controller scope of this existing Mack procedure candidate. Confirm the exact reporting ECU (not a controller named in the fault description), code suffix and VIN/build in the current OEM source. Continue independent symptom diagnosis if needed.";
  const plan={title:"Review "+String(fault.code||"")+" · reporting controller",category:"Fault identity review",faultGuidance:true,routingVersion:1001,caution:reason,steps:[{id:"functional_procedure_controller_review",title:"Reconcile reporting controller",instruction:reason,choices:["Controller or OEM applicability still unconfirmed","Reporting identity confirmed; correct case fault or review current OEM procedure"],transitions:{"Controller or OEM applicability still unconfirmed":{hold:reason},"Reporting identity confirmed; correct case fault or review current OEM procedure":{hold:reason}}}]};
  return {plan,route:"controller-review",procedureConfidence:"unverified",applicability:"controller-conflict",sourceEvidence:procedureSourceEvidence(plan)};
 }
 const candidates=[
  ["definition-review",()=>getCaseDefinitionReviewGuidance(fault,make)],
  ["uqls-bulletin",()=>getMackP205B64Guidance(fault,vehicle)],
  ["mack-common-rail",()=>getP016F00Guidance(fault,record)],
  ["functional",()=>getMackFunctionalFaultGuidance(fault,make)],
  ["circuit",()=>getCircuitFaultGuidance(fault,make)],
  ["def-pressure",()=>getDefPressureGuidance(fault,make)]
 ];
 for(const [kind,build] of candidates){
  const plan=build();
  if(!plan?.steps?.length)continue;
  const route=plan.steps[0].id==="functional_legacy_definition"?"definition-review":kind;
  const sourceEvidence=procedureSourceEvidence(plan);
  return {plan,route,procedureConfidence:sourceEvidence.procedureConfidence,applicability:"unconfirmed",sourceEvidence};
 }
 return {plan:null,route:"generic-fallback",procedureConfidence:"unverified",applicability:"unconfirmed",sourceEvidence:procedureSourceEvidence(null)};
}
