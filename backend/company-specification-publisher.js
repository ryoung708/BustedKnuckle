// Inactive server-only administrative contract. Never include in the public site.
// Dependencies are server-owned: authenticate verifies token, live session and
// MFA; runPublisherTransaction selects the dedicated NOLOGIN role on a restricted
// connection, sets the verified actor claim transaction-locally, and invokes only
// the matching parameterized private SQL procedure. No browser role can publish.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hex=/^[0-9a-f]{64}$/i;
const isUuid=value=>typeof value==="string"&&uuid.test(value);
const isDigest=value=>typeof value==="string"&&hex.test(value);
const validText=(value,limit)=>typeof value==="string"&&value.trim().length>0&&value.length<=limit;
const validExpiry=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)&&Number.isFinite(Date.parse(value));
const deny=reason=>({allowed:false,reason});
function validatedArguments(operation,request){
 if(operation==="revoke"){
  if(!isUuid(request.publicationId)||!validText(request.reason,4000))return null;
  return {publicationId:request.publicationId.toLowerCase(),reason:request.reason.trim()};
 }
 if(!isUuid(request.masterId))return null;
 const masterId=request.masterId.toLowerCase();
 if(operation==="prepare")return {masterId};
 if(!isDigest(request.masterDigest)||(request.sourceDigest!==null&&!isDigest(request.sourceDigest))||
  request.accuracyConfirmed!==true||request.scopeConfirmed!==true||request.rightsConfirmed!==true||
  !validText(request.distributionBasis,4000)||!validText(request.label,200)||!validText(request.scope,1000)||
  !validText(request.conditions,1000)||!validText(request.citation,300)||!validExpiry(request.validUntil))return null;
 return {masterId,masterDigest:request.masterDigest.toLowerCase(),sourceDigest:request.sourceDigest?.toLowerCase()??null,
  accuracyConfirmed:true,scopeConfirmed:true,rightsConfirmed:true,distributionBasis:request.distributionBasis.trim(),
  label:request.label.trim(),scope:request.scope.trim(),conditions:request.conditions.trim(),citation:request.citation.trim(),
  validUntil:request.validUntil};
}
const reasons=new Map([["42501","access_denied"],["55000","review_stale"],["23505","current_publication_exists"],["22023","publication_ineligible"]]);
export function createCompanySpecificationPublisher({authenticate,runPublisherTransaction}={}){
 if(typeof authenticate!=="function"||typeof runPublisherTransaction!=="function")throw new TypeError("Trusted publisher dependencies required");
 async function invoke(operation,request){
  try{
   request=request??{};
   // Never use actor, claims, grant, session or operation supplied in the body.
   const actor=await authenticate(request.credential);
   if(!isUuid(actor?.accountId)||!isUuid(actor?.sessionId)||actor.aal!=="aal2"||actor.sessionActive!==true||
    !Number.isSafeInteger(actor.expiresAt)||!Number.isSafeInteger(actor.mfaVerifiedAt))return deny("access_denied");
   const args=validatedArguments(operation,request);
   if(!args)return deny("invalid_review_request");
   const result=await runPublisherTransaction({operation,actorId:actor.accountId.toLowerCase(),sessionId:actor.sessionId.toLowerCase(),expiresAt:actor.expiresAt,mfaVerifiedAt:actor.mfaVerifiedAt,args});
   if(operation==="prepare"){
    if(!isDigest(result?.masterDigest)||(result?.sourceDigest!==null&&!isDigest(result?.sourceDigest))||!validText(result?.sourceRevision,1000))
     return deny("publication_unavailable");
    return {allowed:true,review:{masterDigest:result.masterDigest.toLowerCase(),sourceDigest:result.sourceDigest?.toLowerCase()??null,sourceRevision:result.sourceRevision}};
   }
   if(!isUuid(result?.publicationId))return deny("publication_unavailable");
   return {allowed:true,publicationId:result.publicationId.toLowerCase()};
  }catch(error){return deny(reasons.get(error?.code)??"publication_unavailable");}
 }
 return Object.freeze({
  prepare:request=>invoke("prepare",request),
  publish:request=>invoke("publish",request),
  revoke:request=>invoke("revoke",request)
 });
}
