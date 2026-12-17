import assert from "node:assert/strict";
import {createCompanyPublisherHttpHandler} from "../backend/company-publisher-http.js";
import {createPublisherDatabaseTransport} from "../backend/company-publisher-database.js";
const owner="11111111-0000-4000-8000-000000000001",other="11111111-0000-4000-8000-000000000002";
const sessionId="22222222-0000-4000-8000-000000000001",masterId="33333333-0000-4000-8000-000000000001";
const publicationId="44444444-0000-4000-8000-000000000001",digest="a".repeat(64),sourceDigest="b".repeat(64);
const origin="https://owner.example.invalid",issuer="https://auth.example.invalid/auth/v1";
const token="fixture.token.signature",now=1700000000;
const baseline={iss:issuer,aud:"authenticated",role:"authenticated",is_anonymous:false,sub:owner,
 session_id:sessionId,aal:"aal2",exp:now+300,iat:now-10,amr:[{method:"password",timestamp:now-3600},{method:"totp",timestamp:now-30}]};
let claims=baseline,userId=owner,verifiedCalls=0,userCalls=0,live=true,failMutation=false,failRollback=false;
const transactions=[];
const denied=()=>Object.assign(Error("PRIVATE DATABASE DETAIL"),{code:"42501"});
const pool={connect:async()=>{
 const txn={queries:[],released:false};
 transactions.push(txn);
 return {query:async(sql,values)=>{
  txn.queries.push({sql,values});
  if(sql==="ROLLBACK"&&failRollback)throw Error("rollback failed");
  if(sql.includes("set_config")){
   assert.equal(values[0],owner);
   const c=JSON.parse(values[1]);
   assert.deepEqual(c,{sub:owner,session_id:sessionId,role:"authenticated",aal:"aal2",is_anonymous:false,
    exp:baseline.exp,amr:[{method:"totp",timestamp:now-30}]});
   assert.equal(values[1].includes(token),false);
  }
  if(sql.includes("verify_publisher_session")){if(!live)throw denied();return {rows:[{ok:true}]};}
  if(sql.includes("prepare_specification_review"))return {rows:[{masterDigest:digest,sourceDigest,sourceRevision:"fixture-r1",privateSource:"PRIVATE SYNTHETIC SOURCE"}]};
  if(sql.includes("publish_specification")||sql.includes("revoke_specification")){
   if(failMutation)throw denied();
   return {rows:[{publicationId,privateSource:"PRIVATE SYNTHETIC SOURCE"}]};
  }
  return {rows:[]};
 },release:discard=>{txn.released=true;txn.discard=discard;}};
}};
const auth={
 getClaims:async credential=>{verifiedCalls++;return credential===token?{data:{claims},error:null}:{error:Error("unverified")};},
 getUser:async credential=>{userCalls++;assert.equal(credential,token);return {data:{user:{id:userId,is_anonymous:false}},error:null};}
};
const handler=createCompanyPublisherHttpHandler({auth,issuer,pool,allowedOrigin:origin,clock:()=>now*1000});
const approval={masterId,masterDigest:digest,sourceDigest,accuracyConfirmed:true,scopeConfirmed:true,rightsConfirmed:true,
 distributionBasis:"Synthetic rights: '; select 1; --",label:"Fixture",scope:"Complete synthetic scope",conditions:"Fixture conditions",
 citation:"Fixture citation",validUntil:"2027-01-01T00:00:00Z"};
const req=async(path,body,overrides={})=>{
 const response=await handler(new Request(origin+"/internal/company-specifications/"+path,{method:"POST",
  headers:{"Content-Type":"application/json","Authorization":"Bearer "+token,"Origin":origin},body:JSON.stringify(body),...overrides}));
 assert.equal(response.headers.get("cache-control"),"no-store");
 return {status:response.status,body:await response.json()};
};
assert.equal((await req("prepare",{masterId},{headers:{"Content-Type":"application/json"}})).status,401);
assert.equal((await req("prepare",{masterId},{headers:{"Content-Type":"application/json","Authorization":"Bearer "+token,"Origin":"https://other.example.invalid"}})).status,403);
assert.equal((await req("prepare",{masterId,extra:"x".repeat(33000)})).status,413);
assert.equal((await req("unknown",{masterId})).status,404);
assert.equal(verifiedCalls,0);
for(const bad of [{iss:"https://other.example.invalid/auth/v1"},{sub:"bad"},{aal:"aal1"},{is_anonymous:true},{role:"service_role"},
 {exp:now-1},{amr:[{method:"token_refresh",timestamp:now}]},{amr:[{method:"totp",timestamp:now-601}]}]){
 claims={...baseline,...bad};
 assert.deepEqual(await req("prepare",{masterId}),{status:403,body:{allowed:false,reason:"access_denied"}});
}
assert.equal(userCalls,0);
assert.equal(transactions.length,0);
claims=baseline;userId=other;
assert.equal((await req("prepare",{masterId})).status,403);
assert.equal(transactions.length,0);
userId=owner;live=false;
assert.equal((await req("prepare",{masterId})).status,403);
assert.equal(transactions.length,1);
assert.equal(transactions.at(-1).queries.at(-1).sql,"ROLLBACK");
assert.equal(transactions.at(-1).released,true);
live=true;
const prepared=await req("prepare",{masterId,credential:"spoof",actorId:other,sessionId:"forged"});
assert.deepEqual(prepared,{status:200,body:{allowed:true,review:{masterDigest:digest,sourceDigest,sourceRevision:"fixture-r1"}}});
assert.equal(transactions.at(-1).queries.at(-1).sql,"COMMIT");
assert.equal(transactions.at(-1).queries[1].sql,"SET LOCAL ROLE ironknuckle_spec_publisher");
const published=await req("publish",{...approval,actorId:other,credential:"spoof",operation:"revoke"});
assert.deepEqual(published,{status:200,body:{allowed:true,publicationId}});
const write=transactions.at(-1).queries.find(q=>q.sql.includes("publish_specification"));
assert.equal(write.values.length,12);
assert.equal(write.values[6],approval.distributionBasis);
assert.equal(write.sql.includes(approval.distributionBasis),false,"review text must remain a bound value");
assert.equal(transactions.at(-1).released,true);
const withdrawn=await req("revoke",{publicationId,reason:"Synthetic rights withdrawn"});
assert.deepEqual(withdrawn,{status:200,body:{allowed:true,publicationId}});
failMutation=true;
assert.equal((await req("publish",approval)).status,403,"session/grant loss between preflight and write remains denied");
assert.equal(transactions.at(-1).queries.at(-1).sql,"ROLLBACK");
assert.equal(transactions.at(-1).released,true);
failRollback=true;
assert.equal((await req("publish",approval)).status,403);
assert.ok(transactions.at(-1).discard instanceof Error,"unrecoverable connection is discarded");
const transport=createPublisherDatabaseTransport({pool});
const before=transactions.length;
await assert.rejects(()=>transport.runPublisherTransaction({operation:"arbitrary",actorId:owner,sessionId,expiresAt:now+300,mfaVerifiedAt:now-30}),/Publisher session invalid/);
assert.equal(transactions.length,before);
console.log("Verified company publisher HTTP and transaction regression tests passed.");
