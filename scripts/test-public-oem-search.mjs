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
 const {libraryCatalogRows,matchCatalogBulletins,catalogDiagnosticMarkup,catalogReferenceMatches,catalogSourceMatches}=await import("../js/shared-bulletin-research.js");
 assert.equal(new Set(PUBLIC_BULLETIN_REFERENCES.map(r=>r.number)).size,PUBLIC_BULLETIN_REFERENCES.length);
 for(const ref of PUBLIC_BULLETIN_REFERENCES){assert.ok(publicBulletinUrl(ref.url),ref.number);assert.ok(ref.date&&ref.scope&&ref.summary);assert.equal(new Set(ref.codes).size,ref.codes.length);}
 const fuel=PUBLIC_BULLETIN_REFERENCES.find(r=>r.number==="CBR-2606-1");
 assert.equal(libraryCatalogRows().length,PUBLIC_BULLETIN_REFERENCES.length);
 assert.equal(libraryCatalogRows([{source_reference:"https://oemdtc.com/tsb/11040297/"}]).some(r=>r.curated.number===fuel.number),false);
 assert.equal(libraryCatalogRows([{title:"CBR-2606-0 · old copy"}]).some(r=>r.curated.number===fuel.number),true);
 assert.equal(catalogReferenceMatches({source_reference:fuel.url},fuel.number),true);
 assert.equal(catalogSourceMatches({number:"CBR-2606-10"},fuel),false);
 const v={make:"Mack",model:"Anthem",year:"2026"};
 const m=(vehicle,code,opts)=>matchCatalogBulletins(vehicle,code,opts).map(r=>r.number);
 assert.deepEqual(m(v,"U1006-87"),["CBR-2568-7"]);
 assert.deepEqual(m(v,"U100600"),[]);
 assert.deepEqual(m({...v,year:2023},"U100687"),[]);
 assert.deepEqual(m({...v,model:"Granite"},"U100687"),[]);
 assert.deepEqual(m({...v,make:"Peterbilt"},"U100687"),[]);
 assert.deepEqual(m({...v,model:""},"U100687"),[]);
 assert.deepEqual(m({...v,year:""},"U100687"),[]);
 assert.deepEqual(m(v,"P016F00",{currentTest:true}),[]);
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
