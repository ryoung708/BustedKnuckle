import assert from "node:assert/strict";
import { parseDuckDuckGoResults, parseBingRssResults, dedupeSearchResults } from "../supabase/functions/public-oem-search/search-parser.js";

const ddg = `
<div class="result">
  <a rel="nofollow" href="https://duckduckgo.com/l/?uddg=https%3A%2F%2Foemdtc.com%2Ftsb%2F10153480%2F" class="result__a">Mack CBR K01029637</a>
  <a class="result__snippet">Common rail fuel pressure diagnostic bulletin applies to P016F00</a>
</div>`;
const ddgResults = parseDuckDuckGoResults(ddg, "Mack P016F00");
assert.equal(ddgResults.length, 1);
assert.equal(ddgResults[0].title, "Mack CBR K01029637");
assert.equal(ddgResults[0].url, "https://oemdtc.com/tsb/10153480/");
assert.match(ddgResults[0].snippet, /Common rail/);

const bing = `<?xml version="1.0"?><rss><channel><item>
<title>Mack Common Rail CBR K40914241</title>
<link>https://static.nhtsa.gov/odi/tsbs/2019/MC-10170139-9999.pdf</link>
<description>Fault family includes P016F and related common rail codes.</description>
</item></channel></rss>`;
const bingResults = parseBingRssResults(bing, "Mack P016F");
assert.equal(bingResults.length, 1);
assert.equal(bingResults[0].provider, "Bing RSS");
assert.match(bingResults[0].url, /MC-10170139/);
assert.match(bingResults[0].snippet, /P016F/);

const irrelevant = [
  { title: "Watch 20/20 Friday Nights", url: "https://abcnews.go.com/2020", snippet: "P016F is not a vehicle service bulletin." },
  { title: "2020 in the United States", url: "https://en.wikipedia.org/wiki/2020_in_the_United_States", snippet: "Events and births." },
  { title: "Mack fuel pressure discussion P016F", url: "https://randomblog.example.com/p016f", snippet: "Forum discussion." },
  { title: "Mack bulletin for P0087", url: "https://oemdtc.com/tsb/999999/", snippet: "Different fault code." },
];
const combined = dedupeSearchResults([ddgResults, bingResults, ddgResults, irrelevant], "P016F00");
assert.equal(combined.length, 2);
assert.equal(combined.find(item => item.host === "oemdtc.com").sourceType, "Public bulletin index");
assert.equal(combined.find(item => item.host === "static.nhtsa.gov").sourceType, "NHTSA-hosted");
assert.equal(combined.some(item => /abcnews|wikipedia|randomblog/.test(item.host)), false);
assert.equal(dedupeSearchResults([ddgResults, bingResults], "P205B64").length, 0);
const official = dedupeSearchResults([[{ title: "Mack service information P016F", url: "https://www.macktrucks.com/support/p016f", snippet: "Official Mack support page for P016F00." }]], "P016F00");
assert.equal(official.length, 1);
assert.equal(official[0].sourceType, "Official OEM / supplier source");
console.log("Public OEM search parser tests passed.");

import {publicBulletinUrl,bulletinLead,libraryLeadHref,libraryLeadFromSearch,isBulletinLead,existingBulletinLead,leadNote,searchPublicBulletins} from "../js/shared-bulletin-research.js";
const publicResult={title:"Mack P016F00 reference",url:"https://static.nhtsa.gov/odi/tsbs/example.pdf#page=3",snippet:"Search excerpt not stored"};
const vehicle={make:"Mack",year:"2022",model:"Anthem",vin:"PRIVATE-VIN",customer:"PRIVATE-CUSTOMER"};
const lead=bulletinLead(publicResult,vehicle,"P016F00");
assert.deepEqual(lead,{url:"https://static.nhtsa.gov/odi/tsbs/example.pdf",title:publicResult.title,manufacturer:"Mack",code:"P016F00"});
const href=libraryLeadHref(publicResult,vehicle,"P016F00");
assert.deepEqual(libraryLeadFromSearch(href.split("?")[1]),lead);
assert.doesNotMatch(href,/PRIVATE|Search.excerpt|Anthem|2022/);
assert.doesNotMatch(leadNote(lead),/Search excerpt not stored/);
for(const url of ["javascript:alert(1)","http://nhtsa.gov/x","https://nhtsa.gov.evil.test/x","https://user:pass@nhtsa.gov/x","https://nhtsa.gov:8080/x","https://localhost/x"]){
 assert.equal(publicBulletinUrl(url),"",url);assert.equal(libraryLeadHref({url},vehicle,"P016F00"),"");
}
const saved={category:"technical_bulletin",tags:["public-source-link","P016F00"],source_reference:lead.url};
assert.ok(isBulletinLead(saved));assert.equal(existingBulletinLead([saved],lead),saved);
assert.equal(existingBulletinLead([{...saved,tags:[]}],lead),undefined);
const result=await searchPublicBulletins(vehicle,"P016F00",async(url,options)=>{
 assert.ok(url.endsWith("/public-oem-search"));assert.deepEqual(JSON.parse(options.body),{manufacturer:"Mack",code:"P016F00",year:"2022",model:"Anthem"});
 return {ok:true,json:async()=>({results:[publicResult,{url:"https://evil.test/"}],searchStatus:"complete"})};
});
assert.deepEqual(result.results,[publicResult]);
console.log("Shared bulletin research and private-reference handoff tests passed.");

import {matchReviewedBulletins,loadReviewedBulletins} from "../js/shared-bulletin-research.js";
const reviewedDoc={id:"a",owner_id:"owner",category:"technical_bulletin",source_type:"oem_bulletin",manufacturer:"Mack",model:"Anthem",model_year:"2022",revision:"A",title:"Reviewed source"};
const approved={document_id:"a",owner_id:"owner",review_status:"approved",reviewed_at:"2026-12-15",extracted_data:{reviewStatus:"approved",document:{manufacturer:"Mack",model:"Anthem",revision:"A",bulletinNumber:"Fixture bulletin"},faultCodes:["P016F-00"],procedureSteps:[{text:"Not returned to case"}]}};
const expected=[{id:"a",title:"Reviewed source",number:"Fixture bulletin",revision:"A",publicationDate:"",model:"Anthem",reviewedAt:"2026-12-15"}];
assert.deepEqual(matchReviewedBulletins([approved],[reviewedDoc],"owner",vehicle,"P016F00"),expected);
assert.deepEqual(matchReviewedBulletins([approved,approved],[reviewedDoc],"owner",vehicle,"P016F00"),expected);
for(const row of [{...approved,owner_id:"other"},{...approved,review_status:"candidate"},{...approved,reviewed_at:null},{...approved,extracted_data:{...approved.extracted_data,reviewStatus:"candidate"}},{...approved,extracted_data:{...approved.extracted_data,faultCodes:["P016F"]}}]){
 assert.deepEqual(matchReviewedBulletins([row],[reviewedDoc],"owner",vehicle,"P016F00"),[]);
}
for(const doc of [{...reviewedDoc,owner_id:"other"},{...reviewedDoc,tags:["public-source-link"]},{...reviewedDoc,source_type:"other"},{...reviewedDoc,manufacturer:"Volvo"},{...reviewedDoc,model:"Pioneer"},{...reviewedDoc,model_year:"2025"},{...reviewedDoc,revision:"B"}]){
 assert.deepEqual(matchReviewedBulletins([approved],[doc],"owner",vehicle,"P016F00"),[]);
}
assert.deepEqual(matchReviewedBulletins([approved],[reviewedDoc],"owner",vehicle,"P016F"),[]);
assert.deepEqual(matchReviewedBulletins([approved],[reviewedDoc],"owner",{...vehicle,make:"Volvo"},"P016F00"),[]);
const calls=[];
const mockClient={from(table){const q={select(fields){calls.push([table,"select",fields]);return q;},eq(k,v){calls.push([table,k,v]);return q;},order(){return q;},limit(n){assert.equal(n,200);return Promise.resolve({data:[approved],error:null});},in(k,v){assert.equal(k,"id");assert.deepEqual(v,["a"]);return Promise.resolve({data:[reviewedDoc],error:null});}};return q;}};
assert.deepEqual(await loadReviewedBulletins(mockClient,"owner",vehicle,"P016F00"),expected);
assert.ok(calls.some(c=>c.join("|")==="bulletin_intelligence|owner_id|owner"));
assert.ok(calls.some(c=>c.join("|")==="bulletin_intelligence|review_status|approved"));
assert.ok(calls.some(c=>c.join("|")==="technical_documents|owner_id|owner"));
assert.doesNotMatch(JSON.stringify(expected),/procedureSteps|Not returned to case|PRIVATE/);
console.log("Reviewed private bulletin matching and owner scope tests passed.");

import {bulletinReviewBinding,hasCurrentBulletinBinding} from "../js/shared-bulletin-research.js";
{
 const doc={...reviewedDoc,storage_path:"owner/private-source.pdf",extracted_at:"2026-12-15T12:00:00Z"};
 const binding=bulletinReviewBinding(doc,approved.extracted_data);
 assert.ok(binding);
 const bound={...approved,extracted_data:{...approved.extracted_data,reviewBinding:binding}};
 assert.equal(hasCurrentBulletinBinding(doc,bound.extracted_data),true);
 const refs=matchReviewedBulletins([bound],[doc],"owner",vehicle,"P016F00");
 assert.equal(refs.length,1);assert.equal(refs[0].revisionBound,true);
 assert.doesNotMatch(JSON.stringify(refs),/private-source|storagePath|procedureSteps|reviewBinding/);
 for(const changed of [{...doc,extracted_at:"2026-12-16T12:00:00Z"},{...doc,revision:"B"},{...doc,storage_path:"owner/replaced.pdf"},{...doc,model_year:"2023"},{...doc,manufacturer:"Volvo"},{...doc,owner_id:"other"}]){
  assert.equal(hasCurrentBulletinBinding(changed,bound.extracted_data),false);
  assert.deepEqual(matchReviewedBulletins([bound],[changed],"owner",vehicle,"P016F00"),[]);
 }
 for(const invalid of [{...doc,revision:""},{...doc,source_type:"other"},{...doc,tags:["public-source-link"]},{...doc,extracted_at:null}])assert.equal(bulletinReviewBinding(invalid,approved.extracted_data),null);
 assert.equal(bulletinReviewBinding(doc,{...approved.extracted_data,document:{...approved.extracted_data.document,revision:"B"}}),null);
}

import {diagnosticStepReference,stepReferenceHref,stepReviewRequest,validateDiagnosticStepLinks,reviewedProcedurePages} from "../js/shared-bulletin-research.js";
{
 const doc={...reviewedDoc,storage_path:"owner/private.pdf",extracted_at:"2026-12-15T12:00:00Z"};
 const step={id:"p016f_confirm",title:"Confirm",instruction:"Check exact applicability",choices:["Confirmed"]};
 const context=diagnosticStepReference("dcc",step,1);
 const data={...approved.extracted_data,document:{...approved.extracted_data.document,pageCount:4},procedureSteps:[{sourcePage:2,text:"Private procedure text",sourceExcerpt:"Private excerpt"}]};
 const link={...context,code:"P016F-00",sourcePage:2};
 data.diagnosticStepLinks=[link];data.reviewBinding=bulletinReviewBinding(doc,data);
 const review={...approved,extracted_data:data};
 assert.deepEqual(reviewedProcedurePages(data),[2]);assert.equal(validateDiagnosticStepLinks(data).length,1);
 assert.deepEqual(matchReviewedBulletins([review],[doc],"owner",vehicle,"P016F00",context)[0].sourcePages,[2]);
 for(const other of [diagnosticStepReference("dcc",{...step,instruction:"Changed"},1),diagnosticStepReference("dcc",step,2),diagnosticStepReference("wiringhound",step,1)]){
  assert.equal(matchReviewedBulletins([review],[doc],"owner",vehicle,"P016F00",other)[0].sourcePages,undefined);
 }
 for(const bad of [{...link,sourcePage:3},{...link,code:"P016F"},{...link,testRevision:"invalid"}])assert.equal(validateDiagnosticStepLinks({...data,diagnosticStepLinks:[bad]}),null);
 assert.deepEqual(matchReviewedBulletins([review],[{...doc,revision:"B"}],"owner",vehicle,"P016F00",context),[]);
 const url=stepReferenceHref(doc.id,"P016F00",context,2);
 assert.deepEqual(stepReviewRequest(url.split("?")[1]),{...context,code:"P016F00"});
 assert.doesNotMatch(JSON.stringify(matchReviewedBulletins([review],[doc],"owner",vehicle,"P016F00",context)),/Private procedure|Private excerpt|storagePath/);
}

{
 const {PUBLIC_BULLETIN_REFERENCES}=await import("../js/public-bulletin-catalog.js");
 const {libraryCatalogRows,matchCatalogBulletins,catalogDiagnosticMarkup,catalogReferenceMatches,catalogSourceMatches,catalogFaultCoverage,catalogBulletinSourceUrl}=await import("../js/shared-bulletin-research.js");
 assert.equal(new Set(PUBLIC_BULLETIN_REFERENCES.map(r=>r.number)).size,PUBLIC_BULLETIN_REFERENCES.length);
 for(const ref of PUBLIC_BULLETIN_REFERENCES){assert.ok(publicBulletinUrl(ref.url),ref.number);assert.ok(ref.date&&ref.scope&&ref.summary);assert.ok(["service","software","recall"].includes(ref.documentKind),"Missing publication classification: "+ref.number);if(ref.documentKind!=="service"){assert.equal(ref.codes.length,0);assert.equal(ref.symptom,undefined);}assert.equal(new Set(ref.codes).size,ref.codes.length);}
 const fuel=PUBLIC_BULLETIN_REFERENCES.find(r=>r.number==="CBR-2606-1");
 assert.equal(libraryCatalogRows().length,PUBLIC_BULLETIN_REFERENCES.length);
 assert.deepEqual(libraryCatalogRows().map(r=>r.curated.documentKind==="service"),[...libraryCatalogRows()].sort((a,b)=>Number(b.curated.documentKind==="service")-Number(a.curated.documentKind==="service")).map(r=>r.curated.documentKind==="service"),"Service guidance should precede administrative publications");
 assert.equal(libraryCatalogRows([{source_reference:"https://oemdtc.com/tsb/11040297/"}]).some(r=>r.curated.number===fuel.number),false);
 assert.equal(libraryCatalogRows([{title:"CBR-2606-0 · old copy"}]).some(r=>r.curated.number===fuel.number),true);
 assert.equal(catalogReferenceMatches({source_reference:fuel.url},fuel.number),true);
 assert.equal(catalogSourceMatches({number:"CBR-2606-10"},fuel),false);
 const volvoPrimerUrl="https://oemdtc.com/tsb/11040297/";
 assert.equal(catalogBulletinSourceUrl(fuel,{make:"Volvo Trucks"}),volvoPrimerUrl);
 assert.equal(catalogBulletinSourceUrl(fuel,{make:"Mack"}),fuel.url);
 assert.equal(catalogSourceMatches({source_reference:volvoPrimerUrl},fuel),true);
 const volvoFuel={make:"Volvo",model:"VNL",year:"2019"};
 assert.match(catalogDiagnosticMarkup(volvoFuel,"P016F00"),/href="https:\/\/oemdtc\.com\/tsb\/11040297\//);
 assert.doesNotMatch(catalogDiagnosticMarkup(volvoFuel,"P016F00"),/11040311/);
 assert.equal(catalogDiagnosticMarkup(volvoFuel,"P016F00",[],{stepReferences:[{id:fuel.number,url:volvoPrimerUrl}]}),"");
 assert.equal(libraryCatalogRows().filter(r=>r.curated.number===fuel.number).length,1,"both filings share one canonical library reference");
 const v={make:"Mack",model:"Anthem",year:"2026"};
 const m=(vehicle,code,opts)=>matchCatalogBulletins(vehicle,code,opts).map(r=>r.number);
 assert.deepEqual(m(v,"U1006-87"),["CBR-2568-7"]);
 // Manufacturer-specific copies of the same revision share one library identity.
 for(const [number,code,mackId,volvoId] of [
  ["CBR-2568-7","U100687","11040310","11040296"],
  ["CBR-2596-1","U010000","11036585","11036575"]
 ]){
  const ref=PUBLIC_BULLETIN_REFERENCES.find(r=>r.number===number);
  const volvo={...v,make:"Volvo Trucks",model:"VN (4)"};
  const mackUrl="https://oemdtc.com/tsb/"+mackId+"/",volvoUrl="https://oemdtc.com/tsb/"+volvoId+"/";
  assert.equal(catalogBulletinSourceUrl(ref,v),mackUrl);
  assert.equal(catalogBulletinSourceUrl(ref,volvo),volvoUrl);
  assert.ok(catalogDiagnosticMarkup(volvo,code).includes(volvoUrl));
  assert.ok(!catalogDiagnosticMarkup(volvo,code).includes(mackUrl));
  assert.deepEqual(m(volvo,code),[number]);
  assert.equal(libraryCatalogRows().filter(r=>r.curated.number===number).length,1);
  assert.ok(catalogSourceMatches({source_reference:volvoUrl},ref));
  assert.ok(catalogSourceMatches({source_reference:"https://static.nhtsa.gov/odi/tsbs/2026/MC-"+volvoId+"-0001.pdf"},ref));
  assert.equal(libraryCatalogRows([{source_reference:volvoUrl}]).filter(r=>r.curated.number===number).length,0);
  assert.deepEqual(m(volvo,code,{stepReferences:[{url:volvoUrl}]}),[]);
 }
 // Different manufacturer publications are distinct library records, not aliases.
 const mackDef={make:"Mack",model:"LR",year:"2019",emissions:"US17+OBD2018"};
 const volvoDef={...mackDef,make:"Volvo",model:"VNL"};
 for(const code of ["P202D00","P208E00","P103B00"]){
  assert.deepEqual(m(mackDef,code),["CBR-2303"]);
  assert.deepEqual(m(volvoDef,code),["CBR-2298"]);
  assert.deepEqual(m({...mackDef,year:2013},code),[]);
  assert.deepEqual(m({...mackDef,emissions:"US10+OBD12"},code),[]);
  assert.deepEqual(m({...volvoDef,emissions:"US07"},code),[]);
  assert.deepEqual(m({...volvoDef,emissions:""},code),["CBR-2298"],"missing emissions keeps a source candidate only");
  assert.deepEqual(m({...volvoDef,model:"LR"},code),[]);
  assert.deepEqual(m(mackDef,code.slice(0,5)+"01"),[]);
 }
 const defMack=PUBLIC_BULLETIN_REFERENCES.find(r=>r.number==="CBR-2303"),defVolvo=PUBLIC_BULLETIN_REFERENCES.find(r=>r.number==="CBR-2298");
 assert.equal(catalogSourceMatches({source_reference:defVolvo.url},defMack),false);
 assert.equal(libraryCatalogRows([{source_reference:defMack.url}]).some(r=>r.curated.number===defVolvo.number),true);
 assert.deepEqual(m(mackDef,"P202D00",{stepReferences:[{id:defMack.number,url:defMack.url}]}),[]);
 assert.deepEqual(m(mackDef,"P20E8-92"),["GDC21-010"]);
 assert.deepEqual(m({...mackDef,year:2026,emissions:"US21"},"P20E892"),["GDC21-010"],"emissions scope, not inferred model year");
 for(const emissions of ["","US12","US24","US17 estimated","USXX"])assert.deepEqual(m({...mackDef,emissions},"P20E892"),[],emissions);
 assert.deepEqual(m(volvoDef,"P20E892"),["RD21-038"]);
 const volvoPressure=PUBLIC_BULLETIN_REFERENCES.find(r=>r.number==="RD21-038"),mackPressure=PUBLIC_BULLETIN_REFERENCES.find(r=>r.number==="GDC21-010");
 assert.equal(catalogSourceMatches({source_reference:volvoPressure.url},mackPressure),false);
 assert.ok(libraryCatalogRows([{source_reference:mackPressure.url}]).some(r=>r.curated.number==="RD21-038"));
 assert.deepEqual(m(volvoDef,"P20E8-92",{stepReferences:[{id:"RD21-038",url:volvoPressure.url}]}),[]);
 assert.deepEqual(m(volvoDef,"P20E800"),[]);
 for(const emissions of ["","US12","US24","US17 estimated","USXX"])assert.deepEqual(m({...volvoDef,emissions},"P20E892"),[],emissions);
 assert.deepEqual(m(mackDef,"P20E800"),[]);
 assert.deepEqual(m(mackDef,"P20E892",{stepReferences:[{id:"GDC21-010",url:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10199704-0001.pdf"}]}),[]);
 assert.deepEqual(m(v,"U100600"),[]);
 assert.deepEqual(m({...v,year:2023},"U100687"),[]);
 assert.deepEqual(m({...v,model:"Granite"},"U100687"),[]);
 assert.deepEqual(m({...v,make:"Peterbilt"},"U100687"),[]);
 assert.deepEqual(m({...v,model:""},"U100687"),[]);
 assert.deepEqual(m({...v,year:""},"U100687"),[]);
 // Former blanket DCC suppression hid the reference on unrelated steps
 // and in routes without a curated source. Only the actual displayed filing
 // suppresses the duplicate. Never suppress a different revision or code.
 const primerStep={id:"CBR-2606-1",url:fuel.url};
 for(const code of ["P016F00","P008A00","P00BA00"]){
  assert.deepEqual(m(v,code,{currentTest:true}),["CBR-2606-1"],"current test without a linked reference still offers the fault-level lead");
  assert.deepEqual(m(v,code,{stepReferences:[primerStep]}),[]);
  assert.deepEqual(m(v,code,{stepReferences:[{id:"Linked OEM reference",url:"https://static.oemdtc.com/NHTSA-PDFs/MC-11040311-0001.pdf"}]}),[],"alternate link to the same known filing is deduplicated");
  assert.deepEqual(m(v,code,{stepReferences:[{id:"CBR-2606-0",url:"https://oemdtc.com/tsb/11000000/"}]}),["CBR-2606-1"]);
  assert.deepEqual(m({...v,make:"Volvo",model:"VNL"},code),["CBR-2606-1"]);
 }
 // Multi-code research counts distinct filings across the scan without
 // changing the fault order, widening exact suffixes, or duplicating aliases.
 const scan=["U010087","U010000","P016F-00","P016F00","P016F01","P008A00","U100687","SPN 639 FMI 2","U010087",null,""];
 const coverage=catalogFaultCoverage(v,scan);
 assert.deepEqual(coverage,{choices:[
  {code:"U010087",referenceCount:0},{code:"U010000",referenceCount:1},
  {code:"P016F-00",referenceCount:1},{code:"P016F01",referenceCount:0},
  {code:"P008A00",referenceCount:1},{code:"U100687",referenceCount:1},
  {code:"SPN 639 FMI 2",referenceCount:0}
 ],referenceCount:3,matchedCodeCount:4},"a shared filing counts once across two codes; suffix and other formats preserved");
 assert.deepEqual(catalogFaultCoverage({...v,model:""},scan).choices.map(c=>c.referenceCount),Array(7).fill(0));
 assert.deepEqual(catalogFaultCoverage(v,[]),{choices:[],referenceCount:0,matchedCodeCount:0});
 assert.equal(catalogFaultCoverage({...v,make:"Volvo",model:"VNL"},["U010087","U010000"]).referenceCount,1);
 assert.deepEqual(m(v,"P016F01"),[]);
 assert.deepEqual(m(v,"P016F00",{stepReferences:[{id:"CBR-2606-1",url:"https://untrusted.invalid/source"}]}),["CBR-2606-1"]);
 const uqls=PUBLIC_BULLETIN_REFERENCES.find(r=>r.number==="CBR-2107-22");
 const uqlsVehicle={...v,year:"2023"};
 assert.deepEqual(m(uqlsVehicle,"U02A200",{currentTest:true}),["CBR-2107-22"]);
 assert.deepEqual(m(uqlsVehicle,"U02A200",{stepReferences:[{id:"CBR 2107-22",url:uqls.url+"#page=2"}]}),[]);
 assert.match(catalogDiagnosticMarkup(v,"P016F00"),/fault-level reading aids, not linked test instructions/);
 assert.equal(catalogDiagnosticMarkup(v,"P016F00",[],{stepReferences:[primerStep]}),"");
 assert.deepEqual(m(v,"P016F00"),["CBR-2606-1"]);
 assert.deepEqual(m({...v,model:"Granite"},"C10129B"),[]);
 assert.deepEqual(m({...v,make:"Volvo",model:"VNL (4)"},"C10129B"),["CBR-2408-23"]);
 assert.deepEqual(m({...v,model:"Anthem (4)",year:2024},"U02A200"),[]);
 assert.deepEqual(m({...v,model:"Anthem",year:2023},"U02A200"),["CBR-2107-22"]);
 assert.match(catalogDiagnosticMarkup(v,"U100687"),/Source-referenced only/);
 assert.match(catalogDiagnosticMarkup(v,"U100687"),/Confirm current VIN/);
 assert.equal(catalogDiagnosticMarkup(v,"U100687",[{number:"CBR-2568-7"}]),"");
 assert.match(catalogDiagnosticMarkup(v,"U100687",[{number:"CBR-2568-6"}]),/CBR-2568-7/);
 console.log("Curated public bulletin catalog regression tests passed.");
}


// Public evidence must remain visible during private lookup, sign-out,
// service failure, and account transitions. The opt-in company path exercises
// only synthetic records and a mock RPC; shipped callers never enable it.
import {mountReviewedBulletins,matchCompanyLibraryReferences,loadCompanyLibraryReferences,companyDiagnosticMarkup,filterCatalogSearchResults} from "../js/shared-bulletin-research.js";
{
 const v={make:"Mack Trucks",model:"Anthem",year:"2026",vin:"PRIVATE-VIN",customer:"PRIVATE-CUSTOMER"};
 const company={
  publication_id:"66000000-0000-4000-8000-000000000001",manufacturer:"Mack",fault_codes:["U100687"],
  release_label:"Fixture <svg onload=alert(1)>",release_revision:"fixture-r1",publication_date:"2026-11-03",
  release_scope:"Fixture scope; confirm vehicle",release_summary:"Original synthetic summary",release_citation:"Synthetic reference",
  source_url:"https://www.nhtsa.gov/synthetic-fixture"
 };
 assert.deepEqual(matchCompanyLibraryReferences([company],v,"U1006-87"),[company]);
 for(const change of [{manufacturer:"Volvo"},{fault_codes:["U1006"]},{fault_codes:["U1006-87"]},{fault_codes:["U100687",null]},{publication_id:"bad"},{publication_id:{toString:null}},{publication_date:"2026-02-30"},{release_scope:""},{source_url:"https://evil.test/x"},{source_url:"https://nhtsa.gov/x?private=secret"},{source_url:"https://nhtsa.gov.evil.test/x"},{source_url:"https://user:pass@nhtsa.gov/x"},{original_text:"PRIVATE ORIGINAL"}]){
  assert.deepEqual(matchCompanyLibraryReferences([{...company,...change}],v,"U100687"),[],JSON.stringify(change));
 }
 assert.deepEqual(matchCompanyLibraryReferences([company],v,"U1006"),[]);
 assert.deepEqual(matchCompanyLibraryReferences([company],{...v,make:"Volvo"},"U100687"),[]);
 assert.equal(matchCompanyLibraryReferences([company,{...company,publication_id:"66000000-0000-4000-8000-000000000002"}],v,"U100687").length,1,"identical safe releases deduplicated");
 assert.equal(matchCompanyLibraryReferences([company,{...company,publication_id:"66000000-0000-4000-8000-000000000002",release_revision:"fixture-r2"}],v,"U100687").length,2,"distinct revisions retained");
 const html=companyDiagnosticMarkup([company],v,"U100687");
 assert.match(html,/Company-reviewed references/);
 assert.match(html,/Fault-level reading aid/);
 assert.match(html,/Confirm VIN\/build/);
 assert.match(html,/&lt;svg/);
 assert.doesNotMatch(html,/<svg|PRIVATE|66000000|document=|sourcePage=/);
 const rpcCalls=[];
 const rpc={rpc:async(name,args)=>{rpcCalls.push([name,args]);return {data:[company],error:null};}};
 assert.deepEqual(await loadCompanyLibraryReferences(rpc,v,"U1006-87"),[company]);
 assert.deepEqual(rpcCalls,[["company_library_references",{p_manufacturer:"Mack",p_fault_code:"U100687"}]]);
 assert.deepEqual(await loadCompanyLibraryReferences(rpc,v,"invalid"),[]);
 assert.equal(rpcCalls.length,1,"invalid codes never query");
 await assert.rejects(loadCompanyLibraryReferences({rpc:async()=>({error:{message:"PRIVATE raw error"}})},v,"U100687"),/Company reference retrieval unavailable/);

 const indexed=[{url:"https://oemdtc.com/tsb/11040310/",title:"Current public filing"},{url:"https://static.nhtsa.gov/odi/tsbs/fixture-old.pdf",title:"CBR-2568-6 old revision"},{url:"https://evil.test/invalid",title:"Invalid"}];
 assert.deepEqual(filterCatalogSearchResults(indexed,v,"U100687"),[indexed[1]],"same already-shown public filing removed, earlier revision retained");
 assert.deepEqual(filterCatalogSearchResults(indexed,{...v,year:"2023"},"U100687"),indexed.slice(0,2),"do not hide results when curated applicability match is absent");
 const {catalogDiagnosticMarkup}=await import("../js/shared-bulletin-research.js");
 const same={...company,fault_codes:["C106718"],release_citation:"CBR-2585-3",publication_date:"2026-07-07",source_url:"https://static.nhtsa.gov/odi/tsbs/2026/MC-11035504-0001.pdf"};
 assert.equal(matchCompanyLibraryReferences([same],v,"C106718").length,1);
 assert.equal(catalogDiagnosticMarkup(v,"C106718",[],{company:[same]}),"","same filing/date rendered once");
 assert.match(catalogDiagnosticMarkup(v,"C106718",[],{company:[{...same,publication_date:"2026-10-01"}]}),/CBR-2585-3/,"different publication dates not collapsed");

 const panel=()=>({isConnected:true,innerHTML:""});
 const mock=(owner=null,{privateError=false}={})=>{
  let who=owner,listener;const calls=[];
  return {
   calls,setOwner(id,event="SIGNED_IN"){who=id;listener?.(event,id?{user:{id}}:null);},
   auth:{getSession:async()=>({data:{session:who?{user:{id:who}}:null},error:null}),onAuthStateChange(cb){listener=cb;}},
   from(table){calls.push(table);const q={select(){return q;},eq(){return q;},order(){return q;},limit(){return Promise.resolve(privateError?{error:{message:"PRIVATE backend error"}}:{data:[],error:null});}};return q;},
   rpc:async()=>{calls.push("rpc");return {data:[company],error:null};}
  };
 };
 // No client import or network dependency is required for public cards.
 const guest=mock(),p=panel();
 const opening=mountReviewedBulletins(p,v,"U100687",{clientLoader:async()=>guest});
 assert.match(p.innerHTML,/CBR-2568-7/,"public reference available before auth lookup");
 await opening;
 assert.match(p.innerHTML,/Sign in/);
 assert.match(p.innerHTML,/CBR-2568-7/);
 assert.deepEqual(guest.calls,[],"signed-out never queries personal or company RPC");

 // The actual displayed step remains authoritative for deduplication through
 // auth transitions; switching steps restores the candidate, not old content.
 const fuelVehicle={make:"Mack",model:"Anthem",year:"2022"};
 const fuelGuest=mock(),fuelPanel=panel();
 const primerStep={id:"CBR-2606-1",url:"https://oemdtc.com/tsb/11040311/"};
 await mountReviewedBulletins(fuelPanel,fuelVehicle,"P016F00",{currentTest:true,stepReferences:[primerStep],clientLoader:async()=>fuelGuest});
 assert.doesNotMatch(fuelPanel.innerHTML,/CBR-2606-1/);
 fuelGuest.setOwner(null,"SIGNED_OUT");
 assert.doesNotMatch(fuelPanel.innerHTML,/CBR-2606-1/);
 await mountReviewedBulletins(fuelPanel,fuelVehicle,"P016F00",{currentTest:true,clientLoader:async()=>fuelGuest});
 assert.match(fuelPanel.innerHTML,/CBR-2606-1/);
 assert.match(fuelPanel.innerHTML,/fault-level reading aids, not linked test instructions/);
 assert.deepEqual(fuelGuest.calls,[]);
 const offline=panel();
 await mountReviewedBulletins(offline,v,"U100687",{clientLoader:async()=>{throw Error("offline");}});
 assert.match(offline.innerHTML,/retrieval unavailable/);
 assert.match(offline.innerHTML,/CBR-2568-7/);

 const failing=mock("owner",{privateError:true}),f=panel();
 await mountReviewedBulletins(f,v,"U100687",{clientLoader:async()=>failing});
 assert.match(f.innerHTML,/retrieval unavailable/);
 assert.match(f.innerHTML,/CBR-2568-7/);
 assert.ok(!failing.calls.includes("rpc"),"default live path never calls unpublished company RPC");

 const staged=mock("owner",{privateError:true}),g=panel();
 await mountReviewedBulletins(g,v,"U100687",{clientLoader:async()=>staged,companyLoader:loadCompanyLibraryReferences});
 assert.match(g.innerHTML,/Company-reviewed references/);
 assert.match(g.innerHTML,/CBR-2568-7/);
 assert.match(g.innerHTML,/Private bulletin retrieval unavailable/);
 staged.setOwner(null,"SIGNED_OUT");
 assert.doesNotMatch(g.innerHTML,/Company-reviewed|Original synthetic summary/,"sign-out immediately removes released content");
 assert.match(g.innerHTML,/CBR-2568-7/,"public references survive sign-out");

 const live=mock("new-owner"),normal=panel();
 await mountReviewedBulletins(normal,v,"U100687",{clientLoader:async()=>live,companyLoader:async()=>{throw Error("offline");}});
 assert.match(normal.innerHTML,/Reviewed private references/);
 assert.match(normal.innerHTML,/Company references temporarily unavailable/);
 assert.match(normal.innerHTML,/CBR-2568-7/);

 // Late success must not repopulate a signed-out or superseded workspace.
 let resolveCompany,started;
 const begun=new Promise(r=>{started=r;});
 const late=mock("owner"),h=panel();
 const inflight=mountReviewedBulletins(h,v,"U100687",{clientLoader:async()=>late,companyLoader:()=>new Promise(r=>{resolveCompany=r;started();})});
 await begun;late.setOwner(null,"SIGNED_OUT");resolveCompany([company]);await inflight;
 assert.doesNotMatch(h.innerHTML,/Company-reviewed|Original synthetic summary/);
 assert.match(h.innerHTML,/CBR-2568-7/);
 let finishOld,oldStarted;
 const oldBegun=new Promise(r=>{oldStarted=r;});
 const old=mock("owner"),oldPanel=panel();
 const oldRequest=mountReviewedBulletins(oldPanel,v,"U100687",{clientLoader:async()=>old,companyLoader:()=>new Promise(r=>{finishOld=r;oldStarted();})});
 await oldBegun;
 const newPanel=panel();
 await mountReviewedBulletins(newPanel,{...v,year:"2022"},"U100687",{clientLoader:async()=>mock()});
 finishOld([company]);await oldRequest;
 assert.doesNotMatch(oldPanel.innerHTML,/Company-reviewed|Original synthetic summary/);
 assert.match(oldPanel.innerHTML,/CBR-2568-7/);
 assert.doesNotMatch(newPanel.innerHTML,/CBR-2568-7/);
 console.log("Public bulletin availability, staged company projection, exact matching and stale account regressions passed.");
}


// Symptom-only references use the same catalog, vehicle checks and source
// identity as fault research. No invented code or assumed observation.
{
 const {PUBLIC_BULLETIN_REFERENCES}=await import("../js/public-bulletin-catalog.js");
 const {catalogSymptomCandidates,matchCatalogBulletins,catalogBulletinSourceUrl,catalogSourceMatches,libraryCatalogRows,mountBulletinSearch}=await import("../js/shared-bulletin-research.js");
 const v={make:"Volvo Trucks",model:"VNL (4)",year:"2026"};
 const m={make:"Mack",model:"Pioneer PR (4)",year:"2026"};
 const start={workspace:"dcc",workflowId:"crank_no_start",stepId:"codes"};
 const hard={workspace:"dcc",workflowId:"hard_start",stepId:"hard_start_scope"};
 const scan={workspace:"dcc",workflowId:"hard_start",stepId:"hard_start_scan"};
 const whStart={workspace:"wiringhound",workflowId:"starting_system",stepId:"start_symptom"};
 const whNetwork={workspace:"wiringhound",workflowId:"j1939_network",stepId:"baseline"};
 const numbers=(vehicle,ctx)=>catalogSymptomCandidates(vehicle,ctx).map(r=>r.number);
 for(const vehicle of [v,m]){
  assert.deepEqual(numbers(vehicle,start),["CBR-2603-2","CBR-2472-2"]);
  assert.deepEqual(numbers(vehicle,hard),["CBR-2603-2"]);
  assert.deepEqual(numbers(vehicle,scan),["CBR-2472-2"]);
  assert.deepEqual(numbers(vehicle,whStart),["CBR-2603-2"]);
  assert.deepEqual(numbers(vehicle,whNetwork),["CBR-2472-2"]);
  assert.deepEqual(numbers(vehicle,{...start,stepId:"fuel"}),[]);
  assert.deepEqual(numbers({...vehicle,year:"2024"},start),[]);
  assert.deepEqual(numbers({...vehicle,model:""},start),[]);
  assert.deepEqual(numbers({...vehicle,make:"Kenworth"},start),[]);
  assert.deepEqual(numbers(vehicle,null),[]);
  assert.ok(!matchCatalogBulletins(vehicle,"U010000").some(r=>r.number==="CBR-2472-2"||r.number==="CBR-2603-2"));
  assert.deepEqual(matchCatalogBulletins(vehicle,""),[]);
 }
 assert.deepEqual(numbers({...m,model:"Anthem"},start),["CBR-2603-2"],"Mack AN is not in the tool-popup publication");
 assert.deepEqual(numbers({...v,model:"VHD"},start),[]);
 for(const [number,mackId,volvoId] of [["CBR-2603-2","11038995","11038981"],["CBR-2472-2","11018821","11018846"]]){
  const ref=PUBLIC_BULLETIN_REFERENCES.find(r=>r.number===number);
  assert.deepEqual(ref.codes,[]);
  assert.match(catalogBulletinSourceUrl(ref,m),new RegExp(mackId));
  assert.match(catalogBulletinSourceUrl(ref,v),new RegExp(volvoId));
  assert.ok(catalogSourceMatches({source_reference:"https://oemdtc.com/tsb/"+mackId+"/"},ref));
  assert.equal(libraryCatalogRows().filter(r=>r.curated.number===number).length,1);
  assert.equal(libraryCatalogRows([{source_reference:catalogBulletinSourceUrl(ref,m)}]).some(r=>r.curated.number===number),false);
 }
 // No-code panel works without a search button, a network request or a DOM
 // dependency. The chosen reference appears only on an explicit selection.
 const selector={value:"",addEventListener(event,fn){assert.equal(event,"change");this.change=fn;}};
 const result={innerHTML:""};
 const panel={innerHTML:"",querySelector(q){return q==="[data-bulletin-symptom]"?selector:q==="[data-symptom-bulletin-results]"?result:null;}};
 mountBulletinSearch(panel,v,[],null,start);
 assert.match(panel.innerHTML,/2 symptom leads/);
 assert.match(panel.innerHTML,/Select condition/);
 assert.equal(result.innerHTML,"");
 selector.value="CBR-2603-2";selector.change();
 assert.match(result.innerHTML,/CBR-2603-2/);assert.match(result.innerHTML,/11038981/);
 assert.doesNotMatch(result.innerHTML,/CBR-2472-2/);
 assert.match(result.innerHTML,/does not change test results or authorize repair/);
 selector.value="CBR-2472-2";selector.change();
 assert.match(result.innerHTML,/11018846/);assert.doesNotMatch(result.innerHTML,/CBR-2603-2/);
 selector.value="";selector.change();assert.equal(result.innerHTML,"");
 console.log("Symptom-only bulletin applicability, brand aliases and explicit no-code research regressions passed.");
}

// The same catalog owns these two previously library-only symptom leads.
{
 const {PUBLIC_BULLETIN_REFERENCES}=await import("../js/public-bulletin-catalog.js");
 const {catalogSymptomCandidates,matchCatalogBulletins,catalogBulletinSourceUrl,catalogSourceMatches,libraryCatalogRows,mountBulletinSearch}=await import("../js/shared-bulletin-research.js");
 const v={make:"Volvo",model:"VNL (4)",year:"2025"},m={make:"Mack",model:"Anthem AN (4)",year:"2025"};
 const contexts=[{workspace:"dcc",workflowId:"intermittent",stepId:"pattern"},{workspace:"wiringhound",workflowId:"intermittent",stepId:"pattern"},{workspace:"wiringhound",workflowId:"general_electrical",stepId:"complaint"}];
 const pdi={workspace:"dcc",workflowId:"aftertreatment_fault",stepId:"complaint"};
 const numbers=(vehicle,ctx)=>catalogSymptomCandidates(vehicle,ctx).map(r=>r.number);
 for(const vehicle of [v,m])for(const ctx of contexts){
  assert.deepEqual(numbers(vehicle,ctx),["CBR-2590-3"]);
  assert.deepEqual(numbers({...vehicle,year:"2023"},ctx),[]);
  assert.deepEqual(numbers({...vehicle,model:""},ctx),[]);
  assert.deepEqual(numbers(vehicle,{...ctx,stepId:"verify"}),[]);
 }
 for(const vehicle of [{...v,model:"VHD"},{...m,model:"Granite"}]){
  assert.deepEqual(numbers(vehicle,pdi),["CBR-2411-1"]);
  assert.deepEqual(numbers(vehicle,{...pdi,stepId:"inspection"}),["CBR-2411-1"]);
  assert.deepEqual(numbers(vehicle,{...pdi,stepId:"data"}),[]);
  assert.deepEqual(numbers({...vehicle,year:"2023"},pdi),[]);
  assert.deepEqual(numbers({...vehicle,model:"unknown"},pdi),[]);
  assert.deepEqual(numbers({...vehicle,make:"Kenworth"},pdi),[]);
  assert.ok(!matchCatalogBulletins(vehicle,"P20EE00").some(r=>r.number==="CBR-2411-1"));
 }
 assert.deepEqual(numbers({...m,model:"Pioneer PR (4)"},pdi),[],"Do not broaden the article chassis list from the filing index");
 assert.deepEqual(numbers(v,pdi),[],"Confirm generation before widening the candidate");
 assert.deepEqual(numbers({...m,model:"Granite"},contexts[0]),[]);
 const clusterRevision=PUBLIC_BULLETIN_REFERENCES.find(r=>r.number==="CBR-2590-3");
 assert.ok(!PUBLIC_BULLETIN_REFERENCES.some(r=>r.number==="CBR-2590-2"));
 for(const id of ["11034121","11034132","11037666"]){
  assert.ok(clusterRevision.recordIds.includes(id));
  assert.ok(catalogSourceMatches({source_reference:`https://oemdtc.com/tsb/${id}/`},clusterRevision));
  assert.equal(libraryCatalogRows([{source_reference:`https://oemdtc.com/tsb/${id}/`}]).filter(r=>r.curated.number==="CBR-2590-3").length,0);
 }
 for(const [number,mackId,volvoId] of [["CBR-2590-3","11037666","11037666"],["CBR-2411-1","11009707","11009746"]]){
  const ref=PUBLIC_BULLETIN_REFERENCES.find(r=>r.number===number);
  assert.deepEqual(ref.codes,[]);
  for(const [vehicle,id] of [[m,mackId],[v,volvoId]]){
   assert.match(catalogBulletinSourceUrl(ref,vehicle),new RegExp(id));
   assert.ok(catalogSourceMatches({source_reference:catalogBulletinSourceUrl(ref,vehicle)},ref));
   assert.equal(libraryCatalogRows([{source_reference:catalogBulletinSourceUrl(ref,vehicle)}]).filter(r=>r.curated.number===number).length,0);
  }
  assert.equal(libraryCatalogRows().filter(r=>r.curated.number===number).length,1);
 }
 for(const [vehicle,ctx,number,expectedId] of [[m,contexts[1],"CBR-2590-3","11037666"],[{...v,model:"VHD"},pdi,"CBR-2411-1","11009746"]]){
  const select={value:"",addEventListener(event,fn){assert.equal(event,"change");this.change=fn;}},result={innerHTML:""};
  const panel={innerHTML:"",querySelector(q){return q==="[data-bulletin-symptom]"?select:q==="[data-symptom-bulletin-results]"?result:null;}};
  mountBulletinSearch(panel,vehicle,[],null,ctx);
  assert.match(panel.innerHTML,/1 symptom lead/);assert.equal(result.innerHTML,"");
  assert.doesNotMatch(panel.innerHTML,/data-bulletin-code/);
  select.value=number;select.change();assert.match(result.innerHTML,new RegExp(expectedId));assert.match(result.innerHTML,/does not change test results or authorize repair/);
  select.value="";select.change();assert.equal(result.innerHTML,"");
 }
 console.log("SCR PDI residue and cluster blackout research scope, explicit selection, source variants and deduplication passed.");
}


// A growing daily catalog must keep filing identities stable, while offering
// all brand-specific originals in the dedicated source view.
{
 const {PUBLIC_BULLETIN_REFERENCES}=await import("../js/public-bulletin-catalog.js");
 const {libraryCatalogRows,libraryCollectionRows,catalogLibrarySources,catalogLibraryHref,catalogSourceMatches,catalogBulletinSourceUrl,matchCatalogBulletins}=await import("../js/shared-bulletin-research.js");
 const refs=PUBLIC_BULLETIN_REFERENCES;
 const ids=refs.flatMap(ref=>ref.recordIds);
 assert.equal(new Set(ids).size,ids.length,"public filing aliases must not be duplicated across canonical records");
 for(const ref of refs){
  const sources=catalogLibrarySources(ref);
  assert.deepEqual(sources.flatMap(source=>source.makes).sort(),[...ref.makes].sort(),ref.number);
  assert.equal(new Set(sources.map(source=>publicBulletinUrl(source.url))).size,sources.length,ref.number);
  assert.ok(sources.every(source=>publicBulletinUrl(source.url)),ref.number);
 }
 const wheel=refs.find(ref=>ref.number==="CBR-2585-3");
 const volvoUrl="https://static.nhtsa.gov/odi/tsbs/2026/MC-11035481-0001.pdf";
 assert.equal(catalogBulletinSourceUrl(wheel,{make:"Volvo Trucks"}),volvoUrl);
 assert.deepEqual(catalogLibrarySources(wheel),[{url:wheel.url,makes:["Mack"]},{url:volvoUrl,makes:["Volvo"]}]);
 assert.ok(catalogSourceMatches({source_reference:volvoUrl},wheel));
 const v={make:"Volvo",model:"VNL (4)",year:"2026"};
 assert.deepEqual(matchCatalogBulletins(v,"C106718").map(ref=>ref.number),[wheel.number]);
 assert.deepEqual(matchCatalogBulletins(v,"C106718",{stepReferences:[{url:volvoUrl}]}),[]);
 const saved={id:"private",title:"Private original",source_reference:volvoUrl};
 assert.equal(libraryCollectionRows([saved],"all").filter(row=>row.curated?.number===wheel.number).length,0,"all-source view suppresses duplicate");
 assert.deepEqual(libraryCollectionRows([saved],"private"),[saved]);
 const publicRows=libraryCollectionRows([saved],"public");
 assert.equal(publicRows.length,refs.length);
 assert.ok(publicRows.every(row=>row.curated&&row.id.startsWith("public-reference:")));
 assert.equal(publicRows.filter(row=>row.curated.number===wheel.number).length,1,"public view retains canonical source even with private copy");
 for(const isService of [true,false]){const dates=publicRows.filter(row=>(row.curated.documentKind==="service")===isService).map(row=>row.curated.date);assert.deepEqual(dates,[...dates].sort().reverse(),"Latest publications first within each priority group");}
 assert.equal(new URL(catalogLibraryHref(wheel),"https://example.test/").searchParams.get("source"),"public");
 assert.equal(new URL(catalogLibraryHref(wheel),"https://example.test/").searchParams.get("reference"),wheel.number);
 const shared=refs.find(ref=>ref.number==="CBR-2592-1");
 assert.deepEqual(catalogLibrarySources(shared),[{url:shared.url,makes:shared.makes}],"one shared original produces one source action");
 assert.equal(libraryCatalogRows().length,refs.length);
}
{
 const v={make:"Mack",model:"LR",year:"2019",vin:"PRIVATE-VIN"};
 const panel=()=>({isConnected:true,innerHTML:""});
 const guest={auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}}};
 const show=async(vehicle,code)=>{
  const p=panel();await mountReviewedBulletins(p,vehicle,code,{clientLoader:async()=>guest});return p.innerHTML;
 };
 assert.match(await show({...v,emissions:"US17+OBD2018"},"P20E892"),/GDC21-010/);
 assert.match(await show({...v,emissionsFamily:"US21"},"P20E892"),/GDC21-010/);
 for(const emissions of ["","US12","US24","US17 estimated"])assert.doesNotMatch(await show({...v,emissions},"P20E892"),/GDC21-010/);
 assert.doesNotMatch(await show({...v,emissions:"US07"},"P202D00"),/CBR-2303/);
 assert.match(await show({...v,emissions:"US17"},"P202D00"),/CBR-2303/);
 assert.doesNotMatch(await show({...v,emissions:"US17"},"P20E892"),/PRIVATE-VIN/);
 console.log("Public catalog collection, filing identity and diagnostic emissions rendering regressions passed.");
}
