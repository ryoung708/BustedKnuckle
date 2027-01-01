import assert from "node:assert/strict";
import {parseFaultReportText,findFaultDuplicates,findLegacyReportRepairs,resolveTesseractCreateWorker,extractFaultReport} from "../js/fault-report-importer.js";
const sample=parseFaultReportText("Active Faults\nSPN 1049 FMI 3 - Brake system controller ABS\n11/1049/3 ABS controller fault\nP2002 - Diesel particulate filter efficiency below threshold\nP2002 - duplicate line");
assert.equal(sample.length,3);
assert.equal(sample.find(x=>x.codeType==="j1939").code,"SPN 1049 FMI 3");
assert.ok(sample.some(x=>x.code==="11/1049/3"));
assert.ok(sample.some(x=>x.code==="P2002"));
const duplicates=findFaultDuplicates([{code:"P2002",controller:"ECM"},{code:"SPN 1049 FMI 3",controller:"ABS"}],[{code:"P2002",controller:"ECM"}]);
assert.deepEqual([...duplicates],[0]);
const differentController=findFaultDuplicates([{code:"P2002",controller:"ACM"}],[{code:"P2002",controller:"ECM"}]);
assert.equal(differentController.size,0);
const unknownController=findFaultDuplicates([{code:"P2002",controller:""}],[{code:"P2002",controller:"ECM"}]);
assert.deepEqual([...unknownController],[0]);

const textFile=new File(["SPN 1049 FMI 3"],"fault-report.txt",{type:"text/plain"});
const extractedText=await extractFaultReport(textFile);
assert.equal(extractedText.sourceKind,"text / JSON report");
assert.equal(parseFaultReportText(extractedText.text)[0].code,"SPN 1049 FMI 3");
const jsonFile=new File(['{"fault":"P2002"}'],"fault-report.json",{type:"application/json"});
assert.equal((await extractFaultReport(jsonFile)).sourceKind,"text / JSON report");

const namedWorker=()=>{};
assert.equal(resolveTesseractCreateWorker({createWorker:namedWorker}),namedWorker);
assert.equal(resolveTesseractCreateWorker({default:{createWorker:namedWorker}}),namedWorker);
assert.equal(resolveTesseractCreateWorker({Tesseract:{createWorker:namedWorker}}),namedWorker);
assert.equal(resolveTesseractCreateWorker({}),null);
console.log("FAULT REPORT IMPORTER TESTS PASSED");

{const codes=parseFaultReportText("U114600 Lost communication\nB100213 Antenna circuit open\nP113713 Oil thermostat\nMID 140 PSID 200 FMI 9").map(row=>row.code);for(const code of ["U114600","B100213","P113713","PSID 200 FMI 9"])if(!codes.includes(code))throw new Error("Missing report code "+code);}

{const {parseReportRowEvidence}=await import("../js/fault-report-importer.js");const e=parseReportRowEvidence("P113713 | Controller: EMS | Status: inactive | Count: 2 | First: 2026-11-25 12:09:35 | Last: 2026-12-01 06:36:00");assert.equal(e.controller,"EMS");assert.equal(e.status,"inactive");assert.equal(e.occurrenceCount,"2");assert.equal(e.firstOccurrence,"2026-11-25 12:09:35");assert.equal(e.lastOccurrence,"2026-12-01 06:36:00");assert.equal(parseReportRowEvidence("Inactive faults P113713").status,"unknown");}

{const rows=parseFaultReportText("PSID 200 FMI 9 | Controller: MID 140 | Status: inactive\nPSID 200 FMI 9 | Controller: MID 144 | Status: active\nPSID 200 FMI 9 | Controller: MID 140 | Status: inactive");assert.equal(rows.length,2);assert.deepEqual(rows.map(x=>x.controller),["MID 140","MID 144"]);}

// Fuel prerequisite priority belongs only to the exact current correlated row.
{const {rankFaults}=await import("../js/dcc-fault-queue.js");const row=(code,controller,status="active",verified=false)=>({fault:{code,controller,status},verified});const low=row("P008A00","EMS"),rail=row("P008700","EMS"),historical=row("P008A00","ACM","inactive"),verified=row("P008A00","ACM","active",true);const ranked=rankFaults([low,rail,historical,verified],{make:"Mack"});assert.equal(ranked.find(x=>x.fault===low.fault).priority,5);assert.equal(ranked.find(x=>x.fault===historical.fault).priority,120);assert.equal(ranked.find(x=>x.fault===verified.fault).priority,1020);assert.equal(rankFaults([low,row("P008700","ACM")],{make:"Mack"})[0].priority,20);assert.equal(rankFaults([low,rail,row("P008A00","ACM")],{make:"Mack"})[0].priority,20);}

// SCR ranking requires an exact current pair and matching known controller.
{const {rankFaults}=await import("../js/dcc-fault-queue.js");const row=(code,controller,status="active",verified=false)=>({fault:{code,controller,status},verified});const v={make:"Mack"},dose=row("P204713","ACM"),scr=row("P20EE00","ACM"),unrelated=row("P008700","EMS");const priority=(rows,target)=>rankFaults(rows,v).find(x=>x.fault===target.fault).priority;assert.equal(priority([scr,dose,unrelated],dose),10);assert.equal(priority([scr,dose,unrelated],scr),30);assert.equal(priority([scr,dose,unrelated],unrelated),20);for(const other of [row("P20EE00","EMS"),row("P20EE00",""),row("P20EE00","ACM","unknown"),row("P20EE00","ACM","inactive"),row("P20EE00","ACM","active",true)])assert.equal(priority([dose,other],dose),20);assert.equal(priority([dose,scr,row("P204713","EMS")],dose),20);}

// Synthetic flattened PTT table: exact codes from a de-identified shop scenario.
{const report="Vehicle information VIN TEST-PRIVATE-IDENTIFIER User EXAMPLE PERSON Dealer EXAMPLE SHOP\nDTCs - Active Control unit DTC First occurrence Last occurrence Count\nACM P202D00, Aftertreatment reagent pressure leakage, No sub type information 19/02/2023 17:17 02/03/2023 18:06 2\nACM P20E892, Reductant pressure too low, Performance or incorrect operation 22/02/2023 13:44 22/02/2023 13:44 1\nSA 61 SPN 4374 FMI 0, SCR reagent pump motor speed above normal range - - 2\nSA 61 SPN 5392 FMI 31, DEF dosing unit loss of prime - - 1\nDTCs - Inactive Control unit DTC First occurrence Last occurrence Count\nMID 144 PSID 230 FMI 5, Critical MSW error or improper shutdown 27/02/2023 01:09 27/02/2023 01:09 1\nACM P24FF00, Reductant temperature too high 21/02/2023 15:51 22/02/2023 16:08 3\nSA 11 SPN 791 FMI 9, Wheel sensor axle 2 left - - 1\nSA 11 SPN 792 FMI 9, Wheel sensor axle 2 right - - 1\nSA 11 SPN 790 FMI 9, Wheel sensor axle 1 right - - 1\nUser EXAMPLE PERSON Dealer EXAMPLE SHOP\nDTCs - Inactive healed Control unit DTC First occurrence Last occurrence Count\nEMS U041500, Invalid ABS data 19/02/2023 16:38 19/02/2023 17:10 1\nACM P20BA00, Reductant heater A control performance 21/02/2023 16:55 22/02/2023 12:55 1\nUser EXAMPLE PERSON Dealer EXAMPLE SHOP";const rows=parseFaultReportText(report.replace(/\s+/g," "));assert.equal(rows.length,11);assert.equal(rows.filter(r=>r.status==="active").length,4);assert.equal(rows.filter(r=>r.status==="inactive").length,7);assert.equal(rows.filter(r=>r.reportedSection==="inactive healed").length,2);const leak=rows.find(r=>r.code==="P202D00");assert.equal(leak.controller,"ACM");assert.equal(leak.occurrenceCount,"2");assert.equal(leak.firstOccurrence,"2023-02-19 17:17");assert.match(leak.description,/pressure leakage/i);assert.equal(rows.find(r=>r.code==="SPN 5392 FMI 31").controller,"SA 61");assert.ok(rows.every(r=>r.description.length<160&&!/EXAMPLE|VIN|DTCs|2023/.test(r.description)));assert.ok(!JSON.stringify(rows).includes("EXAMPLE"));assert.deepEqual(parseFaultReportText(report),rows);const {rankFaults}=await import("../js/dcc-fault-queue.js");const ranked=rankFaults(rows.map(row=>({fault:{...row,status:"unknown",reportEvidence:{...row,reportBatchId:"synthetic-batch"}}})),{make:"Mack"});assert.deepEqual(ranked.slice(0,4).map(r=>r.fault.code),["P202D00","SPN 5392 FMI 31","P20E892","SPN 4374 FMI 0"]);assert.ok(ranked.every(r=>r.fault.status==="unknown"));const {correlateFaults}=await import("../js/dcc-fault-queue.js");const group=correlateFaults(ranked,{make:"Mack"}).find(r=>r.kind==="def-delivery-review");assert.equal(group.faults.length,4);assert.equal(group.status,"confirm-status");assert.ok(!correlateFaults(ranked.map((r,i)=>({...r,fault:{...r.fault,reportEvidence:{...r.fault.reportEvidence,reportBatchId:String(i)}}})),{make:"Mack"}).some(r=>r.kind==="def-delivery-review"));const {resolveExistingFaultGuidance}=await import("../js/fault-procedure-selection.js");for(const {fault} of ranked.slice(0,4)){const result=resolveExistingFaultGuidance(fault,{vehicle:{make:"Mack"}});assert.equal(result.plan?.steps[0].id,fault.code==="P202D00"?"def_pressure_fluid":"def_pressure_confirm",fault.code);assert.notEqual(result.plan?.routingVersion,2);} }

// Old flattened imports lacked IDs, controllers and report evidence. A unique,
// untouched row can be repaired, but no active investigation is rewritten.
{
 const prior={code:"P202D00",source:"Imported fault report",status:"unknown",description:"Vehicle information VIN EXAMPLE DTCs - Active"};
 const candidate={code:"P202D-00",controller:"ACM",reportEvidence:{status:"active"}};
 assert.equal(findLegacyReportRepairs([candidate],[prior]).get(0),prior);
 assert.equal(findLegacyReportRepairs([candidate],[{...prior,id:"investigated"}]).size,0);
 assert.equal(findLegacyReportRepairs([candidate],[{...prior,status:"active"}]).size,0);
 assert.equal(findLegacyReportRepairs([candidate],[{...prior,controller:"ACM"}]).size,0);
 assert.equal(findLegacyReportRepairs([candidate],[{...prior,description:"Valid description"}]).size,0);
 assert.equal(findLegacyReportRepairs([candidate],[prior,{...prior}]).size,0);
 assert.equal(findLegacyReportRepairs([candidate,{...candidate,controller:"EMS"}],[prior]).size,0);
 assert.equal(findLegacyReportRepairs([{...candidate,reportEvidence:{status:"unknown"}}],[prior]).size,0);
}
