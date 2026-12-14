import assert from "node:assert/strict";
import { interpretFaultCode, parseFaultInput } from "../js/fault-interpreter.js";
import { createFaultSubmission, saveFaultSubmission, exportFaultSubmissions, getFaultSubmissionCount } from "../js/fault-submissions.js";

const generic = interpretFaultCode("P0100");
assert.equal(generic.status,"standardized-obd");
assert.match(generic.description,/airflow/i);
assert.equal(generic.codeType,"obd2");
assert.match(generic.source,/APR2002/);
assert.ok(generic.sourceUrl);

const dpf = interpretFaultCode("P2002");
assert.equal(dpf.status,"standardized-obd");
assert.match(dpf.description,/Particulate filter/i);
assert.match(dpf.source,/Appendix B/);

const reductant = interpretFaultCode("P2037");
assert.equal(reductant.status,"standardized-obd");
assert.match(reductant.description,/Reductant/i);

const egt = interpretFaultCode("P2080");
assert.equal(egt.status,"standardized-obd");
assert.match(egt.description,/Exhaust gas temperature/i);

const egr = interpretFaultCode("P0401");
assert.equal(egr.status,"standardized-obd");
assert.match(egr.description,/Exhaust gas recirculation/i);

const manufacturerCode = interpretFaultCode("P1496");
assert.equal(manufacturerCode.status,"not-found");
assert.match(manufacturerCode.description,/manufacturer-controlled/i);
assert.equal(interpretFaultCode("P3400").status,"not-found");
assert.match(interpretFaultCode("P3400").description,/reserved range/i);

const publicSpn = interpretFaultCode("SPN 100");
assert.equal(publicSpn.status,"public-spn");
assert.match(publicSpn.description,/oil pressure/i);
assert.match(publicSpn.source,/1033423/);
assert.ok(publicSpn.sourceUrl);

const spnFmi = interpretFaultCode("SPN 100 FMI 4");
assert.equal(spnFmi.status,"public-spn");
assert.match(spnFmi.detail,/FMI 4/);
assert.match(spnFmi.detail,/Voltage is lower than expected/i);

const slashFormat = parseFaultInput("11/1049/3");
assert.equal(slashFormat.sourceAddress,11);
assert.equal(slashFormat.spn,1049);
assert.equal(slashFormat.fmi,3);
const slashInterpretation = interpretFaultCode("11/1049/3");
assert.equal(slashInterpretation.status,"public-spn");
assert.match(slashInterpretation.detail,/Source address 11 \(Brake system controller/i);

const unknownSpn = interpretFaultCode("SPN 999999 FMI 4");
assert.equal(unknownSpn.status,"generic-fmi-only");
assert.match(unknownSpn.detail,/Voltage is lower than expected/i);

const oem = interpretFaultCode("Mack P205B-64");
assert.equal(oem.status,"source-referenced");
assert.match(oem.description,/Reductant tank temperature/i);

const imported = interpretFaultCode("Mack P2452-13");
assert.equal(imported.status,"case-derived-unverified");
assert.match(imported.description,/DPF pressure sensor A circuit open/i);
assert.equal(imported.confidence,"case-derived-unverified");

assert.equal(interpretFaultCode("PSID 14 FMI 3").status,"manufacturer-required");
assert.equal(interpretFaultCode("PID 84 FMI 9").status,"manufacturer-required");
assert.equal(interpretFaultCode("11/790/9").status,"manufacturer-required");
assert.equal(interpretFaultCode("U0100-87").status,"manufacturer-required");

const unknown = interpretFaultCode("P0000-00");
assert.equal(unknown.status,"not-found");
assert.equal(interpretFaultCode("").status,"empty");

assert.throws(()=>createFaultSubmission({code:"SPN 1"}),/description or technician observation/i);
const sample=createFaultSubmission({code:"SPN 100 FMI 4",codeType:"j1939",manufacturer:"Mack",notes:"Measured value intermittent during road test"});
assert.equal(sample.reviewStatus,"pending-review");
assert.equal(sample.confidence,"unverified");
assert.equal(sample.manufacturer,"Mack");

const memory=new Map();
const storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
const saved=saveFaultSubmission({code:"P0100",description:"Airflow circuit code",codeType:"obd2"},storage);
assert.equal(saved.reviewStatus,"pending-review");
assert.equal(getFaultSubmissionCount(storage),1);
assert.match(exportFaultSubmissions(storage),/fault-definition-submissions/);
console.log("FAULT CATALOG AND SUBMISSION TESTS PASSED");

for(const [input,description] of [["Mack P20DC-00",/Fuel Supply Control Stuck Closed/i],["Mack SPN 5891 FMI 3",/Voltage above normal/i],["Mack PSID 200 FMI 9",/MID128/i]]){const r=interpretFaultCode(input);assert.match(r.description,description,input);assert.ok(["source-referenced","case-derived-unverified"].includes(r.status));}
assert.equal(interpretFaultCode("Mack 3/5891/3").status,"case-derived-unverified");
assert.equal(interpretFaultCode("SPN 5891 FMI 3").status,"manufacturer-required");
assert.notEqual(interpretFaultCode("Mack SPN 5891 FMI 4").status,"case-derived-unverified");

for(const [code,description] of [["U114600","Lost Communication With ECM on Engine Subnet, No additional information"],["U010000","Lost Communication with EMS, No additional information"],["U02A200","Lost Communication with Reductant Quality Module, No additional information"],["SPN792FMI9","Wheel Sensor ABS Axle 2 Right, FMI 9: Abnormal Update Rate"],["SPN1043FMI2","Internal Sensor Voltage Supply, FMI 2: Data Erratic, Intermittent Or Incorrect"],["P113713","Oil Thermostat, Circuit open"],["B100213","TGW2 GPS Antenna, Circuit open"],["U000188","CAN Communication Backbone 2 Net, Bus off"],["PSID230FMI5","Critical MSW Error or Improper Shutdown, FMI 5: Current below normal or open circuit"]]){const r=interpretFaultCode("Mack "+code);assert.equal(r.status,"case-derived-unverified",code);assert.equal(r.description,description,code);}

assert.equal(parseFaultInput("Mack B1002-13").pCode,"B1002");
assert.equal(parseFaultInput("Mack B1002-13").pSuffix,"13");
assert.equal(interpretFaultCode("Mack B1002-13").status,"case-derived-unverified");
assert.equal(interpretFaultCode("B1002-13").status,"manufacturer-required");
assert.notEqual(interpretFaultCode("Mack B1002-12").status,"case-derived-unverified");

// Anonymized LR report: exact code coverage without inventing a verified repair path.
{
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {functionalFaultRecommendation}=await import("../js/mack-functional-fault-guidance.js");
 const {default:catalog}=await import("../data/oem-fault-catalog.json",{with:{type:"json"}});
 const expected=[["SPN791FMI1","Brake controller, SA 11","inactive"],["P22FE00","EMS","active"],["P229E13","EMS","active"],["P220F93","EMS","inactive"],["P225E00","EMS","inactive"],["P22A600","EMS","inactive"],["P22A313","EMS","active"],["P226C00","EMS","inactive"],["P02D100","EMS","inactive"],["P021700","EMS","inactive"],["P111E00","EMS","inactive"],["P108600","EMS","inactive"],["P05E512","EMS","inactive"],["P05E662","EMS","inactive"],["P24D100","EMS","inactive"],["PID158FMI4","Information display (MID 140) / Secondary instrument cluster (MID 234)","inactive"],["PID171FMI6","Information display (MID 140)","inactive"],["PID96FMI6","Information display (MID 140)","inactive"],["B100092","TGW","inactive"],["B100192","TGW","inactive"],["U300316","TGW","inactive"],["SPN597FMI2","Transmission #1 (SA 3)","active"]];
 for(const [code,controller,status] of expected){
  const matches=catalog.records.filter(r=>r.manufacturer==="Mack"&&r.code===code);
  assert.equal(matches.length,1,code); const row=matches[0];
  assert.equal(row.controller,controller);assert.equal(row.report_status,status);
  const result=interpretFaultCode("Mack "+code);assert.equal(result.status,"case-derived-unverified",code);assert.equal(result.description,row.description);
  assert.notEqual(interpretFaultCode("Volvo "+code).status,"case-derived-unverified",code);
  const guidance=resolveExistingFaultGuidance({code},{vehicle:{make:"Mack"}});
  const outletCodes=["P22FE00","P229E13","P220F93","P22A600","P22A313","P225E00"];
  if(outletCodes.includes(code)){
   assert.equal(guidance.route,"functional",code);
   assert.equal(guidance.procedureConfidence,"source-referenced",code);
   assert.equal(guidance.plan.subsystem,"outlet_nox_sensor",code);
   assert.equal(guidance.plan.steps[0].id,"functional_outletNox_confirm");
   assert.match(guidance.plan.applicability,/Case-derived catalog definition retained/);
  }else if(code==="P24D100"){
   assert.equal(guidance.route,"functional",code);
   assert.equal(guidance.procedureConfidence,"source-referenced");
   assert.equal(guidance.plan.subsystem,"pm_sensor_regeneration");
   assert.match(guidance.plan.applicability,/Case-derived catalog definition retained/);
  }else if(code==="P05E662"){
   assert.equal(guidance.route,"functional",code);
   assert.equal(guidance.procedureConfidence,"source-referenced");
   assert.equal(guidance.plan.subsystem,"park_brake_dual_input");
   assert.match(guidance.plan.applicability,/US21\+OBD21/);
  }else if(["P021700","P02D100","P226C00"].includes(code)){
   assert.equal(guidance.route,"functional",code);
   assert.equal(guidance.procedureConfidence,"source-referenced",code);
   assert.equal(guidance.plan.subsystem,({P021700:"coolant_overtemperature",P02D100:"injector_offset",P226C00:"turbo_actuator_control"})[code]);
   assert.match(guidance.plan.applicability,/Case-derived catalog definition retained/);
  }else{
   assert.equal(guidance.route,"definition-review",code);assert.equal(guidance.procedureConfidence,"unverified");
   const step=guidance.plan.steps[0];for(const choice of step.choices)assert.equal(functionalFaultRecommendation({},guidance.plan.steps,step,choice).state,"hold",code);
  }
  assert.equal(guidance.applicability,"unconfirmed",code);
 }
 assert.deepEqual(catalog.records.find(r=>r.code==="PID158FMI4"&&r.manufacturer==="Mack").reporting_controllers,["Information display (MID 140)","Secondary instrument cluster (MID 234)"]);
}

 // The remaining definition-only faults collect useful evidence, never
 // authorize a component repair or promote source/technical confidence.
{
 const {default:catalog}=await import("../data/oem-fault-catalog.json",{with:{type:"json"}});
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {functionalFaultRecommendation}=await import("../js/mack-functional-fault-guidance.js");
 const {MACK_PRELIMINARY_REVIEW,mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const {mackProcedureController}=await import("../js/oem-fault-guidance.js");
 const vehicle={make:"Mack"};
 const codes=catalog.records.filter(r=>r.manufacturer==="Mack"&&r.guidance_state==="definition-review").map(r=>r.code);
 assert.deepEqual(Object.keys(MACK_PRELIMINARY_REVIEW).sort(),codes.sort());
 for(const code of codes){
  const fault={code},review=MACK_PRELIMINARY_REVIEW[code],selection=resolveExistingFaultGuidance(fault,{vehicle});
  assert.equal(selection.route,"definition-review",code);
  assert.equal(selection.procedureConfidence,"unverified",code);
  assert.equal(selection.sourceEvidence.status,"no-procedure-reference",code);
  const step=selection.plan.steps[0];
  assert.equal(step.id,"functional_legacy_definition",code);
  assert.equal(step.title,review.title,code);
  assert.ok(step.instruction.includes(review.instruction),code);
  const readings=mackMeasurementFields(fault,vehicle,step);
  assert.ok(readings.includes("Applicable OEM definition / procedure reference"),code);
  for(const field of review.fields)assert.ok(readings.includes(field),code);
  assert.deepEqual(mackMeasurementFields(fault,{make:"Volvo"},step),[]);
  assert.deepEqual(mackMeasurementFields(fault,vehicle,{id:"unrelated_test"}),[]);
  for(const choice of [...step.choices,"Repair and original test verified"]){
   const result=functionalFaultRecommendation({},selection.plan.steps,step,choice);
   assert.equal(result.state,"hold",code);
   assert.notEqual(result.verificationEligible,true,code);
  }
 }
 const code="PID158FMI4";
 for(const controller of ["MID 140","Information display (MID 140)","MID 234","Secondary instrument cluster (MID 234)"]){
  assert.equal(mackProcedureController({code,controller}).status,"candidate-match",controller);
  assert.equal(resolveExistingFaultGuidance({code,controller},{vehicle}).route,"definition-review");
 }
 assert.notEqual(mackProcedureController({code,controller:"MID 140"}).controller,mackProcedureController({code,controller:"MID 234"}).controller);
 assert.equal(mackProcedureController({code,controller:"EMS"}).status,"conflict");
 assert.equal(mackProcedureController({code,controller:""}).status,"unconfirmed");
}
