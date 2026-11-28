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
