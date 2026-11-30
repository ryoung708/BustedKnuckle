// Curated published sources only. Applicability is a technician check, not a
// VIN decode or a claim that a campaign is open.
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const SCR="https://static.nhtsa.gov/odi/tsbs/2023/MC-10238786-0001.pdf";
export function stepBulletins(fault,vehicle,step,flow={}){
 if(!fault||!step)return [];
 const key=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 const rows=[];
 if(/\bmack\b/i.test(vehicle?.make||"")&&key==="P20EE00"){
  if(["functional_scrEfficiency_confirm","functional_scrEfficiency_compare"].includes(step.id)){
   rows.push({id:"K65527708",title:"Check campaign eligibility first",scope:"MY 2018–2019, US17+OBD16/18, listed configurations.",action:"Check current VIN campaign status for EC0020a, EC0022a/b/c. If applicable, follow current recall direction before continuing SCR diagnosis.",url:"https://static.nhtsa.gov/odi/tsbs/2020/MC-10174647-0001.pdf#page=1"});
   rows.push({id:"M-258-041A",title:"One-box DEF crystallization",scope:"Mack build Nov 2018–Dec 2020, one-box SCR, substantial deposits; active or inactive P20EE.",action:"Inspect the relevant dosing area under approved safe conditions; if matching, review current cleaning and installation procedure before catalyst diagnosis.",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10215321-0001.pdf#page=3"});
  }
  if(["functional_scrEfficiency_compare","functional_scrEfficiency_first","functional_scrEfficiency_second"].includes(step.id))rows.push({id:"SCR troubleshooting guide",title:"DEF, NOx and SCR test order",scope:"Published US10+OBD13 and newer guide; confirm emissions and turbo architecture.",action:"Address upstream concerns first. DEF quality and dosing quantity: PTT 2589-08-03-05, subsections 1–3 if applicable. Then evaluate NOx condition and select the applicable SCR assessment from the guide.",url:SCR+"#page=2"});
  if(step.id==="functional_scrEfficiency_first")rows.push({id:"M-258-041A",title:"Check crystallization bulletin",scope:"Mack one-box builds Nov 2018–Dec 2020 with substantial deposits.",action:"Use current applicable OEM service direction; do not extrapolate to another layout.",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10215321-0001.pdf#page=3"});
  return rows;
 }
 // Other already curated fault-specific references are surfaced on the initial
 // step only. Search-engine leads remain in the existing source search panel.
 if(step.id===flow.steps?.[0]?.id&&flow.sourceTitle&&/^https:\/\//i.test(flow.sourceUrl||""))rows.push({id:"Linked OEM reference",title:flow.sourceTitle,scope:flow.applicability||"Verify current vehicle-specific applicability.",action:"Review this reference and its applicability before the relevant test.",url:flow.sourceUrl});
 return rows;
}
export function renderStepBulletins(fault,vehicle,step,flow){
 const rows=stepBulletins(fault,vehicle,step,flow);
 if(!rows.length)return "";
 return '<details class="ik-step-bulletins" open><summary>Service bulletin guidance · '+rows.length+' reference'+(rows.length===1?"":"s")+'</summary><p class="small">Relevant published guidance — applicability not confirmed. No campaign or repair authorization inferred.</p>'+rows.map(r=>'<article><strong>'+esc(r.id)+' · '+esc(r.title)+'</strong><p>'+esc(r.action)+'</p><details><summary class="small">Applicability &amp; original source</summary><p class="small">'+esc(r.scope)+'</p><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">Open original source ↗</a></details></article>').join("")+'</details>';
}
