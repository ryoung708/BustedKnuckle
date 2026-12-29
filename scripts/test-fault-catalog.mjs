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

for(const [input,description] of [["Mack P24F7-00",/Fuel Air Purge Valve Stuck Closed/i],["Mack P20DC-00",/Fuel Supply Control Stuck Closed/i],["Mack SPN 5891 FMI 3",/Voltage above normal/i],["Mack PSID 200 FMI 9",/MID128/i]]){const r=interpretFaultCode(input);assert.match(r.description,description,input);assert.ok(["source-referenced","case-derived-unverified"].includes(r.status));}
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


// Volvo VN (4) incidental readout, not a diagnosed failure. Preserve each
// report identity and historical status without promoting it to a procedure.
{
 const {default:catalog}=await import("../data/oem-fault-catalog.json",{with:{type:"json"}});
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {functionalFaultRecommendation}=await import("../js/mack-functional-fault-guidance.js");
 const {correlateFaults,rankFaults}=await import("../js/dcc-fault-queue.js");
 const {focusedWiringTarget}=await import("../js/focused-electrical-handoff.js");
 const expected=[
 ["B106287","VMCU","active",1,"15T00:20","15T00:20"],
 ["C117F56","CCIOM","active",1,"15T09:33","15T09:33"],
 ["C117F57","CCIOM","active",1,"15T09:33","15T09:33"],
 ["C118056","CCIOM","active",1,"15T09:33","15T09:33"],
 ["C118057","CCIOM","active",1,"15T09:33","15T09:33"],
 ["U100087","CCIOM","active",1,"15T00:20","15T00:20"],
 ["U100187","CCIOM","active",1,"15T00:20","15T00:20"],
 ["U101188","REM","inactive",1,"15T09:43","15T09:43"],
 ["U003788","LECM","inactive",1,"15T01:43","15T01:43"],
 ["C101F08","APM","inactive",1,"04T00:29","04T00:29"],
 ["C103008","APM","inactive",1,"04T00:29","04T00:29"],
 ["U014087","APM","inactive",2,"04T00:54","04T02:01"],
 ["U100986","APM","inactive",11,"04T01:53","04T01:53"],
 ["U114187","CCIOM","inactive",9,"15T01:19","15T09:48"],
 ["U100287","CCIOM","inactive",12,"15T01:09","15T09:43"],
 ["U100387","CCIOM","inactive",12,"15T01:43","15T09:15"],
 ["P229E21","ECM","inactive-healed",1,"15T04:48","15T05:01"]
 ];
 const vehicle={make:"Volvo",model:"VN (4)"};
 const scan=catalog.records.filter(r=>r.report_observation?.scan==="volvo-vn4-2026-12-15-incidental");
 assert.equal(scan.length,expected.length);
 for(const [code,controller,status,count,first,last] of expected){
  const matches=catalog.records.filter(r=>r.manufacturer==="Volvo"&&r.code===code);
  assert.equal(matches.length,1,code);const row=matches[0];
  assert.equal(row.controller,controller);assert.equal(row.report_status,status);
  assert.equal(row.report_observation.count,count);
  assert.equal(row.report_observation.first_occurrence,"2026-12-"+first+":00");
  assert.equal(row.report_observation.last_occurrence,"2026-12-"+last+":00");
  assert.match(row.vehicle_scope,/model year 2025 as displayed/);
  assert.match(row.vehicle_scope,/Emissions level not provided/);
  assert.match(row.caution,/Incidental scan/);
  assert.equal(row.confidence,"case-derived-unverified");
  assert.equal(row.guidance_state,"definition-review");
  assert.equal(row.source_url,"");
  for(const input of [code,code.slice(0,5)+"-"+code.slice(5)]){
   const definition=interpretFaultCode("Volvo "+input);
   assert.equal(definition.status,"case-derived-unverified",input);
   assert.equal(definition.description,row.description);
   const guidance=resolveExistingFaultGuidance({code:input,controller},{vehicle});
   assert.equal(guidance.route,"definition-review",input);
   assert.equal(guidance.applicability,"unconfirmed");
   assert.equal(guidance.procedureConfidence,"unverified");
   assert.equal(guidance.sourceEvidence.status,"no-procedure-reference");
   const step=guidance.plan.steps[0];
   assert.equal(step.id,"functional_legacy_definition");
   assert.ok(step.instruction.includes(controller));
   for(const choice of [...step.choices,"Repair and original test verified"]){
    const result=functionalFaultRecommendation({},guidance.plan.steps,step,choice);
    assert.equal(result.state,"hold");
    assert.notEqual(result.verificationEligible,true);
   }
   assert.equal(focusedWiringTarget(vehicle,{code:input,controller},step),null);
  }
  assert.notEqual(interpretFaultCode("Mack "+code).description,row.description,code);
  assert.equal(interpretFaultCode(code).status,"manufacturer-required",code);
 }
 // Preserve the scan groups as observations only, not causal dependencies.
 const current=scan.filter(r=>r.report_status==="active").map(r=>({fault:{code:r.code,controller:r.controller,status:"active"}}));
 assert.deepEqual(correlateFaults(current,vehicle),[]);
 assert.ok(rankFaults(current,vehicle).every(r=>r.priority===20));
 assert.equal(interpretFaultCode("Volvo P229E13").status==="case-derived-unverified",false);
 assert.match(interpretFaultCode("Volvo U100087").description,/Battery Sensor Module 1, Sensor 1A/);
 assert.match(interpretFaultCode("Volvo U100287").description,/Battery Sensor Module 2, Sensor 2A/);
}


// Technician experience is a hypothesis, not a completed repair or OEM procedure.
{
 const {default:catalog}=await import("../data/oem-fault-catalog.json",{with:{type:"json"}});
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const note=catalog.technician_observations.find(o=>o.id==="volvo-vn4-cciom-low-voltage-reset");
 assert.equal(note.confidence,"technician-reported-unverified");
 assert.equal(note.codes.length,8);
 assert.match(note.limitations,/No voltage threshold/);
 for(const code of note.codes){
  const select=(controller,make="Volvo")=>resolveExistingFaultGuidance({code,controller},{vehicle:{make,model:"VN (4)"}});
  const match=select("CCIOM");
  assert.equal(match.route,"definition-review");
  assert.equal(match.procedureConfidence,"unverified");
  assert.match(match.plan.steps[0].instruction,/low system voltage may trigger/);
  assert.match(match.plan.steps[0].instruction,/prescribed safe sensor isolation and reset sequence/);
  const instruction=match.plan.steps[0].instruction;
  const sequence=["Switch OFF the service disconnect switch","Disconnect the battery sensors","Disconnect the capacitor","Disconnect the CCIOM","Wait 30 seconds","Reconnect the components and restore power"];
  let previous=-1;
  for(const phrase of sequence){const index=instruction.indexOf(phrase);assert.ok(index>previous,code+" "+phrase);previous=index;}
  assert.match(instruction,/stored energy is safely controlled/);
  assert.match(instruction,/the technician did not specify a reconnection order/);
  assert.match(instruction,/Expected result reported by the technician: the affected battery-sensor faults become inactive and can be cleared/);
  assert.match(instruction,/Recheck for recurrence/);
  assert.match(note.limitations,/30 seconds is not a verified capacitor discharge time/);
  assert.equal(match.sourceEvidence.status,"no-procedure-reference");

  assert.match(match.plan.steps[0].instruction,/fresh scan/);
  assert.ok(!select("VMCU").plan?.steps[0]?.instruction.includes(note.preliminaryReview));
  assert.ok(!select("CCIOM","Mack").plan?.steps[0]?.instruction.includes(note.preliminaryReview));
 }
 for(const [code,controller] of [["U114187","CCIOM"],["B106287","VMCU"],["P229E21","ECM"]]){
  const match=resolveExistingFaultGuidance({code,controller},{vehicle:{make:"Volvo"}});
  assert.ok(!match.plan.steps[0].instruction.includes(note.preliminaryReview));
 }
}


// Anonymized Anthem radar-associated gear-engagement case: exact definitions, not a verified repair procedure.
{
 const {default:catalog}=await import("../data/oem-fault-catalog.json",{with:{type:"json"}});
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const scan="mack-anthem-2026-12-15-radar-gear-engagement";
 const expected=[["SID231FMI2","MID 223","SAE J1939 data link — erratic, intermittent or incorrect data","inactive"],["PSID205FMI9","MID 223","Data link, MID130 — abnormal update rate","inactive"],["PSID211FMI9","MID 216","Data link, MID219 — abnormal update rate","inactive"],["PSID202FMI9","MID 216","Data link, MID140 — abnormal update rate","inactive"],["U001088","ECM","CAN communication backbone 1 network — bus off","inactive"],["U103F87","VECU","ACC status electronic data link — missing message","inactive"],["U018287","VECU / IC","Lost communication with lighting control module (LCM) — missing message","inactive"],["U104E87","IC","CAN protocol SAE J1939 ACC1 message timeout — missing message","inactive"],["U105087","IC","CAN protocol SAE J1939 FLI2 message timeout — missing message","inactive"],["U105187","IC","CAN protocol VP J1939 VP131 message timeout — missing message","inactive"],["U104D87","IC","Clutch switch status electronic data link — missing message","inactive"],["U105E87","IC","Accelerator pedal position electronic data link — missing message","inactive"],["U104587","IC","VECU data link — missing message","inactive"],["P100887","IC","Transmission oil temperature — missing message","inactive"],["U104987","IC","CAN protocol SAE J1939 EBC1 message timeout — missing message","inactive"],["U105287","IC","CAN protocol SAE J1939 ATI2/IC1/A1SCREGT1 message timeout — missing message","inactive"],["P100787","IC","Engine speed — missing message","inactive"],["SPN625FMI9","SA 232","Proprietary data link — abnormal update rate","not-shown"],["SPN639FMI31","SA 232","SAE J1939 data link 1 — condition exists","not-shown"],["SPN630FMI13","SA 11","Calibration memory — out of calibration","not-shown"],["SPN639FMI12","SA 11","SAE J1939 data link 1 — bad intelligent device or component","not-shown"],["SPN639FMI5","SA 11","SAE J1939 data link 1 — current below normal or open circuit","not-shown"],["SPN168FMI3","SA 11","Battery potential / power input 1 — voltage above normal or shorted to high source","not-shown"],["SPN81FMI9","SA 23","Engine diesel particulate filter inlet pressure — abnormal update rate","not-shown"],["SPN91FMI9","SA 23","Accelerator pedal position 1 — abnormal update rate","not-shown"],["SPN177FMI9","SA 23","Transmission oil temperature — abnormal update rate","not-shown"],["SPN190FMI9","SA 23","Engine speed — abnormal update rate","not-shown"],["SPN561FMI9","SA 23","ASR engine control active — abnormal update rate","not-shown"],["SPN598FMI9","SA 23","Clutch switch — abnormal update rate","not-shown"],["SPN1586FMI9","SA 23","Speed of forward vehicle — abnormal update rate","not-shown"],["SPN1711FMI9","SA 23","Lane tracking status right side — abnormal update rate","not-shown"],["SPN62475FMI9","SA 23","SPN 62475 — abnormal update rate; parameter not identified in supplied report","not-shown"],["SPN62478FMI9","SA 23","SPN 62478 — abnormal update rate; parameter not identified in supplied report","not-shown"],["SPN62484FMI9","SA 23","SPN 62484 — abnormal update rate; parameter not identified in supplied report","not-shown"],["SPN62954FMI9","SA 23","SPN 62954 — abnormal update rate; parameter not identified in supplied report","not-shown"]];
 assert.equal(catalog.records.filter(r=>r.report_observation?.scan===scan).length,expected.length);
 for(const [code,controller,description,status] of expected){
  const matches=catalog.records.filter(r=>r.manufacturer==="Mack"&&r.code===code);
  assert.equal(matches.length,1,code);const row=matches[0];
  assert.equal(row.controller,controller);assert.equal(row.report_status,status);
  assert.equal(row.description,description);assert.equal(row.confidence,"case-derived-unverified");
  assert.equal(row.source_url,"");assert.equal(row.guidance_state,"definition-review");
  assert.match(row.vehicle_scope,/US21/);
  const definition=interpretFaultCode("Mack "+code);
  assert.equal(definition.status,"case-derived-unverified",code);assert.equal(definition.description,description);
  assert.equal(interpretFaultCode(code).status,"manufacturer-required",code);
  const route=resolveExistingFaultGuidance({code},{vehicle:{make:"Mack"}});
  assert.equal(route.route,"definition-review",code);assert.equal(route.procedureConfidence,"unverified",code);
 }
 for(const code of ["PSID200FMI9","PSID201FMI9","PSID204FMI9","U010087","SPN639FMI2"]){
  const matches=catalog.records.filter(r=>r.manufacturer==="Mack"&&r.code===code);
  assert.equal(matches.length,1,code);assert.ok(matches[0].additional_report_observations.some(o=>o.scan===scan));
 }
 for(const code of ["SPN62475FMI9","SPN62478FMI9","SPN62484FMI9","SPN62954FMI9"])assert.match(interpretFaultCode("Mack "+code).description,/parameter not identified/i);
}

for(const [code,description] of [["P24F6-00",/purge valve stuck open/i],["P20CF-7A",/fuel injector A stuck open/i],["P20D0-00",/fuel injector A stuck closed/i]]){const r=interpretFaultCode("Mack "+code);assert.equal(r.status,"source-referenced");assert.match(r.description,description);}
for(const [code,pattern] of [["P20DE-00",/Pressure Sensor Circuit Range\/Performance/i],["P20E0-00",/Pressure Sensor Circuit High/i],["P20DA-00",/Fuel Supply Control Circuit High/i],["P20D9-00",/Fuel Supply Control Circuit Low/i]]){
 const r=interpretFaultCode("Mack "+code);assert.equal(r.status,"source-referenced");assert.match(r.description,pattern);
}
for(const make of ["Mack","Volvo"])for(const [code,pattern] of [["P20E0-00",/Pressure Sensor Circuit High/i],["P20DA-00",/Fuel Supply Control Circuit High/i],["P20D9-00",/Fuel Supply Control Circuit Low/i],["P269A-00",/Fuel Injector A Circuit High/i],["P2699-00",/Fuel Injector A Circuit Low/i],["P24FB-00",/Air Purge Valve Control Circuit High/i],["P24FA-00",/Air Purge Valve Control Circuit Low/i]]){
 const r=interpretFaultCode(make+" "+code);assert.equal(r.status,"source-referenced",make+" "+code);assert.match(r.description,pattern);
}

// Exact suffixes retained; no Mack-only sensor definitions granted to Volvo.
for(const make of ["Mack","Volvo"])for(const [code,pattern] of [
 ["P2697-13",/Fuel Injector A Circuit Open/i],["P20D7-13",/Fuel Supply Control Circuit Open/i],["P24F8-13",/Air Purge Valve Control Circuit Open/i],["P20DD-00",/Fuel Pressure Sensor Circuit Fault/i],
 ...(make==="Mack"?[["P20DD-13",/Fuel Pressure Sensor Circuit Open/i],["P20E0-13",/published high label; verify suffix/i]]:[])
]){
 const result=interpretFaultCode(make+" "+code);assert.equal(result.status,"source-referenced",make+code);assert.match(result.description,pattern);
}
for(const code of ["P20DD-13","P20E0-13"])assert.notEqual(interpretFaultCode("Volvo "+code).status,"source-referenced");

// Anonymized Mack Anthem scan: exact 37-code coverage, no new OEM-certification claims.
{
 const {default:catalog}=await import("../data/oem-fault-catalog.json",{with:{type:"json"}});
 const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");
 const {mackMeasurementFields}=await import("../js/mack-measurement-profiles.js");
 const scan="mack-anthem-anonymized-fuel-pressure";
 const expected="B150E09 P008B00 SPN94FMI16 U010000 U012900 U103A00 P105422 P105421 P106063 P106074 P105594 P107397 U114286 P253913 U012100 U103F54 U103F87 U024387 PSID201FMI9 PSID200FMI9 PSID211FMI9 PSID204FMI9 PSID202FMI9 PSID108FMI14 PSID104FMI5 PSID10FMI6 U114288 P040200 P114000 P06B100 P06B400 P06E700 U041500 P117900 U10404A U010087 P100D62".split(" ");
 const newRows=catalog.records.filter(r=>r.report_observation?.scan===scan);
 const existing=catalog.records.filter(r=>r.additional_report_observations?.some(o=>o.scan===scan));
 assert.equal(newRows.length,22);assert.equal(existing.length,15);
 assert.deepEqual([...newRows,...existing].map(r=>r.code).sort(),expected.sort());
 const all=[...newRows,...existing];
 for(const row of all){
  const obs=row.report_observation?.scan===scan?row.report_observation:row.additional_report_observations.find(o=>o.scan===scan);
  assert.equal(row.manufacturer,"Mack");assert.ok(obs.reporting_controllers.length===1);
  const result=resolveExistingFaultGuidance({code:row.code,controller:obs.reporting_controllers[0]},{vehicle:{make:"Mack"}});
  assert.equal(result.applicability,"unconfirmed",row.code);assert.ok(result.plan?.steps.length,row.code);
 }
 for(const row of newRows){
  assert.equal(row.confidence,"case-derived-unverified");assert.equal(interpretFaultCode("Mack "+row.code).status,"case-derived-unverified",row.code);
  assert.notEqual(interpretFaultCode("Volvo "+row.code).status,"case-derived-unverified",row.code);
  const fault={code:row.code,controller:row.controller},vehicle={make:"Mack"};
  const result=resolveExistingFaultGuidance(fault,{vehicle});
  assert.equal(result.route,"definition-review");assert.equal(result.procedureConfidence,"unverified");
  assert.ok(mackMeasurementFields(fault,vehicle,result.plan.steps[0]).length>4,row.code);
 }
 for(const row of all){
  const observation=row.report_observation?.scan===scan?row.report_observation:row.additional_report_observations.find(o=>o.scan===scan);
  assert.deepEqual(Object.keys(observation).sort(),["reporting_controllers","scan"]);
  if(newRows.includes(row))assert.ok(!Object.hasOwn(row,"report_status"));
 }
 assert.match(resolveExistingFaultGuidance({code:"U010000",controller:"TECU"},{vehicle:{make:"Mack"}}).plan.steps[0].instruction,/source and receiver/i);
 assert.notEqual(resolveExistingFaultGuidance({code:"U010000",controller:"ACM"},{vehicle:{make:"Mack"}}).route,"definition-review");
 assert.equal(resolveExistingFaultGuidance({code:"P253913",controller:"TECU"},{vehicle:{make:"Mack"}}).route,"controller-review");
}
