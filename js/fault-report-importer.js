const PDFJS_URL="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";
const TESSERACT_URL="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.esm.min.js";
const MAX_PDF_PAGES=25;
function normalizeCode(value){return String(value||"").toUpperCase().replace(/[^A-Z0-9]/g,"");}
function codeKey(item){return normalizeCode(item.code);}
function sameFault(left,right){const a=codeKey(left),b=codeKey(right);if(!a||a!==b)return false;const lc=String(left.controller||"").trim().toUpperCase(),rc=String(right.controller||"").trim().toUpperCase();return !lc||!rc||lc===rc;}
// Report text can contain private vehicle and shop identifiers. Do not store
// a page or neighboring fault as a description, even when PDF/OCR has no lines.
export function sanitizeFaultDescription(value){
 const text=String(value||"").replace(/\s+/g," ").trim();
 if(text.length>240||/\b(?:VEHICLE INFORMATION|CHASSIS ID|DTC[S]?\s*[-–—]\s*(?:ACTIVE|INACTIVE)|CONTROL UNIT DTC|FIRST OCCURRENCE LAST OCCURRENCE|DEALER\s+|VIN\s+)\b/i.test(text)||/\b[A-HJ-NPR-Z0-9]{17}\b/i.test(text))return "";
 return text;
}
const tokenPattern=String.raw`\b(?:SPN\s*[:#=-]?\s*\d{1,6}(?:\s*[,/;| -]?\s*FMI\s*[:#=-]?\s*\d{1,2})?|(?:PSID|PPID|SID|PID)\s*[:#=-]?\s*\d{1,6}\s*[,/;| -]?\s*FMI\s*[:#=-]?\s*\d{1,2}|[PBCU][0-9A-F]{4}(?:[-_ ]?[0-9A-F]{2})?)\b`;
const tokenMatches=value=>[...value.matchAll(new RegExp(tokenPattern,"gi"))];
function formatCode(code){
 return String(code).toUpperCase().replace(/\s+/g," ").replace(/^(SPN|PSID|PPID|SID|PID)\s*[:#=-]?\s*(\d+)/,"$1 $2").replace(/\s*[,/;| -]?\s*FMI\s*[:#=-]?\s*(\d+)/," FMI $1").trim();
}
function codeType(code){return /^(PSID|PPID|SID|PID)\b/.test(code)?"legacy":/^SPN\b|\//.test(code)?"j1939":"obd2-or-oem";}
function dateFromPtt(value){
 const m=String(value||"").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?$/);
 if(!m)return "";
 const iso=m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0")+"T"+m[4]+":"+m[5]+":"+(m[6]||"00");
 const timestamp=Date.parse(iso+"Z");
 if(!Number.isFinite(timestamp)||new Date(timestamp).toISOString().slice(0,19)!==iso)return "";
 // Preserve minute-only precision; do not fabricate event seconds.
 return iso.slice(0,m[6]?19:16).replace("T"," ");
}
const reportController=/(?:^|\s)(ACM|EMS|ECM|VECU|TECU|TCM|ABS|APM|IC|LCM|TGW|CCIOM|MID\s+\d{1,3}|SA\s+\d{1,3})\s*$/i;
const cleanController=value=>String(value||"").toUpperCase().replace(/\s+/g," ").trim();
function pttRows(text){
 // Only trust explicit PTT section/table labels and a controller immediately
 // preceding its exact fault token. Flattened PDF text and OCR line wraps
 // both work, without treating dates as SA/SPN/FMI tuples.
 const headers=[...text.matchAll(/\bDTCs?\s*[-–—]\s*(inactive\s+healed|inactive|active)\b/gi)];
 if(!headers.length)return null;
 const rows=[];
 for(let i=0;i<headers.length;i++){
  const h=headers[i],section=h[1].toLowerCase().replace(/\s+/g," ");
  let body=text.slice(h.index+h[0].length,headers[i+1]?.index??text.length);
  const table=body.match(/^\s*control\s+unit\s+dtc\s+first\s+occurrence\s+last\s+occurrence\s+count\b/i);
  if(table)body=body.slice(table[0].length);
  body=body.split(/\b(?:USER\s+|DEALER\s+|DIAGNOSTICS\s+\d|VEHICLE INFORMATION\b)/i)[0];
  const tokens=tokenMatches(body).map(m=>{
   const before=body.slice(0,m.index);
   const c=before.match(reportController);
   return {code:formatCode(m[0]),index:m.index,end:m.index+m[0].length,controller:cleanController(c?.[1]),rowStart:c?c.index:m.index};
  });
  for(let n=0;n<tokens.length;n++){
   const t=tokens[n],next=tokens[n+1];
   let description=body.slice(t.end,next?.rowStart??body.length).trim();
   let count="",first="",last="";
   // The table's last three fields are two dates (or dashes) and count.
   const date=String.raw`(?:\d{1,2}\/\d{1,2}\/\d{4}\s+\d{2}:\d{2}(?::\d{2})?|-{1,2})`;
   const tail=description.match(new RegExp("\\s+("+date+")\\s+("+date+")\\s+(\\d{1,9})\\s*$"));
   if(tail){description=description.slice(0,tail.index);if(table&&t.controller){first=dateFromPtt(tail[1]);last=dateFromPtt(tail[2]);count=tail[3];}}
   // Unstructured or uncertain rows may still identify a code, but their
   // table association and descriptive text must be reviewed.
   const trusted=Boolean(table&&t.controller);
   rows.push({code:t.code,codeType:codeType(t.code),description:trusted?sanitizeFaultDescription(description.replace(/^[\s,;:|–—-]+/,"")):"",controller:t.controller,status:trusted?(section==="active"?"active":"inactive"):"unknown",occurrenceCount:count,firstOccurrence:first,lastOccurrence:last,reportedSection:trusted?section:""});
  }
 }
 return rows;
}
export function parseFaultReportText(text){
 const original=String(text||"").replace(/\r/g,"\n"),flat=original.replace(/\s+/g," ").trim();
 const structured=pttRows(flat);
 const found=new Map();
 const add=row=>{
  const normalized=normalizeCode(row.code);if(!normalized)return;
  const controller=cleanController(row.controller),identity=normalized+"|"+controller;
  const description=sanitizeFaultDescription(row.description);
  const status=row.status||"unknown";
  const prior=found.get(identity);
  if(prior){
   if(prior.status!==status){prior.status="unknown";prior.reportedSection="";prior.occurrenceCount="";prior.firstOccurrence="";prior.lastOccurrence="";}
   if(!prior.description&&description)prior.description=description;
   prior.sourceLine=prior.code+(controller?" · "+controller:"");
   return;
  }
  found.set(identity,{...row,controller,status,description,sourceLine:row.code+(controller?" · "+controller:"")});
 };
 if(structured){structured.forEach(add);return [...found.values()];}
 for(const raw of original.split(/\n+/)){
  const line=raw.replace(/\s+/g," ").trim();if(!line)continue;
  const tokens=tokenMatches(line);
  // Only a real numeric SAE tuple is a fault, not a calendar date or a
  // substring inside another code/number.
  for(const m of line.matchAll(/\b(\d{1,3})\s*\/\s*(\d{1,6})\s*\/\s*(\d{1,2})\b(?!\/)/g)){
   if(Number(m[1])>253||Number(m[2])>524287||Number(m[3])>31||/\/$/.test(line.slice(0,m.index)))continue;
   if(tokens.every(t=>m.index+m[0].length<=t.index||m.index>=t.index+t[0].length))tokens.push(m);
  }
  for(const m of tokens){
   const code=formatCode(m[0]),single=tokens.length===1&&line.length<=300;
   const evidence=single?parseReportRowEvidence(line):{controller:"",status:"unknown",occurrenceCount:"",firstOccurrence:"",lastOccurrence:""};
   const after=line.slice(m.index+m[0].length).replace(/^[\s|,:;\-]+/,"").split(/\s*[|;,]\s*(?:controller|module|ecu|status|first|last|count|occurrences?)\s*[:=]/i)[0];
   add({code,codeType:codeType(code),description:single?sanitizeFaultDescription(after):"",...evidence});
  }
 }
 return [...found.values()];
}
export function findFaultDuplicates(candidates,existing){
 const seen=[...(existing||[])],duplicates=new Set();
 (candidates||[]).forEach((item,index)=>{if(seen.some(prior=>sameFault(item,prior)))duplicates.add(index);else seen.push(item);});
 return duplicates;
}
// Repair only a uniquely identifiable, untouched legacy import. A prior
// investigation, manual status, or ambiguous controller requires technician review.
export function findLegacyReportRepairs(candidates,existing){
 const repairs=new Map();
 (candidates||[]).forEach((candidate,index)=>{
  const key=codeKey(candidate);
  if(!key||!String(candidate.controller||"").trim()||!["active","inactive","intermittent","confirmed"].includes(candidate.reportEvidence?.status))return;
  const matches=(existing||[]).filter(f=>codeKey(f)===key);
  if(matches.length!==1||candidates.filter(f=>codeKey(f)===key).length!==1)return;
  const prior=matches[0];
  if(prior.source!=="Imported fault report"||prior.id||prior.reportEvidence||String(prior.controller||"").trim()||(prior.status&&prior.status!=="unknown")||sanitizeFaultDescription(prior.description))return;
  repairs.set(index,prior);
 });
 return repairs;
}
export function resolveTesseractCreateWorker(module){
 const candidates=[module?.createWorker,module?.default?.createWorker,module?.Tesseract?.createWorker,module?.default?.Tesseract?.createWorker];
 return candidates.find(candidate=>typeof candidate==="function")||null;
}
async function getTesseractWorker(onProgress){
 const module=await import(TESSERACT_URL);
 const createWorker=resolveTesseractCreateWorker(module);
 if(!createWorker)throw new Error("OCR library loaded, but its createWorker API was not found. Please refresh the page and try again.");
 return createWorker("eng",1,{logger:event=>{if(event.status==="recognizing text")onProgress?.("OCR reading report… "+Math.round((event.progress||0)*100)+"%");}});
}
async function recognizeImage(file,onProgress){
 const worker=await getTesseractWorker(onProgress);
 try{const result=await worker.recognize(file);return result.data.text||"";}finally{await worker.terminate();}
}
export async function extractFaultReport(file,{onProgress=()=>{}}={}){
 const name=String(file?.name||"").toLowerCase(),isPdf=file?.type==="application/pdf"||name.endsWith(".pdf");
 if(file?.type==="text/plain"||file?.type==="application/json"||/\.(txt|json)$/i.test(name)){
  onProgress("Reading text fault report…");return {text:await file.text(),sourceKind:"text / JSON report"};
 }
 if(!isPdf){
  if(!/^image\/(jpeg|png|webp)$/i.test(file?.type||"")&&!/\.(jpe?g|png|webp)$/i.test(name))throw new Error("Use a PDF, JPG, PNG or WebP image.");
  onProgress("Loading browser OCR engine…");return {text:await recognizeImage(file,onProgress),sourceKind:"image OCR"};
 }
 onProgress("Opening PDF locally…");
 const pdfjs=await import(PDFJS_URL);pdfjs.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
 const pdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
 if(pdf.numPages>MAX_PDF_PAGES)throw new Error("This PDF has "+pdf.numPages+" pages. The first version supports up to "+MAX_PDF_PAGES+" pages per report.");
 const pages=[];let ocrWorker=null;
 try{
  for(let number=1;number<=pdf.numPages;number++){
   onProgress("Reading PDF page "+number+" of "+pdf.numPages+"…");
   const page=await pdf.getPage(number),content=await page.getTextContent(),text=content.items.map(item=>(item.str||"")+(item.hasEOL?"\n":" ")).join("").trim();
   if(text.length>25){pages.push(text);continue;}
   if(!ocrWorker){onProgress("Scanned PDF detected. Loading OCR engine…");ocrWorker=await getTesseractWorker(onProgress);}
   const viewport=page.getViewport({scale:1.6}),canvas=document.createElement("canvas");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   await page.render({canvasContext:canvas.getContext("2d"),viewport}).promise;
   const result=await ocrWorker.recognize(canvas);pages.push(result.data.text||"");canvas.width=0;canvas.height=0;
  }
 }finally{if(ocrWorker)await ocrWorker.terminate();}
 return {text:pages.join("\n"),sourceKind:"PDF text extraction / OCR"};
}

 // Explicit labelled fields only; never infer status from a heading or timestamps from unrelated rows.
export function parseReportRowEvidence(line){
 const text=String(line??"");
 const field=(pattern)=>text.match(pattern)?.[1]?.trim()||"";
 const status=field(/\bstatus\s*[:=]\s*(inactive|active|intermittent|confirmed)\b/i).toLowerCase();
 const count=field(/\b(?:occurrences?|occurrence count|count)\s*[:=]\s*(\d{1,9})\b/i);
 const date="(\\d{4}-\\d{2}-\\d{2}[ T]\\d{2}:\\d{2}(?::\\d{2})?(?:Z|[+-]\\d{2}:\\d{2})?)";
 return {controller:field(/\b(?:controller|module|ecu)\s*[:=]\s*([A-Za-z0-9][A-Za-z0-9 ()_-]{0,39})(?=\s*[|;,]|$)/i),status:status||"unknown",occurrenceCount:count,firstOccurrence:field(new RegExp("\\bfirst(?: occurrence)?\\s*[:=]\\s*"+date,"i")),lastOccurrence:field(new RegExp("\\blast(?: occurrence)?\\s*[:=]\\s*"+date,"i"))};
}
