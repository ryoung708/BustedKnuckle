import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { learningProfiles, getLearningProfile } from "../js/learning-profiles.js";
const page=await readFile(new URL("../learning.html",import.meta.url),"utf8");
assert.ok(learningProfiles.length>=8);
for(const p of learningProfiles){
 for(const field of ["id","system","make","model","year","variant","status","accuracy","scope","limitations"])assert.ok(p[field],p.id+" missing "+field);
}
assert.equal(getLearningProfile("generic-amt-system").system,"transmission");
assert.match(getLearningProfile("generic-amt-system").accuracy,/independent conceptual training model/i);
assert.match(getLearningProfile("generic-amt-system").limitations,/vehicle-specific information/i);
assert.match(getLearningProfile("eaton-fuller-18-2022").limitations,/generic interactive AMT/i);
assert.equal(getLearningProfile("generic-differential").system,"differential");
// The old profile picker was intentionally removed from the Learning Center.
assert.doesNotMatch(page,/learningProfileSelect|learningProfileStatus|learning-profiles\.js/);
assert.doesNotMatch(page,/mdrive-ato2612f-12\.html|mdrive3dLaunch/i);
// The AMT trainer is presented as one direct launch card, not an embedded iframe.
const workshop=await readFile(new URL("../virtual-workshop.html",import.meta.url),"utf8");
assert.equal((workshop.match(/href="\.\/amt-transmission\.html"/g)||[]).length,1);
assert.doesNotMatch(page,/id="amt3dLaunch"|href="\.\/amt-transmission\.html"/);
assert.doesNotMatch(page,/amt-trainer-embed|iframe src="\.\/amt-transmission\.html"/);
assert.equal((workshop.match(/href="\.\/manual-10-speed\.html"/g)||[]).length,1);
console.log("Learning Center profile cleanup and AMT launch-card tests passed.");

// Preserve the existing trainer lesson surfaces and evidence-led instruction.
for(const file of ["manual-10-speed.html","amt-transmission.html"]){const source=await readFile(new URL("../"+file,import.meta.url),"utf8");assert.equal((source.match(/id="lessonContent"/g)||[]).length,1);const match=source.match(/const lessonEvidence=(\{[^\n]+\});/);assert.ok(match,file+" evidence data");const evidence=JSON.parse(match[1]);assert.deepEqual(Object.keys(evidence),["torque","engagement","shift","range","diagnostics"]);for(const notes of Object.values(evidence)){assert.equal(notes.length,4);assert.ok(notes.every(s=>typeof s==="string"&&s.trim().length>0))}assert.match(source,/renderLesson\(document\.querySelector/);}
const manualTrainer=await readFile(new URL("../manual-10-speed.html",import.meta.url),"utf8");assert.match(manualTrainer,/relativeOutputSpeed=outputSpeed\/\(ratios\[0\]\*\.32\)/);assert.doesNotMatch(manualTrainer,/countershafts turn in opposite directions/);
