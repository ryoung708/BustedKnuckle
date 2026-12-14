// One selection chain shared by DCC launch, saved-path restoration and coverage audit.
// Existing specialist builders remain the owners of their procedures. This does not
// certify a procedure or infer applicability from a code match.
import {getMackP205B64Guidance} from "./oem-fault-guidance.js";
import {getMackFunctionalFaultGuidance} from "./mack-functional-fault-guidance.js";
import {getP016F00Guidance,getCircuitFaultGuidance,getDefPressureGuidance} from "./fault-guidance-routing.js";

export function resolveExistingFaultGuidance(fault={},record={}){
 const vehicle=record.vehicle||{},make=vehicle.make||"";
 const candidates=[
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
  const procedureConfidence=route!=="definition-review"&&plan.sourceTitle&&/^https:\/\//i.test(plan.sourceUrl||"")?"source-referenced":"unverified";
  return {plan,route,procedureConfidence,applicability:"unconfirmed"};
 }
 return {plan:null,route:"generic-fallback",procedureConfidence:"unverified",applicability:"unconfirmed"};
}
