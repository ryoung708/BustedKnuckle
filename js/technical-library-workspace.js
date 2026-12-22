import {escapeHtml as esc} from "./html-escape.js";
import { supabase as client } from "./supabase-client.js";
import {bindWorkspaceSignIn,bindPasswordSetup,showPasswordRecovery,bindGlobalSignOut} from "./workspace-auth.js";
import { parseBulletinIntelligence } from "./bulletin-intelligence.js";
import {bulletinReviewBinding,hasCurrentBulletinBinding,stepReviewRequest,reviewedProcedurePages,validateDiagnosticStepLinks,libraryLeadFromSearch,leadNote,isBulletinLead,existingBulletinLead,publicBulletinUrl,LEAD_TAG,libraryCollectionRows,catalogLibrarySources,catalogReferenceMatches} from "./shared-bulletin-research.js";
const BUCKET = "ironknuckle-technical-library";
// Keep extracted reference text bounded to avoid oversized browser/database writes.
const MAX_EXTRACT_CHARS = 1_500_000;
const $ = id => document.getElementById(id);
let user = null;
let documents = [];
const incomingLead=libraryLeadFromSearch(location.search),requestedDocument=new URLSearchParams(location.search).get("document");let libraryLoaded=false;
const requestedStep=stepReviewRequest(location.search),requestedPage=Number(new URLSearchParams(location.search).get("sourcePage"));
import {types,typeOf,typeLabel,payloadFor,visibleTags,matchesMetadata} from "./technical-library-categories.js";
const filters={filterMake:"manufacturer",filterModel:"model",filterYear:"model_year",filterSystem:"system",filterReference:"source_reference"};
function options(selected="",all=false){return types.filter(t=>all||t[0]).map(([id,label])=>'<option value="'+esc(id)+'"'+(selected===id?' selected':'')+'>'+esc(label)+'</option>').join("");}
const browseState={category:"",source:"all",kind:"all"};
const browseLabel=id=>id==="technical_bulletin"?"Bulletins & notices":types.find(t=>t[0]===id)?.[1]||"All documents";
const artIndex={"":0,service_manual:1,technical_bulletin:2,wiring_diagram:3,troubleshooting_guide:4,repair_procedure:5,system_description:6,specification:7,technical_reference:8,training_reference:9,other:10};
function initTypes(){
 $("category").innerHTML=options("service_manual");
 const params=new URLSearchParams(location.search);
 const requested=params.get("category");if(types.some(t=>t[0]===requested))browseState.category=requested;
 if(requestedDocument){$("showAllDocuments").classList.remove("hidden");$("libraryRefinements").classList.add("hidden");}
 const source=params.get("source");if(!requestedDocument&&["public","private"].includes(source))browseState.source=source;
 const reference=params.get("reference");if(reference)$("filterReference").value=reference;
 for(const [id,,hint,icon] of types){
  const label=browseLabel(id),description=id==="technical_bulletin"?"Service updates & recalls":hint;
  const b=document.createElement("button");b.type="button";b.className="library-type";b.dataset.type=id;
  const index=artIndex[id]??11;b.style.setProperty("--sprite-x",(index%4)*100/3+"%");b.style.setProperty("--sprite-y",Math.floor(index/4)*50+"%");
  b.innerHTML='<span class="library-type-head"><span class="library-type-count" aria-hidden="true"><span data-count></span><small data-count-label>docs</small></span></span><span class="library-type-copy"><strong>'+esc(label)+'</strong><span class="library-type-hint">'+esc(description)+'</span></span><span class="library-type-art" aria-hidden="true"><span class="library-type-icon">'+esc(icon)+'</span></span>';
  b.addEventListener("click",()=>selectCategory(id));$("documentTypes").append(b);
 }
 // Load one local, optimized artwork atlas. Text symbols remain if the asset fails.
 const art=new Image();art.onload=()=>{$("documentTypes").classList.add("has-art");};art.src="./assets/library-category-art.webp";
 for(const button of $("filterSource").querySelectorAll("button"))button.addEventListener("click",()=>selectSource(button.dataset.value));
 for(const button of $("filterKind").querySelectorAll("button"))button.addEventListener("click",()=>selectKind(button.dataset.value));
 for(const id of Object.keys(filters))$(id).addEventListener("input",renderDocuments);
 $("clearFilters").addEventListener("click",()=>{for(const id of Object.keys(filters))$(id).value="";$("search").value="";Object.assign(browseState,{category:"",source:"all",kind:"all"});renderDocuments();});
}
function collectionRows(){if(!user)return [];const owned=documents.filter(row=>row.owner_id===user.id);return requestedDocument?owned:libraryCollectionRows(owned,browseState.source);}
function selectSource(source){if(requestedDocument)return;browseState.source=source;if(source==="public")browseState.category="technical_bulletin";if(source!=="public")browseState.kind="all";renderDocuments();}
function selectCategory(category){browseState.category=category;if(category!=="technical_bulletin"){browseState.kind="all";if(category&&browseState.source==="public")browseState.source="all";}renderDocuments();}
function selectKind(kind){if(requestedDocument)return;browseState.kind=kind;if(kind!=="all"){browseState.source="public";browseState.category="technical_bulletin";}renderDocuments();}
function renderTypes(category,collection){
 for(const b of $("documentTypes").querySelectorAll("button")){
  const count=collection.filter(d=>!b.dataset.type||typeOf(d)===b.dataset.type).length;
  b.setAttribute("aria-pressed",String(b.dataset.type===category));
  b.querySelector("[data-count]").textContent=count;
  b.querySelector("[data-count-label]").textContent=count===1?"doc":"docs";
  b.setAttribute("aria-label",b.querySelector("strong").textContent+", "+count+" "+(count===1?"item":"items"));
 }
 for(const [id,value] of [["filterSource",browseState.source],["filterKind",browseState.kind]]){
  for(const button of $(id).querySelectorAll("button"))button.setAttribute("aria-pressed",String(button.dataset.value===value));
 }
 $("publicationFilters").classList.toggle("hidden",Boolean(requestedDocument)||browseState.source==="private"||(category!=="technical_bulletin"&&browseState.source!=="public"));
 $("resultsTitle").textContent=browseLabel(category);
}
async function recategorize(id,type,button){
 const row=documents.find(d=>d.id===id),owner=user?.id;if(!row||!owner||isBulletinLead(row)||row.source_type==="oem_bulletin")return;
 button.disabled=true;
 try{const {data,error}=await client.from("technical_documents").update({...payloadFor(type,row.tags||[]),updated_at:new Date().toISOString()}).eq("id",id).eq("owner_id",owner).select("id,category,tags").single();
 if(user?.id!==owner)return;if(error||!data)throw error||Error("Document not updated");Object.assign(row,data);renderDocuments();setStatus("listStatus","Document type updated. Original and linked evidence unchanged.","good");}
 catch(error){if(user?.id===owner)setStatus("listStatus","Could not update document type: "+error.message,"bad");}finally{button.disabled=false;}
}
const sourceLabels = {oem_service_info:"OEM service information",oem_bulletin:"OEM technical bulletin",training_reference:"Training reference",other:"Other / not confirmed"};
function setStatus(id,message,type=""){const el=$(id);el.textContent=message;el.className="status"+(type?" "+type:"");}
function sizeLabel(bytes){if(bytes<1024*1024)return Math.max(1,Math.round(bytes/1024))+" KB";return (bytes/(1024*1024)).toFixed(1)+" MB";}
function safeFileName(name){return name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(-120)||"document";}
function showSignedIn(){ $("authPanel").classList.add("hidden"); $("libraryApp").classList.remove("hidden"); $("accountLabel").textContent=user.email||"Signed in"; $("passwordAccountEmail").value=user.email||""; }
function showSignedOut(){ $("passwordAccountEmail").value=""; $("authPanel").classList.remove("hidden"); $("libraryApp").classList.add("hidden"); documents=[];libraryLoaded=false;$("documentList").replaceChildren();$("bulletinLeadPanel").classList.add("hidden"); }
function matches(row,query,category){const hay=[row.title,row.original_name,row.manufacturer,row.model,row.model_year,row.system,row.source_reference,row.revision,row.notes,row.extracted_text,(row.tags||[]).join(" "),sourceLabels[row.source_type],typeLabel(row)].join(" ").toLowerCase();const codeSearch=/^[pcbu][0-9a-f]{4}[- ]?[0-9a-f]{2}$/i.test(query)&&row.curated?.codes.some(code=>code.toLowerCase()===query.replace(/[- ]/g,""));return (!query||hay.includes(query)||codeSearch)&&(!category||typeOf(row)===category)&&matchesMetadata(row,Object.fromEntries(Object.entries(filters).filter(([id])=>(!row.curated||id!=="filterYear")&&(id!=="filterReference"||!catalogReferenceMatches(row,$("filterReference").value))).map(([id,field])=>[field,$(id).value])))&&(!row.curated||!$("filterYear").value.trim()||(/^\d{4}$/.test($("filterYear").value.trim())&&row.curated.minYear&&Number($("filterYear").value)>=row.curated.minYear&&(!row.curated.maxYear||Number($("filterYear").value)<=row.curated.maxYear)));}
const publicationLabels={service:"Service bulletin",software:"Software release notes",recall:"Safety recall notice"};
function renderCatalogCard(row){
 const ref=row.curated,kind=Object.hasOwn(publicationLabels,ref.documentKind)?ref.documentKind:"other";
 const labels=catalogLibrarySources(ref).map(({url,makes})=>{
  const host=new URL(url).hostname,source=host==="static.nhtsa.gov"?"NHTSA PDF":host==="oemdtc.com"||host==="www.oemdtc.com"?"Filing index":"Public source";
  return '<a class="btn primary" aria-label="Open '+esc(makes.join(" / "))+' source ↗" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(makes.join(" / ")+" · "+source)+' ↗</a>';
 }).join("");
 return '<article class="doc" data-kind="'+esc(kind)+'"><div class="doc-kicker">'+esc(ref.number)+'</div><div class="doc-top"><div class="doc-title">'+esc(ref.title)+'</div><span class="pill">'+esc(publicationLabels[kind]||"Unclassified publication")+'</span></div><p class="doc-meta">'+esc([row.manufacturer,row.system,(kind==="recall"?"Acknowledged ":"")+row.revision].join(" · "))+'</p><p class="doc-note">'+esc(row.notes)+'</p>'+(row.tags.length?'<div class="doc-code-list" aria-label="Referenced fault codes">'+row.tags.map(code=>'<span class="doc-code">'+esc(code)+'</span>').join("")+'</div>':'')+'<div class="doc-actions">'+labels+'</div><details class="doc-detail"><summary>Applicability &amp; filing details</summary><p class="doc-meta">'+esc(row.model)+'<br>'+esc(row.source_reference)+'<br>Confirm current revision and vehicle applicability; not approved private evidence.'+(kind==="recall"?' Verify campaign status by VIN; this is not a repair procedure.':kind==="software"?' Refer to current authorized release instructions; this is not a diagnostic procedure.':'')+'</p></details></article>';
}
function renderDocuments(){
 const query=$("search").value.trim().toLowerCase(), category=browseState.category;
 const collection=collectionRows();
 renderTypes(category,collection);
 const rows=collection.filter(row=>(!requestedDocument||row.id===requestedDocument)&&matches(row,query,category)&&(browseState.kind==="all"||row.curated?.documentKind===browseState.kind));
 $("docCount").textContent=rows.length+" of "+collection.length+" items";
 const box=$("documentList");
 if(!rows.length){box.innerHTML='<div class="empty">'+(collection.length?'No documents or references match this search.':'Your Technical Library is empty. Open Add a technical document below to upload your first authorized reference.')+'</div>';return;}
 box.innerHTML=rows.map(row=>row.curated?renderCatalogCard(row):isBulletinLead(row)?'<article class="doc"><div class="doc-top"><div class="doc-title">'+esc(row.title)+'</div><span class="pill">Unverified public reference</span></div><p class="doc-meta">'+esc([row.manufacturer,...(row.tags||[]).filter(t=>t!==LEAD_TAG)].filter(Boolean).join(" · "))+'</p><p class="doc-note">'+esc(row.notes||"Verify original source and applicability.")+'</p><div class="doc-actions">'+(publicBulletinUrl(row.source_reference)?'<a class="btn primary" href="'+esc(publicBulletinUrl(row.source_reference))+'" target="_blank" rel="noopener noreferrer">Open public source ↗</a>':"")+'<button class="btn danger" data-delete="'+esc(row.id)+'">Delete reference</button></div></article>':'<article class="doc"><div class="doc-top"><div class="doc-title">'+esc(row.title)+'</div><span class="pill">'+esc(typeLabel(row))+'</span></div><div class="doc-meta">'+esc([row.manufacturer,row.model,row.model_year,row.system].filter(Boolean).join(" · ")||"No equipment details added")+'<br>'+esc(sourceLabels[row.source_type]||"Other")+(row.source_reference?' · '+esc(row.source_reference):'')+(row.revision?' · '+esc(row.revision):'')+'<br>'+esc(row.original_name)+' · '+sizeLabel(Number(row.size_bytes)||0)+' · '+new Date(row.created_at).toLocaleDateString()+(visibleTags(row.tags||[]).length?'<br>Tags: '+esc(visibleTags(row.tags||[]).join(", ")):'')+'<br>Text extraction: '+esc(row.extraction_status||"pending")+(row.extraction_page_count?' · '+row.extraction_page_count+' pages':'')+'</div>'+(row.notes?'<div class="doc-note">'+esc(row.notes)+'</div>':'')+'<div class="doc-actions"><button class="btn primary" data-preview="'+esc(row.id)+'">Open original</button>'+(row.mime_type==="application/pdf"?'<button class="btn" data-visual="'+esc(row.id)+'">View pages</button>':'')+(row.category==="technical_bulletin"||row.source_type==="oem_bulletin"?'<button class="btn primary" data-bulletin="'+esc(row.id)+'">Read bulletin</button>':'')+'</div><details class="doc-detail"><summary>Document tools</summary><div class="doc-actions"><button class="btn" data-read="'+esc(row.id)+'">Read extracted text</button><button class="btn" data-extract="'+esc(row.id)+'">Extract / re-extract</button><button class="btn" data-download="'+esc(row.id)+'">Download</button><button class="btn danger" data-delete="'+esc(row.id)+'">Delete</button><a class="btn" href="./oem-specification-assistant.html?document='+encodeURIComponent(row.id)+'">Use as specification source ↗</a></div>'+(row.source_type==="oem_bulletin"?'':'<div class="doc-type-edit"><select aria-label="Change document type">'+options(typeOf(row))+'</select><button type="button" class="btn" data-recategorize="'+esc(row.id)+'">Save type</button></div>')+'</details></article>').join("");
 box.querySelectorAll("[data-recategorize]").forEach(b=>b.addEventListener("click",()=>recategorize(b.dataset.recategorize,b.parentElement.querySelector("select").value,b)));
 box.querySelectorAll("[data-preview]").forEach(button=>button.addEventListener("click",()=>openDocument(button.dataset.preview)));
 box.querySelectorAll("[data-visual]").forEach(button=>{const page=button.dataset.visual===requestedDocument&&Number.isInteger(requestedPage)&&requestedPage>0?requestedPage:1;if(page>1)button.textContent="View source page "+page;button.addEventListener("click",()=>openVisualViewer(button.dataset.visual,page));});
 box.querySelectorAll("[data-read]").forEach(button=>button.addEventListener("click",()=>readExtractedText(button.dataset.read)));
 box.querySelectorAll("[data-bulletin]").forEach(button=>button.addEventListener("click",()=>openBulletinReader(button.dataset.bulletin)));
 box.querySelectorAll("[data-extract]").forEach(button=>button.addEventListener("click",()=>runExtraction(button.dataset.extract)));
 box.querySelectorAll("[data-download]").forEach(button=>button.addEventListener("click",()=>downloadDocument(button.dataset.download)));
 box.querySelectorAll("[data-delete]").forEach(button=>button.addEventListener("click",()=>deleteDocument(button.dataset.delete)));
}

function pdfTextLines(items){
 const lines=[];let current=[],lastY=null;
 for(const item of items||[]){
  const value=String(item.str||"").trim();if(!value)continue;
  const y=Number(item.transform?.[5]);
  if(current.length&&Number.isFinite(y)&&Number.isFinite(lastY)&&Math.abs(y-lastY)>3){lines.push(current.join(" "));current=[];}
  current.push(value);if(Number.isFinite(y))lastY=y;
 }
 if(current.length)lines.push(current.join(" "));
 return lines.join("\n");
}
async function extractFileText(file, onProgress=()=>{}){
 const type=file.type||"";
 const isPdf=type==="application/pdf"||file.name?.toLowerCase().endsWith(".pdf");
 const isImage=["image/jpeg","image/png","image/webp"].includes(type)||/\.(jpe?g|png|webp)$/i.test(file.name||"");
 const isText=type==="text/plain"||type==="text/csv"||type==="application/json"||/\.(txt|csv|json)$/i.test(file.name||"");
 if(isText)return {text:(await file.text()).slice(0,MAX_EXTRACT_CHARS),status:"extracted",pageCount:null,error:null,method:"text"};
 if(!isPdf&&!isImage)return {text:null,status:"unsupported",pageCount:null,error:"Supported: text-native or scanned PDF, JPG, PNG, WebP, TXT, CSV and JSON."};
 const {createWorker}=await import("https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.esm.min.js");
 let worker=null, pdf=null, total=0, ocrCount=0, failedOcr=0;
 const pages=[];
 try{
  if(isPdf){
   const pdfjs=await getPdfJs();
   pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
  }
  const pageCount=isPdf?pdf.numPages:1;
  const maxPages=Math.min(pageCount,100);
  for(let pageNo=1;pageNo<=maxPages;pageNo++){
   onProgress("Reading page "+pageNo+" of "+pageCount+"…");
   let line="", method="text";
   if(isPdf){
    const page=await pdf.getPage(pageNo),content=await page.getTextContent();
    line=pdfTextLines(content.items).trim();
    if(line.length<35){
     try{
      if(!worker)worker=await createWorker("eng",1,{logger:message=>{if(message.status==="recognizing text")onProgress("OCR page "+pageNo+" of "+pageCount+" · "+Math.round((message.progress||0)*100)+"%");}});
      const viewport=page.getViewport({scale:2});
      const canvas=document.createElement("canvas"),context=canvas.getContext("2d");
      canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
      await page.render({canvasContext:context,viewport}).promise;
      const recognized=await worker.recognize(canvas);
      line=(recognized.data.text||"").trim();
      method="ocr";ocrCount++;
      canvas.width=0;canvas.height=0;
      if(!line)failedOcr++;
     }catch(ocrError){method="ocr failed";failedOcr++;line=line||("OCR failed: "+(ocrError.message||String(ocrError)));}
    }
   }else{
    if(!worker)worker=await createWorker("eng",1,{logger:message=>{if(message.status==="recognizing text")onProgress("OCR image · "+Math.round((message.progress||0)*100)+"%");}});
    const recognized=await worker.recognize(file);
    line=(recognized.data.text||"").replace(/\s+/g," ").trim();
    method="ocr";ocrCount++;if(!line)failedOcr++;
   }
   if(line)pages.push("[Page "+pageNo+(method==="text"?"":" · "+method)+"]\n"+line);
   total+=line.length;
   if(total>=MAX_EXTRACT_CHARS)break;
  }
  const extracted=pages.join("\n\n").slice(0,MAX_EXTRACT_CHARS);
  const capped=pageCount>maxPages||total>MAX_EXTRACT_CHARS;
  const errorParts=[];
  if(failedOcr)errorParts.push(failedOcr+" page(s) had OCR errors or returned no text.");
  if(capped)errorParts.push("Processing was capped at "+maxPages+" pages / 1.5 million characters.");
  if(!extracted.trim())return {text:null,status:"unsupported",pageCount,error:errorParts.join(" ")||"No readable text was found.",method:ocrCount?"ocr":"text"};
  return {text:extracted,status:"extracted",pageCount,error:errorParts.join(" ")||null,method:ocrCount?"text+ocr":"text"};
 }finally{if(worker)await worker.terminate();}
}
let activeBulletinDocumentId=null;
function bulletinSummaryMarkup(data){
 const item=(label,content)=>'<div class="bulletin-item"><h3>'+esc(label)+'</h3><p>'+esc(content||"Not identified — verify in original")+'</p></div>';
 const codes=(data.faultCodes||[]).join(", ")||"No fault codes identified";
 const revisionSource=data.document?.revisionSource?.sourcePage?" · source p. "+data.document.revisionSource.sourcePage:"";
 const dateSource=data.document?.publicationDateSource?.sourcePage?" · source p. "+data.document.publicationDateSource.sourcePage:"";
 const steps=(data.procedureSteps||[]).map(step=>'<li><strong>Step '+esc(step.stepNumber)+'</strong> · '+esc(step.text)+' <span class="muted">(page '+esc(step.sourcePage??"unknown")+')</span></li>').join("");
 const warnings=(data.warnings||[]).map(warning=>'<div class="bulletin-warning">'+esc(warning)+'</div>').join("");
 return item("Bulletin number",data.document?.bulletinNumber)+item("Revision",(data.document?.revision||"Not identified")+revisionSource)+item("Publication date",(data.document?.publicationDate||"Not identified")+dateSource)+item("Fault codes",codes)+
 '<div class="bulletin-item"><h3>Applicability · '+(data.applicability||[]).length+' extracted lines</h3><ul>'+((data.applicability||[]).map(line=>'<li>'+esc(line.text)+' <span class="muted">(p. '+esc(line.sourcePage??"?")+')</span></li>').join("")||"<li>Not identified</li>")+'</ul></div>'+
 '<div class="bulletin-item"><h3>Exclusions · '+(data.exclusions||[]).length+' extracted lines</h3><ul>'+((data.exclusions||[]).map(line=>'<li>'+esc(line.text)+' <span class="muted">(p. '+esc(line.sourcePage??"?")+')</span></li>').join("")||"<li>Not identified</li>")+'</ul></div>'+
 '<div class="bulletin-item" style="grid-column:1/-1"><h3>Procedure · '+(data.procedureSteps||[]).length+' extracted steps</h3><ol>'+steps+'</ol></div>'+
 '<div class="bulletin-item" style="grid-column:1/-1"><h3>Results / decision criteria</h3><ul>'+((data.evaluation||[]).map(line=>'<li>'+esc(line.text)+' <span class="muted">(p. '+esc(line.sourcePage??"?")+')</span></li>').join("")||"<li>Not identified</li>")+'</ul></div>'+
 '<div class="bulletin-item" style="grid-column:1/-1"><h3>Replacement / warranty rules</h3><ul>'+((data.replacementRules||[]).map(line=>'<li>'+esc(line.text)+' <span class="muted">(p. '+esc(line.sourcePage??"?")+')</span></li>').join("")||"<li>Not identified</li>")+'</ul></div>'+
 '<div class="bulletin-item" style="grid-column:1/-1"><h3>Related references</h3><ul>'+((data.references||[]).map(ref=>'<li>'+esc(ref.reference)+' <span class="muted">(p. '+esc(ref.sourcePage??"?")+')</span></li>').join("")||"<li>None identified</li>")+'</ul></div>'+
 '<div class="bulletin-item" style="grid-column:1/-1"><h3>Warnings / review flags</h3>'+warnings+'</div>';
}
function renderDiagnosticStepLinkPanel(data,id){
 const panel=$("diagnosticStepLinkPanel"),pages=reviewedProcedurePages(data);
 panel.classList.toggle("hidden",!requestedStep||id!==requestedDocument);
 if(!requestedStep||id!==requestedDocument)return;
 $("diagnosticStepLinkContext").textContent=requestedStep.workspace.toUpperCase()+" · "+requestedStep.code+" · "+requestedStep.stepId.replaceAll("_"," ");
 $("diagnosticStepLinkPage").innerHTML=pages.map(page=>'<option value="'+page+'">Page '+page+'</option>').join("");
 $("addDiagnosticStepLink").disabled=!pages.length;
 $("diagnosticStepLinkStatus").textContent=pages.length?"Confirm the original page supports this exact test, then add it to the review and approve.":"No page-cited procedure was found in the extraction. Review and correct the extraction first.";
}
function addDiagnosticStepLink(){
 if(!requestedStep||activeBulletinDocumentId!==requestedDocument||!user)return;
 let data;try{data=JSON.parse($("bulletinJsonEditor").value);}catch{setStatus("diagnosticStepLinkStatus","Correct invalid extraction JSON first.","bad");return;}
 const links=validateDiagnosticStepLinks(data);
 if(!links){setStatus("diagnosticStepLinkStatus","Existing page links are invalid. Review the extraction and links before continuing.","bad");return;}
 const candidate={...requestedStep,sourcePage:Number($("diagnosticStepLinkPage").value)};
 const proposed={...data,diagnosticStepLinks:[...links,candidate]};
 const validated=validateDiagnosticStepLinks(proposed);
 if(!validated){setStatus("diagnosticStepLinkStatus","The source page or exact fault code is not in the reviewed extraction.","bad");return;}
 if(!confirm("Have you checked the original page and confirmed it supports this specific test? This is a reference only, not an OEM applicability decision."))return;
 data.diagnosticStepLinks=validated;
 $("bulletinJsonEditor").value=JSON.stringify(data,null,2);
 setStatus("diagnosticStepLinkStatus","Page link added to the editor. Approve the reviewed bulletin to publish it privately.","good");
}
async function openBulletinReader(id){
 const row=documents.find(item=>item.id===id);if(!row)return;
 if(isBulletinLead(row)){setStatus("listStatus","A saved public link is not an OEM document. Add an authorized original before extraction or approval.","bad");return;}
 if(!row.extracted_text){setStatus("listStatus","Extract text from this document first. For scanned PDFs, the extraction now includes browser OCR.","bad");return;}
 activeBulletinDocumentId=id;
 $("bulletinDocumentTitle").textContent=row.title+" · "+row.original_name;
 let data;
 const {data:saved,error}=await client.from("bulletin_intelligence").select("*").eq("document_id",id).maybeSingle();
 if(error){setStatus("listStatus","Bulletin review storage is not available yet. Apply the bulletin_intelligence migration before using review/save: "+error.message,"bad");return;}
 if(saved){data=saved.extracted_data;$("bulletinReviewStatus").textContent="Saved status: "+saved.review_status+(saved.review_status==="approved"&&!hasCurrentBulletinBinding(row,data)?" · original revision/extraction needs re-review":"");}
 else{
  data=parseBulletinIntelligence(row.extracted_text,{title:row.title,manufacturer:row.manufacturer,model:row.model,source_reference:row.source_reference,revision:row.revision,pageCount:row.extraction_page_count,fileName:row.original_name});
  $("bulletinReviewStatus").textContent="New extraction · candidate only";
 }
 $("bulletinSummary").innerHTML=bulletinSummaryMarkup(data);
 $("bulletinJsonEditor").value=JSON.stringify(data,null,2);
 renderDiagnosticStepLinkPanel(data,id);
 $("bulletinReader").classList.remove("hidden");
 $("bulletinReader").scrollIntoView({behavior:"smooth",block:"start"});
}
async function saveBulletinIntelligence(approve=false){
 if(!activeBulletinDocumentId||!user)return;
 let extractedData;
 try{extractedData=JSON.parse($("bulletinJsonEditor").value);}catch(error){setStatus("bulletinReviewStatus","JSON is invalid: "+error.message,"bad");return;}
 if(!extractedData||typeof extractedData!=="object"||!extractedData.document||!Array.isArray(extractedData.procedureSteps)){setStatus("bulletinReviewStatus","The extraction is missing required document or procedure fields.","bad");return;}
 const stepLinks=validateDiagnosticStepLinks(extractedData);
 if(approve&&!stepLinks){setStatus("bulletinReviewStatus","Review invalid diagnostic page links before approval.","bad");return;}
 if(stepLinks&&extractedData.diagnosticStepLinks!==undefined)extractedData.diagnosticStepLinks=stepLinks;
 const reviewStatus=approve?"approved":"candidate";
 // Fetch the original row again, scoped to the signed-in owner, so a stale
 // editor cannot approve a different extraction or changed revision.
 const owner=user.id,id=activeBulletinDocumentId;
 const original=documents.find(row=>row.id===id&&row.owner_id===owner);
 if(!original)return;
 const {data:current,error:originalError}=await client.from("technical_documents").select("id,owner_id,category,source_type,manufacturer,model,model_year,revision,storage_path,extracted_at,tags").eq("id",id).eq("owner_id",owner).single();
 if(originalError||!current||user?.id!==owner||activeBulletinDocumentId!==id){setStatus("bulletinReviewStatus","Original document could not be rechecked. Reopen it before saving.","bad");return;}
 const binding=bulletinReviewBinding(current,extractedData);
 if(approve&&(!binding||!hasCurrentBulletinBinding(original,{...extractedData,reviewBinding:binding}))){setStatus("bulletinReviewStatus","Approval requires the original OEM bulletin, matching recorded revision, manufacturer, bulletin number and current extraction. If the document changed, reopen and review it again.","bad");return;}
 delete extractedData.reviewBinding;
 if(approve)extractedData.reviewBinding=binding;
 extractedData.reviewStatus=reviewStatus;
 const payload={document_id:id,owner_id:owner,extracted_data:extractedData,review_status:reviewStatus,reviewed_at:approve?new Date().toISOString():null};
 const {error}=await client.from("bulletin_intelligence").upsert(payload,{onConflict:"document_id,owner_id"});
 if(error){setStatus("bulletinReviewStatus","Could not save bulletin review: "+error.message,"bad");return;}
 $("bulletinSummary").innerHTML=bulletinSummaryMarkup(extractedData);
 $("bulletinReviewStatus").textContent=approve?"Approved review · bound to original revision and extraction · applicability still unconfirmed":"Saved as review candidate";
 setStatus("listStatus",approve?"Bulletin extraction marked approved. Confirmed content remains linked to its original document and page references.":"Bulletin extraction draft saved privately.","good");
}
function readExtractedText(id){
 const row=documents.find(item=>item.id===id);if(!row)return;
 $("readerTitle").textContent=row.title+" — extracted text";
 $("readerContent").textContent=row.extracted_text||row.extraction_error||"No extracted text is saved yet. Choose Extract / re-extract.";
 $("readerPanel").classList.remove("hidden");
 $("readerPanel").scrollIntoView({behavior:"smooth",block:"start"});
}
async function runExtraction(id){
 const row=documents.find(item=>item.id===id);if(!row)return;
 setStatus("listStatus","Downloading the private original and extracting text in this browser…");
 const {data:blob,error}=await client.storage.from(BUCKET).download(row.storage_path);
 if(error){setStatus("listStatus","Could not retrieve original: "+error.message,"bad");return;}
 try{
   const result=await extractFileText(new File([blob],row.original_name,{type:row.mime_type}),message=>setStatus("listStatus",message));
   const {error:updateError}=await client.from("technical_documents").update({extracted_text:result.text,extraction_status:result.status,extraction_page_count:result.pageCount,extracted_at:new Date().toISOString(),extraction_error:result.error}).eq("id",id);
   if(updateError)throw updateError;
   await loadDocuments();
   setStatus("listStatus",result.status==="extracted"?"Text extracted and saved privately. Search can now find words inside this document.":(result.error||"This file type is not supported yet."),result.status==="extracted"?"good":"bad");
 }catch(error){
   const message=error.message||String(error);
   await client.from("technical_documents").update({extraction_status:"failed",extraction_error:message,extracted_at:new Date().toISOString()}).eq("id",id);
   await loadDocuments();setStatus("listStatus","Text extraction failed: "+message,"bad");
 }
}


let viewerPdf=null,viewerDocument=null,viewerPage=1,viewerScale=1.5,viewerRenderTask=null,viewerRenderToken=0,pdfjsModulePromise=null;
async function getPdfJs(){
 if(!pdfjsModulePromise)pdfjsModulePromise=import("https://esm.sh/pdfjs-dist@4.10.38/build/pdf.mjs").then(pdfjs=>{pdfjs.GlobalWorkerOptions.workerSrc="https://esm.sh/pdfjs-dist@4.10.38/build/pdf.worker.mjs";return pdfjs;});
 return pdfjsModulePromise;
}
async function openVisualViewer(id,initialPage=1){
 const row=documents.find(item=>item.id===id);if(!row)return;
 if(row.mime_type!=="application/pdf"){setStatus("listStatus","Visual page viewing currently supports PDF documents.","bad");return;}
 setStatus("listStatus","Opening private PDF for page viewing…");
 try{
  const {data:blob,error}=await client.storage.from(BUCKET).download(row.storage_path);if(error)throw error;
  const pdfjs=await getPdfJs();viewerPdf=await pdfjs.getDocument({data:new Uint8Array(await blob.arrayBuffer())}).promise;
  viewerDocument=row;viewerPage=Number.isInteger(initialPage)&&initialPage>0&&initialPage<=viewerPdf.numPages?initialPage:1;viewerScale=1.5;$("viewerDocumentTitle").textContent=row.title+" · "+row.original_name;
  $("visualViewer").classList.remove("hidden");await renderVisualPage();$("visualViewer").scrollIntoView({behavior:"smooth",block:"start"});
  setStatus("listStatus","Private PDF opened. Use the page controls to inspect its illustrations.","good");
 }catch(error){setStatus("listStatus","Could not open PDF pages: "+(error.message||String(error)),"bad");}
}
async function renderVisualPage(){
 if(!viewerPdf)return;const token=++viewerRenderToken;
 if(viewerRenderTask){try{viewerRenderTask.cancel();}catch{}viewerRenderTask=null;}
 const page=await viewerPdf.getPage(viewerPage);if(token!==viewerRenderToken)return;
 const viewport=page.getViewport({scale:viewerScale}),canvas=$("viewerCanvas"),context=canvas.getContext("2d"),dpr=Math.min(window.devicePixelRatio||1,2);
 canvas.width=Math.floor(viewport.width*dpr);canvas.height=Math.floor(viewport.height*dpr);canvas.style.width=viewport.width+"px";canvas.style.height=viewport.height+"px";context.setTransform(dpr,0,0,dpr,0,0);
 $("viewerPageLabel").textContent="Page "+viewerPage+" of "+viewerPdf.numPages;$("viewerZoomLabel").textContent=Math.round(viewerScale*100)+"%";
 $("viewerPrev").disabled=viewerPage<=1;$("viewerNext").disabled=viewerPage>=viewerPdf.numPages;setStatus("viewerStatus","Rendering page "+viewerPage+"…");
 try{viewerRenderTask=page.render({canvasContext:context,viewport});await viewerRenderTask.promise;if(token===viewerRenderToken)setStatus("viewerStatus","Page ready. Save this page as a PNG if you are authorized to share it for review.","good");}
 catch(error){if(error?.name!=="RenderingCancelledException")setStatus("viewerStatus","Page render failed: "+(error.message||String(error)),"bad");}
}
function exportVisualPage(){
 const canvas=$("viewerCanvas");if(!viewerPdf||!viewerDocument||!canvas.width)return;
 canvas.toBlob(blob=>{if(!blob){setStatus("viewerStatus","Could not create page image.","bad");return;}
 const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download=safeFileName(viewerDocument.title)+"-page-"+viewerPage+".png";
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
 setStatus("viewerStatus","Page image saved. Attach it here only if your authorization permits sharing it with an external AI service.","good");},"image/png");
}

async function loadDocuments(){
 const owner=user?.id;if(!owner)return;libraryLoaded=false;
 setStatus("listStatus","Loading your private document collection…");
 // Public references remain available to the signed-in user while the
 // private request is pending or unavailable.
 renderDocuments();
 const {data,error}=await client.from("technical_documents").select("*").eq("owner_id",owner).order("created_at",{ascending:false});
 if(user?.id!==owner)return;
 if(error){setStatus("listStatus","Could not refresh private documents. Public catalog remains available; select Public OEM bulletins. "+error.message,"bad");return;}
 documents=data||[];libraryLoaded=true;renderDocuments();renderIncomingLead();
 setStatus("listStatus",documents.length+" private document(s) loaded. Public source references are read-only; your original files remain private.","good");
}
function renderIncomingLead(){
 if(!incomingLead||!user)return;
 $("bulletinLeadPanel").classList.remove("hidden");
 $("bulletinLeadDescription").textContent=[incomingLead.title,incomingLead.manufacturer,incomingLead.code].filter(Boolean).join(" · ");
 $("bulletinLeadOriginal").href=incomingLead.url;
 const existing=existingBulletinLead(documents,incomingLead);
 $("saveBulletinLead").disabled=!libraryLoaded||Boolean(existing);
 setStatus("bulletinLeadStatus",existing?"This source link is already saved in your library.":"Ready to save the source link. Review status remains unverified.",existing?"good":"");
}
async function saveIncomingLead(){
 const owner=user?.id;if(!owner||!incomingLead||!libraryLoaded)return;
 if(existingBulletinLead(documents,incomingLead)){renderIncomingLead();return;}
 const button=$("saveBulletinLead");button.disabled=true;
 const note=leadNote(incomingLead),file=new File([note],"public-bulletin-reference.txt",{type:"text/plain"});
 const path=owner+"/documents/"+crypto.randomUUID()+"-public-bulletin-reference.txt";
 setStatus("bulletinLeadStatus","Saving private reference…");
 try{
  const {error:uploadError}=await client.storage.from(BUCKET).upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError)throw uploadError;
  if(user?.id!==owner){throw Error("Account changed before saving. Sign in to the original account to check the upload.");}
  const payload={owner_id:owner,title:incomingLead.title,category:"technical_bulletin",source_type:"other",manufacturer:incomingLead.manufacturer||null,source_reference:incomingLead.url,tags:[LEAD_TAG,...(incomingLead.code?[incomingLead.code]:[])],notes:"Unverified public reference; search relevance is not applicability or repair authorization.",storage_path:path,original_name:file.name,mime_type:file.type,size_bytes:file.size,extracted_text:null,extraction_status:"pending"};
  const {error}=await client.from("technical_documents").insert(payload);
  if(error){await client.storage.from(BUCKET).remove([path]);throw error;}
  await loadDocuments();if(user?.id===owner)setStatus("bulletinLeadStatus","Public source link saved privately; not approved guidance.","good");
 }catch(error){if(user?.id===owner)setStatus("bulletinLeadStatus","Could not save reference: "+(error.message||String(error)),"bad");}
 finally{if(user?.id===owner)button.disabled=!libraryLoaded||Boolean(existingBulletinLead(documents,incomingLead));}
}
async function openDocument(id){
 const row=documents.find(item=>item.id===id);if(!row)return;
 const {data,error}=await client.storage.from(BUCKET).createSignedUrl(row.storage_path,300);
 if(error){setStatus("listStatus","Preview failed: "+error.message,"bad");return;}
 const link=document.createElement("a");link.href=data.signedUrl;link.target="_blank";link.rel="noopener";document.body.appendChild(link);link.click();link.remove();
}
async function downloadDocument(id){
 const row=documents.find(item=>item.id===id);if(!row)return;
 setStatus("listStatus","Preparing secure download…");
 const {data,error}=await client.storage.from(BUCKET).download(row.storage_path);
 if(error){setStatus("listStatus","Download failed: "+error.message,"bad");return;}
 const url=URL.createObjectURL(data),link=document.createElement("a");link.href=url;link.download=row.original_name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
 setStatus("listStatus","Download ready: "+row.original_name,"good");
}
async function deleteDocument(id){
 const row=documents.find(item=>item.id===id);if(!row||!confirm("Permanently delete "+row.original_name+" from your Technical Library?"))return;
 setStatus("listStatus","Deleting document…");
 const {error:storageError}=await client.storage.from(BUCKET).remove([row.storage_path]);
 if(storageError){setStatus("listStatus","File could not be deleted: "+storageError.message,"bad");return;}
 const {error:rowError}=await client.from("technical_documents").delete().eq("id",id);
 if(rowError){setStatus("listStatus","File was removed but its record could not be deleted: "+rowError.message,"bad");return;}
 documents=documents.filter(item=>item.id!==id);renderDocuments();setStatus("listStatus","Document deleted from your private library.","good");
}
async function uploadDocument(event){
 event.preventDefault();if(!user){setStatus("uploadStatus","Sign in before uploading.","bad");return;}
 const file=$("documentFile").files?.[0];if(!file){setStatus("uploadStatus","Choose a document first.","bad");return;}
 if(file.size>50*1024*1024){setStatus("uploadStatus","This file exceeds the 50 MB limit.","bad");return;}
 const allowed=["application/pdf","image/jpeg","image/png","image/webp","text/plain","application/json","text/csv"];
 if(!allowed.includes(file.type)){setStatus("uploadStatus","Unsupported file type. Use PDF, JPG, PNG, WebP, TXT, JSON or CSV.","bad");return;}
 const title=$("docTitle").value.trim();if(!title){setStatus("uploadStatus","Enter a document title.","bad");return;}
 const path=user.id+"/documents/"+crypto.randomUUID()+"-"+safeFileName(file.name);
 const button=$("uploadButton");button.disabled=true;button.textContent="Uploading…";
 setStatus("uploadStatus","Uploading original file to private storage… please keep this page open.");
 const {error:uploadError}=await client.storage.from(BUCKET).upload(path,file,{contentType:file.type,upsert:false});
 if(uploadError){setStatus("uploadStatus","Upload failed: "+uploadError.message,"bad");button.disabled=false;button.textContent="Upload to Technical Library";return;}
 const tags=$("tags").value.split(",").map(value=>value.trim()).filter(Boolean).slice(0,30);
 let extraction={text:null,status:"pending",pageCount:null,error:null};
 try{extraction=await extractFileText(file,message=>setStatus("uploadStatus",message));}catch(error){extraction={text:null,status:"failed",pageCount:null,error:error.message||String(error)};}
 const payload={owner_id:user.id,title,...payloadFor($("category").value,tags),source_type:$("sourceType").value,manufacturer:$("manufacturer").value.trim()||null,model:$("model").value.trim()||null,model_year:$("modelYear").value.trim()||null,system:$("system").value.trim()||null,source_reference:$("sourceReference").value.trim()||null,revision:$("revision").value.trim()||null,notes:$("notes").value.trim()||null,storage_path:path,original_name:file.name,mime_type:file.type,size_bytes:file.size,extracted_text:extraction.text,extraction_status:extraction.status,extraction_page_count:extraction.pageCount,extracted_at:new Date().toISOString(),extraction_error:extraction.error};
 const {error:recordError}=await client.from("technical_documents").insert(payload);
 if(recordError){await client.storage.from(BUCKET).remove([path]);setStatus("uploadStatus","Document record could not be saved; the uploaded file was rolled back: "+recordError.message,"bad");button.disabled=false;button.textContent="Upload to Technical Library";return;}
 $("uploadForm").reset();await loadDocuments();setStatus("uploadStatus","Document uploaded. The original remains private; extraction status is shown on its document card.","good");
 button.disabled=false;button.textContent="Upload to Technical Library";
}
const accountSignIn=bindWorkspaceSignIn({auth:client.auth,emailInput:$("email"),passwordInput:$("accountPassword"),signInButton:$("signIn"),linkButton:$("sendSignInLink"),recoveryButton:$("forgotPassword"),report:(message,kind)=>setStatus("authStatus",message,kind),redirectTo:location.href.split("#")[0].split("?")[0]});
const passwordSetup=bindPasswordSetup({auth:client.auth,currentUser:()=>user,passwordInput:$("newAccountPassword"),confirmInput:$("confirmAccountPassword"),saveButton:$("saveAccountPassword"),form:$("passwordSetupForm"),revealInput:$("showNewPassword"),report:(message,kind)=>setStatus("passwordSetupStatus",message,kind)});
bindGlobalSignOut({auth:client.auth,button:$("signOutAllDevices"),confirmAction:()=>window.confirm("Sign out of IronKnuckle on all devices?"),report:(message,kind)=>setStatus("passwordSetupStatus",message,kind)});
// Register the listener immediately so a magic-link redirect cannot be missed.
client.auth.onAuthStateChange((event,sessionNow)=>{
 const next=sessionNow?.user||null;if(user?.id!==next?.id){showSignedOut();passwordSetup.clear();}user=next;
 if(user){
   showSignedIn();
   showPasswordRecovery({event,user,panel:$("passwordSettings"),report:(message,kind)=>setStatus("passwordSetupStatus",message,kind)});
   // Do not call Supabase APIs inside onAuthStateChange; defer database work
   // until the auth callback has returned to avoid an auth-lock deadlock.
   if(event==="SIGNED_IN"||event==="TOKEN_REFRESHED"||event==="PASSWORD_RECOVERY"){
     window.setTimeout(()=>loadDocuments().catch(error=>setStatus("listStatus","Could not load documents: "+(error.message||String(error)),"bad")),0);
   }
 }else if(event==="INITIAL_SESSION"||event==="SIGNED_OUT"){
   showSignedOut();if(event==="SIGNED_OUT"){accountSignIn.clear();passwordSetup.clear();$("passwordSettings").open=false;setStatus("passwordSetupStatus","");setStatus("authStatus","Signed out of IronKnuckle in this browser.");}
 }
});
async function init(){
 setStatus("authStatus","Checking your secure sign-in session…");
 const {data:{session},error}=await client.auth.getSession();
 if(error)throw error;
 user=session?.user||null;
 if(user){showSignedIn();await loadDocuments();}
 else {showSignedOut();setStatus("authStatus","Sign in with your account password or secure email link.");}
}

$("closeVisualViewer").addEventListener("click",()=>{$("visualViewer").classList.add("hidden");if(viewerRenderTask){try{viewerRenderTask.cancel();}catch{}}viewerPdf=null;viewerDocument=null;});
$("viewerPrev").addEventListener("click",()=>{if(viewerPage>1){viewerPage--;renderVisualPage();}});
$("viewerNext").addEventListener("click",()=>{if(viewerPdf&&viewerPage<viewerPdf.numPages){viewerPage++;renderVisualPage();}});
$("viewerZoomOut").addEventListener("click",()=>{viewerScale=Math.max(.6,viewerScale-.2);renderVisualPage();});
$("viewerZoomIn").addEventListener("click",()=>{viewerScale=Math.min(3,viewerScale+.2);renderVisualPage();});
$("viewerExport").addEventListener("click",exportVisualPage);

initTypes();
$("saveBulletinLead").addEventListener("click",saveIncomingLead);
$("uploadForm").addEventListener("submit",uploadDocument);
$("refresh").addEventListener("click",loadDocuments);
$("signOut").addEventListener("click",async()=>{const {error}=await client.auth.signOut({scope:"local"});if(error)setStatus("listStatus",error.message,"bad");});
$("search").addEventListener("input",renderDocuments);
$("closeReader").addEventListener("click",()=>$("readerPanel").classList.add("hidden"));
$("closeBulletinReader").addEventListener("click",()=>{$("bulletinReader").classList.add("hidden");activeBulletinDocumentId=null;});
$("addDiagnosticStepLink").addEventListener("click",addDiagnosticStepLink);
$("saveBulletinDraft").addEventListener("click",()=>saveBulletinIntelligence(false));
$("approveBulletin").addEventListener("click",()=>{if(confirm("Have you checked the extracted applicability, exclusions, revision and every procedure step against the authorized original bulletin? This review does not certify applicability to a specific vehicle."))saveBulletinIntelligence(true);});
init().catch(error=>setStatus("authStatus",error.message||String(error),"bad"));
