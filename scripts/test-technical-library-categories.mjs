import assert from "node:assert/strict";
import {types,typeOf,payloadFor,visibleTags,matchesMetadata} from "../js/technical-library-categories.js";
for(const [id] of types.filter(t=>t[0])){const payload=payloadFor(id,["existing","ik-document-type:repair_procedure"]);assert.equal(typeOf(payload),id);assert.deepEqual(visibleTags(payload.tags),["existing"]);}
assert.equal(typeOf({category:"other",tags:["ik-document-type:repair_procedure","ik-document-type:system_description"]}),"other");
assert.equal(typeOf({category:"other",source_type:"oem_bulletin"}),"technical_bulletin");
assert.equal(typeOf({category:"specification"}),"specification");
assert.equal(typeOf({category:"other",tags:["public-source-link"]}),"technical_bulletin");
assert.equal(matchesMetadata({manufacturer:"Mack",model_year:"2020–2024"},{manufacturer:"mack",model_year:"2020"}),true);
assert.equal(matchesMetadata({manufacturer:"Volvo"},{manufacturer:"Mack"}),false);
assert.throws(()=>payloadFor("invalid"));
console.log("Technical Library category regression checks passed");
