import assert from "node:assert/strict";
import {createCompanySpecificationPublisher} from "../backend/company-specification-publisher.js";
const owner="11111111-0000-4000-8000-000000000001",other="11111111-0000-4000-8000-000000000002";
const session="22222222-0000-4000-8000-000000000001",master="33333333-0000-4000-8000-000000000001",publication="44444444-0000-4000-8000-000000000001";
const digest="a".repeat(64),source="b".repeat(64);
let calls=[],failure=null;
const deps={
 authenticate:async credential=>credential==="owner"?{accountId:owner,sessionId:session,expiresAt:2000,mfaVerifiedAt:1000,aal:"aal2",sessionActive:true}:
  credential==="other"?{accountId:other,sessionId:session,expiresAt:2000,mfaVerifiedAt:1000,aal:"aal2",sessionActive:true}:
  credential==="single-factor"?{accountId:owner,sessionId:session,expiresAt:2000,mfaVerifiedAt:1000,aal:"aal1",sessionActive:true}:
  credential==="expired"?{accountId:owner,sessionId:session,expiresAt:2000,mfaVerifiedAt:1000,aal:"aal2",sessionActive:false}:null,
 runPublisherTransaction:async request=>{
  calls.push(request);
  if(failure)throw Object.assign(Error("PRIVATE INTERNAL DETAIL"),{code:failure});
  if(request.actorId!==owner)throw Object.assign(Error("PRIVATE GRANT DETAIL"),{code:"42501"});
  return request.operation==="prepare"?{masterDigest:digest,sourceDigest:source,sourceRevision:"fixture-r1",privateExcerpt:"PRIVATE SYNTHETIC EXCERPT"}:{publicationId:publication,privateRights:"PRIVATE SYNTHETIC RIGHTS"};
 }
};
const publisher=createCompanySpecificationPublisher(deps);
const approval={credential:"owner",masterId:master,masterDigest:digest,sourceDigest:source,
 accuracyConfirmed:true,scopeConfirmed:true,rightsConfirmed:true,distributionBasis:"Synthetic rights",
 label:"Fixture",scope:"Synthetic complete scope",conditions:"Synthetic tested conditions",citation:"Synthetic citation",validUntil:"2027-01-01T00:00:00Z"};
for(const credential of ["unknown","single-factor","expired",undefined]){
 assert.deepEqual(await publisher.publish({...approval,credential,actorId:owner,aal:"aal2",sessionActive:true}),{allowed:false,reason:"access_denied"});
}
assert.equal(calls.length,0,"denied identities never touch publisher connection");
for(const invalid of [{rightsConfirmed:false},{scopeConfirmed:false},{accuracyConfirmed:null},{sourceDigest:undefined},{masterDigest:"x"},{validUntil:"infinity"},{distributionBasis:" "},{masterId:"invalid"}]){
 assert.deepEqual(await publisher.publish({...approval,...invalid}),{allowed:false,reason:"invalid_review_request"});
}
assert.equal(calls.length,0,"incomplete reviews never touch publisher connection");
assert.deepEqual(await publisher.prepare({credential:"owner",masterId:master}),{allowed:true,review:{masterDigest:digest,sourceDigest:source,sourceRevision:"fixture-r1"}});
assert.deepEqual(await publisher.publish({...approval,actorId:other,operation:"revoke",sessionId:"forged",status:"approved"}),{allowed:true,publicationId:publication});
assert.equal(calls.at(-1).actorId,owner);
assert.equal(calls.at(-1).sessionId,session);
assert.equal(calls.at(-1).operation,"publish");
assert.deepEqual(Object.keys(calls.at(-1).args).sort(),["accuracyConfirmed","citation","conditions","distributionBasis","label","masterDigest","masterId","rightsConfirmed","scope","scopeConfirmed","sourceDigest","validUntil"].sort());
assert.deepEqual(await publisher.publish({...approval,credential:"other",actorId:owner}),{allowed:false,reason:"access_denied"});
for(const [code,reason] of [["55000","review_stale"],["23505","current_publication_exists"],["22023","publication_ineligible"],["UNKNOWN","publication_unavailable"]]){
 failure=code;
 assert.deepEqual(await publisher.publish(approval),{allowed:false,reason});
}
failure=null;
assert.deepEqual(await publisher.revoke({credential:"owner",publicationId:publication,reason:"Withdrawn rights",actorId:other}),{allowed:true,publicationId:publication});
assert.equal(calls.at(-1).operation,"revoke");
assert.deepEqual(await publisher.revoke({credential:"owner",publicationId:publication,reason:" "}),{allowed:false,reason:"invalid_review_request"});
assert.throws(()=>createCompanySpecificationPublisher({}),/Trusted publisher dependencies/);
console.log("Company specification publisher contract regression tests passed.");
