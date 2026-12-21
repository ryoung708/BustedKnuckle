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
// WiringHound offers explicit search using the existing DCC service. Results
// are tied to this rendered panel and cannot modify a diagnostic observation.
export function mountBulletinSearch(panel,vehicle,codes,stepRef=null){
 if(!panel)return;const unique=[...new Set(codes.map(x=>clean(x,40)).filter(Boolean))];
 panel.innerHTML='<details><summary>OEM bulletin research</summary><p class="small">Search exact attached or handed-off fault codes. Results are leads, not verified repair instructions.</p>'+(!unique.length?'<p class="small">Attach a fault code to search.</p>':'<label>Fault code <select data-bulletin-code>'+unique.map(c=>'<option>'+esc(c)+'</option>').join("")+'</select></label><button type="button" class="btn" data-search-bulletin>Search public sources</button><div data-bulletin-results role="status"></div>')+'<p><a href="./technical-library.html?category=technical_bulletin" target="_blank" rel="noopener noreferrer">Open saved bulletins ↗</a></p></details>';
 const button=panel.querySelector("[data-search-bulletin]");if(!button)return;
 const result=panel.querySelector("[data-bulletin-results]"),select=panel.querySelector("[data-bulletin-code]");
 const reviewed=document.createElement("div");reviewed.className="testbox";reviewed.setAttribute("aria-live","polite");result.before(reviewed);
 mountReviewedBulletins(reviewed,vehicle,select.value,{stepRef});
 select.addEventListener("change",()=>{result.textContent="Search the selected fault.";mountReviewedBulletins(reviewed,vehicle,select.value,{stepRef});});
 button.addEventListener("click",async()=>{const code=select.value;button.disabled=true;result.textContent="Searching public OEM sources…";try{
  const data=await searchPublicBulletins(vehicle,code);if(!panel.isConnected||select.value!==code)return;
  result.innerHTML=data.results.length?data.results.slice(0,5).map(item=>'<article class="testbox"><b>'+esc(item.title||"Public source")+'</b><p class="small">Possible match — applicability unconfirmed.</p><a class="btn" href="'+esc(publicBulletinUrl(item.url))+'" target="_blank" rel="noopener noreferrer">Open source ↗</a> <a class="btn" href="'+esc(libraryLeadHref(item,vehicle,code))+'" target="_blank" rel="noopener noreferrer">Save to Technical Library ↗</a></article>').join(""):'<p class="small">'+(data.searchStatus==="provider-unavailable"?"Search provider unavailable.":"No indexed matches returned.")+' This does not mean no bulletin exists.</p>';
 }catch(error){if(panel.isConnected&&select.value===code)result.textContent="Search failed: "+error.message;}finally{button.disabled=false;}});
}

const exactCode=value=>{const v=String(value??"").trim().toUpperCase().replace(/[-_–—]/g,"");return /^[PBCU][0-9A-F]{4}(?:[0-9A-F]{2})?$/.test(v)?v:"";};
const identity=value=>String(value??"").trim().toLowerCase().replace(/\s+/g," ");
const makeIdentity=value=>identity(value).replace(/ trucks$/,"");

const modelGroups={
 v4:{mack:["an","an4","anthem","anthem an","anthem an4","anthem4","pr","pr4","pioneer","pioneer pr","pioneer pr4","pioneer4"],volvo:["vn","vn4","vnl","vnl4","vnr","vnr4"]},
 fuel:{mack:["an","an4","anthem","anthem an","anthem an4","anthem4","pi","pn","pinnacle","pioneer","pr","pr4","pioneer pr4","gr","gr4","granite","te","terrapro","lr"],volvo:["vn","vn4","vnl","vnl4","vnr","vnr4"]},
 throttle:{mack:["an","an4","anthem","anthem an","anthem an4","gr","gr4","granite","lr","pi","pn","pinnacle","te","terrapro"],volvo:["vn","vn4","vnl","vnl4","vnr","vnr4","vhd","vnm","vnx"]},
 apm:{mack:["pr","pr4","pioneer","pioneer pr","pioneer pr4","pioneer4"],volvo:["vn","vn4","vnl","vnl4","vnr","vnr4"]},
 uqls:{mack:["an","anthem","anthem an","gr","granite","gu","chu","cxu","pi","pn","pinnacle","te","terrapro","lr"]}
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
 }));
}
export function matchCatalogBulletins(vehicle={},faultCode,{currentTest=false}={}){
 const code=exactCode(faultCode),make=makeIdentity(vehicle.make),model=modelKey(vehicle.model),year=Number(vehicle.year);
 if(!code||!["mack","volvo"].includes(make)||!model||!Number.isInteger(year)||year<1900||year>2100)return [];
 return PUBLIC_BULLETIN_REFERENCES.filter(ref=>ref.codes.includes(code)&&ref.makes.some(m=>makeIdentity(m)===make)&&
  ref.minYear&&year>=ref.minYear&&(!ref.maxYear||year<=ref.maxYear)&&modelGroups[ref.modelGroup]?.[make]?.some(value=>modelKey(value)===model)&&
  !(currentTest&&ref.dccCovered)&&publicBulletinUrl(ref.url));
}
export function catalogReferenceMatches(row,query){
 const ref=PUBLIC_BULLETIN_REFERENCES.find(item=>normalizedReference(item.number)===normalizedReference(query));
 return Boolean(ref&&catalogSourceMatches(row,ref));
}
export function catalogLibraryHref(ref){
 return "./technical-library.html?"+new URLSearchParams({category:"technical_bulletin",reference:ref.number});
}
export function catalogDiagnosticMarkup(vehicle,code,reviewed=[],options={}){
 const refs=matchCatalogBulletins(vehicle,code,options).filter(ref=>!reviewed.some(row=>catalogSourceMatches(row,ref)));
 return refs.length?'<div class="testbox"><b>Relevant published references · '+refs.length+'</b><p class="small">Source-referenced only. Confirm current VIN/build, generation, emissions, reporting controller, symptom and revision. These references do not change test outcomes or authorize repair.</p>'+refs.map(ref=>'<article class="case-card"><strong>'+esc(ref.number+" · "+ref.title)+'</strong><p class="small">'+esc(ref.date+" · "+ref.scope)+'</p><p>'+esc(ref.summary)+'</p><a class="btn" href="'+esc(catalogLibraryHref(ref))+'" target="_blank" rel="noopener noreferrer">Technical Library ↗</a> <a class="btn" href="'+esc(ref.url)+'" target="_blank" rel="noopener noreferrer">Source ↗</a></article>').join("")+'</div>':"";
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
// DOM-only retrieval: no private content in a case, local storage, public search
// or diagnostic outcome. Keep one current panel per workspace and invalidate
// responses when a case/fault or signed-in account changes.
let currentReviewedPanel=null,authObserverInstalled=false;
export function mountReviewedBulletins(panel,vehicle,code,{currentTest=false,stepRef=null}={}){
 if(!panel)return;
 const request={panel,vehicle,code,token:0,owner:null};
 currentReviewedPanel=request;
 panel.textContent="Checking for reviewed private bulletin references…";
 const valid=()=>currentReviewedPanel===request&&panel.isConnected;
 async function load(client){
  const token=++request.token;
  try{
   const {data,error}=await client.auth.getSession();if(error)throw error;
   if(!valid()||token!==request.token)return;
   const owner=data?.session?.user?.id||null;request.owner=owner;
   if(!owner){panel.textContent="Sign in to the Technical Library to retrieve your reviewed bulletins.";return;}
   if(!exactCode(code)||!makeIdentity(vehicle?.make)){panel.textContent="An exact fault code and manufacturer are required to match reviewed bulletins.";return;}
   const references=await loadReviewedBulletins(client,owner,vehicle,code,stepRef);
   const matches=currentTest?references.filter(m=>m.revisionBound):references;
   const check=await client.auth.getSession();
   if(!valid()||token!==request.token||check.error||check.data?.session?.user?.id!==owner)return;
   panel.innerHTML='<b>'+ (currentTest?'Reviewed library sources':'Reviewed private references')+' · '+matches.length+'</b><p class="small">Exact code and manufacturer match among up to 200 recently approved records. Current VIN/build, exclusions and controller applicability remain unconfirmed. These links do not change test decisions.</p>'+matches.map(m=>'<article class="case-card"><strong>'+esc(m.title||"Reviewed bulletin")+'</strong><p class="small">'+esc([m.number,m.revision,m.publicationDate,m.model].filter(Boolean).join(" · "))+'</p><p class="small">'+(m.revisionBound?"Review bound to original revision and extraction.":"Legacy review · revision binding not established; re-review original before use.")+'</p><a class="btn" href="'+esc(stepReferenceHref(m.id,code,stepRef))+'" target="_blank" rel="noopener noreferrer">Review original in Technical Library ↗</a>'+(m.sourcePages?.length?'<p class="small"><b>Reviewer-linked pages for this test:</b></p>'+m.sourcePages.map(page=>'<a class="btn" href="'+esc(stepReferenceHref(m.id,code,stepRef,page))+'" target="_blank" rel="noopener noreferrer">Source page '+page+' ↗</a>').join(" "):m.revisionBound&&validStepReference(stepRef)?'<p class="small">Fault-level reference only · no page linked to this test yet.</p>':"")+'</article>').join("")+(matches.length?"":'<p class="small">No matching '+(currentTest?"revision-bound ":"")+'reviewed reference was found. This does not mean no bulletin exists.</p>')+catalogDiagnosticMarkup(vehicle,code,matches,{currentTest});
  }catch(error){if(valid()&&token===request.token)panel.textContent="Private bulletin retrieval unavailable. Open the Technical Library to check your references.";}
 }
 import("./supabase-client.js").then(({supabase:client})=>{
  if(!valid())return;
  if(!authObserverInstalled){
   authObserverInstalled=true;
   client.auth.onAuthStateChange((event,session)=>{
    const current=currentReviewedPanel;if(!current||!current.panel.isConnected)return;
    const owner=session?.user?.id||null;
    if(current.owner!==owner||event==="SIGNED_OUT"){
     current.token++;current.owner=owner;current.panel.textContent="Private bulletin references cleared after account change.";
     // A different account may use the existing panel only after re-query.
     if(owner)current.reload?.();
    }
   });
  }
  request.reload=()=>setTimeout(()=>{if(valid())load(client);},0);
  load(client);
 }).catch(()=>{if(valid())panel.textContent="Private bulletin retrieval unavailable.";});
}
