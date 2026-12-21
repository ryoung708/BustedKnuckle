import assert from "node:assert/strict";
import { parseBulletinIntelligence, splitBulletinPages } from "../js/bulletin-intelligence.js";

const sample = `[Page 1]
Mack CBR 2107-22
Revision 202601
Published January 7, 2026
Vehicle Applicability
2017-2024 Mack US17+OBD16 through US22+OBD2023
Exclusions
Does not apply to AN(4) and PR(4).
Fault Codes
P205B64 P203A13 P206A13 U02A200
Service Procedure
1. Inspect both UQLS harness connector halves for damaged pins, corrosion or water intrusion.
2. Verify DEF quality with refractometer.
[Page 2 · OCR]
3. Ensure the DEF tank is not frozen and is adequately filled.
4. Run engine at high idle for 2 minutes at 1000 rpm or higher.
5. Turn engine off and key off for 15 seconds, then restart and repeat high idle for 2 minutes.`;

const pages = splitBulletinPages(sample);
assert.equal(pages.length, 2);
assert.equal(pages[1].method, "ocr");
const result = parseBulletinIntelligence(sample, { title: "Mack CBR", manufacturer: "Mack", pageCount: 2 });
assert.equal(result.document.bulletinNumber, "2107-22");
assert.equal(result.document.revision, "202601");
assert.equal(result.document.publicationDate, "January 7, 2026");
assert.ok(result.applicability.some(item => item.text.includes("2017-2024")));
assert.ok(result.exclusions.some(item => item.text.includes("AN(4)")));
assert.deepEqual(result.faultCodes, ["P205B64", "P203A13", "P206A13", "U02A200"]);
assert.equal(result.procedureSteps.length, 5);
assert.equal(result.procedureSteps[0].sourcePage, 1);
assert.equal(result.procedureSteps[2].sourcePage, 2);
assert.equal(result.extractionMethod, "text+ocr");
assert.equal(result.reviewStatus, "candidate");
assert.ok(result.warnings.some(item => item.includes("Verify every instruction")));
const realCbr = `[Page 1]
Mack DEF Level (UQLS) Sensor Troubleshooting Guide - US17+OBD16 Emissions to US22+OBD2023 (DOES NOT APPLY TO AN(4) and PR(4))
Published 7 January 2026
Valid For
All Mack models 2017 to 2024
Note: This CBR does not apply to PR(4) and AN(4)
Preview Solution CBR-2107-22
Fault Codes
P205B64 P203A13 P203C00 P206A13 P206C00 P206B64 P205A13 P205C00 P204364 P203F00 P203B00 U02A200 P24FF00 P207F00
Diagnosis and Repair
Diagnostic Steps For Yellow Codes
1. Check the sensor wiring harness connection.
• Disconnect the harness and make sure there is no damage to the wires or pins, corrosion, or water ingress in either connector.
2. Verify DEF quality with refractometer part number 88890105.
[Page 2]
3. Verify that the DEF tank is not frozen.
4. Ensure that the DEF tank is adequately filled.
5. Clear the fault codes.
6. Start the engine. Run the engine on high idle for 2 minutes at 1000 rpm or higher.
7. Turn the engine off, key off for 15 seconds.
8. Start the engine. Run the engine on high idle for 2 minutes a second time.
Evaluate the Results
If any of the faults shown in the yellow chart return active: Replace the DEF Level Sensor in accordance with Impact instructions and TSB 258-040.
If none of the faults in the yellow chart return: No troubleshooting or replacement of the DEF Level Sensor is necessary.`;
const real = parseBulletinIntelligence(realCbr, { title: "Mack CBR 2107-22", manufacturer: "Mack", pageCount: 2 });
assert.equal(real.document.bulletinNumber, "2107-22");
assert.equal(real.document.publicationDate, "7 January 2026");
assert.ok(real.applicability.some(item => item.text.includes("2017 to 2024")));
assert.ok(real.exclusions.some(item => item.text.includes("AN(4)") && item.text.includes("PR(4)")));
assert.ok(real.faultCodes.includes("U02A200"));
assert.ok(real.applicability.some(item => item.text.includes("US17+OBD16")));
assert.equal(real.procedureSteps.length, 9);
assert.ok(real.procedureSteps.some(step => step.text.includes("high idle for 2 minutes") && step.sourcePage === 2));
assert.ok(real.evaluation.some(item => item.text.includes("return active")));
assert.ok(real.references.some(item => item.reference.includes("258-040")));

console.log("Bulletin intelligence parser tests passed.");

// Extraction is candidate evidence: exact suffixes and exclusion context matter.
{
 const parsed=parseBulletinIntelligence("[Page 1]\nApplicability\nMack US17+OBD16\nExclusions\nNot applicable to US20+OBD20\nService Procedure\n1. Record P016F-00, P016F00, P016F, P016F-64, U0100_87, B1002-13, C0035–00 and P12345.\n2. Confirm the definition.");
 assert.deepEqual(parsed.faultCodes,["P016F00","P016F","P016F64","U010087","B100213","C003500"]);
 assert.ok(parsed.applicability.some(x=>x.text.includes("US17+OBD16")));
 assert.ok(!parsed.applicability.some(x=>x.text.includes("US20+OBD20")));
 assert.ok(parsed.exclusions.some(x=>x.text.includes("US20+OBD20")));
 assert.equal(parsed.reviewStatus,"candidate");
}

// Step-specific reference links use the actual existing procedure metadata.
// No added source may become an automatic applicability or repair decision.
import {stepBulletins,renderStepBulletins} from "../js/dcc-step-bulletins.js";
import {getP016F00Guidance} from "../js/fault-guidance-routing.js";
import {getMackP205B64Guidance} from "../js/oem-fault-guidance.js";
{
 const vehicle={make:"Mack"},fault={code:"P016F-00"},flow=getP016F00Guidance(fault,{vehicle});
 const ids=id=>stepBulletins(fault,vehicle,flow.steps.find(s=>s.id===id),flow).map(r=>r.id);
 assert.deepEqual(ids("p016f_confirm"),["K40914241","CBR-2606-1"]);
 assert.deepEqual(ids("p016f_cbr_filter"),["K01029637"]);
 assert.deepEqual(ids("p016f_high_side"),["K40914241","K12213022"]);
 assert.deepEqual(ids("p016f_verify"),[]);
 assert.deepEqual(ids("p016f_eprv_scope"),["K94743326","Mack FSB 237-021 rev 2","Mack S7567"]);
 assert.deepEqual(ids("p016f_eprv_repair"),["Mack FSB 237-021 rev 2"]);
 assert.deepEqual(ids("p016f_eprv_alternate"),["K94743326"]);
 assert.deepEqual(stepBulletins(fault,vehicle,{id:"p016f_cbr_filter"},{...flow,relatedSources:[]}),[]);
 const campaign=stepBulletins(fault,vehicle,flow.steps.find(s=>s.id==="p016f_eprv_scope"),flow).find(r=>r.id==="Mack S7567");
 assert.match(campaign.scope,/2024 expiration/);assert.match(campaign.action,/Do not infer an open campaign/);
 assert.match(renderStepBulletins(fault,vehicle,flow.steps[0],flow),/applicability not confirmed/);
 assert.deepEqual(stepBulletins({code:"P016F64"},vehicle,flow.steps[1],flow),[]);
 const uqls={code:"P205B-64"},u=getMackP205B64Guidance(uqls,vehicle);
 for(const id of ["p205b_applicability","p205b_cycle","p205b_result","p205b_postrepair"]){
  const result=stepBulletins(uqls,vehicle,u.steps.find(s=>s.id===id),u);
  assert.equal(result.length,1);assert.equal(result[0].url,u.sourceUrl);
 }
 assert.deepEqual(stepBulletins(uqls,vehicle,u.steps.find(s=>s.id==="p205b_connector"),u),[]);
}


import {resolveExistingFaultGuidance} from "../js/fault-procedure-selection.js";
{
 const vehicle={make:"Mack"};
 for(const [code,stages] of [
  ["P040100",["functional_egr_compare"]],
  ["P228F00",["functional_regulator_compare"]],
  ["P24A400",["functional_soot_compare","functional_soot_second"]],
  ["P103100",["functional_pmTip_compare","functional_pmTip_second"]]
 ]){
  const fault={code},flow=resolveExistingFaultGuidance(fault,{vehicle}).plan;
  assert.ok(flow?.sourceUrl,code);
  for(const id of stages){
   const step=flow.steps.find(s=>s.id===id);assert.ok(step,id);
   const refs=stepBulletins(fault,vehicle,step,flow);
   assert.equal(refs.length,1,id);assert.equal(refs[0].url,flow.sourceUrl);
   assert.equal(refs[0].scope,flow.applicability);
   assert.deepEqual(stepBulletins(fault,{make:"Volvo"},step,flow),[]);
   assert.deepEqual(stepBulletins({code:code.slice(0,5)},vehicle,step,flow),[]);
   assert.deepEqual(stepBulletins(fault,vehicle,step,{...flow,sourceUrl:""}),[]);
   assert.deepEqual(stepBulletins(fault,vehicle,step,{...flow,steps:[flow.steps[0]]}),[]);
  }
  assert.deepEqual(stepBulletins(fault,vehicle,{id:"unrelated_test"},flow),[]);
 }
 const fault={code:"P20EE00"},flow=resolveExistingFaultGuidance(fault,{vehicle}).plan;
 const step=flow.steps[0];
 const campaign=year=>stepBulletins(fault,{...vehicle,year},step,flow).find(r=>r.id==="K65527708");
 for(const year of ["",2018,"2019","unknown"])assert.match(campaign(year).action,/Check current VIN campaign status/);
 for(const year of [2016,2024]){
  assert.match(campaign(year).action,/outside the listed range/);
  assert.match(campaign(year).action,/do not treat this historical campaign as a prerequisite/);
  assert.ok(stepBulletins(fault,{...vehicle,year},step,flow).some(r=>r.id==="M-258-041A"),"Other references remain independent");
 }
 assert.match(renderStepBulletins(fault,{...vehicle,year:2024},step,flow),/applicability not confirmed/);
}

// Fuel-source scope remains tied to exact codes, owning workflows and steps.
{
 const vehicle={make:"Mack"};
 for(const [code,initial,compare] of [
 ["P008A00",["CBR-2606-1","GDC18-059"],["K40914241","Mack GDC25-002"]],
 ["P008700",["K40914241"],["Mack GDC25-002"]]
 ]){
  const fault={code},selection=resolveExistingFaultGuidance(fault,{vehicle}),flow=selection.plan;
  assert.equal(selection.procedureConfidence,"source-referenced");
  assert.equal(selection.applicability,"unconfirmed");
  const refs=id=>stepBulletins(fault,vehicle,flow.steps.find(s=>s.id===id),flow);
  assert.deepEqual(refs("functional_fuel_confirm").map(r=>r.id),initial);
  const primary=refs("functional_fuel_confirm").find(r=>r.id===(code==="P008A00"?"GDC18-059":"K40914241"));
  assert.match(primary.scope,/Case-derived definition/);
  assert.match(primary.scope,code==="P008A00"?/US18–US20/:/2018–2020/);
  assert.match(primary.scope,/confirm current|verify current/i);
  assert.deepEqual(refs("functional_fuel_compare").map(r=>r.id),compare);
  const pair=refs("functional_fuel_compare").find(r=>r.id==="Mack GDC25-002");
  assert.match(pair.scope,/B2/);assert.match(pair.scope,/active together/);
  const confirm=flow.steps[0];
  assert.deepEqual(stepBulletins({code:code.slice(0,5)},vehicle,confirm,flow),[]);
  assert.deepEqual(stepBulletins({code:code==="P008A00"?"P008700":"P008A00"},vehicle,confirm,flow),[]);
  assert.deepEqual(stepBulletins(fault,{make:"Volvo"},confirm,flow),[]);
  assert.deepEqual(stepBulletins(fault,vehicle,confirm,{...flow,subsystem:code==="P008A00"?"rail_pressure":"low_side_pressure"}),[]);
  assert.deepEqual(stepBulletins(fault,vehicle,{id:"unrelated_test"},flow),[]);
  assert.equal(stepBulletins(fault,{make:"Volvo"},flow.steps.find(s=>s.id==="functional_fuel_compare"),flow).length,0);
 }
}

// A failure-mode article and a historical monitor reference have different confidence.
{
 const vehicle={make:"Mack"};
 for(const [code,confidence,status,ids,referenceId] of [
  ["P004607","source-referenced","primary-reference",["functional_turbo_confirm","functional_turbo_first"],"K21293000"],
  ["P245213","unverified","related-reference-only",["circuit_confirm","circuit_test"],"Group 28 monitor reference"]
 ]){
  const fault={code},selection=resolveExistingFaultGuidance(fault,{vehicle}),flow=selection.plan;
  assert.equal(selection.procedureConfidence,confidence,code);
  assert.equal(selection.sourceEvidence.status,status,code);
  assert.equal(selection.applicability,"unconfirmed",code);
  for(const id of ids){
   const step=flow.steps.find(s=>s.id===id);assert.ok(step,id);
   const refs=stepBulletins(fault,vehicle,step,flow);
   assert.deepEqual(refs.map(r=>r.id),code==="P004607"&&id==="functional_turbo_first"?[referenceId,"K04950238"]:[referenceId]);
   assert.ok(refs[0].scope);assert.match(refs[0].action,/applicable|historical/i);
   assert.deepEqual(stepBulletins(fault,{make:"Volvo"},step,flow),[]);
   assert.deepEqual(stepBulletins({code:code.slice(0,5)},vehicle,step,flow),[]);
   assert.deepEqual(stepBulletins({code:code.slice(0,5)+"00"},vehicle,step,flow),[]);
   assert.deepEqual(stepBulletins(fault,vehicle,{id:"unrelated_test"},flow),[]);
  }
  assert.deepEqual(stepBulletins(fault,vehicle,flow.steps.at(-1),flow),[]);
  assert.deepEqual(stepBulletins(fault,vehicle,flow.steps[0],{...flow,sourceUrl:"",relatedSources:[]}),[]);
  if(code==="P245213"){
   assert.match(flow.steps[0].instruction,/electrical circuit check/);
   assert.match(flow.steps.find(s=>s.id==="circuit_isolate").instruction,/Resolve the circuit defect before relying on differential-pressure data/);
  }else{
   assert.match(flow.steps[0].instruction,/coolant residue/);
   assert.match(flow.steps.find(s=>s.id==="functional_turbo_first").instruction,/complete turbo/);
  }
 }
}

// Published outlet NOx categories must not authorize the wrong sensor or
// turn an inactive code, missing test or inlet-only failure into a repair.
{
 const vehicle={make:"Mack"};
 const codes=["P22FE00","P229E13","P220F93","P22A600","P22A313","P225E00"];
 for(const code of codes){
  const fault={code},selection=resolveExistingFaultGuidance(fault,{vehicle}),flow=selection.plan;
  assert.equal(selection.procedureConfidence,"source-referenced",code);
  assert.equal(selection.applicability,"unconfirmed");
  assert.equal(flow.subsystem,"outlet_nox_sensor");
  const compare=flow.steps.find(s=>s.id==="functional_outletNox_compare");
  const correction=flow.steps.find(s=>s.id==="functional_outletNox_isolate");
  assert.ok(compare&&correction,code);
  assert.ok(!flow.steps.some(s=>s.id==="functional_outletNox_first"),code);
  assert.equal(compare.transitions[compare.choices[0]],"outletNox_isolate",code);
  assert.deepEqual(stepBulletins(fault,vehicle,correction,flow).map(r=>r.id),["KC-2116"]);
  assert.deepEqual(stepBulletins(fault,vehicle,compare,flow).map(r=>r.id),["KC-2116"]);
  assert.deepEqual(stepBulletins({code:codes.find(c=>c!==code)},vehicle,compare,flow),[]);
  assert.deepEqual(stepBulletins(fault,{make:"Volvo"},compare,flow),[]);
  assert.deepEqual(stepBulletins(fault,vehicle,flow.steps.at(-1),flow),[]);
  if(code==="P225E00"){
   assert.match(compare.instruction,/potential sensor failure/);
   assert.equal(typeof compare.transitions["Outlet evaluation passes or only inlet fails"],"object");
   assert.equal(typeof compare.transitions["Applicable evaluation unavailable"],"object");
   assert.ok(!compare.choices.some(c=>c.includes("internal-failure direction")));
  }else{
   assert.match(compare.choices[0],/active or confirmed status documented/);
   assert.match(compare.instruction,/current applicable OEM direction authorizes repair/);
   assert.match(correction.instruction,/current authorized outlet sensor repair/);
  }
 }
}

{
 const vehicle={make:"Mack"};
 const cases=[["P021700","functional_overtemp_compare","GDC18-058"],["P02D100","functional_offset3_compare","K05491041"],["P226C00","functional_turbo_compare","K86094641"]];
 for(const [code,stage,id] of cases){
  const fault={code},selection=resolveExistingFaultGuidance(fault,{vehicle}),flow=selection.plan;
  assert.equal(selection.procedureConfidence,"source-referenced",code);
  assert.equal(selection.applicability,"unconfirmed",code);
  const step=flow.steps.find(s=>s.id===stage);
  assert.ok(step,code);
  assert.deepEqual(stepBulletins(fault,vehicle,step,flow).map(r=>r.id),code==="P226C00"?[id,"K04950238"]:[id]);
  assert.deepEqual(stepBulletins({code:"P004607"},vehicle,step,flow),[]);
  assert.deepEqual(stepBulletins(fault,{make:"Volvo"},step,flow),[]);
  assert.deepEqual(stepBulletins(fault,vehicle,flow.steps.at(-1),flow),[]);
 }
}

{
 const fault={code:"P05E662"},vehicle={make:"Mack"},selection=resolveExistingFaultGuidance(fault,{vehicle}),flow=selection.plan;
 assert.equal(selection.procedureConfidence,"source-referenced");
 assert.equal(selection.applicability,"unconfirmed");
 assert.equal(flow.subsystem,"park_brake_dual_input");
 assert.match(flow.steps[0].instruction,/VECU-generated/);
 assert.equal(typeof flow.steps[0].transitions["Vehicle cannot be secured"],"object");
 assert.equal(typeof flow.steps[0].transitions["Different or uncertain configuration"],"object");
 const compare=flow.steps.find(s=>s.id==="functional_parkBrakeDual_compare");
 assert.equal(compare.transitions["Switch or diode path abnormal"],"parkBrakeDual_first");
 assert.equal(compare.transitions["Pressure sensor supply, return or signal abnormal"],"parkBrakeDual_second");
 assert.equal(typeof compare.transitions["Both inputs agree locally but EMS state or fault remains abnormal"],"object");
 for(const id of ["functional_parkBrakeDual_confirm","functional_parkBrakeDual_compare","functional_parkBrakeDual_first","functional_parkBrakeDual_second"]){
  const step=flow.steps.find(s=>s.id===id);
  assert.deepEqual(stepBulletins(fault,vehicle,step,flow).map(r=>r.id),["CBR-2140"]);
  assert.deepEqual(stepBulletins({code:"P05E512"},vehicle,step,flow),[]);
  assert.deepEqual(stepBulletins({code:"SPN597FMI2"},vehicle,step,flow),[]);
  assert.deepEqual(stepBulletins(fault,{make:"Volvo"},step,flow),[]);
 }
 assert.deepEqual(stepBulletins(fault,vehicle,flow.steps.at(-1),flow),[]);
}

{
 const fault={code:"P24D100"},vehicle={make:"Mack"},selection=resolveExistingFaultGuidance(fault,{vehicle}),flow=selection.plan;
 assert.equal(selection.procedureConfidence,"source-referenced");
 assert.equal(selection.applicability,"unconfirmed");
 assert.equal(flow.subsystem,"pm_sensor_regeneration");
 const compare=flow.steps.find(s=>s.id==="functional_pmRegen_compare"),contamination=flow.steps.find(s=>s.id==="functional_pmRegen_contamination");
 assert.match(flow.steps[0].instruction,/does not establish that the DPF needs a forced regeneration/);
 assert.equal(typeof compare.transitions["Inactive only; current repair conditions not established"],"object");
 assert.equal(compare.transitions["Repeat failures or applicable exhaust contamination concern"],"pmRegen_contamination");
 assert.equal(contamination.transitions["No contamination defect established or article not applicable"],"pmRegen_compare");
 const refs=stepBulletins(fault,vehicle,compare,flow);
 assert.deepEqual(refs.map(r=>r.id),["PM sensor troubleshooting guide","M-284-069"]);
 assert.match(refs[1].scope,/excludes underslung exhausts/);
 assert.deepEqual(stepBulletins(fault,vehicle,contamination,flow).map(r=>r.id),["M-284-069"]);
 for(const code of ["P24D1","P24D113","P103100","P24DA00"])assert.deepEqual(stepBulletins({code},vehicle,compare,flow),[]);
 assert.deepEqual(stepBulletins(fault,{make:"Volvo"},compare,flow),[]);
 assert.deepEqual(stepBulletins(fault,vehicle,flow.steps.at(-1),flow),[]);
}

// The public P103C source is a related SCR investigation reference, not
// blanket VIN applicability or a verified inducement recovery procedure.
{
 const fault={code:"P103C00"},vehicle={make:"Mack"},flow=resolveExistingFaultGuidance(fault,{vehicle}).plan;
 const step=flow.steps.find(s=>s.id==="functional_scrInducement_compare");
 const refs=stepBulletins(fault,vehicle,step,flow);
 assert.deepEqual(refs.map(r=>r.id),["SCR troubleshooting guide"]);
 assert.match(refs[0].action,/does not establish a complete inducement recovery procedure/);
 assert.deepEqual(stepBulletins(fault,{make:"Volvo"},step,flow),[]);
 assert.deepEqual(stepBulletins({code:"P103C"},vehicle,step,flow),[]);
}

{
 const vehicle={make:"Mack"};
 for(const code of ["P208064","P242A15"]){
  const fault={code},flow=resolveExistingFaultGuidance(fault,{vehicle}).plan;
  const step=id=>flow.steps.find(s=>s.id===id),refs=id=>stepBulletins(fault,vehicle,step(id),flow);
  if(code==="P208064"){
   assert.deepEqual(refs("functional_egt_compare").map(r=>r.id),["GDC21-011","K10136130"]);
   assert.match(refs("functional_egt_compare")[1].scope,/US14\+OBD13 and OBD15/);
   assert.deepEqual(refs("functional_egt_condition").map(r=>r.id),["K10136130"]);
   assert.deepEqual(refs("functional_egt_second").map(r=>r.id),["GDC21-011"]);
   assert.deepEqual(refs("functional_egt_verify"),[]);
  }else{
   assert.deepEqual(refs("circuit_test").map(r=>r.id),["GDC17-016"]);assert.deepEqual(refs("circuit_verify"),[]);
  }
  const active=step(code==="P208064"?"functional_egt_compare":"circuit_test");
  assert.deepEqual(stepBulletins(fault,{make:"Volvo"},active,flow),[]);
  assert.deepEqual(stepBulletins({code:code.slice(0,5)},vehicle,active,flow),[]);
  assert.deepEqual(stepBulletins({code:code==="P208064"?"P242A15":"P208064"},vehicle,active,flow),[]);
  assert.deepEqual(stepBulletins(fault,vehicle,active,{...flow,sourceUrl:""}),[]);
 }
}

{
 const vehicle={make:"Mack"};
 for(const code of ["P20DC00","P24F700","P24F600","P20CF7A","P20D000"]){
  const purge=["P24F600","P24F700"].includes(code),fault={code},flow=resolveExistingFaultGuidance(fault,{vehicle}).plan,prefix=purge?"ahiPurge":"ahiFuel";
  const step=phase=>flow.steps.find(s=>s.id==="functional_"+prefix+"_"+phase),refs=phase=>stepBulletins(fault,vehicle,step(phase),flow);
  assert.deepEqual(refs("compare").map(r=>r.id),purge?["AHI troubleshooting guide","K17696792"]:["AHI troubleshooting guide"]);
  assert.deepEqual(refs("second").map(r=>r.id),["AHI troubleshooting guide"]);
  if(purge)assert.match(refs("compare")[1].scope,/US14\+OBD15/);
  assert.deepEqual(refs("verify"),[]);
  assert.deepEqual(stepBulletins(fault,{make:"Volvo"},step("compare"),flow),[]);
  assert.deepEqual(stepBulletins({code:code.slice(0,5)},vehicle,step("compare"),flow),[]);
  assert.deepEqual(stepBulletins({code:purge?"P20DC00":"P24F700"},vehicle,step("compare"),flow),[]);
  assert.deepEqual(stepBulletins(fault,vehicle,step("compare"),{...flow,sourceUrl:""}),[]);
 }
}

{
 const vehicle={make:"Mack"};
 for(const code of ["P20DE00","P20E000","P20DA00","P20D900"]){
  const fault={code},flow=resolveExistingFaultGuidance(fault,{vehicle}).plan,step=flow.steps.find(s=>s.id===(code==="P20DE00"?"functional_ahiPressure_compare":"circuit_test"));
  const refs=stepBulletins(fault,vehicle,step,flow);
  assert.equal(refs.length,1);
  assert.equal(refs[0].id,"CBR-2157");
  assert.match(refs[0].url,/MC-11013431/);
  assert.deepEqual(stepBulletins({code:"P20DC00"},vehicle,step,flow),[]);
  assert.deepEqual(stepBulletins(fault,{make:"Volvo"},step,flow),[]);
  assert.deepEqual(stepBulletins(fault,vehicle,flow.steps.at(-1),flow),[]);
 }
}

{
 for(const make of ["Mack","Volvo"])for(const code of ["P20E000","P20DA00","P20D900","P269A00","P269900","P24FB00","P24FA00","P269713","P20D713","P24F813","P20DD00",...(make==="Mack"?["P20DD13","P20E013"]:[])]){
  const vehicle={make},fault={code},flow=resolveExistingFaultGuidance(fault,{vehicle}).plan,step=flow.steps.find(s=>s.id==="circuit_test");
  const refs=stepBulletins(fault,vehicle,step,flow);
  assert.equal(refs.length,1);assert.equal(refs[0].id,make==="Mack"?"CBR-2157":"Volvo AHI troubleshooting guide");
  assert.match(refs[0].url,make==="Mack"?/MC-11013431/:/MC-10217029/);
  if(["P20DD13","P20E013"].includes(code))assert.match(refs[0].action,/sensor direction on page 5/);
  if(["P20DD00","P20E000"].includes(code))assert.match(refs[0].action,/No direct replacement instruction/);
  assert.deepEqual(stepBulletins(fault,{make:make==="Mack"?"Volvo":"Mack"},step,flow),[]);
  assert.deepEqual(stepBulletins({...fault,controller:"ACM"},vehicle,step,flow),[]);
  assert.deepEqual(stepBulletins(fault,vehicle,flow.steps.at(-1),flow),[]);
 }
}

{
 const vehicle={make:"Volvo"},url="https://static.nhtsa.gov/odi/tsbs/2022/MC-10217029-0001.pdf";
 for(const code of ["P20DC00","P24F700","P24F600","P20CF7A","P20D000","P20DE00"]){
  const fault={code,controller:"ECM"},flow=resolveExistingFaultGuidance(fault,{vehicle}).plan,step=flow.steps.find(s=>s.id.endsWith("_compare"));
  const refs=stepBulletins(fault,vehicle,step,flow);
  assert.equal(refs.length,1);assert.equal(refs[0].url,url);
  assert.deepEqual(stepBulletins(fault,{make:"Mack"},step,flow),[]);
  assert.deepEqual(stepBulletins({...fault,controller:"ACM"},vehicle,step,flow),[]);
  assert.deepEqual(stepBulletins(fault,vehicle,flow.steps.at(-1),flow),[]);
 }
}
