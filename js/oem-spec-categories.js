// Category lenses organize the existing private specification records.
// Classification is a browsing aid, not a technical or applicability verdict.
export const SPEC_CATEGORIES=Object.freeze([
 {id:"mechanical",label:"Mechanical",hint:"Torque, clearances, capacities and adjustments",example:"Cylinder head bolt torque",terms:/\b(?:torque|clearance|tolerance|end play|endplay|backlash|capacity|capacities|valve lash|adjustment|fluid fill|wear limit|dimensions?)\b/i},
 {id:"electrical",label:"Electrical",hint:"Resistance, voltage, connectors and circuits",example:"Solenoid resistance",terms:/\b(?:resistance|voltage|ohms?|continuity|pinout|connector|terminal|current draw|voltage drop|circuit|ground)\b|Ω/i},
 {id:"diagnostic",label:"Diagnostic",hint:"Test pressures, readings and operating limits",example:"Low-pressure fuel supply pressure",terms:/\b(?:pressure|temperature|flow rate|sensor reading|test limit|test criteria|monitor|diagnostic|dosing quantity|speed limit|ppm|compression)\b/i},
 {id:"programming",label:"Service & Programming",hint:"Accessory kits, parameters, calibrations and resets",example:"Idle shutdown configuration",terms:/\b(?:accessory kit|parameter|programming|calibration|relearn|reset|idle shutdown|software|service kit|configuration change|update)\b/i},
 {id:"configuration",label:"Vehicle Configuration",hint:"Engine, transmission, emissions and controller identity",example:"Installed transmission and controller architecture",terms:/\b(?:engine (?:family|architecture|type|model)|transmission (?:model|type|identity)|emissions (?:level|generation|family)|controller (?:identity|architecture|type)|vehicle configuration|build configuration|platform|serial range|gear ratio|gear count|transmission configuration)\b/i}
]);
export function recordCategories(record={}){
 const text=[record.measurement_name,record.system].filter(Boolean).join(" ");
 return SPEC_CATEGORIES.filter(c=>c.terms.test(text)).map(c=>c.id);
}
const normalize=v=>String(v??"").trim().toLowerCase().replace(/\s+/g," ");
export function filterSpecRecords(records,filters={}){
 return (records||[]).filter(r=>{
  const cats=recordCategories(r);
  if(filters.category==="uncategorized"?cats.length:filters.category&&filters.category!=="all"&&!cats.includes(filters.category))return false;
  if(filters.status&&filters.status!=="all"&&r.status!==filters.status)return false;
  // Missing vehicle context is not a positive match. Exact text matching is
  // deliberately conservative; no inferred VIN or model-year equivalence.
  for(const [key,value] of Object.entries(filters.vehicle||{})){
   if(normalize(value)&&normalize(r[key])!==normalize(value))return false;
  }
  const terms=normalize(filters.query).split(/\s+/).filter(Boolean);
  const text=normalize([r.measurement_name,r.system,r.manufacturer,r.vehicle_model,r.model_year,r.engine_family,r.component,r.unit,r.applicability?.transmission_model,r.source_title].filter(Boolean).join(" "));
  return terms.every(term=>text.includes(term));
 });
}

// Find mode shows approved records only, even if the management status filter
// is set to candidate. Query terms must all occur in non-excerpt metadata.
export function findReviewedSpecs(records,{category="all",vehicle={},query=""}={}){
 return filterSpecRecords(records,{category,status:"approved",vehicle,query});
}

// Component labels supplement search; they do not prove vehicle applicability.
export function specComponentScope(record={}){
 const model=record.applicability?.transmission_model;
 return typeof model==="string"&&model.trim()?"Transmission: "+model.trim():"";
}
export function specSourcePageHref(record={}){
 if(!record.source_document_id)return "";
 const params=new URLSearchParams({document:record.source_document_id});
 const page=String(record.source_page??"").trim();
 if(/^\d{1,4}$/.test(page)&&Number(page)>0)params.set("sourcePage",page);
 return "./technical-library.html?"+params;
}

// Local numerical reading leads, not interpreted or approved specifications.
export function scanSpecificationEvidence(doc={},pageFilter=""){
 if(!["oem_service_info","oem_bulletin"].includes(doc.source_type)||doc.tags?.includes("public-source-link")||doc.extraction_status!=="extracted")return [];
 const text=String(doc.extracted_text||"").slice(0,1500000);
 const markers=[...text.matchAll(/(?:^|\n)\[Page (\d{1,4})\][ \t]*\r?\n/g)];
 const count=Number(doc.extraction_page_count),pageNumber=String(pageFilter??"").trim();
 if(pageNumber&&!/^[1-9]\d{0,3}$/.test(pageNumber))return [];
 if(!markers.length||!Number.isInteger(count)||count<1)return [];
 const results=[],seenPages=new Set();
 const expression=/(?<![\w.,])(?:(≤|≥|<=|>=|<|>)\s*)?([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:\s*(±|\+\s*\/\s*-|[–—]|\bto\b|-)\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+)))?\s*(N[·⋅ ]?m|kPa|MPa|psi|bar|mm|mV|V|mA|A|Ω|ohms?|rpm|°\s*[CF]|℃|℉|kg|lb|L)(?![\w])/gi;
 for(const [i,marker] of markers.entries()){
  const page=Number(marker[1]);
  if(page<1||page>count||seenPages.has(page))continue;
  seenPages.add(page);
  if(pageNumber&&page!==Number(pageNumber))continue;
  const start=marker.index+marker[0].length,end=markers[i+1]?.index??text.length,body=text.slice(start,end);
  expression.lastIndex=0;
  for(const m of body.matchAll(expression)){
   const prefix=body.slice(Math.max(0,m.index-24),m.index);
   if(/(?:[\d.,/]|[<>≤≥±−]|(?:\d\s*[-–—]|\d\s*to))\s*$/i.test(prefix))continue;
   const suffix=body.slice(m.index+m[0].length,m.index+m[0].length+10);
   if(/^\s*[/·⋅^]/.test(suffix))continue;
   const [,comparator,a,separator,b,unit]=m;
   const x=Number(a),y=b===undefined?null:Number(b);
   if(!Number.isFinite(x)||(y!==null&&!Number.isFinite(y))||(comparator&&separator))continue;
   let lower=null,upper=null,nominal=null,kind="stated value";
   if(comparator){
    if(comparator==="<"||comparator===">")continue;
    if(comparator==="≤"||comparator==="<="){upper=x;kind="upper limit";}
    else {lower=x;kind="lower limit";}
   }else if(separator==="±"||separator?.includes("/")){
    if(y===null||y<0)continue;
    const precision=Math.min(10,Math.max((a.split(".")[1]||"").length,(b.split(".")[1]||"").length));
    nominal=x;lower=Number((x-y).toFixed(precision));upper=Number((x+y).toFixed(precision));kind="nominal ± tolerance";
   }else if(separator){if(y===null||x>y)continue;lower=x;upper=y;kind="stated range";}
   else nominal=x;
   const context=body.slice(Math.max(0,m.index-125),Math.min(body.length,m.index+m[0].length+90)).trim();
   results.push({page,expression:m[0],context,unit:unit.replace(/\s+/g,""),lower,upper,nominal,kind});
   if(results.length>=500)return results;
  }
 }
 return results;
}
