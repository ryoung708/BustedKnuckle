import {escapeHtml as esc} from "./html-escape.js";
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
export function mountBulletinSearch(panel,vehicle,codes){
 if(!panel)return;const unique=[...new Set(codes.map(x=>clean(x,40)).filter(Boolean))];
 panel.innerHTML='<details><summary>OEM bulletin research</summary><p class="small">Search exact attached or handed-off fault codes. Results are leads, not verified repair instructions.</p>'+(!unique.length?'<p class="small">Attach a fault code to search.</p>':'<label>Fault code <select data-bulletin-code>'+unique.map(c=>'<option>'+esc(c)+'</option>').join("")+'</select></label><button type="button" class="btn" data-search-bulletin>Search public sources</button><div data-bulletin-results role="status"></div>')+'<p><a href="./technical-library.html?category=technical_bulletin" target="_blank" rel="noopener noreferrer">Open saved bulletins ↗</a></p></details>';
 const button=panel.querySelector("[data-search-bulletin]");if(!button)return;
 const result=panel.querySelector("[data-bulletin-results]"),select=panel.querySelector("[data-bulletin-code]");
 select.addEventListener("change",()=>{result.textContent="Search the selected fault.";});
 button.addEventListener("click",async()=>{const code=select.value;button.disabled=true;result.textContent="Searching public OEM sources…";try{
  const data=await searchPublicBulletins(vehicle,code);if(!panel.isConnected||select.value!==code)return;
  result.innerHTML=data.results.length?data.results.slice(0,5).map(item=>'<article class="testbox"><b>'+esc(item.title||"Public source")+'</b><p class="small">Possible match — applicability unconfirmed.</p><a class="btn" href="'+esc(publicBulletinUrl(item.url))+'" target="_blank" rel="noopener noreferrer">Open source ↗</a> <a class="btn" href="'+esc(libraryLeadHref(item,vehicle,code))+'" target="_blank" rel="noopener noreferrer">Save to Technical Library ↗</a></article>').join(""):'<p class="small">'+(data.searchStatus==="provider-unavailable"?"Search provider unavailable.":"No indexed matches returned.")+' This does not mean no bulletin exists.</p>';
 }catch(error){if(panel.isConnected&&select.value===code)result.textContent="Search failed: "+error.message;}finally{button.disabled=false;}});
}
