// Category lenses organize the existing private specification records.
// Classification is a browsing aid, not a technical or applicability verdict.
export const SPEC_CATEGORIES=Object.freeze([
 {id:"mechanical",label:"Mechanical",hint:"Torque, clearances, capacities and adjustments",example:"Cylinder head bolt torque",terms:/\b(?:torque|clearance|tolerance|end play|endplay|backlash|capacity|capacities|valve lash|adjustment|fluid fill|wear limit|dimensions?)\b/i},
 {id:"electrical",label:"Electrical",hint:"Resistance, voltage, connectors and circuits",example:"Solenoid resistance",terms:/\b(?:resistance|voltage|ohms?|continuity|pinout|connector|terminal|current draw|voltage drop|circuit|ground)\b|Ω/i},
 {id:"diagnostic",label:"Diagnostic",hint:"Test pressures, readings and operating limits",example:"Low-pressure fuel supply pressure",terms:/\b(?:pressure|temperature|flow rate|sensor reading|test limit|test criteria|monitor|diagnostic|dosing quantity|speed limit|ppm|compression)\b/i},
 {id:"programming",label:"Service & Programming",hint:"Accessory kits, parameters, calibrations and resets",example:"Idle shutdown configuration",terms:/\b(?:accessory kit|parameter|programming|calibration|relearn|reset|idle shutdown|software|service kit|configuration change|update)\b/i},
 {id:"configuration",label:"Vehicle Configuration",hint:"Engine, transmission, emissions and controller identity",example:"Installed transmission and controller architecture",terms:/\b(?:engine (?:family|architecture|type|model)|transmission (?:model|type|identity)|emissions (?:level|generation|family)|controller (?:identity|architecture|type)|vehicle configuration|build configuration|platform|serial range|gear ratio)\b/i}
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
  return true;
 });
}

// Find mode shows approved records only, even if the management status filter
// is set to candidate. Query terms must all occur in non-excerpt metadata.
export function findReviewedSpecs(records,{category="all",vehicle={},query=""}={}){
 const terms=normalize(query).split(/\s+/).filter(Boolean);
 return filterSpecRecords(records,{category,status:"approved",vehicle}).filter(r=>{
  const text=normalize([r.measurement_name,r.system,r.manufacturer,r.vehicle_model,r.model_year,r.engine_family,r.component,r.unit].filter(Boolean).join(" "));
  return terms.every(term=>text.includes(term));
 });
}
