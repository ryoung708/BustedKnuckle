import assert from "node:assert/strict";
import {FEATURE_IDS,evaluateEntitlement} from "../backend/entitlement-contract.js";
const now=1000;
const free={plan:"free",status:"active",validUntil:2000,features:["fault_lookup"]};
const check=(feature,entitlement,clock=now)=>evaluateEntitlement({feature,entitlement,now:clock});
assert.equal(new Set(FEATURE_IDS).size,FEATURE_IDS.length);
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
 assert.equal(WORKSPACE_CATALOG.filter(item=>item.kind==="public-shell").length,1);
}
