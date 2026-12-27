import assert from "node:assert/strict";
import {FEATURE_IDS,evaluateEntitlement} from "../backend/entitlement-contract.js";
const now=1000;
const free={plan:"free",status:"active",validUntil:2000,features:["fault_lookup"]};
const check=(feature,entitlement,clock=now)=>evaluateEntitlement({feature,entitlement,now:clock});
assert.equal(new Set(FEATURE_IDS).size,FEATURE_IDS.length);
// The staged authoritative database must recognize precisely the same
// capability IDs as this existing contract, even while deployment is inactive.
const {readFile}=await import("node:fs/promises");
const draft=await readFile(new URL("../supabase/staging/technical-library-entitlements.sql",import.meta.url),"utf8");
const sqlFeatureList=draft.match(/features\s+<@\s+array\[([\s\S]*?)\]::text\[\]/)?.[1];
assert.ok(sqlFeatureList,"Staged feature allowlist must exist");
assert.deepEqual([...sqlFeatureList.matchAll(/'([^']+)'/g)].map(m=>m[1]).sort(),[...FEATURE_IDS].sort());
assert.deepEqual(check("fault_lookup",free),{allowed:true,reason:"explicit_grant"});
assert.equal(check("dcc_guided",free).allowed,false);
assert.equal(check("constructor",free).allowed,false);
assert.equal(check("fault_lookup",null).allowed,false);
for(const status of ["canceled","past_due","unpaid","incomplete",undefined])assert.equal(check("fault_lookup",{...free,status}).allowed,false);
for(const plan of ["admin","enterprise",null])assert.equal(check("fault_lookup",{...free,plan}).allowed,false);
for(const validUntil of [999,1000,Infinity,NaN,"2000",null])assert.equal(check("fault_lookup",{...free,validUntil}).allowed,false);
for(const features of [null,{},["fault_lookup","unknown"]])assert.equal(check("fault_lookup",{...free,features}).allowed,false);
assert.equal(check("fault_lookup",free,NaN).allowed,false);
assert.equal(check("dcc_guided",{...free,plan:"pro"}).allowed,false,"Plan name alone cannot authorize a feature");
assert.equal(check("shop_sharing",{...free,plan:"shop"}).allowed,false,"Shop membership must not be inferred from a plan label");
assert.equal(check("dcc_guided",{...free,plan:"pro",status:"trialing",features:["dcc_guided"]}).allowed,true);
assert.equal(check("technical_library",{...free,features:["technical_library"]}).allowed,false,"An erroneous Free grant cannot unlock the paid library");
for(const plan of ["pro","shop"]){
 assert.equal(check("technical_library",{...free,plan,features:["technical_library"]}).allowed,true);
 assert.equal(check("technical_library",{...free,plan,features:[]}).allowed,false);
}
assert.deepEqual(free,{plan:"free",status:"active",validUntil:2000,features:["fault_lookup"]});
console.log("Inactive entitlement contract regression tests passed.");

 
// Founder grants are independent of billing and bound to the authenticated actor.
// Synthetic identifiers only; no real founder account is provisioned by this test.
{
 const founderGrant={accountId:"fixture-founder",role:"founder",status:"active",validUntil:2000};
 const decide=(feature,grant=founderGrant,actorId="fixture-founder",clock=now)=>evaluateEntitlement({feature,founderGrant:grant,actorId,now:clock});
 for(const feature of FEATURE_IDS)assert.deepEqual(decide(feature),{allowed:true,reason:"trusted_founder_grant"});
 assert.equal(decide("unknown").allowed,false);
 assert.equal(decide("dcc_guided",founderGrant,"fixture-other").allowed,false);
 assert.equal(decide("dcc_guided",founderGrant,"").allowed,false);
 assert.equal(decide("dcc_guided",{...founderGrant,status:"revoked"}).allowed,false);
 assert.equal(decide("dcc_guided",{...founderGrant,role:"admin"}).allowed,false);
 assert.equal(decide("dcc_guided",{...founderGrant,validUntil:1000}).allowed,false);
 assert.equal(decide("dcc_guided",{...founderGrant,validUntil:Infinity}).allowed,false);
 assert.equal(decide("dcc_guided",null).allowed,false);
 assert.equal(decide("dcc_guided",founderGrant,"fixture-founder",NaN).allowed,false);
 assert.equal(evaluateEntitlement({feature:"dcc_guided",entitlement:{plan:"founder",status:"active",validUntil:2000,features:["dcc_guided"]},now}).allowed,false);
 const {WORKSPACE_CATALOG,FUTURE_CAPABILITIES,capabilityCatalogIssues}=await import("../backend/launch-capability-catalog.js");
 const {readdir}=await import("node:fs/promises");
 const pages=(await readdir(new URL("../",import.meta.url),{withFileTypes:true})).filter(entry=>entry.isFile()&&entry.name.endsWith(".html")).map(entry=>entry.name).sort();
 assert.deepEqual(capabilityCatalogIssues(),[]);
 assert.deepEqual(WORKSPACE_CATALOG.map(item=>item.route).sort(),pages);
 assert.deepEqual(FUTURE_CAPABILITIES,["shop_sharing","shop_administration"]);
 assert.deepEqual(WORKSPACE_CATALOG.filter(item=>item.kind==="public-shell").map(item=>item.route).sort(),["account.html","index.html"]);
}

// Operation-level prototype: identity, resource ownership and paid-feature
// access are independent. No production credentials or data are involved.
{
 const {createProductAuthorizer,PRODUCT_OPERATION_IDS}=await import("../backend/product-authorization.js");
 assert.equal(new Set(PRODUCT_OPERATION_IDS).size,PRODUCT_OPERATION_IDS.length);
 const grants={plan:"pro",status:"active",validUntil:2000,features:["dcc_guided","case_vault","technical_library"]};
 const founderGrant={accountId:"founder",role:"founder",status:"active",validUntil:2000};
 const deps={
  authenticate:async token=>["founder","tech-a","tech-b","expired"].includes(token)?{accountId:token}:null,
  resolveAccess:async accountId=>({accountId,entitlement:accountId==="tech-a"?grants:accountId==="expired"?{...grants,validUntil:1000}:null,founderGrant:accountId==="founder"?founderGrant:null}),
  resolveOwnedResource:async(kind,id)=>({
   "case-a":{kind:"case",id:"case-a",ownerId:"tech-a"},
   "case-b":{kind:"case",id:"case-b",ownerId:"tech-b"},
   "case-expired":{kind:"case",id:"case-expired",ownerId:"expired"},
   "document-a":{kind:"document",id:"document-a",ownerId:"tech-a"},
   "document-expired":{kind:"document",id:"document-expired",ownerId:"expired"}
  })[id],
  clock:()=>1000
 };
 const authorize=createProductAuthorizer(deps);
 const run=(credential,operation,resourceId,extra={})=>authorize({credential,operation,resourceId,...extra});
 assert.equal((await run("founder","dcc.guidance")).allowed,true);
 assert.equal((await run("founder","wiringhound.guidance")).allowed,true);
 assert.equal((await run("founder","case.read","case-a")).allowed,false);
 assert.equal((await run("tech-a","dcc.guidance")).allowed,true);
 assert.equal((await run("tech-a","wiringhound.guidance")).allowed,false);
 assert.equal((await run("tech-a","case.sync","case-a")).allowed,true);
 assert.equal((await run("tech-a","case.sync","case-b")).allowed,false);
 assert.equal((await run("tech-a","case.read","case-b")).allowed,false);
 assert.equal((await run("tech-a","case.read","document-a")).allowed,false);
 assert.equal((await run("tech-a","case.read")).allowed,false);
 assert.equal((await run("tech-b","case.read","case-b")).allowed,true);
 assert.equal((await run("expired","case.read","case-expired")).allowed,true);
 assert.equal((await run("expired","case.export","case-expired")).allowed,true);
 assert.equal((await run("expired","document.export","document-expired")).allowed,true);
 assert.equal((await run("expired","document.analyze","document-expired")).allowed,false);
 assert.equal((await run("expired","library.access")).allowed,false);
 assert.equal((await run("tech-b","document.create")).allowed,false);
 assert.equal((await run("tech-a","library.access")).allowed,true);
 assert.equal((await run("tech-a","document.create")).allowed,true);
 assert.equal((await run("tech-a","document.update","document-a")).allowed,true);
 assert.equal((await run("tech-a","document.update","document-expired")).allowed,false);
 assert.equal((await run("founder","library.access")).allowed,true);
 assert.equal((await run("founder","document.update","document-a")).allowed,false);
 assert.equal((await run("expired","document.update","document-expired")).allowed,false);
 assert.equal((await run("expired","case.sync","case-expired")).allowed,false);
 assert.equal((await run("expired","dcc.guidance")).allowed,false);
 assert.equal((await run("invalid","case.read","case-a")).allowed,false);
 assert.equal((await run("tech-b","dcc.guidance",undefined,{actorId:"founder",founderGrant,entitlement:grants,now:0})).allowed,false);
 assert.equal((await run("founder","constructor")).allowed,false);
 const unavailable=createProductAuthorizer({...deps,resolveAccess:async()=>{throw Error("private resolver error");}});
 assert.deepEqual(await unavailable({credential:"tech-a",operation:"dcc.guidance"}),{allowed:false,reason:"authorization_unavailable"});
 assert.equal((await unavailable({credential:"tech-a",operation:"case.export",resourceId:"case-a"})).allowed,true);
 const wrongAccount=createProductAuthorizer({...deps,resolveAccess:async()=>({accountId:"founder",founderGrant,entitlement:grants})});
 assert.equal((await wrongAccount({credential:"tech-a",operation:"dcc.guidance"})).allowed,false);
 const wrongResource=createProductAuthorizer({...deps,resolveOwnedResource:async()=>({id:"case-b",kind:"case",ownerId:"tech-a"})});
 assert.equal((await wrongResource({credential:"tech-a",operation:"case.read",resourceId:"case-a"})).allowed,false);
 assert.throws(()=>createProductAuthorizer({}),/Trusted authorization dependencies/);
 console.log("Operation authorization prototype tests passed.");
}
