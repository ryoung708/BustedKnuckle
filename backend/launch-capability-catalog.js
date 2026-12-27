// Planning inventory only. Never use route access as proof of entitlement.
import {FEATURE_IDS} from "./entitlement-contract.js";
const row=(route,kind,features=[],target=null)=>Object.freeze({route,kind,features:Object.freeze(features),target});
export const WORKSPACE_CATALOG=Object.freeze([
 row("index.html","public-shell"),
 row("account.html","public-shell"),
 row("fault-studio.html","workspace",["fault_lookup"]),
 row("diagnostics.html","workspace",["fault_lookup","dcc_guided","fault_correlation","case_vault"]),
 row("wiringhound.html","workspace",["fault_lookup","wiringhound_guided","case_vault"]),
 row("case-vault.html","workspace",["case_vault"]),
 row("learning.html","workspace",["academy","virtual_workshop"]),
 row("virtual-workshop.html","workspace",["virtual_workshop"]),
 row("academy-challenges.html","workspace",["virtual_workshop"]),
 row("academy-j1939.html","workspace",["academy"]),
 row("aftertreatment-trainer.html","workspace",["virtual_workshop"]),
 row("live-data-lab.html","workspace",["virtual_workshop"]),
 row("engine-3d.html","workspace",["virtual_workshop"]),
 row("manual-10-speed.html","workspace",["virtual_workshop"]),
 row("amt-transmission.html","workspace",["virtual_workshop"]),
 row("transmission.html","workspace",["academy","virtual_workshop"]),
 row("chassis-lab.html","workspace",["virtual_workshop"]),
 row("j1939-trainer.html","workspace",["virtual_workshop"]),
 row("diesel-engine-arena.html","workspace",["virtual_workshop"]),
 row("diagnostic-challenge.html","workspace",["virtual_workshop"]),
 row("academy-multi-fault.html","workspace",["virtual_workshop"]),
 row("technical-library.html","workspace",["technical_library"]),
 row("oem-specification-assistant.html","workspace",["oem_specifications"]),
 row("mdrive-ato2612f-12.html","legacy-redirect",[],"amt-transmission.html")
]);
export const FUTURE_CAPABILITIES=Object.freeze(["shop_sharing","shop_administration"]);
export function capabilityCatalogIssues(){
 const issues=[],known=new Set(FEATURE_IDS),routes=new Set(),covered=new Set();
 for(const item of WORKSPACE_CATALOG){
  if(routes.has(item.route))issues.push("Duplicate route: "+item.route);
  routes.add(item.route);
  if(item.kind==="workspace"&&!item.features.length)issues.push("Unclassified workspace: "+item.route);
  if(item.kind!=="workspace"&&item.features.length)issues.push("Non-workspace feature grants: "+item.route);
  for(const feature of item.features){if(!known.has(feature))issues.push("Unknown feature: "+feature);covered.add(feature);}
 }
 for(const feature of FUTURE_CAPABILITIES){if(!known.has(feature)||covered.has(feature))issues.push("Invalid future feature: "+feature);covered.add(feature);}
 for(const feature of known)if(!covered.has(feature))issues.push("Unmapped feature: "+feature);
 for(const item of WORKSPACE_CATALOG)if(item.kind==="legacy-redirect"&&!WORKSPACE_CATALOG.some(target=>target.route===item.target&&target.kind==="workspace"))issues.push("Invalid redirect target: "+item.route);
 return issues;
}
