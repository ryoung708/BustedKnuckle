// Pure server-side contract prototype. Not an active authorization endpoint.
// Callers must authenticate and resolve account membership and ownership independently.
// Never construct the entitlement input from browser claims or user-editable metadata.
export const FEATURE_IDS=Object.freeze([
 "fault_lookup","dcc_guided","wiringhound_guided","fault_correlation",
 "academy","virtual_workshop","technical_library","case_vault",
 "oem_specifications","shop_sharing","shop_administration"
]);
const FEATURES=new Set(FEATURE_IDS);
const PLANS=new Set(["free","pro","shop"]);
const ACTIVE=new Set(["active","trialing"]);
export function evaluateEntitlement({feature,entitlement,now}={}){
 if(!FEATURES.has(feature))return {allowed:false,reason:"unknown_feature"};
 if(!Number.isFinite(now))return {allowed:false,reason:"invalid_clock"};
 if(!entitlement||!PLANS.has(entitlement.plan)||!ACTIVE.has(entitlement.status))
  return {allowed:false,reason:"inactive_or_unknown_entitlement"};
 // Explicit finite validity is mandatory, even for free entitlements.
 if(!Number.isFinite(entitlement.validUntil)||entitlement.validUntil<=now)
  return {allowed:false,reason:"expired_or_invalid_entitlement"};
 if(!Array.isArray(entitlement.features)||entitlement.features.some(id=>!FEATURES.has(id)))
  return {allowed:false,reason:"invalid_feature_grants"};
 return entitlement.features.includes(feature)
  ?{allowed:true,reason:"explicit_grant"}
  :{allowed:false,reason:"feature_not_granted"};
}
