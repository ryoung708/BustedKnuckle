// Inactive server-side authorization prototype. Not a deployed API or middleware.
// Dependencies MUST be trusted server implementations; never supply them from a request.
import {evaluateEntitlement} from "./entitlement-contract.js";
const operations=Object.freeze({
 "dcc.guidance":Object.freeze({feature:"dcc_guided"}),
 "wiringhound.guidance":Object.freeze({feature:"wiringhound_guided"}),
 "fault.correlate":Object.freeze({feature:"fault_correlation"}),
 "specification.lookup":Object.freeze({feature:"oem_specifications"}),
 "case.read":Object.freeze({resource:"case"}),
 "case.export":Object.freeze({resource:"case"}),
 "case.sync":Object.freeze({resource:"case",feature:"case_vault"}),
 "library.access":Object.freeze({feature:"technical_library"}),
 "document.create":Object.freeze({feature:"technical_library"}),
 "document.update":Object.freeze({resource:"document",feature:"technical_library"}),
 "document.read":Object.freeze({resource:"document"}),
 "document.export":Object.freeze({resource:"document"}),
 "document.analyze":Object.freeze({resource:"document",feature:"technical_library"})
});
export const PRODUCT_OPERATION_IDS=Object.freeze(Object.keys(operations));
const deny=reason=>({allowed:false,reason});
const validId=value=>typeof value==="string"&&value.trim().length>0;
export function createProductAuthorizer({authenticate,resolveAccess,resolveOwnedResource,clock}={}){
 if([authenticate,resolveAccess,resolveOwnedResource,clock].some(fn=>typeof fn!=="function"))throw new TypeError("Trusted authorization dependencies required");
 return async function authorize({credential,operation,resourceId}={}){
  if(!Object.hasOwn(operations,operation))return deny("unknown_operation");
  const rule=operations[operation];
  try{
   // Only the verifier's authenticated identity is used. Caller account, role,
   // feature grants, time and resource ownership fields are never read.
   const actor=await authenticate(credential);
   if(!validId(actor?.accountId))return deny("authentication_required");
   if(rule.resource){
    if(!validId(resourceId))return deny("resource_not_authorized");
    const resource=await resolveOwnedResource(rule.resource,resourceId,actor.accountId);
    if(resource?.id!==resourceId||resource?.kind!==rule.resource||resource?.ownerId!==actor.accountId)return deny("resource_not_authorized");
   }
   // Personal record retrieval/export does not depend on paid status.
   // This does not bypass authentication or storage/RLS checks.
   if(!rule.feature)return {allowed:true,reason:"owned_record_access"};
   const access=await resolveAccess(actor.accountId);
   if(access?.accountId!==actor.accountId)return deny("access_unavailable");
   return evaluateEntitlement({feature:rule.feature,actorId:actor.accountId,entitlement:access.entitlement,founderGrant:access.founderGrant,now:clock()});
  }catch{return deny("authorization_unavailable");}
 };
}
