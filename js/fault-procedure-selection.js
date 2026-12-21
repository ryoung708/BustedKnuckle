// One selection chain shared by DCC launch, saved-path restoration and coverage audit.
// Existing specialist builders remain the owners of their procedures. This does not
// certify a procedure or infer applicability from a code match.
import {getMackP205B64Guidance,mackProcedureController,mackUqlsScope} from "./oem-fault-guidance.js";
import {getMackFunctionalFaultGuidance,getCaseDefinitionReviewGuidance} from "./mack-functional-fault-guidance.js";
import {getP016F00Guidance,getCircuitFaultGuidance,getDefPressureGuidance,mackCommonRailReferenceScope,ahiControllerScope,dpfControllerScope,fuelCircuitControllerScope} from "./fault-guidance-routing.js";

import {buildVehicleContext} from "./vehicle-context.js";
import oemCatalog from "../data/oem-fault-catalog.json" with {type:"json"};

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
 
function selectExistingFaultGuidance(fault={},record={}){
 const vehicle=record.vehicle||{},make=vehicle.make||"";
 const ahi=ahiControllerScope(fault,make),dpf=dpfControllerScope(fault,make),fuel=fuelCircuitControllerScope(fault,make),controller=ahi.status!=="not-assessed"?ahi:dpf.status!=="not-assessed"?dpf:fuel.status!=="not-assessed"?fuel:(/\bmack\b/i.test(make)||(/^volvo(?: trucks)?$/i.test(make)&&["P040100","P040200","P029900","P023400","P004607","P226C00"].includes(String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,""))))?mackProcedureController(fault):{status:"not-assessed"};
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


// One live mapping summary for intake, saved-case context and the audit queue.
// No additional procedure store or inference of OEM approval. A source match
// is a candidate, not an assertion of build applicability or a test result.
const exactCode=value=>String(value||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
const manufacturerKey=value=>String(value||"").trim().toLowerCase().replace(/ trucks$/,"");
export function resolveExistingFaultGuidance(fault={},record={}){
 const result=selectExistingFaultGuidance(fault,record);
 const vehicle=record.vehicle||{},context=buildVehicleContext(vehicle),identity=context.identity;
 const make=manufacturerKey(identity.make),code=exactCode(fault.code);
 const rows=oemCatalog.records.filter(row=>manufacturerKey(row.manufacturer)===make&&exactCode(row.code)===code);
 const ahi=ahiControllerScope(fault,make),dpf=dpfControllerScope(fault,make),fuel=fuelCircuitControllerScope(fault,make),controller=ahi.status!=="not-assessed"?ahi:dpf.status!=="not-assessed"?dpf:fuel.status!=="not-assessed"?fuel:(make==="mack"||(make==="volvo"&&["P040100","P040200","P029900","P023400","P004607","P226C00"].includes(code)))?mackProcedureController(fault):{status:"not-assessed",allowed:[]};
 const missing=[...context.missing];
 if(!identity.emissionsFamily)missing.push("emissionsFamily");
 if(!String(fault.controller||"").trim())missing.push("reportingController");
 const uniqueDefinitions=[...new Set(rows.map(row=>row.confidence||"unverified"))];
 let scopeStatus="not-established",scopeNote="Confirm actual VIN/build, installed architecture, calibration and current authorized procedure.";
 if(result.route==="uqls-bulletin"){
  const scope=mackUqlsScope(vehicle);
  scopeStatus=scope.excluded?"excluded":scope.valid?"candidate-scope-match":"scope-not-established";
  scopeNote=scope.excluded?"AN(4) and PR(4) are excluded from CBR 2107-22. Do not use this bulletin.":scope.valid?"Entered model year and emissions match the existing bulletin scope checks. Confirm exact chassis variant, current source, reporting ECU and Active/Confirmed listed fault before testing.":"Confirm exact model year, variant and US/OBD combination within the published range. Do not proceed with bulletin tests without applicability.";
 }else if(result.route==="mack-common-rail"){
  const scope=mackCommonRailReferenceScope(vehicle);
  scopeStatus=scope.engineManufacturerConflict?"architecture-conflict":scope.k010Candidate?"candidate-scope-match":"scope-not-established";
  scopeNote=scope.engineManufacturerConflict?"Entered engine manufacturer conflicts with the historical Mack/Volvo common-rail reference. Verify the actual installed engine and current authorized service direction; do not use this historical inspection.":scope.k010Candidate?"Entered details match the existing historical K010 reference scope check. Verify installed common-rail architecture, current OEM direction, exact engine/serial, and required code combination independently.":"The entered details do not establish the historical K010 reference scope. Obtain current VIN-specific guidance; do not use that historical inspection without applicability.";
 }
 let status=result.route==="controller-review"?"controller-review":result.route==="definition-review"?"definition-only":!result.plan?"no-specialized-path":result.procedureConfidence==="source-referenced"?"source-candidate":"preliminary-path";
 const label=status==="controller-review"?"Reporting ECU needs review":status==="definition-only"?"Definition only · procedure needed":status==="no-specialized-path"?"No specialized path · research needed":scopeStatus==="excluded"?"Source excluded · use current OEM guidance":scopeStatus==="architecture-conflict"?"Engine architecture needs review":status==="source-candidate"?"Linked procedure candidate · verify applicability":"Preliminary guided path · OEM procedure unverified";
 const needsReview=status!=="source-candidate"||scopeStatus!=="candidate-scope-match"||missing.length>0||controller.status!=="candidate-match"||rows.length!==1;
 return {...result,mapping:{code,manufacturer:identity.make,route:result.route,status,label,exactCatalogRows:rows.length,definitionConfidence:uniqueDefinitions,controllerStatus:controller.status,missing,scopeStatus,scopeNote,needsReview,vehicleApplicability:"unconfirmed",oemVerified:false}};
}
