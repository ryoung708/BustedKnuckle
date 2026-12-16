import assert from "node:assert/strict";
import {createProductAuthorizer} from "../backend/product-authorization.js";
import {createReleasedSpecificationLookup} from "../backend/company-specification-lookup.js";
const id="44444444-0000-4000-8000-000000000001";
const grant={plan:"pro",status:"active",validUntil:2000,features:["oem_specifications"]};
const accounts={
 technician:{entitlement:grant},
 expired:{entitlement:{...grant,validUntil:1000}},
 other:{entitlement:{...grant,features:["dcc_guided"]}},
 founder:{founderGrant:{accountId:"founder",role:"founder",status:"active",validUntil:2000}},
 revoked:{founderGrant:{accountId:"revoked",role:"founder",status:"revoked",validUntil:2000}}
};
let current=1000;
const authorize=createProductAuthorizer({
 authenticate:async credential=>Object.hasOwn(accounts,credential)?{accountId:credential}:null,
 resolveAccess:async accountId=>({accountId,...accounts[accountId]}),
 resolveOwnedResource:async()=>null,clock:()=>current
});
let reads=0;
const fixture={
 publication_id:id,release_label:"Synthetic fixture",release_scope:"Synthetic scope",
 release_conditions:"Synthetic conditions",release_citation:"Synthetic citation",
 minimum_value:"1.00",maximum_value:2,nominal_value:null,unit:"V",
 master_spec_id:"private",owner_id:"private",source_excerpt:"PRIVATE SYNTHETIC EXCERPT",
 source_document_id:"private",distribution_basis:"PRIVATE SYNTHETIC RIGHTS",source_url:"private",
 applicability:{private:"private"},review_notes:"private"
};
let returned=fixture;
const lookup=createReleasedSpecificationLookup({authorize,readReleasedSpecification:async key=>{
 reads++;assert.equal(key,id);return returned;
}});
for(const credential of ["expired","other","revoked","unknown",undefined]){
 assert.deepEqual(await lookup({credential,publicationId:id,accountId:"founder",entitlement:grant}),{allowed:false,reason:"access_denied"});
}
assert.equal(reads,0,"denied requests cannot probe the catalog");
assert.deepEqual(await lookup({credential:"technician",publicationId:"not a uuid"}),{allowed:false,reason:"invalid_publication_id"});
assert.equal(reads,0);
const result=await lookup({credential:"technician",publicationId:id,operation:"document.export"});
assert.deepEqual(result,{allowed:true,specification:{
 publication_id:id,release_label:"Synthetic fixture",release_scope:"Synthetic scope",release_conditions:"Synthetic conditions",
 release_citation:"Synthetic citation",unit:"V",minimum_value:"1.00",maximum_value:2,nominal_value:null
}});
assert.equal((await lookup({credential:"founder",publicationId:id})).allowed,true);
current=2000;
assert.equal((await lookup({credential:"technician",publicationId:id})).allowed,false);
current=1000;
returned=null;
assert.deepEqual(await lookup({credential:"technician",publicationId:id}),{allowed:true,specification:null});
for(const invalid of [
 {...fixture,publication_id:"different"},{...fixture,release_scope:""},
 {...fixture,release_citation:{private:"private"}},{...fixture,minimum_value:"NaN"},
 {...fixture,minimum_value:null,maximum_value:null,nominal_value:null},
 {...fixture,unit:"x".repeat(33)}
]){
 returned=invalid;
 assert.deepEqual(await lookup({credential:"technician",publicationId:id}),{allowed:false,reason:"lookup_unavailable"});
}
const unavailable=createReleasedSpecificationLookup({authorize,readReleasedSpecification:async()=>{throw Error("private error");}});
assert.deepEqual(await unavailable({credential:"technician",publicationId:id}),{allowed:false,reason:"lookup_unavailable"});
assert.throws(()=>createReleasedSpecificationLookup({}),/Trusted lookup dependencies/);
console.log("Protected company specification lookup regression tests passed.");
