import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>JSON.parse(readFileSync(new URL("../"+path,import.meta.url),"utf8"));
const fingerprint=row=>{let h=2166136261;for(const c of JSON.stringify(row))h=Math.imul(h^c.codePointAt(0),16777619)>>>0;return h.toString(16).padStart(8,"0");};
const register=read("docs/fault-audit-register.json");
const paths=["data/oem-fault-catalog.json","data/obd2-standard-codes.json","data/j1939-spn-reference.json"];
const seen=new Set();
for(const path of paths){
 const rows=read(path).records,tracked=register.entries.filter(x=>x.catalog===path);
 assert.equal(tracked.length,rows.length,"Every source record must be tracked: "+path);
 for(const [index,row] of rows.entries()){
  const item=tracked.find(x=>x.row===index+1),key=path+"#"+(index+1);
  assert.ok(item,"Missing audit row "+key);assert.ok(!seen.has(key));seen.add(key);
  assert.equal(item.code,String(row.code??row.spn),key);
  assert.equal(item.definitionFingerprint,fingerprint(row),"Source changed; reassess review row "+key);
  assert.ok(["queued","triaged","implementation-tested","technical-reviewed","field-validated"].includes(item.status),key);
  if(item.status!=="queued")for(const field of ["componentCandidate","failureModeCandidate","workflowTarget"])assert.ok(item[field],key+" "+field);
  if(["technical-reviewed","field-validated"].includes(item.status))for(const field of ["sourceReview","applicability","reviewer","reviewDate","testEvidence"])assert.ok(item[field],key+" "+field);
  if(item.status==="field-validated")assert.ok(item.fieldEvidence,key+" field evidence");
 }
}
assert.equal(seen.size,register.entries.length,"No duplicate or orphan review records");
console.log("FAULT AUDIT REGISTER:",seen.size,"tracked; statuses",Object.fromEntries([...new Set(register.entries.map(x=>x.status))].map(s=>[s,register.entries.filter(x=>x.status===s).length])));

import {globalFaultLibrary,faultCodeDatabase} from "../js/database.js";
const legacy=read("docs/legacy-fault-audit-register.json");
assert.equal(legacy.entries.length,Object.keys(globalFaultLibrary).length);
for(const [key,row] of Object.entries(globalFaultLibrary)){
 const tracked=legacy.entries.filter(x=>x.key===key);assert.equal(tracked.length,1,key);
 assert.equal(tracked[0].definitionFingerprint,fingerprint(row),"Legacy source changed: "+key);
}
for(const [key,source] of [["engineManifests",faultCodeDatabase.engines],["symptomTrees",faultCodeDatabase.symptom_trees]]){
 assert.equal(legacy[key].length,Object.keys(source).length,key);
 for(const [id,row] of Object.entries(source)){
  const tracked=legacy[key].filter(x=>x.key===id);assert.equal(tracked.length,1,id);
  assert.equal(tracked[0].fingerprint,fingerprint(row),id+" source changed");
 }
}
console.log("LEGACY AUDIT REGISTER:",legacy.entries.length,"prototype records;",legacy.engineManifests.length,"engine manifests;",legacy.symptomTrees.length,"symptom trees.");

import {resolveExistingFaultGuidance,procedureSourceEvidence} from "../js/fault-procedure-selection.js";
import {renderTestVisual} from "../js/guided-test-library.js";
import {renderEgtMeasurementPanel} from "../js/diagnostic-presentation.js";
import {MACK_MEASUREMENT_PROFILES,mackMeasurementFields,renderMackMeasurements} from "../js/mack-measurement-profiles.js";
const premium=read("docs/mack-diagnostic-experience-audit.json");
const mackRows=read("data/oem-fault-catalog.json").records.map((row,i)=>({...row,row:i+1})).filter(r=>r.manufacturer==="Mack");
assert.equal(premium.structured.length,mackRows.length);
assert.equal(premium.legacy.length,legacy.entries.length);
const actualRoutes={},procedureConfidence={},sourceEvidenceCounts={},sourceReviewQueue=[];
for(const [index,row] of mackRows.entries()){
 const audit=premium.structured[index];assert.equal(audit.row,row.row);assert.equal(audit.code,row.code);assert.equal(audit.controller,row.controller);assert.equal(audit.description,row.description);assert.equal(audit.definitionConfidence,row.confidence);
 assert.equal(audit.measurementProfile,MACK_MEASUREMENT_PROFILES[row.code]);
 const fault={code:row.code},vehicle={make:"Mack"},match=resolveExistingFaultGuidance(fault,{vehicle}),plan=match.plan;
 actualRoutes[match.route]=(actualRoutes[match.route]||0)+1;
 procedureConfidence[match.procedureConfidence]=(procedureConfidence[match.procedureConfidence]||0)+1;
 const evidence=match.sourceEvidence;
 assert.deepEqual(evidence,procedureSourceEvidence(plan),row.code);
 assert.equal(evidence.procedureConfidence,match.procedureConfidence,row.code);
 assert.equal(evidence.applicability,"unconfirmed",row.code);
 assert.ok(["primary-reference","related-reference-only","recorded-reference-only","no-procedure-reference"].includes(evidence.status),row.code);
 sourceEvidenceCounts[evidence.status]=(sourceEvidenceCounts[evidence.status]||0)+1;
 if(evidence.status!=="primary-reference")sourceReviewQueue.push({code:row.code,controller:row.controller,status:evidence.status});

 assert.equal(match.applicability,"unconfirmed",row.code);
 assert.ok(["source-referenced","unverified"].includes(match.procedureConfidence),row.code);
 if(match.procedureConfidence==="source-referenced"){assert.ok(plan.sourceTitle);assert.match(plan.sourceUrl,/^https:\/\//i);}
 // A supplied description/controller is preserved in the case. The selector
 // is not itself an applicability verdict; conflict-sensitive builders remain
 // responsible for interpreting that context.
 const reported=resolveExistingFaultGuidance({code:row.code,description:row.description,controller:row.controller},{vehicle});
 assert.equal(reported.applicability,"unconfirmed",row.code);
 assert.ok(plan?.steps?.length,"Missing exact Mack guidance: "+row.code);
 assert.ok(plan.steps.some(s=>mackMeasurementFields(fault,vehicle,s).length||renderEgtMeasurementPanel(s)),"No structured measurement stage: "+row.code);
 for(const step of plan.steps){assert.ok(step.instruction&&step.choices?.length,row.code+" "+step.id);assert.match(renderTestVisual(step),/role="img"/,row.code+" "+step.id);}
 const measured=plan.steps.find(s=>mackMeasurementFields(fault,vehicle,s).length);
 if(measured){assert.match(renderMackMeasurements(fault,vehicle,measured),measured.egtFocus==="P208064"?/Record actual status &amp; outcome/:/Record actual test readings/);assert.deepEqual(mackMeasurementFields(fault,{make:"Volvo"},measured),[]);}
}
for(const row of legacy.entries){const item=premium.legacy.find(x=>x.key===row.key);assert.ok(item);assert.equal(item.definitionFingerprint,row.definitionFingerprint);}
console.log("MACK EXPERIENCE AUDIT:",mackRows.length,"source rows;",new Set(mackRows.map(r=>r.code)).size,"distinct codes;",legacy.entries.length,"legacy rows separately tracked.");
console.log("DCC runtime procedure candidates:",actualRoutes,"procedure confidence:",procedureConfidence,"vehicle applicability unconfirmed for all.");
assert.equal(Object.values(actualRoutes).reduce((a,b)=>a+b,0),mackRows.length);
assert.equal(Object.values(sourceEvidenceCounts).reduce((a,b)=>a+b,0),mackRows.length);
assert.equal(sourceReviewQueue.length,procedureConfidence.unverified||0);
console.log("Mack procedure reference evidence:",sourceEvidenceCounts);
console.log("Mack procedure source review queue:",JSON.stringify(sourceReviewQueue));
{
 const primary=procedureSourceEvidence({sourceTitle:"Example source",sourceUrl:"https://example.com/reference"});
 assert.equal(primary.status,"primary-reference");
 assert.equal(primary.procedureConfidence,"source-referenced");
 assert.equal(primary.applicability,"unconfirmed");
 const related=procedureSourceEvidence({sourceTitle:"Related context",relatedSources:[{title:"Example",url:"https://example.com/context"}]});
 assert.equal(related.status,"related-reference-only");
 assert.equal(related.procedureConfidence,"unverified");
 assert.equal(procedureSourceEvidence({sourceTitle:"Case evidence"}).status,"recorded-reference-only");
 assert.equal(procedureSourceEvidence(null).status,"no-procedure-reference");
 for(const url of ["javascript:alert(1)","http://example.com","https://","https://user:pass@example.com"]){
  const evidence=procedureSourceEvidence({sourceTitle:"Unusable source",sourceUrl:url,relatedSources:[{url}]});
  assert.equal(evidence.status,"recorded-reference-only",url);
  assert.equal(evidence.procedureConfidence,"unverified",url);
  assert.equal(evidence.related.length,0,url);
 }
 for(const id of ["functional_legacy_definition","functional_procedure_controller_review"]){
  const evidence=procedureSourceEvidence({steps:[{id}],sourceTitle:"Old reference",sourceUrl:"https://example.com/reference"});
  assert.equal(evidence.status,"no-procedure-reference");
 }
 const dosing=resolveExistingFaultGuidance({code:"P204713"},{vehicle:{make:"Mack"}});
 assert.equal(dosing.sourceEvidence.status,"primary-reference");
 assert.equal(dosing.procedureConfidence,"source-referenced");
 assert.match(dosing.sourceEvidence.primary.url,/MC-10173153/);
 assert.equal(dosing.applicability,"unconfirmed");
}

const match=(code,make="Mack")=>resolveExistingFaultGuidance({code},{vehicle:{make}});
assert.equal(match("P016F-00").route,"mack-common-rail");
assert.equal(match("P205B-64").route,"uqls-bulletin");
assert.notEqual(match("P016F").route,"mack-common-rail");
assert.notEqual(match("P205B").route,"uqls-bulletin");
assert.notEqual(match("P016F00","Volvo").route,"mack-common-rail");
assert.notEqual(match("P205B64","").route,"uqls-bulletin");
assert.equal(match("P040100","Volvo").route,"functional");
const unknown=match("PFFFF99");
assert.equal(unknown.plan,null);
assert.equal(unknown.procedureConfidence,"unverified");
assert.equal(unknown.route,"generic-fallback");

assert.ok(legacy.entries.every(e=>e.status!=="queued"),"All current legacy entries must have an explicit initial triage");

import {rankFaults,correlateFaults} from "../js/dcc-fault-queue.js";
const scrRows=["P103C00","P20EE00"].map(code=>({fault:{code,controller:"EMS",status:"active"}}));
assert.equal(rankFaults(scrRows,{make:"Mack"})[0].fault.code,"P20EE00");
assert.equal(correlateFaults(scrRows,{make:"Mack"})[0].kind,"inducement-review");
assert.equal(correlateFaults(scrRows,{make:"Volvo"}).length,0);
assert.equal(correlateFaults([scrRows[0],{fault:{...scrRows[1].fault,controller:"ACM"}}],{make:"Mack"}).length,0);
assert.equal(correlateFaults([...scrRows,scrRows[1]],{make:"Mack"}).length,0);

// Exact-controller conflicts must select identity review, not a repair procedure.
{
 const resolve=(code,controller)=>resolveExistingFaultGuidance({code,controller},{vehicle:{make:"Mack"}});
 for(const [code,good,bad] of [["P016F-00","EMS","ACM"],["P205B-64","ACM","ABS"],["P203A13","Engine Control Module (EMS)","VECU"]]){
  assert.equal(resolve(code,good).applicability,"unconfirmed");
  assert.equal(resolve(code,"unrecognized reporting label").applicability,"unconfirmed");
  const conflict=resolve(code,bad);assert.equal(conflict.applicability,"controller-conflict");assert.equal(conflict.route,"controller-review");assert.equal(conflict.procedureConfidence,"unverified");assert.equal(conflict.plan.steps.length,1);
 }
}

// Catalog-backed controller candidates use the existing source rows; duplicate
// definitions are retained, and a vague/unrecognized source must stay unassessed.
{
 const resolve=(code,controller,make="Mack")=>resolveExistingFaultGuidance({code,controller},{vehicle:{make}});
 for(const [code,good,bad] of [["P040100","EMS","ABS"],["P106063","TECU","EMS"],["SPN792FMI9","SA 11","ACM"],["PSID14FMI3","MID 216","EMS"],["U114600","ACM","VECU"],["PSID201FMI9","MID 223","LCM"],["P114000","EMS","TCM"],["P117900","ECM","TCM"]]){
  const valid=resolve(code,good);assert.equal(valid.applicability,"unconfirmed",code);
  const mismatch=resolve(code,bad);assert.equal(mismatch.route,"controller-review",code);assert.equal(mismatch.procedureConfidence,"unverified");assert.match(mismatch.plan.steps[0].instruction,/source-coverage gap/);
  assert.equal(resolve(code,"unknown").applicability,"unconfirmed",code);
 }
 for(const controller of ["MID 140","VECU"])assert.equal(resolve("PSID200FMI9",controller).applicability,"unconfirmed");
 assert.equal(resolve("SPN639FMI2","ABS").applicability,"unconfirmed");
 // System labels and explicit "verify reporting controller" qualifiers are
 // not evidence of an exclusive ECU. Preserve the established SCR/DEF
 // investigation routes for the actual scan identity and verify applicability.
 for(const controller of ["EMS","ACM"]){
  const scr=resolve("P20EE00",controller);
  assert.equal(scr.applicability,"unconfirmed");
  assert.match(scr.plan.steps[0].title,/Check SCR monitor status/i);
  const def=resolve("P204713",controller);
  assert.equal(def.applicability,"unconfirmed");
  assert.match(def.plan.steps[0].title,/Identify DEF dosing valve circuit/i);
  for(const code of ["P220013","P220513","P245213","P242A15","P208064"])assert.equal(resolve(code,controller).applicability,"unconfirmed",code);
 }
 assert.equal(resolve("P228F00","ACM").applicability,"unconfirmed");
 assert.equal(resolve("P050700","ABS").route,"controller-review");

 assert.equal(resolve("P040100","ABS","Volvo").applicability,"controller-conflict");
 assert.equal(resolve("P040200","ABS","Volvo").applicability,"controller-conflict");
 assert.equal(resolve("P016F","ABS").route==="controller-review",false);
}

// Live OEM mapping uses the same selector as launch/restoration and cannot promote
// case definitions or a historical source scope to an OEM-verified procedure.
{
 const vehicle={make:"Mack",model:"Anthem",year:"2020",engineMake:"Mack",engine:"MP8",emissions:"US17+OBD18"};
 const resolve=(code,controller,v=vehicle)=>resolveExistingFaultGuidance({code,controller},{vehicle:v});
 const selected=resolve("P205B-64","ACM");
 assert.equal(selected.route,"uqls-bulletin");assert.equal(selected.mapping.status,"source-candidate");
 assert.equal(selected.mapping.exactCatalogRows,1);assert.equal(selected.mapping.scopeStatus,"candidate-scope-match");
 assert.equal(selected.mapping.oemVerified,false);assert.equal(selected.mapping.vehicleApplicability,"unconfirmed");
 assert.equal(resolve("P205B64","ACM",{...vehicle,model:"AN(4)"}).mapping.scopeStatus,"excluded");
 assert.equal(resolve("P205B64","ACM",{...vehicle,emissions:"US23+OBD23"}).mapping.scopeStatus,"scope-not-established");
 assert.equal(resolve("P205B64","ACM",{...vehicle,emissions:"US18+OBD18"}).mapping.scopeStatus,"candidate-scope-match");
 assert.equal(resolve("P205B64","ACM",{...vehicle,year:"2020 unknown"}).mapping.scopeStatus,"scope-not-established");
 assert.equal(resolve("P205B64","ACM",{...vehicle,model:"unknown"}).mapping.scopeStatus,"scope-not-established");
 assert.equal(resolve("P205B64","ACM",{...vehicle,emissions:""}).mapping.scopeStatus,"scope-not-established");
 assert.ok(resolve("P205B64","",{make:"Mack"}).mapping.missing.includes("reportingController"));
 assert.equal(resolve("P205B64","ABS").mapping.status,"controller-review");
 assert.equal(resolve("P205B","ACM").mapping.exactCatalogRows,0);
 assert.notEqual(resolve("P205B","ACM").route,"uqls-bulletin");
 assert.equal(resolve("U103F87","VECU").mapping.status,"definition-only");
 assert.equal(resolve("U103F87","VECU").mapping.needsReview,true);
 assert.equal(resolve("P016F00","EMS").mapping.scopeStatus,"candidate-scope-match");
 assert.equal(resolve("P016F00","EMS",{...vehicle,engineMake:"Cummins"}).mapping.scopeStatus,"architecture-conflict");
 assert.equal(resolve("P016F00","EMS",{...vehicle,engine:"DD13"}).mapping.scopeStatus,"scope-not-established");
 assert.equal(resolve("P016F00","EMS",{...vehicle,engine:"MP8 or MP10"}).mapping.scopeStatus,"scope-not-established");
 assert.equal(resolve("P016F00","EMS",{...vehicle,year:"2025",emissions:"US21"}).mapping.scopeStatus,"scope-not-established");
 assert.equal(resolve("PFFFF99","EMS").mapping.status,"no-specialized-path");
 assert.equal(resolve("U103F87","VECU",{make:"Volvo"}).mapping.exactCatalogRows,0);
 const stats={};for(const row of mackRows){const m=resolve(row.code,"",{make:"Mack"}).mapping;assert.equal(m.oemVerified,false);assert.ok(m.needsReview);stats[m.status]=(stats[m.status]||0)+1;}
 console.log("Mack mapping review inventory:",stats);
}
