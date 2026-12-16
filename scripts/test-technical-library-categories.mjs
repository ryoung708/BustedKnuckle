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

{
 const {findReviewedSpecs}=await import("../js/oem-spec-categories.js");
 const sample={id:"reviewed",status:"approved",manufacturer:"Mack",vehicle_model:"Anthem",model_year:"2022",engine_family:"MP8",system:"Fuel",measurement_name:"Low-pressure fuel supply pressure",unit:"psi"};
 const rows=[sample,{...sample,id:"candidate",status:"candidate"},{...sample,id:"draft",status:"reviewed"},{...sample,id:"other",manufacturer:"Volvo"}];
 assert.deepEqual(findReviewedSpecs(rows,{category:"diagnostic",vehicle:{manufacturer:"Mack"},query:"fuel pressure"}).map(x=>x.id),["reviewed"]);
 assert.deepEqual(findReviewedSpecs(rows,{vehicle:{engine_family:"MP10"}}),[]);
 assert.deepEqual(findReviewedSpecs(rows,{query:"unknown measurement"}),[]);
}

{
 const {findReviewedSpecs,filterSpecRecords,specComponentScope,specSourcePageHref,recordCategories}=await import("../js/oem-spec-categories.js");
 const a={id:"a",status:"approved",manufacturer:"Mack",system:"Transmission configuration",measurement_name:"Gear count",applicability:{transmission_model:"Fixture123"},source_document_id:"doc",source_page:"4"};
 const b={...a,id:"b",status:"candidate"};
 assert.deepEqual(findReviewedSpecs([a,b],{query:"Fixture123 gear"}).map(x=>x.id),["a"]);
 assert.deepEqual(filterSpecRecords([a,b],{status:"candidate",query:"Fixture123"}).map(x=>x.id),["b"]);
 assert.deepEqual(findReviewedSpecs([a,b],{vehicle:{vehicle_model:"Anthem"},query:"Fixture123"}),[]);
 assert.ok(recordCategories(a).includes("configuration"));
 assert.equal(specComponentScope(a),"Transmission: Fixture123");
 assert.equal(specSourcePageHref(a),"./technical-library.html?document=doc&sourcePage=4");
 assert.equal(specSourcePageHref({...a,source_page:"unknown"}),"./technical-library.html?document=doc");
}

{
 const {scanSpecificationEvidence}=await import("../js/oem-spec-categories.js");
 const doc={source_type:"oem_service_info",extraction_status:"extracted",extraction_page_count:3,extracted_text:"[Page 1]\nFixture item 5 ±0.2 Nm\n[Page 2]\nFixture clearance 0.2 – 0.4 mm; fixture voltage ≤12 V; target 3 psi; unsupported >4 bar.\n[Page 3]\nNo measured value."};
 const items=scanSpecificationEvidence(doc);
 assert.equal(items.length,4);
 assert.deepEqual(items.slice(0,3).map(x=>[x.page,x.lower,x.upper,x.nominal]),[[1,4.8,5.2,5],[2,0.2,0.4,null],[2,null,12,null]]);
 assert.equal(items[3].nominal,3);
 assert.equal(scanSpecificationEvidence(doc,"2").length,3);
 assert.deepEqual(scanSpecificationEvidence({...doc,source_type:"other"}),[]);
 assert.deepEqual(scanSpecificationEvidence({...doc,tags:["public-source-link"]}),[]);
 assert.deepEqual(scanSpecificationEvidence({...doc,extraction_status:"failed"}),[]);
 assert.deepEqual(scanSpecificationEvidence({...doc,extracted_text:"No page marker 5 Nm"}),[]);
 assert.deepEqual(scanSpecificationEvidence({...doc,extracted_text:"[Page 1]\nUnparsed 1,000 Nm; strict >4 V; compound 4 A/s; reversed 7 – 2 mm."}),[]);
 assert.equal(items[0].expression,"5 ±0.2 Nm");
}
