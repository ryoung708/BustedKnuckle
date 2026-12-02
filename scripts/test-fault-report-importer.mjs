import assert from "node:assert/strict";
import {parseFaultReportText,findFaultDuplicates,resolveTesseractCreateWorker,extractFaultReport} from "../js/fault-report-importer.js";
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
