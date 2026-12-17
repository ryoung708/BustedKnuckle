// Server-side only. No database credentials or provisioned login in this repo.
// The pool must use a dedicated restricted login allowed to SET ROLE into the
// NOLOGIN publisher role; NEVER postgres, service_role or browser credentials.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid=value=>typeof value==="string"&&uuid.test(value);
const validEpoch=value=>Number.isSafeInteger(value)&&value>0;
const statements=Object.freeze({
 verify:{sql:'select ironknuckle_company_knowledge.verify_publisher_session() as ok',values:()=>[]},
 prepare:{sql:'select pg_catalog.encode(master_digest,\'hex\') as "masterDigest", pg_catalog.encode(source_digest,\'hex\') as "sourceDigest", source_revision as "sourceRevision" from ironknuckle_company_knowledge.prepare_specification_review($1::uuid)',values:a=>[a.masterId]},
 publish:{sql:'select ironknuckle_company_knowledge.publish_specification($1::uuid, pg_catalog.decode($2,\'hex\'), pg_catalog.decode($3,\'hex\'), $4::boolean, $5::boolean, $6::boolean, $7::text, $8::text, $9::text, $10::text, $11::text, $12::timestamptz) as "publicationId"',values:a=>[a.masterId,a.masterDigest,a.sourceDigest,a.accuracyConfirmed,a.scopeConfirmed,a.rightsConfirmed,a.distributionBasis,a.label,a.scope,a.conditions,a.citation,a.validUntil]},
 revoke:{sql:'select ironknuckle_company_knowledge.revoke_specification($1::uuid,$2::text) as "publicationId"',values:a=>[a.publicationId,a.reason]}
});
const deny=()=>Object.assign(new Error("Publisher session invalid"),{code:"42501"});
export function createPublisherDatabaseTransport({pool}={}){
 if(typeof pool?.connect!=="function")throw new TypeError("Restricted publisher pool required");
 async function execute({operation,actorId,sessionId,expiresAt,mfaVerifiedAt,args={}}){
  if(!Object.hasOwn(statements,operation)||!isUuid(actorId)||!isUuid(sessionId)||!validEpoch(expiresAt)||!validEpoch(mfaVerifiedAt))throw deny();
  const sub=actorId.toLowerCase(),sid=sessionId.toLowerCase();
  // A narrow projection of cryptographically verified claims, not the token
  // itself or client-provided metadata. All GUCs are transaction local.
  const claims=JSON.stringify({sub,session_id:sid,role:"authenticated",aal:"aal2",is_anonymous:false,
   exp:expiresAt,amr:[{method:"totp",timestamp:mfaVerifiedAt}]});
  const client=await pool.connect();
  let begun=false,discard;
  try{
   await client.query("BEGIN");
   begun=true;
   await client.query("SET LOCAL ROLE ironknuckle_spec_publisher");
   await client.query("SET LOCAL statement_timeout = '5s'");
   await client.query("SET LOCAL lock_timeout = '2s'");
   await client.query("select pg_catalog.set_config('request.jwt.claim.sub',$1,true), pg_catalog.set_config('request.jwt.claims',$2,true), pg_catalog.set_config('request.jwt.claim','',true)",[sub,claims]);
   const statement=statements[operation];
   const result=await client.query(statement.sql,statement.values(args));
   if(result?.rows?.length!==1)throw new Error("Unexpected publisher result");
   const row=result.rows[0];
   if(operation==="verify"&&row.ok!==true)throw deny();
   if((operation==="publish"||operation==="revoke")&&!isUuid(row.publicationId))throw new Error("Unexpected publication result");
   await client.query("COMMIT");
   begun=false;
   return row;
  }catch(error){
   // A failed commit can be ambiguous; never automatically retry a write.
   // Destroy the client if rollback fails, so no role/identity can be reused.
   if(begun){try{await client.query("ROLLBACK");}catch{discard=new Error("Publisher connection cleanup failed");}}
   else discard=new Error("Publisher transaction was not established");
   throw error;
  }finally{client.release(discard);}
 }
 return Object.freeze({
  verifySession:async context=>(await execute({...context,operation:"verify",args:{}})).ok===true,
  runPublisherTransaction:async request=>{
   if(!["prepare","publish","revoke"].includes(request?.operation))throw deny();
   return execute(request);
  }
 });
}
