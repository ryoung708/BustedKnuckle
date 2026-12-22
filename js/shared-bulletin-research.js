import {escapeHtml as esc} from "./html-escape.js";
import {PUBLIC_BULLETIN_REFERENCES} from "./public-bulletin-catalog.js";
// Public source references only: no excerpts, VIN, customer identifiers or
// private document URLs in the handoff. A link is never an approved bulletin.
const domains=["nhtsa.gov","oemdtc.com","macktrucks.com","volvotrucks.us","volvo.com","volvotrucks.com","cummins.com","detroitdiesel.com","daimlertruck.com","international.com","navistar.com","freightliner.com","westernstartrucks.com","peterbilt.com","kenworth.com","paccar.com","isuzucv.com","hino-trucks.com","allisontransmission.com","eaton.com","bendix.com","wabco-customercentre.com","meritor.com"];
const clean=(v,n)=>String(v??"").trim().slice(0,n);
export function publicBulletinUrl(value){
 try{const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||u.port||!domains.some(d=>u.hostname===d||u.hostname.endsWith("."+d)))return "";u.hash="";return u.href;}catch{return "";}
}
export function bulletinLead(item={},vehicle={},code=""){
 const url=publicBulletinUrl(item.url);if(!url)return null;
 return {url,title:clean(item.title,180)||"Public OEM source",manufacturer:clean(vehicle.make,80),code:clean(code,40)};
}
export function libraryLeadHref(item,vehicle,code){
 const lead=bulletinLead(item,vehicle,code);return lead?"./technical-library.html?"+new URLSearchParams({category:"technical_bulletin",lead:lead.url,title:lead.title,make:lead.manufacturer,code:lead.code}):"";
}
export function libraryLeadFromSearch(search){
 const p=new URLSearchParams(search);return bulletinLead({url:p.get("lead"),title:p.get("title")},{make:p.get("make")},p.get("code"));
}
export function leadNote(lead){return "Public source link — not verified. Open the original and confirm current revision, content and vehicle applicability. No OEM document copied.\n"+lead.url;}
export const LEAD_TAG="public-source-link";
export function isBulletinLead(row){return row?.category==="technical_bulletin"&&Array.isArray(row.tags)&&row.tags.includes(LEAD_TAG);}
export function existingBulletinLead(rows,lead){return (rows||[]).find(r=>isBulletinLead(r)&&publicBulletinUrl(r.source_reference)===lead.url);}
export async function searchPublicBulletins(vehicle,code,fetcher=fetch){
 const manufacturer=clean(vehicle?.make,80);if(!manufacturer||!clean(code,40))throw Error("Add the vehicle manufacturer and exact fault code before searching.");
 const response=await fetcher("https://wpxvaqmzxhxlrutklypm.supabase.co/functions/v1/public-oem-search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({manufacturer,code:clean(code,40),year:clean(vehicle.year,20),model:clean(vehicle.model,100)})});
 const payload=await response.json();if(!response.ok)throw Error(payload.error||"Public source search failed.");
 return {...payload,results:(Array.isArray(payload.results)?payload.results:[]).filter(item=>publicBulletinUrl(item.url))};
}
// Both workspaces offer explicit case-code search using the existing service. Results
// are tied to this rendered panel and cannot modify a diagnostic observation.
export function mountBulletinSearch(panel,vehicle,codes,stepRef=null,symptomContext=null){
 if(!panel)return;
 const coverage=catalogFaultCoverage(vehicle,codes);
 const symptomRefs=catalogSymptomCandidates(vehicle,symptomContext);
 const summaryText=(coverage.referenceCount?`OEM bulletin research · ${coverage.referenceCount} published lead${coverage.referenceCount===1?"":"s"} · ${coverage.matchedCodeCount} of ${coverage.choices.length} codes`:"OEM bulletin research")+(symptomRefs.length?" · "+symptomRefs.length+" symptom lead"+(symptomRefs.length===1?"":"s"):"");
 const symptomMarkup=symptomRefs.length?'<div class="case-card"><b>Symptom-specific references</b><p class="small">Select only a condition actually observed. This is reference research, not a recorded test result.</p><label class="ik-bulletin-symptom-field">Observed condition <select data-bulletin-symptom><option value="">Select condition</option>'+symptomRefs.map(ref=>'<option value="'+esc(ref.number)+'">'+esc(symptomLabels[ref.symptom])+'</option>').join("")+'</select></label><div data-symptom-bulletin-results aria-live="polite"></div></div>':"";
 panel.innerHTML='<details><summary>'+esc(summaryText)+'</summary><p class="small">'+(symptomRefs.length?"Choose a condition actually observed or an attached fault code.":"Select an attached or handed-off fault code.")+' Published leads are not verified repair instructions; no catalog match does not rule out a bulletin.</p>'+symptomMarkup+(!coverage.choices.length?'<p class="small">'+(symptomRefs.length?"Attach a fault code for code-specific search.":"Attach a fault code to search.")+'</p>':'<label>Fault code <select data-bulletin-code>'+coverage.choices.map(({code,referenceCount:n})=>'<option value="'+esc(code)+'">'+esc(code+(n?" · "+n+" published lead"+(n===1?"":"s"):""))+'</option>').join("")+'</select></label><button type="button" class="btn" data-search-bulletin>Search public sources</button><div data-bulletin-results role="status"></div>')+'<p><a href="./technical-library.html?category=technical_bulletin" target="_blank" rel="noopener noreferrer">Open saved bulletins ↗</a></p></details>';
 const symptomChoice=panel.querySelector("[data-bulletin-symptom]"),symptomResult=panel.querySelector("[data-symptom-bulletin-results]");
 if(symptomChoice&&symptomResult)symptomChoice.addEventListener("change",()=>{
  const ref=symptomRefs.find(item=>item.number===symptomChoice.value);
  symptomResult.innerHTML=ref?'<p class="small">Source-referenced only · symptom-level reading aid. Confirm exact chassis generation, VIN/build, observed condition and current OEM revision. This does not change test results or authorize repair.</p>'+catalogReferenceCard(ref,vehicle):"";
 });
 const button=panel.querySelector("[data-search-bulletin]");if(!button)return;
 const result=panel.querySelector("[data-bulletin-results]"),select=panel.querySelector("[data-bulletin-code]");
 const reviewed=document.createElement("div");reviewed.className="testbox";reviewed.setAttribute("aria-live","polite");result.before(reviewed);
 let requestVersion=0;
 const current=(version,code)=>panel.isConnected&&panel.contains(result)&&requestVersion===version&&select.value===code;
 mountReviewedBulletins(reviewed,vehicle,select.value,{stepRef});
 select.addEventListener("change",()=>{
  requestVersion++;button.disabled=false;result.textContent="Search the selected fault.";
  mountReviewedBulletins(reviewed,vehicle,select.value,{stepRef});
 });
 button.addEventListener("click",async()=>{
  const code=select.value,version=++requestVersion;button.disabled=true;result.textContent="Searching public OEM sources…";
  try{
   const data=await searchPublicBulletins(vehicle,code);if(!current(version,code))return;
   // Filter only references already surfaced for this exact vehicle and code.
   const distinct=filterCatalogSearchResults(data.results,vehicle,code);
   result.innerHTML=distinct.length?distinct.slice(0,5).map(item=>'<article class="testbox"><b>'+esc(item.title||"Public source")+'</b><p class="small">Possible match — applicability unconfirmed.</p><a class="btn" href="'+esc(publicBulletinUrl(item.url))+'" target="_blank" rel="noopener noreferrer">Open source ↗</a> <a class="btn" href="'+esc(libraryLeadHref(item,vehicle,code))+'" target="_blank" rel="noopener noreferrer">Save to Technical Library ↗</a></article>').join(""):'<p class="small">'+(data.results.length?"Matching filings are already listed above.":data.searchStatus==="provider-unavailable"?"Search provider unavailable.":"No indexed matches returned. This does not mean no bulletin exists.")+'</p>';
  }catch(error){if(current(version,code))result.textContent="Search failed: "+error.message;}
  finally{if(current(version,code))button.disabled=false;}
 });
}

const exactCode=value=>{const v=String(value??"").trim().toUpperCase().replace(/[-_–—]/g,"");return /^[PBCU][0-9A-F]{4}(?:[0-9A-F]{2})?$/.test(v)?v:"";};
const identity=value=>String(value??"").trim().toLowerCase().replace(/\s+/g," ");
const makeIdentity=value=>identity(value).replace(/ trucks$/,"");

const modelGroups={
 v4:{mack:["an","an4","anthem","anthem an","anthem an4","anthem4","pr","pr4","pioneer","pioneer pr","pioneer pr4","pioneer4"],volvo:["vn","vn4","vnl","vnl4","vnr","vnr4"]},
 fuel:{mack:["an","an4","anthem","anthem an","anthem an4","anthem4","pi","pn","pinnacle","pioneer","pr","pr4","pioneer pr4","gr","gr4","granite","te","terrapro","lr"],volvo:["vn","vn4","vnl","vnl4","vnr","vnr4"]},
 throttle:{mack:["an","an4","anthem","anthem an","anthem an4","gr","gr4","granite","lr","pi","pn","pinnacle","te","terrapro"],volvo:["vn","vn4","vnl","vnl4","vnr","vnr4","vhd","vnm","vnx"]},
 prVn4:{mack:["pr","pr4","pioneer","pioneer pr","pioneer pr4","pioneer4"],volvo:["vn","vn4","vnl","vnl4","vnr","vnr4"]},
 // Restrict to the article's listed chassis families; verify actual generation.
 scrOneBox:{mack:["an","anthem","anthem an","gr","granite","gu","chu","cxu","pi","pn","pinnacle","pinnacle pi","pinnacle pn"],volvo:["vn","vnl","vnr","vah","vhd"]},
 uqls:{mack:["an","anthem","anthem an","gr","granite","gu","chu","cxu","pi","pn","pinnacle","te","terrapro","lr"]},
 defDoser:{mack:["an","anthem","anthem an","chu","cxu","pi","pinnacle","gu","gr","granite","leu","lr","mru","te","terrapro","td","titan"],volvo:["vah","vhd","vnl","vnm","vnr","vnx"]}
};
const modelKey=value=>identity(value).replace(/[^a-z0-9]/g,"");
const normalizedReference=value=>String(value??"").toUpperCase().replace(/[^A-Z0-9]/g,"");
export function catalogSourceMatches(row,ref){
 const raw=[row?.source_reference,row?.number,row?.title].filter(Boolean);
 const url=publicBulletinUrl(ref.url);
 if(raw.some(x=>publicBulletinUrl(x)&&publicBulletinUrl(x)===url))return true;
 // Only exact version identifiers or known filing IDs; never collapse an older private revision.
 const ids=[ref.number,...ref.recordIds].map(normalizedReference);
 return raw.some(x=>ids.includes(normalizedReference(x))||
   ref.recordIds.some(id=>/^[0-9]{8}$/.test(id)&&new RegExp("(^|[^0-9])"+id+"([^0-9]|$)").test(x))||
   String(x).toUpperCase().startsWith(ref.number.toUpperCase()+" ·")||String(x).toUpperCase().startsWith(ref.number.toUpperCase()+" "));
}
export function libraryCatalogRows(existing=[]){
 return PUBLIC_BULLETIN_REFERENCES.filter(ref=>publicBulletinUrl(ref.url)&&!existing.some(row=>catalogSourceMatches(row,ref))).map(ref=>({
  curated:ref,id:"public-reference:"+ref.number,title:ref.number+" · "+ref.title,category:"technical_bulletin",
  manufacturer:ref.makes.join(" / "),model:ref.scope,model_year:ref.minYear?ref.minYear+"–"+(ref.maxYear||"current"):"",
  system:ref.system,source_reference:ref.number+" "+ref.recordIds.join(" "),revision:ref.date,
  notes:ref.summary,tags:ref.codes,source_type:"other"
 })).sort((a,b)=>Number(b.curated.documentKind==="service")-Number(a.curated.documentKind==="service")||b.curated.date.localeCompare(a.curated.date)||a.title.localeCompare(b.title));
}
// A dedicated public view is a projection of the same catalog, not another
// store. The combined collection still deduplicates against private copies.
export function libraryCollectionRows(existing=[],scope="all"){
 const privateRows=Array.isArray(existing)?existing:[];
 if(scope==="public")return libraryCatalogRows();
 if(scope==="private")return privateRows;
 return [...privateRows,...libraryCatalogRows(privateRows)];
}
function catalogVehicleScope(vehicle={}){
 vehicle=vehicle||{};
 const make=makeIdentity(vehicle.make),model=modelKey(vehicle.model),year=Number(vehicle.year);
 if(!["mack","volvo"].includes(make)||!model||!Number.isInteger(year)||year<1900||year>2100)return ()=>false;
 // Some historical publications specify emissions scope rather than model years
 // or chassis. Require the recorded emissions family for those references;
 // never infer it from model year or broaden an absent model group by default.
 const emissions=String(vehicle.emissions||vehicle.emissionsFamily||"").toUpperCase().replace(/\s/g,"").match(/^US(\d{2})(?:\+OBD(?:20)?(\d{2}))?$/);
 const generation=emissions?Number(emissions[1]):null;
 return ref=>{
  if(!ref.makes.some(m=>makeIdentity(m)===make)||!publicBulletinUrl(ref.url))return false;
  const range=ref.emissionsRange;
  if(range&&(generation===null||generation<range.min||generation>range.max))return false;
  const minimum=ref.minimumEmissions;
  if(minimum&&generation!==null&&(generation<minimum.generation||generation===minimum.generation&&emissions[2]&&Number(emissions[2])<minimum.obdAtMinimum))return false;
  if((!ref.minYear&&!range)||(ref.minYear&&year<ref.minYear)||(ref.maxYear&&year>ref.maxYear))return false;
  return ref.modelGroup?Boolean(modelGroups[ref.modelGroup]?.[make]?.some(value=>modelKey(value)===model)):Boolean(range);
 };
}
export function matchCatalogBulletins(vehicle={},faultCode,{stepReferences=[]}={}){
 // Suppress only an exact filing already displayed in this test. A
 // fault-level match must not disappear merely because some other step
 // has a curated association, or because the route has no linked source.
 const shown=(Array.isArray(stepReferences)?stepReferences:[]).filter(row=>publicBulletinUrl(row?.url));
 const code=exactCode(faultCode),scopeMatch=catalogVehicleScope(vehicle);
 return code?PUBLIC_BULLETIN_REFERENCES.filter(ref=>ref.documentKind==="service"&&ref.codes.includes(code)&&scopeMatch(ref)&&!shown.some(row=>catalogSourceMatches({number:row.id,source_reference:row.url},ref))):[];
}
// No synthetic DTCs, inferred observations, or automatic selection. Only
// explicit symptom research on the owning complaint/scan stage is offered.
const symptomLabels={
 post_programming_start:"No crank / no start or blank cluster began after shop or OTA programming",
 ptt_read_failure:"PTT communication-failed popup while retrieving fault codes",
 cluster_blackout:"Instrument cluster display actually went dark",
 scr_pdi_residue:"White residue beneath the one-box SCR during PDI"
};
const symptomStages={
 "dcc:hard_start:hard_start_scope":["post_programming_start"],
 "dcc:hard_start:hard_start_scan":["ptt_read_failure"],
 "dcc:crank_no_start:codes":["post_programming_start","ptt_read_failure"],
 "wiringhound:starting_system:start_symptom":["post_programming_start"],
 "wiringhound:j1939_network:baseline":["ptt_read_failure"],
 "dcc:intermittent:pattern":["cluster_blackout"],
 "wiringhound:intermittent:pattern":["cluster_blackout"],
 "wiringhound:general_electrical:complaint":["cluster_blackout"],
 "dcc:aftertreatment_fault:complaint":["scr_pdi_residue"],
 "dcc:aftertreatment_fault:inspection":["scr_pdi_residue"]
};
export function catalogSymptomCandidates(vehicle={},context=null){
 const key=[context?.workspace,context?.workflowId,context?.stepId].join(":");
 const symptoms=Object.hasOwn(symptomStages,key)?symptomStages[key]:[];
 const scopeMatch=catalogVehicleScope(vehicle);
 return PUBLIC_BULLETIN_REFERENCES.filter(ref=>ref.documentKind==="service"&&ref.codes.length===0&&symptoms.includes(ref.symptom)&&scopeMatch(ref));
}
// Coverage is an index of existing public candidates, not diagnostic order.
// Keep first occurrence and existing search text for distinct exact codes.
// For other formats retain the original search behavior; never expand suffixes.
export function catalogFaultCoverage(vehicle,codes){
 const choices=[],seen=new Set(),filings=new Set();
 for(const raw of Array.isArray(codes)?codes:[]){
  const code=clean(raw,40);
  if(!code)continue;
  const key=exactCode(code)||code;
  if(seen.has(key))continue;seen.add(key);
  const refs=matchCatalogBulletins(vehicle||{},code);
  for(const ref of refs)filings.add(ref.number);
  choices.push({code,referenceCount:refs.length});
 }
 return {choices,referenceCount:filings.size,matchedCodeCount:choices.filter(choice=>choice.referenceCount>0).length};
}
export function filterCatalogSearchResults(rows,vehicle,code){
 const shown=matchCatalogBulletins(vehicle,code);
 return (Array.isArray(rows)?rows:[]).filter(item=>item&&publicBulletinUrl(item.url)&&!shown.some(ref=>catalogSourceMatches({source_reference:item.url,title:item.title},ref)));
}
export function catalogReferenceMatches(row,query){
 const ref=PUBLIC_BULLETIN_REFERENCES.find(item=>normalizedReference(item.number)===normalizedReference(query));
 return Boolean(ref&&catalogSourceMatches(row,ref));
}
// A single catalog entry can have manufacturer-specific public filings of
// the same revision. Keep one reference identity, but open the relevant filing.
export function catalogBulletinSourceUrl(ref,vehicle={}){
 const specific=ref?.sourceByMake?.[makeIdentity(vehicle?.make)];
 if(publicBulletinUrl(specific))return specific;
 return publicBulletinUrl(ref?.url)?ref.url:"";
}
// Display one source action per distinct filing, grouping brands when they
// point to the same document. Preserve curated page anchors for source reading.
export function catalogLibrarySources(ref){
 const sources=new Map();
 for(const make of ref?.makes||[]){
  const url=catalogBulletinSourceUrl(ref,{make});
  if(!url)continue;
  const key=publicBulletinUrl(url);
  if(!sources.has(key))sources.set(key,{url,makes:[]});
  sources.get(key).makes.push(make);
 }
 return [...sources.values()];
}
export function catalogLibraryHref(ref){
 return "./technical-library.html?"+new URLSearchParams({category:"technical_bulletin",source:"public",reference:ref.number});
}
function catalogReferenceCard(ref,vehicle){
 return '<article class="case-card"><strong>'+esc(ref.number+" · "+ref.title)+'</strong><p class="small">'+esc(ref.date+" · "+ref.scope)+'</p><p>'+esc(ref.summary)+'</p><a class="btn" href="'+esc(catalogLibraryHref(ref))+'" target="_blank" rel="noopener noreferrer">Technical Library ↗</a> <a class="btn" href="'+esc(catalogBulletinSourceUrl(ref,vehicle))+'" target="_blank" rel="noopener noreferrer">Source ↗</a></article>';
}
export function catalogDiagnosticMarkup(vehicle,code,reviewed=[],options={}){
 const refs=matchCatalogBulletins(vehicle,code,options).filter(ref=>!reviewed.some(row=>catalogSourceMatches(row,ref))&&!((options.company||[]).some(row=>row.publication_date===ref.date&&catalogSourceMatches({source_reference:row.source_url,number:row.release_citation,title:row.release_label},ref))));
 return refs.length?'<div class="testbox"><b>Relevant published references · '+refs.length+'</b><p class="small">Source-referenced only · fault-level reading aids, not linked test instructions. Confirm current VIN/build, generation, emissions, reporting controller, symptom and revision. These references do not change test outcomes or authorize repair.</p>'+refs.map(ref=>catalogReferenceCard(ref,vehicle)).join("")+'</div>':"";
}

// A step link is a reviewer-selected reading aid, never a procedure or pass.
// Fingerprint the public test definition rather than a private case ID; changed
// instructions or choices invalidate the link until explicitly reviewed again.
export function diagnosticStepReference(workspace,step,version=""){
 if(!["dcc","wiringhound"].includes(workspace)||!step?.id||!/^[a-zA-Z0-9_:-]{1,100}$/.test(step.id))return null;
 const definition=JSON.stringify([version,step.id,step.title,step.instruction,step.copy,step.test,step.prompt,step.condition,step.choices,step.transitions]);
 let hash=2166136261;for(let i=0;i<definition.length;i++)hash=Math.imul(hash^definition.charCodeAt(i),16777619)>>>0;
 return {workspace,stepId:step.id,testRevision:hash.toString(16).padStart(8,"0")};
}
function validStepReference(ref){
 return Boolean(ref&&["dcc","wiringhound"].includes(ref.workspace)&&/^[a-zA-Z0-9_:-]{1,100}$/.test(ref.stepId||"")&&/^[0-9a-f]{8}$/.test(ref.testRevision||""));
}
export function stepReviewRequest(search){
 const p=new URLSearchParams(search),ref={workspace:p.get("workspace"),stepId:p.get("step"),testRevision:p.get("testRevision"),code:exactCode(p.get("code"))};
 return validStepReference(ref)&&ref.code?ref:null;
}
export function stepReferenceHref(documentId,code,ref,page){
 const params=new URLSearchParams({document:documentId});
 if(validStepReference(ref)&&exactCode(code)){params.set("workspace",ref.workspace);params.set("step",ref.stepId);params.set("testRevision",ref.testRevision);params.set("code",exactCode(code));}
 if(Number.isInteger(page)&&page>0)params.set("sourcePage",String(page));
 return "./technical-library.html?"+params;
}
export function reviewedProcedurePages(data){
 const count=data?.document?.pageCount;
 if(!Number.isInteger(count)||count<1)return [];
 return [...new Set((Array.isArray(data.procedureSteps)?data.procedureSteps:[]).filter(x=>Number.isInteger(x?.sourcePage)&&x.sourcePage>0&&x.sourcePage<=count&&typeof x.text==="string"&&x.text.trim()&&typeof x.sourceExcerpt==="string"&&x.sourceExcerpt.trim()).map(x=>x.sourcePage))].sort((a,b)=>a-b);
}
export function validateDiagnosticStepLinks(data){
 const links=data?.diagnosticStepLinks;
 if(links===undefined)return [];
 if(!Array.isArray(links)||links.length>200)return null;
 const pages=reviewedProcedurePages(data),codes=(Array.isArray(data.faultCodes)?data.faultCodes:[]).map(exactCode);
 const seen=new Set(),result=[];
 for(const link of links){
  if(!validStepReference(link)||!exactCode(link.code)||!codes.includes(exactCode(link.code))||!pages.includes(link.sourcePage))return null;
  const item={workspace:link.workspace,stepId:link.stepId,testRevision:link.testRevision,code:exactCode(link.code),sourcePage:link.sourcePage};
  const key=JSON.stringify(item);if(!seen.has(key)){seen.add(key);result.push(item);}
 }
 return result;
}
// Bind approval to the actual private original and extraction revision.
// An owner can review their own authorized material, but approval is not OEM
// certification or commercial display permission.
export function bulletinReviewBinding(doc,data){
 const meta=data?.document;
 const revision=String(doc?.revision||"").trim(),reviewRevision=String(meta?.revision||"").trim();
 if(!doc?.id||!doc.owner_id||doc.category!=="technical_bulletin"||doc.source_type!=="oem_bulletin"||isBulletinLead(doc)||!revision||!reviewRevision||identity(revision)!==identity(reviewRevision)||!doc.storage_path||!doc.extracted_at||!meta?.bulletinNumber||!makeIdentity(doc.manufacturer)||makeIdentity(meta.manufacturer)!==makeIdentity(doc.manufacturer))return null;
 return {version:1,documentId:doc.id,ownerId:doc.owner_id,revision,storagePath:doc.storage_path,extractedAt:doc.extracted_at,manufacturer:makeIdentity(doc.manufacturer),model:identity(doc.model),modelYear:String(doc.model_year||"").trim()};
}
export function hasCurrentBulletinBinding(doc,data){
 const expected=bulletinReviewBinding(doc,data),actual=data?.reviewBinding;
 return Boolean(expected&&actual&&Object.entries(expected).every(([key,value])=>actual[key]===value));
}
// Match reviewed original documents, not search links, not a guessed suffix.
// Matching metadata is only a reading lead; VIN, exclusions and controller
// applicability must still be checked in the original, current publication.
export function matchReviewedBulletins(reviews,docs,owner,vehicle={},faultCode,stepRef=null){
 const code=exactCode(faultCode),make=makeIdentity(vehicle.make);
 if(!code||!make||!owner)return [];
 const originals=new Map((docs||[]).filter(d=>d.owner_id===owner&&d.category==="technical_bulletin"&&d.source_type==="oem_bulletin"&&!isBulletinLead(d)).map(d=>[d.id,d]));
 const seen=new Set(),matches=[];
 for(const row of reviews||[]){
  const d=originals.get(row.document_id),data=row.extracted_data,meta=data?.document;
  if(!d||seen.has(d.id)||row.owner_id!==owner||row.review_status!=="approved"||!row.reviewed_at||data?.reviewStatus!=="approved"||!meta)continue;
  if(makeIdentity(d.manufacturer)!==make||(meta.manufacturer&&makeIdentity(meta.manufacturer)!==make))continue;
  if(!Array.isArray(data.faultCodes)||!data.faultCodes.some(c=>exactCode(c)===code))continue;
  const model=identity(vehicle.model);
  if(model&&[d.model,meta.model].some(v=>identity(v)&&identity(v)!==model))continue;
  if(/^\d{4}$/.test(String(d.model_year??""))&&/^\d{4}$/.test(String(vehicle.year??""))&&String(d.model_year)!==String(vehicle.year))continue;
  if(d.revision&&meta.revision&&identity(d.revision)!==identity(meta.revision))continue;
  // A stale explicit binding is no longer approved for even reference retrieval.
  // Legacy approvals remain labeled reading leads, never current-test references.
  const bound=hasCurrentBulletinBinding(d,data);
  if(data.reviewBinding&&!bound)continue;
  const links=bound&&validStepReference(stepRef)?validateDiagnosticStepLinks(data):null;
  const sourcePages=links?.filter(link=>link.workspace===stepRef.workspace&&link.stepId===stepRef.stepId&&link.testRevision===stepRef.testRevision&&link.code===code).map(link=>link.sourcePage)||[];
  seen.add(d.id);matches.push({id:d.id,title:d.title,number:meta.bulletinNumber||d.source_reference||"",revision:meta.revision||d.revision||"",publicationDate:meta.publicationDate||"",model:d.model||meta.model||"",reviewedAt:row.reviewed_at,...(bound?{revisionBound:true}:{}),...(sourcePages.length?{sourcePages:[...new Set(sourcePages)].sort((a,b)=>a-b)}:{})});
 }
 return matches.sort((a,b)=>Number(Boolean(b.sourcePages?.length))-Number(Boolean(a.sourcePages?.length)));
}
export async function loadReviewedBulletins(client,owner,vehicle,code,stepRef=null){
 if(!owner||!exactCode(code)||!makeIdentity(vehicle?.make))return [];
 const {data:reviews,error}=await client.from("bulletin_intelligence").select("document_id,owner_id,review_status,reviewed_at,extracted_data").eq("owner_id",owner).eq("review_status","approved").order("reviewed_at",{ascending:false}).limit(200);
 if(error)throw error;
 const ids=[...new Set((reviews||[]).filter(r=>r.owner_id===owner&&r.review_status==="approved"&&r.document_id).map(r=>r.document_id))];
 if(!ids.length)return [];
 const {data:docs,error:docError}=await client.from("technical_documents").select("id,owner_id,title,category,source_type,manufacturer,model,model_year,revision,source_reference,tags,storage_path,extracted_at").eq("owner_id",owner).in("id",ids);
 if(docError)throw docError;
 return matchReviewedBulletins(reviews,docs,owner,vehicle,code,stepRef);
}
// Staged company reference reader. This is an opt-in transport contract,
// not a deployed paywall, and is NOT invoked by the shipped workspaces.
// No identifiers for private originals, extracted data or rights records.
// The actual RPC independently authorizes the signed-in caller every time.
const companyFields=["publication_id","manufacturer","fault_codes","release_label","release_revision","publication_date","release_scope","release_summary","release_citation","source_url"];
function companyManufacturer(value){const make=makeIdentity(value);return make==="mack"?"Mack":make==="volvo"?"Volvo":"";}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function strictText(v,max){return typeof v==="string"&&v.trim()&&v.length<=max;}
function companySourceUrl(value){
 if(typeof value!=="string"||value.length>1000||!/^https:\/\/([a-z0-9-]+\.)*(macktrucks\.com|volvotrucks\.us|volvotrucks\.com|volvo\.com|nhtsa\.gov)(\/[^?#\s]*)?$/.test(value))return "";
 return publicBulletinUrl(value);
}
function exactDate(value){if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;}
export function matchCompanyLibraryReferences(rows,vehicle,code){
 const make=companyManufacturer(vehicle?.make),fault=exactCode(code);
 if(!make||!fault||!Array.isArray(rows)||rows.length>50)return [];
 const seen=new Set(),ids=new Set(),matches=[];
 for(const row of rows){
  // Reject unexpected projection fields rather than render or persist them.
  if(!row||typeof row!=="object"||Object.keys(row).length!==companyFields.length||!companyFields.every(k=>Object.hasOwn(row,k)))continue;
  if(typeof row.publication_id!=="string"||!UUID.test(row.publication_id)||row.manufacturer!==make||!Array.isArray(row.fault_codes)||row.fault_codes.length>32||!row.fault_codes.every(c=>typeof c==="string"&&c===exactCode(c)&&c)||!row.fault_codes.includes(fault))continue;
  if(!strictText(row.release_label,200)||!strictText(row.release_revision,100)||!exactDate(row.publication_date)||!strictText(row.release_scope,1000)||!strictText(row.release_summary,2000)||!strictText(row.release_citation,300)||!companySourceUrl(row.source_url))continue;
  const safe=Object.fromEntries(companyFields.map(k=>[k,k==="fault_codes"?[...new Set(row[k])].sort():row[k]]));
  const fingerprint=JSON.stringify(companyFields.slice(1).map(k=>safe[k]));
  if(seen.has(fingerprint)||ids.has(safe.publication_id.toLowerCase()))continue;
  seen.add(fingerprint);ids.add(safe.publication_id.toLowerCase());matches.push(safe);
 }
 return matches;
}
export async function loadCompanyLibraryReferences(client,vehicle,code){
 const manufacturer=companyManufacturer(vehicle?.make),fault=exactCode(code);
 if(!manufacturer||!fault)return [];
 const {data,error}=await client.rpc("company_library_references",{p_manufacturer:manufacturer,p_fault_code:fault});
 if(error)throw Error("Company reference retrieval unavailable");
 return matchCompanyLibraryReferences(data,vehicle,code);
}
export function companyDiagnosticMarkup(rows,vehicle,code){
 const refs=matchCompanyLibraryReferences(rows,vehicle,code);
 return refs.length?'<div class="testbox"><b>Company-reviewed references · '+refs.length+'</b><p class="small">Exact manufacturer and fault match only. Confirm VIN/build, controller, emissions, symptom, exclusions and revision in the authorized source. Fault-level reading aid; not a verified test-step instruction or repair decision.</p>'+refs.map(row=>'<article class="case-card"><strong>'+esc(row.release_label)+'</strong><p class="small">'+esc([row.release_citation,row.release_revision,row.publication_date].join(" · "))+'</p><p class="small">'+esc(row.release_scope)+'</p><p>'+esc(row.release_summary)+'</p><a class="btn" href="'+esc(companySourceUrl(row.source_url))+'" target="_blank" rel="noopener noreferrer">Open public source ↗</a></article>').join("")+'</div>':"";
}
function reviewedDiagnosticMarkup(matches,code,stepRef,currentTest){
 return '<b>'+ (currentTest?'Reviewed library sources':'Reviewed private references')+' · '+matches.length+'</b><p class="small">Exact code and manufacturer match among up to 200 recently approved records. Current VIN/build, exclusions and controller applicability remain unconfirmed. These links do not change test decisions.</p>'+matches.map(m=>'<article class="case-card"><strong>'+esc(m.title||"Reviewed bulletin")+'</strong><p class="small">'+esc([m.number,m.revision,m.publicationDate,m.model].filter(Boolean).join(" · "))+'</p><p class="small">'+(m.revisionBound?"Review bound to original revision and extraction.":"Legacy review · revision binding not established; re-review original before use.")+'</p><a class="btn" href="'+esc(stepReferenceHref(m.id,code,stepRef))+'" target="_blank" rel="noopener noreferrer">Review original in Technical Library ↗</a>'+(m.sourcePages?.length?'<p class="small"><b>Reviewer-linked pages for this test:</b></p>'+m.sourcePages.map(page=>'<a class="btn" href="'+esc(stepReferenceHref(m.id,code,stepRef,page))+'" target="_blank" rel="noopener noreferrer">Source page '+page+' ↗</a>').join(" "):m.revisionBound&&validStepReference(stepRef)?'<p class="small">Fault-level reference only · no page linked to this test yet.</p>':"")+'</article>').join("")+(matches.length?"":'<p class="small">No matching '+(currentTest?"revision-bound ":"")+'reviewed reference was found. This does not mean no bulletin exists.</p>');
}

// Public evidence is independent of private session/network state. Render
// immediately, preserve it on auth transitions/errors, and never keep old
// owner's private content on a previously mounted panel.
let currentReviewedPanel=null;
const observedClients=new WeakSet();
export function mountReviewedBulletins(panel,vehicle,code,{currentTest=false,stepRef=null,stepReferences=[],clientLoader=()=>import("./supabase-client.js").then(m=>m.supabase),companyLoader=null}={}){
 if(!panel)return;
 // Capture only the public matching context, never a case/VIN/customer object.
 vehicle=Object.freeze({make:clean(vehicle?.make,80),model:clean(vehicle?.model,100),year:clean(vehicle?.year,20),emissions:clean(vehicle?.emissions||vehicle?.emissionsFamily,80)});
 stepRef=validStepReference(stepRef)?Object.freeze({workspace:stepRef.workspace,stepId:stepRef.stepId,testRevision:stepRef.testRevision}):null;
 // Retain only the identities of the public references rendered by this step.
 stepReferences=(Array.isArray(stepReferences)?stepReferences:[]).filter(row=>publicBulletinUrl(row?.url)).map(row=>Object.freeze({id:clean(row.id,200),url:publicBulletinUrl(row.url)}));
 const previous=currentReviewedPanel;
 if(previous?.panel!==panel&&previous?.panel.isConnected)previous.clear("Private references cleared when another diagnostic panel opened.");
 const request={panel,token:0,owner:null,client:null};
 currentReviewedPanel=request;
 const valid=()=>currentReviewedPanel===request&&panel.isConnected;
 const publicMarkup=(matches=[],company=[])=>catalogDiagnosticMarkup(vehicle,code,matches,{stepReferences,company});
 const clear=(message)=>{request.token++;panel.innerHTML='<p class="small">'+esc(message)+'</p>'+publicMarkup();};
 request.clear=clear;
 clear("Checking for reviewed private bulletin references…");
 async function load(client){
  const token=++request.token;
  try{
   const {data,error}=await client.auth.getSession();if(error)throw error;
   if(!valid()||token!==request.token)return;
   const owner=data?.session?.user?.id||null;request.owner=owner;
   if(!owner){clear("Sign in to the Technical Library to retrieve your reviewed bulletins.");return;}
   if(!exactCode(code)||!makeIdentity(vehicle?.make)){clear("An exact fault code and manufacturer are required to match reviewed bulletins.");return;}
   const results=await Promise.allSettled([
    loadReviewedBulletins(client,owner,vehicle,code,stepRef),
    companyLoader?Promise.resolve().then(()=>companyLoader(client,vehicle,code)):Promise.resolve([])
   ]);
   const check=await client.auth.getSession();
   if(!valid()||token!==request.token)return;
   if(check.error||check.data?.session?.user?.id!==owner){clear("Private references cleared because the current account could not be confirmed.");return;}
   const [personal,companyResult]=results;
   const references=personal.status==="fulfilled"?personal.value:[];
   const matches=currentTest?references.filter(m=>m.revisionBound):references;
   const company=companyResult.status==="fulfilled"?matchCompanyLibraryReferences(companyResult.value,vehicle,code):[];
   // Exact same release revision may be hidden by an owner's original, but
   // never suppress a distinct revision or remove reviewer-linked source pages.
   const distinct=company.filter(row=>!matches.some(m=>m.revisionBound&&m.revision===row.release_revision&&m.publicationDate===row.publication_date&&normalizedReference(m.number)===normalizedReference(row.release_citation)));
   const privateMarkup=personal.status==="fulfilled"?reviewedDiagnosticMarkup(matches,code,stepRef,currentTest):'<p class="small">Private bulletin retrieval unavailable. Open the Technical Library to check your references.</p>';
   const companyStatus=companyLoader&&companyResult.status==="rejected"?'<p class="small">Company references temporarily unavailable.</p>':"";
   panel.innerHTML=privateMarkup+companyStatus+companyDiagnosticMarkup(distinct,vehicle,code)+publicMarkup(matches,distinct);
  }catch{
   if(valid()&&token===request.token)clear("Private bulletin retrieval unavailable. Open the Technical Library to check your references.");
  }
 }
 return Promise.resolve().then(clientLoader).then(client=>{
  if(!valid())return;
  request.client=client;
  if(!observedClients.has(client)){
   observedClients.add(client);
   client.auth.onAuthStateChange((event,session)=>{
    const current=currentReviewedPanel;
    if(!current||current.client!==client||!current.panel.isConnected)return;
    const owner=event==="SIGNED_OUT"?null:session?.user?.id||null;
    if(current.owner!==owner||event==="SIGNED_OUT"||event==="TOKEN_REFRESHED"){
     current.owner=owner;
     current.clear("Private bulletin references cleared after account change.");
     if(owner)current.reload?.();
    }
   });
  }
  request.reload=()=>setTimeout(()=>{if(valid())load(client);},0);
  return load(client);
 }).catch(()=>{if(valid())clear("Private bulletin retrieval unavailable.");});
}
