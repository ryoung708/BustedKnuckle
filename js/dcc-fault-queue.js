import {ahiControllerScope,ahiMake,dpfControllerScope,FUEL_DYE_PREREQUISITE_BASES,getDefPressureGuidance} from "./fault-guidance-routing.js";
import {matchCatalogBulletins} from "./shared-bulletin-research.js";
import {interpretFaultCode} from "./fault-interpreter.js";
import {mackProcedureController} from "./oem-fault-guidance.js";
import {lowSideMeasurementConflict,mackMeasurementFields} from "./mack-measurement-profiles.js";
import {archiveFaultPlanEntries,isDirectFaultEntry,faultFlowKey as flowKey} from "./fault-evidence-scope.js";
export const faultKey=value=>String(value||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
// Accept compact codes or scan-style code lists; report unmatched text, never
// infer an omitted FMI or suffix. Repeated exact codes are collapsed at intake only.
export function parseFaultIntake(text){
 const input=String(text||"").trim(),codes=[],unrecognized=[],seen=new Set();
 const pattern=/\b(?:[PBCU][0-9A-F]{4}(?:[-_ ]?[0-9A-F]{2})?|(?:SPN|PSID|PPID|SID|PID)\s*\d+(?:\s*[/_-]?\s*FMI\s*\d{1,2})?)(?=$|[\s,;|])/gi;
 let end=0;
 function gap(value){const clean=value.replace(/^[\s,;|]+|[\s,;|]+$/g,"");if(clean)unrecognized.push(clean);}
 for(const m of input.matchAll(pattern)){gap(input.slice(end,m.index));end=m.index+m[0].length;const code=m[0].toUpperCase().replace(/\s+/g," "),key=faultKey(code);if(!seen.has(key)){seen.add(key);codes.push(code);}}
 gap(input.slice(end));return {codes,unrecognized};
}
const supply=new Set(["P056200","SPN639FMI2","U010000","U103A00","U012900","U024387","U010087","PSID201FMI9","PSID204FMI9"]);
const defDeliveryOrder={
 P202D00:[6,"ACM","Review DEF pressure leakage and supply integrity before judging delivery performance."],
 SPN5392FMI31:[7,"SA 61","Review loss of prime and supply availability; confirm whether it shares the DEF delivery system."],
 P20E892:[8,"ACM","Compare requested and actual DEF pressure under the applicable test."],
 SPN4374FMI0:[9,"SA 61","Compare pump speed, command and pressure; abnormal speed alone does not establish pump failure."]
};
export function rankFaults(items,vehicle={}){
 const mack=mackVehicle(vehicle);
 const pairs=correlateFaults(items,vehicle);
 const radarBackbone=new Set(pairs.filter(p=>p.title==="Review backbone communication and ACC message loss").map(p=>p.faults[0]));
 const pressureReview=new Set(pairs.filter(p=>p.kind==="low-side-pressure-review").flatMap(p=>p.faults.filter(f=>["P008B00","SPN94FMI16"].includes(faultKey(f.code)))));
 const availabilityByFault=new Map(pairs.filter(p=>p.availabilityTarget).flatMap(p=>p.faults.map(f=>[f,p.availabilityTarget])));
 const scrPairs=pairs.filter(pair=>pair.kind==="prerequisite"&&pair.codes[1]==="P20EE00"&&controllerKey(pair.faults[0])&&controllerKey(pair.faults[0])===controllerKey(pair.faults[1])&&pair.status==="current");
 const scrUpstream=new Set(scrPairs.map(pair=>pair.faults[0])),scrTargets=new Set(scrPairs.map(pair=>pair.faults[1]));
 const inducementPairs=pairs.filter(pair=>pair.kind==="inducement-review"&&pair.status==="current"&&controllerKey(pair.faults[0])==="EMS"&&controllerKey(pair.faults[1])==="EMS");
 const inducementTargets=new Set(inducementPairs.map(pair=>pair.faults[1]));
 const absSourcePairs=pairs.filter(pair=>pair.kind==="abs-source-review"&&pair.status==="current"&&pair.codes.includes("U041500"));
 const absSourceFaults=new Set(absSourcePairs.flatMap(pair=>pair.faults.filter(f=>faultKey(f.code)!=="U041500")));
 const absReceiverFaults=new Set(absSourcePairs.flatMap(pair=>pair.faults.filter(f=>faultKey(f.code)==="U041500")));
 const ahiPairs=pairs.filter(pair=>pair.ahiPrerequisite&&pair.status==="current");
 const ahiUpstream=new Set(ahiPairs.map(pair=>pair.faults[0])),ahiTargets=new Set(ahiPairs.map(pair=>pair.faults[1]));
 const dpfPairs=pairs.filter(pair=>pair.dpfPrerequisite&&pair.status==="current");
 const dpfUpstream=new Set(dpfPairs.map(pair=>pair.faults[0])),dpfTargets=new Set(dpfPairs.map(pair=>pair.faults[1]));
 const boostPairs=pairs.filter(pair=>pair.boostReview&&pair.kind==="prerequisite"&&pair.status==="current");
 const boostUpstream=new Set(boostPairs.map(pair=>pair.faults[0])),boostTargets=new Set(boostPairs.map(pair=>pair.faults[1]));
 const railPairs=pairs.filter(pair=>(pair.railPrerequisite||pair.fuelMeteringReview)&&pair.status==="current"&&pair.faults[0].status==="active");
 const railUpstream=new Set(railPairs.map(p=>p.faults[0])),railTargets=new Set(railPairs.map(p=>p.faults[1]));
 const fuelPrerequisites=new Set(pairs.filter(pair=>pair.kind==="prerequisite"&&pair.codes[0]==="P008A00"&&pair.status==="current"&&controllerKey(pair.faults[0])&&controllerKey(pair.faults[0])===controllerKey(pair.faults[1])).map(pair=>pair.faults[0]));
 return items.map((item,index)=>{
  const f=item.fault,key=faultKey(f.code),status=f.status||"unknown";
  const definition=interpretFaultCode([vehicle.make,f.code].filter(Boolean).join(" "));
  let priority=20,reason="No established dependency; review alongside the complaint.";
  if(radarBackbone.has(f)){priority=0;reason="Current backbone bus-off and ACC data loss: review network integrity and actual controller supply first; no shared cause established.";}
  else if(availabilityByFault.has(f)){priority=0;reason="Multiple known reporters flag "+availabilityByFault.get(f)+" communication. Confirm live availability; review documented module supply, return and wake-up if offline before network isolation. Shared cause not established.";}
  else if(pressureReview.has(f)){priority=10;reason="Review actual low-side fuel pressure against pressure feedback; related sensor-open history may be relevant but is not current proof or a repair verdict."; }
  else if(mack&&supply.has(key)){priority=0;reason="Check possible shared supply or communication fault before relying on affected data.";}
  // Volvo RD21-038 is an exact, scope-limited reading aid. This queue
  // preference is advisory; it does not establish an OEM test order, hold,
  // common cause or transferable repair evidence.
  else if(status==="active"&&ahiMake(vehicle.make)==="volvo"&&/^P20E8[-_ ]?92$/i.test(String(f.code||"").trim())&&controllerKey(f)==="ACM"&&matchCatalogBulletins(vehicle,f.code).some(ref=>ref.number==="RD21-038")&&getDefPressureGuidance(f,vehicle.make)?.routingVersion===4){priority=8;reason="Review applicable Volvo RD21-038 preliminary DEF supply checks and pressure evidence. Advisory order only; confirm current VIN/build and keep independent faults open.";}
  else if(mack&&defDeliveryOrder[key]&&(!controllerKey(f)||controllerKey(f)===defDeliveryOrder[key][1])){priority=defDeliveryOrder[key][0];reason=defDeliveryOrder[key][2]+" Investigate each code independently; shared cause not confirmed.";}
  else if(absSourceFaults.has(f)){priority=12;reason="Review local ABS wheel-channel data before interpreting the EMS invalid-data fault. Confirm the installed controller, exact FMI and safe test conditions; no common cause is established.";}
  else if(absReceiverFaults.has(f)){priority=25;reason="Check whether the ABS source is online and its local data are valid before interpreting received EMS data. Diagnose the receiver independently; no physical bus failure is inferred.";}
  else if(railUpstream.has(f)){priority=4;reason="Review current applicable fuel delivery/control or feedback prerequisites before relying on downstream tests; no shared repair established.";}
  else if(fuelPrerequisites.has(f)){priority=5;reason="Review low-side fuel supply before related pressure assessment; verify each fault independently.";}
  else if(railTargets.has(f)){priority=28;reason="Confirm applicable upstream delivery or electrical prerequisites before interpreting downstream test results; continue independent safe checks.";}
  else if(ahiUpstream.has(f)){priority=9;reason="Review current applicable AHI circuit evidence before relying on functional response; keep independent faults open.";}
  else if(ahiTargets.has(f)){priority=30;reason="Review related electrical control or feedback before assessing functional response; verify this fault separately.";}
  else if(dpfUpstream.has(f)){priority=9;reason="Review the exact DPF pressure-feedback and sensing-path evidence before interpreting the related soot restriction. Verify both faults independently.";}
  else if(dpfTargets.has(f)){priority=30;reason="Review applicable pressure-feedback evidence before assessing actual soot restriction. This is advisory; an independent restriction remains possible.";}
  else if(boostUpstream.has(f)){priority=boostTargets.has(f)?18:11;reason="Review the current actuator availability, pressure-feedback or control-response boundary before relying on related boost results. This is advisory, not a hold or common-cause verdict.";}
  else if(boostTargets.has(f)){priority=30;reason="Confirm applicable upstream pressure feedback or turbo control first; preserve independent air-path and original-monitor checks.";}
  else if(scrUpstream.has(f)){priority=10;reason="Potential upstream or DEF/NOx prerequisite to SCR assessment; confirm relationship on this truck.";}
  else if(scrTargets.has(f)){priority=30;reason="Evaluate applicable upstream, DEF delivery and NOx concerns before judging SCR efficiency.";}
  if(inducementTargets.has(f)){priority=Math.max(priority,35);reason="Review the related SCR efficiency investigation before assessing inducement; verify both independently.";}
  if(status==="inactive"){priority+=100;reason="Historical code; review event evidence and current OEM status guidance. "+reason;}
  else if(status==="unknown"){const reported=f.reportEvidence?.status;priority+=reported==="active"?25:reported==="inactive"?100:40;reason=reported==="active"?"Report-active; confirm present scan before testing. "+reason:reported==="inactive"?"Report historical/healed; confirm present scan and safety concerns. "+reason:"Status unknown — confirm scan before testing. "+reason;}
  else if(status==="intermittent"){priority+=15;reason="Intermittent — capture event conditions. "+reason;}
  if(item.verified){priority+=1000;reason="Prior investigation verified; recheck if the fault returns.";}
  return {...item,definition,priority,reason,index};
 }).sort((a,b)=>a.priority-b.priority||a.index-b.index);
}
export function collectCaseFaults(record){
 return Object.entries(record?.entries||{}).filter(([k])=>isDirectFaultEntry(k)).flatMap(([stepId,e])=>(e?.faultCodes||[]).map((fault,index)=>({fault,stepId,index,verified:record.guidedFaultOutcomes?.[flowKey(fault)]?.verification==="verified"})));
}

 // Explicit pairwise hypotheses, never inferred from a prefix or transitive link.
const correlationRules=[
 {codes:["P20EE00","P103C00"],kind:"inducement-review",title:"Review SCR efficiency before inducement",reason:"Technician report identifies SCR efficiency and inducement faults together. Confirm installed system and applicable OEM direction; do not assume causality or clear inducement without verification."},
 {codes:["U010087","U010000"],kind:"network-review",title:"Possible common missing engine controller",reason:"Compare current reporting ECU and EMS availability. If EMS and ACM are both offline, check documented feeds, grounds and wake-up for both before network isolation. Do not assume a shared circuit."},
 {codes:["U010087","U103A00"],kind:"network-review",title:"EMS loss on reported communication paths",reason:"Compare actual EMS availability and powertrain CAN evidence; a missing message does not prove a physical bus fault."},
 {codes:["U012900","U024387"],kind:"network-review",title:"Possible brake controller communication loss",reason:"Check ABS controller availability independently. A separate brake-network fault may remain after engine communication is restored."},
 ...["P00C600","P025700","P2A1700","P2A1F00"].map(target=>({codes:["P008A00",target],kind:"prerequisite",fuelMeteringReview:true,emsOnly:true,strictEmsScope:true,title:"Review actual low-side supply before pressure performance",reason:"Confirm actual low-side delivery and current architecture before interpreting high-side performance. Do not delay safe leak investigation or infer shared failure; verify independent faults."})),
 ...[["P025614","P025700"],["P025900","P025700"],["P2A1614","P2A1700"],["P2A1900","P2A1700"],["P2A1E14","P2A1F00"],["P2A2100","P2A1F00"]].map(codes=>({codes,kind:"prerequisite",fuelMeteringReview:true,emsOnly:true,strictEmsScope:true,title:"Review same-channel electrical fault before metering performance",reason:"Confirm actual installed control channel and current circuit evidence before relying on pumping contribution. Inspect mechanical cam or injector boundary independently; no shared repair established."})),
 ...FUEL_DYE_PREREQUISITE_BASES.flatMap(source=>["P008700","P016F00","P228F00","P009400","P00C600"].map(target=>({codes:[source,target],kind:"prerequisite",railPrerequisite:true,emsOnly:true,strictEmsScope:true,title:"Review electrical prerequisite before common-rail leak test",reason:"K12213022 lists this base DTC as preventing the historical PTT dye test when active on applicable common-rail builds. Confirm exact suffix and current authorized procedure. A test exception is not a leak result; no shared cause or verification."}))),
 {codes:["P008A00","P008700"],kind:"prerequisite",commonRailPressureReview:true,title:"Low-side fuel supply before rail pressure assessment",reason:"Measure applicable low-side supply pressure before condemning high-pressure components. Confirm both faults independently."},
 {codes:["P008A00","P016F00"],kind:"prerequisite",commonRailPressureReview:true,title:"Fuel supply before pressure regulation assessment",reason:"Review low-side supply evidence and applicable pressure regulation procedure. Do not assume a shared failure."},
 {codes:["P008A00","P20DC00"],kind:"prerequisite",emsOnly:true,title:"Review low-side fuel supply before AHI fuel control",reason:"Confirm installed AHI fuel supply architecture and the actual pressure test point before interpreting the fuel-control complaint. Reuse only still-applicable equivalent evidence; low-side and AHI test points are not automatically interchangeable. Verify both faults independently."},
 ...["P004607","P226C00"].flatMap(control=>["P029900","P023400"].map(boost=>({codes:[control,boost],kind:"prerequisite",emsOnly:true,strictEmsScope:true,boostReview:true,title:"Establish turbo control response before judging boost",reason:"Use the applicable actual position/status trace and assess supply, communications, software and mechanical boundary. Independently evaluate actual pressure, air path and original monitor; no common cause or shared pass is established."}))),
 ...["U010C00","P006964","P010800"].flatMap(feedback=>["P004607","P226C00","P029900","P023400"].map(target=>({codes:[feedback,target],kind:"prerequisite",emsOnly:true,strictEmsScope:true,boostReview:true,mackBoostScope:true,title:feedback==="U010C00"?"Establish actuator availability before interpreting control":"Establish pressure feedback before judging boost",reason:feedback==="U010C00"?"Confirm actual actuator subnet, loaded supply and valid communication before relying on position or command. Preserve independent boost and mechanical fault tests.":"Confirm actual reference, circuit and pressure credibility before interpreting related control and boost results. Each monitor requires independent verification."}))),
 ...["P064200","P064300","P065200"].flatMap(source=>["P010800","P006964","P029900","P023400","P226C00"].map(target=>({codes:[source,target],kind:"prerequisite",emsOnly:true,strictEmsScope:true,boostReview:true,mackBoostScope:true,title:"Establish actual reference group before trusting pressure feedback",reason:"Confirm current diagram and actual affected group before sharing sensor checks. No assumed group membership or common failure; preserve each independent pressure, actuator and monitor test."}))),
 ...["P222613","P222900"].flatMap(source=>["P006964","P029900","P023400","P226C00"].map(target=>({codes:[source,target],kind:"prerequisite",emsOnly:true,strictEmsScope:true,boostReview:true,mackBoostScope:true,title:"Establish actual barometric reference before judging boost",reason:"Confirm internal versus external architecture and independent absolute ambient pressure. Preserve separate MAP and turbo tests; no shared repair or automatic ECU replacement."}))),
 ...["P029900","P023400"].flatMap(boost=>["P040100","P040200"].map(egr=>({codes:[boost,egr],kind:"shared-inspection",emsOnly:true,strictEmsScope:true,boostReview:true,title:"Review shared air-path and turbo response",reason:"The EGR function test uses applicable turbo and flow response. Review installed architecture, compatible event conditions and actual air-path evidence once when applicable. Preserve each exact pressure/flow comparison, defect and original monitor; no common cause or shared pass is established."}))),
 {codes:["P20DC00","P24F700"],kind:"shared-inspection",emsOnly:true,commonAhi:true,strictEmsScope:true,title:"Review AHI fuel and purge-air supply together",reason:"The historical AHI guide identifies separate fuel and purge-air boundaries at the module. Review shared contamination history and installed configuration once where applicable. Preserve separate pressure, command/response and monitor results; no common cause, module failure or shared pass is established."},
 {codes:["P24F600","P24F700"],kind:"shared-inspection",emsOnly:true,commonAhi:true,strictEmsScope:true,title:"Review common purge-air supply once",reason:"Confirm the installed air supply, nozzle type and contamination history once. Opposite expected valve states need separate command/response and monitor evidence; do not assume a common failure."},
 {codes:["P20CF7A","P20D000"],kind:"shared-inspection",emsOnly:true,commonAhi:true,strictEmsScope:true,title:"Review fuel supply and injector control together",reason:"Compare current fuel supply, contamination and installed AHI architecture. Stuck open requires actual shutoff evidence; stuck closed requires actual delivery evidence. Stop testing if uncontrolled fuel delivery is suspected. Neither test automatically verifies the other fault."},
 {codes:["P008A00","P20D000"],kind:"prerequisite",emsOnly:true,strictEmsScope:true,title:"Review low-side delivery before injector response",reason:"Confirm each actual approved pressure test point and applicable conditions. Low-side and AHI pressures are not interchangeable; verify the injector delivery fault independently."},
 {codes:["P008A00","P20CF7A"],kind:"shared-inspection",emsOnly:true,strictEmsScope:true,title:"Review fuel supply before judging injector shutoff",reason:"Compare applicable fuel supply and contamination evidence; never continue functional testing if unintended delivery is unsafe. Do not infer an injector defect or automatically verify either fault."},
 ...["P20DD00","P20DD13","P20E013"].map(code=>({codes:[code,"P20DE00"],kind:"prerequisite",emsOnly:true,strictEmsScope:true,ahiPrerequisite:true,title:"Prove AHI pressure feedback before pressure comparison",reason:"Establish current exact circuit definition and prove the documented sensor circuit before interpreting actual pressure and scan feedback. Keep independent delivery and monitor checks open."})),
 {codes:["P20D713","P20DC00"],kind:"prerequisite",emsOnly:true,strictEmsScope:true,ahiPrerequisite:true,title:"Review fuel-control circuit before functional response",reason:"Check the applicable open-circuit candidate before relying on commanded valve response. Preserve independent supply and monitor checks."},
 {codes:["P20E000","P20DE00"],kind:"prerequisite",emsOnly:true,strictEmsScope:true,ahiPrerequisite:true,title:"Prove AHI pressure feedback before pressure comparison",reason:"Check the current exact pressure-sensor circuit fault and reference test before interpreting pressure feedback. Independently evaluate actual supply or delivery and each original monitor."},
 {codes:["P20DA00","P20D900"],kind:"shared-inspection",emsOnly:true,strictEmsScope:true,commonAhi:true,title:"Review AHI fuel-control circuit together",reason:"Review documented common connector/harness and operating state once if applicable. High and low circuit failures need separate measured verdicts; no shared pass or assumed module defect."},
 {codes:["P20DA00","P20DC00"],kind:"prerequisite",emsOnly:true,strictEmsScope:true,ahiPrerequisite:true,title:"Review fuel-control circuit before functional response",reason:"Confirm actual architecture and high-circuit evidence before relying on commanded valve response. Preserve independent supply and monitor checks."},
 {codes:["P20D900","P20DC00"],kind:"prerequisite",emsOnly:true,strictEmsScope:true,ahiPrerequisite:true,title:"Review fuel-control circuit before functional response",reason:"Confirm actual architecture and low-circuit evidence before relying on commanded valve response. Preserve independent supply and monitor checks."},
 {codes:["P269A00","P269900"],kind:"shared-inspection",emsOnly:true,strictEmsScope:true,commonAhi:true,title:"Review AHI injector circuit together",reason:"Use the make-specific AHI guide and documented common module connector/harness. High and low circuit observations require independent measurements and monitors; no shared pass or assumed module defect."},
 {codes:["P24FB00","P24FA00"],kind:"shared-inspection",emsOnly:true,strictEmsScope:true,commonAhi:true,title:"Review AHI purge control circuit together",reason:"Review the documented common module connection, circuit configuration and event conditions. High and low circuit faults require separate evidence. Do not infer a pneumatic or stuck-valve failure."},
 ...["P269A00","P269900","P269713"].flatMap(code=>["P20CF7A","P20D000"].map(target=>({codes:[code,target],kind:"prerequisite",emsOnly:true,strictEmsScope:true,ahiPrerequisite:true,title:"Review injector circuit before functional response",reason:"Prove the applicable injector circuit and commanded state before judging shutoff or delivery response. A physical delivery issue may remain; verify both original monitors."}))),
 ...["P24FB00","P24FA00","P24F813"].flatMap(code=>["P24F600","P24F700"].map(target=>({codes:[code,target],kind:"prerequisite",emsOnly:true,strictEmsScope:true,ahiPrerequisite:true,title:"Review purge circuit before functional response",reason:"Prove applicable purge valve electrical control before judging actual purge response. Air supply and mechanical boundaries remain independent; verify both monitors."}))),
 {codes:["P008A00","P228F00"],kind:"prerequisite",commonRailPressureReview:true,title:"Fuel supply before regulator learning assessment",reason:"Check applicable low-side delivery and documented operating conditions before interpreting regulator learning or rail feedback. Confirm installed injection architecture; a learning-limit code alone does not identify a failed regulator."},
 {codes:["P056200","U02A200"],kind:"network-review",title:"Review ACM supply before reductant quality communication",reason:"Mack GDC21-001 identifies a historical US13–US20 ACM supply/ground and smart-sensor fault pattern. Confirm both reporting controllers, actual configuration and event conditions. Prove the ACM loaded feeds and returns before isolating an individual sensor; do not transfer a pass or assume a failed part."},
 {codes:["U114600","U010000"],kind:"network-review",title:"Engine controller availability review",reason:"Compare reporting controllers and event conditions. Check documented engine controller supply and return, then applicable network availability. Do not assume both codes use the same physical bus."},
 {codes:["SPN639FMI2","U000188"],kind:"network-review",title:"Review network disturbances",reason:"Identify each actual network and reporting controller before testing. Compare event conditions; backbone and brake data link may be independent."},
 {codes:["SPN791FMI9","SPN792FMI9"],kind:"network-review",title:"Compare axle wheel-speed data availability",reason:"Compare left and right wheel-speed data and reporting controller status. Verify actual sensor and controller architecture before checking shared supply or wiring."},

 {codes:["P010800","P011700"],kind:"shared-circuit-review",title:"Compare pressure and temperature circuit boundaries",reason:"Both exact Mack workflows involve engine sensor circuit evidence. Confirm actual sensor technologies and whether the applicable wiring diagram shows a shared reference, return or connector. A passive temperature sensor is not automatically on the MAP reference supply. Check each signal independently; do not transfer a pass or assume one sensor caused both codes."},
 {codes:["P220013","P220513"],kind:"shared-inspection",title:"Possible shared inlet NOx inspection",reason:"Both exact Mack workflows identify inlet NOx sensor 1. Confirm sensor identity and procedure; verify each fault separately."},
 {codes:["P22FE00","P229E13"],kind:"shared-circuit-review",title:"Compare outlet NOx sensing and circuit evidence",reason:"These exact Mack procedures identify NOx2. Confirm the installed sensor and current OEM repair direction. Review applicable external circuit and sensor status evidence without treating sensing-element and circuit-open faults as equivalent. Verify each independently."},
 {codes:["P229E13","P22A313"],kind:"shared-circuit-review",title:"Compare outlet NOx circuit and heater-control evidence",reason:"Both report outlet NOx electrical or internal-sensor concerns. Confirm sensor identity, fault status and applicable OEM diagnostic category. Only test documented external circuits; do not probe internal heater or sensing elements, copy a pass or assume one failed part."},
 {codes:["P22FE00","P22A313"],kind:"shared-circuit-review",title:"Compare outlet NOx sensing and heater-control evidence",reason:"Review whether the same installed NOx2 assembly and event conditions apply. Keep the sensing and heater monitor outcomes separate; no automatic sensor replacement or shared pass."},
 {codes:["P204713","P20EE00"],kind:"prerequisite",title:"DEF dosing circuit before SCR assessment",reason:"Confirm applicability and DEF delivery before judging SCR. An independent SCR failure remains possible."},
 {codes:["P220013","P20EE00"],kind:"prerequisite",title:"Inlet NOx evidence before SCR assessment",reason:"Confirm sensor readiness and applicable NOx evidence. An independent SCR failure remains possible."},
 {codes:["P220513","P20EE00"],kind:"prerequisite",title:"Inlet NOx evidence before SCR assessment",reason:"Confirm sensor readiness and applicable NOx evidence. An independent SCR failure remains possible."},
 // These exact outlet NOx procedures are EMS candidates. Keep the sensor
 // and catalyst diagnoses independent; ranking is not a mandatory gate.
 ...["P22FE00","P229E13","P220F93","P225E00","P22A600","P22A313"].map(code=>({codes:[code,"P20EE00"],kind:"prerequisite",emsOnly:true,title:"Outlet NOx evidence before SCR assessment",reason:"Confirm installed NOx2 identity, readiness and the applicable internal-failure or potential-failure evaluation before interpreting SCR conversion. A sensor fault does not establish a failed catalyst; an independent catalyst defect remains possible."})),
 {codes:["P20E800","P20EE00"],kind:"prerequisite",title:"DEF pressure evidence before SCR assessment",reason:"Check the applicable DEF delivery pressure fault and commanded versus actual evidence before interpreting SCR efficiency. Confirm system configuration and fault relevance; independent catalyst or sensor faults remain possible."},
 {codes:["P245364","P246300"],kind:"prerequisite",dpfPrerequisite:true,title:"Validate DPF pressure feedback before judging soot restriction",reason:"K18013154 identifies both exact faults on listed one-box configurations. Confirm actual sensing layout, fitting integrity and pressure response; neither fault proves the other. Verify both monitors independently."},
 {codes:["P245213","P20EE00"],kind:"prerequisite",title:"DPF pressure feedback before SCR assessment",reason:"Establish the differential-pressure circuit evidence and applicable aftertreatment operating conditions before assessing conversion. A pressure-sensor circuit fault does not prove DPF restriction or SCR failure."},
 {codes:["P242A15","P20EE00"],kind:"prerequisite",title:"Exhaust temperature feedback before SCR assessment",reason:"Validate the applicable exhaust temperature circuit and monitor conditions before judging SCR conversion. Confirm installed sensor identity and independent fault outcomes."}
];
const currentStatus=f=>["active","confirmed"].includes(f?.status);
const controllerKey=f=>String(f?.controller||"").trim().toUpperCase();
const mackVehicle=v=>String(v?.make||"").trim().toLowerCase()==="mack";
// Exact reporting identities from the anonymized Anthem field scan. A current
// pair across different ECUs is a network-review lead, not a physical bus map.
export function radarNetworkPattern(items=[],vehicle={}){
 if(!mackVehicle(vehicle))return null;
 const rows=items.filter(x=>x?.fault&&!x.verified&&currentStatus(x.fault));
 const normalizeController=f=>{const k=controllerKey(f).replace(/\s+/g," ");return ["ECM","EMS","ENGINE CONTROL MODULE"].includes(k)?"EMS":k==="INSTRUMENT CLUSTER"?"IC":k==="VEHICLE ECU"?"VECU":k;};
 const select=(code,controller)=>{
  const candidates=rows.filter(x=>faultKey(x.fault.code)===code);
  return candidates.length===1&&normalizeController(candidates[0].fault)===controller?candidates[0].fault:null;
 };
 const backbone=select("U001088","EMS");
 const acc=select("U103F87","VECU")||select("U104E87","IC");
 if(!backbone||!acc)return null;
 return {codes:[faultKey(backbone.code),faultKey(acc.code)],kind:"network-review",title:"Review backbone communication and ACC message loss",reason:"Current backbone bus-off and ACC message loss are reported by different controllers. Confirm actual topology, power/grounds and module availability; ask whether the symptom changes with forward radar connection. Inspect the documented radar branch only if supported. This is not proof of a failed radar or shared physical bus.",faults:[backbone,acc],status:"current"};
}
// Restricted to exact code/reporting identities in the existing Mack field
// catalog (U010087, U010000, U114600 and U018287). Those observations are
// case-derived, not universal OEM definitions. No inferred U-code family,
// module addresses, shared physical bus, procedure applicability or root cause.
const availabilityObservations={
 U010087:{target:"EMS",reporters:["VECU"]},
 U010000:{target:"EMS",reporters:["ACM"]},
 U114600:{target:"EMS",reporters:["ACM"]},
 U018287:{target:"LCM",reporters:["VECU","IC"]}
};
const availabilityReporter=f=>{
 const k=controllerKey(f).replace(/\s+/g," ");
 return ({"VEHICLE ECU":"VECU","INSTRUMENT CLUSTER":"IC","AFTERTREATMENT CONTROL MODULE":"ACM"})[k]||k;
};
// Separate current status from saved report evidence; the two high-pressure
// descriptions may be related. SA 0 is kept distinct from EMS, not assumed
// to be the same module. Historical sensor-open evidence never creates a hold.
function lowSideHighPressureGroup(items,vehicle){
 if(!mackVehicle(vehicle))return null;
 const available=items.filter(row=>row?.fault&&!row.verified).map(row=>row.fault);
 const select=(code,controller)=>{
  const matches=available.filter(f=>faultKey(f.code)===code);
  return matches.length===1&&controllerKey(matches[0])===controller?matches[0]:null;
 };
 const a=select("P008B00","EMS"),b=select("SPN94FMI16","SA 0");
 if(!a||!b)return null;
 const batch=f=>f.reportEvidence?.reportBatchId||"";
 const reportedActive=f=>f.status==="unknown"&&f.reportEvidence?.status==="active"&&batch(f);
 const live=currentStatus(a)&&currentStatus(b);
 if((batch(a)||batch(b))&&batch(a)!==batch(b))return null;
 if(!live&&!(reportedActive(a)&&reportedActive(b)&&batch(a)===batch(b)))return null;
 const sensor=select("P253913","EMS");
 const sameReport=sensor&&batch(a)&&batch(sensor)===batch(a);
 const historical=sensor&&(sensor.status==="inactive"||sensor.status==="unknown"&&sensor.reportEvidence?.status==="inactive");
 const sensorRelated=sensor&&(currentStatus(sensor)&&live&&(!batch(sensor)&&!batch(a)||sameReport)||sameReport&&(historical||reportedActive(sensor)));
 const faults=[a,b,...(sensorRelated?[sensor]:[])];
 return {kind:"low-side-pressure-review",title:"Compare actual fuel delivery pressure and sensor feedback",reason:"The two exact reports indicate high low-side fuel delivery pressure; confirm the respective parameters and current OEM test. "+(sensorRelated?historical?"The same saved report includes historical low-pressure sensor open-circuit evidence. Review event conditions without treating it as an active fault. ":"Related low-pressure sensor open-circuit evidence warrants checking feedback integrity independently. ":"")+"Compare approved independent low-side pressure and scan data under equivalent conditions; separate true high supply pressure from unreliable feedback. Do not infer rail pressure, shared circuit, simultaneous events, shared cause, or repair credit.",codes:faults.map(f=>faultKey(f.code)),faults,status:live?"current":"confirm-status"};
}
function controllerAvailabilityGroups(items,vehicle){
 if(!mackVehicle(vehicle))return [];
 const byContext=new Map();
 for(const row of items){
  const f=row?.fault;
  if(!f||row.verified||!currentStatus(f))continue;
  const observation=availabilityObservations[faultKey(f.code)];
  const reporter=availabilityReporter(f);
  if(!observation?.reporters.includes(reporter))continue;
  // Preserve scan boundaries. Manual/current rows without import metadata
  // are a separate advisory context and still require same-live-scan confirmation.
  const batch=String(f.reportEvidence?.reportBatchId||"").trim();
  if(f.reportEvidence&&!batch)continue;
  const key=JSON.stringify([observation.target,batch]);
  if(!byContext.has(key))byContext.set(key,{target:observation.target,batch,reporters:new Set(),faults:[]});
  const group=byContext.get(key);
  group.reporters.add(reporter);
  if(!group.faults.includes(f))group.faults.push(f);
 }
 return [...byContext.values()].filter(g=>g.reporters.size>=2).map(g=>({
  codes:[...new Set(g.faults.map(f=>faultKey(f.code)))],
  kind:"network-review",availabilityTarget:g.target,
  title:"Check "+g.target+" availability — multiple reporting controllers",
  reason:"Recorded active/confirmed communication faults from "+[...g.reporters].join(" and ")+" point toward "+g.target+" availability. Confirm VIN, exact code meaning and reporting identities in the same live scan. If the target is offline, review documented loaded feeds, returns and wake-up before isolating the applicable network. A missing message is not proof of a failed module or common physical bus. Verify all faults independently.",
  faults:g.faults,status:"current"
 }));
}
// Source validity and reception are different checks. A group requires
// exact observed wheel channels and reporter roles; no inferred failure mode,
// wheel location or bus. Report-only context never changes current priorities.
const absSourceCodes=new Set(["SPN790FMI9","SPN791FMI9","SPN792FMI9"]);
function absSourceGroups(items,vehicle){
 if(!mackVehicle(vehicle))return [];
 const candidates=items.filter(row=>row?.fault&&!row.verified&&(
  absSourceCodes.has(faultKey(row.fault.code))||faultKey(row.fault.code)==="U041500"));
 const live=new Map(),reports=new Map();
 const put=(map,key,f)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(f);};
 for(const {fault:f} of candidates){
  const code=faultKey(f.code),required=absSourceCodes.has(code)?"ABS":"EMS",identity=mackProcedureController(f);
  if(identity.controller!==required||identity.status!=="candidate-match")continue;
  // A repeated code (even from a different reporter) needs manual reconciliation.
  if(candidates.filter(row=>faultKey(row.fault.code)===code).length!==1)continue;
  const batch=String(f.reportEvidence?.reportBatchId||"").trim();
  if(currentStatus(f)&&(!f.reportEvidence||batch))put(live,batch?"report:"+batch:"manual",f);
  if(batch&&["active","inactive"].includes(f.reportEvidence.status))put(reports,batch,f);
 }
 const group=(faults,status)=>{
  const wheels=faults.filter(f=>absSourceCodes.has(faultKey(f.code))),receiver=faults.find(f=>faultKey(f.code)==="U041500");
  if(!wheels.length||(!receiver&&wheels.length<2))return null;
  return {kind:"abs-source-review",codes:[...wheels,...(receiver?[receiver]:[])].map(f=>faultKey(f.code)),faults:[...wheels,...(receiver?[receiver]:[])],status,title:receiver?"Review ABS source data before received EMS data":"Compare the reported ABS wheel channels",reason:(status==="current"?"Confirm this is the same live scan. ":"These codes were retained together in a report; historical or unconfirmed status does not establish a current relationship. ")+ "Identify the installed ABS ECU and its exact FMI definitions. If ABS responds, compare its own affected channels under approved equivalent test conditions; if it is offline, use the documented supply, return and network checks. Only investigate message delivery after checking source availability and local data. Do not infer a sensor, physical bus, or common failure from these codes. Verify each fault independently; do not drive with an unsafe braking system."};
 };
 const current=[...live.values()].map(f=>group(f,"current")).filter(Boolean);
 const retained=[...reports.values()].map(f=>group(f,"confirm-status")).filter(g=>g&&!current.some(c=>g.faults.every(f=>c.faults.includes(f))));
 return [...current,...retained];
}
export function correlateFaults(items,vehicle={}){
 const make=ahiMake(vehicle.make),mack=mackVehicle(vehicle);
 if(!mack&&make!=="volvo")return [];
 const rows=items.filter(x=>x?.fault&&!x.verified&&x.fault.status!=="inactive");
 const pairs=correlationRules.flatMap(rule=>{
  if(rule.mackBoostScope&&!mack)return [];
  if(!mack&&!rule.commonAhi&&!rule.ahiPrerequisite&&!rule.dpfPrerequisite&&!rule.boostReview&&!rule.railPrerequisite&&!rule.fuelMeteringReview&&!rule.commonRailPressureReview)return [];
  const ctrl=f=>rule.dpfPrerequisite?dpfControllerScope(f,make).controller:rule.commonAhi||rule.ahiPrerequisite?ahiControllerScope(f,make).controller:controllerKey(f);
  const first=rows.filter(x=>rule.railPrerequisite?/^P[0-9A-F]{4}(?:[0-9A-F]{2})?$/.test(faultKey(x.fault.code))&&faultKey(x.fault.code).slice(0,5)===rule.codes[0]:faultKey(x.fault.code)===rule.codes[0]);
  const second=rows.filter(x=>faultKey(x.fault.code)===rule.codes[1]);
  if(!first.length||!second.length)return [];
  let a,b;
  const repeatedCode=first.length!==1||second.length!==1;
  if(!mack&&rule.commonRailPressureReview&&repeatedCode)return [];
  if(!repeatedCode){
   a=first[0].fault;b=second[0].fault;
  }else{
   // Duplicate code strings from different known controllers need not hide
   // a unique controller-scoped advisory. Do not promote its ranking or reuse evidence.
   // Unknown identities,
   // repeated rows on the same controller, and network pairs remain ambiguous.
   if(!["prerequisite","shared-inspection","shared-circuit-review","inducement-review"].includes(rule.kind))return [];
   if([...first,...second].some(row=>!ctrl(row.fault)))return [];
   const emsOnly=rule.emsOnly||rule.codes[0]==="P008A00"||rule.kind==="shared-circuit-review"||rule.kind==="inducement-review";
   const matches=first.flatMap(left=>second.filter(right=>{
    const ca=ctrl(left.fault),cb=ctrl(right.fault);
    return ca===cb&&(!emsOnly||ca==="EMS");
   }).map(right=>[left.fault,right.fault]));
   if(matches.length!==1)return [];
   [a,b]=matches[0];
   if(!currentStatus(a)||!currentStatus(b))return [];
  }
  if(rule.codes[0]==="SPN791FMI9"&&rule.codes[1]==="SPN792FMI9"){
   if([a,b].some(f=>mackProcedureController(f).status==="conflict"))return [];
   const ba=a.reportEvidence?.reportBatchId||"",bb=b.reportEvidence?.reportBatchId||"";
   if((ba||bb)&&ba!==bb)return [];
  }
  if(["shared-inspection","shared-circuit-review"].includes(rule.kind)&&ctrl(a)&&ctrl(b)&&ctrl(a)!==ctrl(b))return [];
  if(rule.kind==="inducement-review"&&(controllerKey(a)!=="EMS"||controllerKey(b)!=="EMS"))return [];
  // A current pair is an investigation-order hypothesis, not proof of a common cause.
  // Fuel prerequisites are scoped to the reporting EMS. SCR prerequisites
  // require matching known controller identities; cross-controller cases
  // remain advisory until applicability is established.
  if((rule.commonAhi||rule.ahiPrerequisite)&&[a,b].some(f=>ahiControllerScope(f,make).status==="not-assessed"))return [];
  if((rule.railPrerequisite||rule.fuelMeteringReview||!mack&&rule.commonRailPressureReview)&&(!ahiMake(vehicle?.make)||a.status!=="active"||!currentStatus(b)||controllerKey(a)!=="EMS"||controllerKey(b)!=="EMS"))return [];
  if(rule.boostReview||rule.railPrerequisite||rule.fuelMeteringReview||!mack&&rule.commonRailPressureReview){
   const batches=[a,b].map(f=>f.reportEvidence?.reportBatchId||"");
   if(batches.some(Boolean)&&batches[0]!==batches[1])return [];
  }
  if(rule.dpfPrerequisite){
   if([a,b].some(f=>dpfControllerScope(f,make).status==="conflict"))return [];
   const batches=[a,b].map(f=>f.reportEvidence?.reportBatchId||"");
   if(batches.some(Boolean)&&batches[0]!==batches[1])return [];
  }
  const ca=ctrl(a),cb=ctrl(b);
  if(rule.strictEmsScope&&[ca,cb].some(c=>c&&c!=="EMS"))return [];
  const identityConfirmed=rule.emsOnly||(rule.kind==="prerequisite"&&rule.codes[0]==="P008A00")
    ?ca==="EMS"&&cb==="EMS"
    :rule.codes[0]==="P056200"&&rule.codes[1]==="U02A200"?ca==="ACM"&&cb==="ACM"
    :rule.kind==="shared-circuit-review"?ca==="EMS"&&cb==="EMS"
    :rule.kind==="prerequisite"||rule.kind==="shared-inspection"
      ?Boolean(ca&&ca===cb)
      :Boolean(ca&&cb);
  return [{...rule,faults:[a,b],reason:rule.reason+(repeatedCode?" The same code appears on another controller. Confirm the reporting identity and actual circuit before changing diagnostic order; no shared test result is authorized.":""),status:!repeatedCode&&identityConfirmed&&currentStatus(a)&&currentStatus(b)?"current":"confirm-status"}];
 });
 if(!mack)return pairs;
 const availability=controllerAvailabilityGroups(items,vehicle);
 // A single target review replaces only pair cards fully covered by that
 // same group. Never collapse separate fault rows or broader hypotheses.
 const absGroups=absSourceGroups(items,vehicle);
 const remaining=pairs.filter(p=>!availability.some(g=>p.kind==="network-review"&&p.faults.every(f=>g.faults.includes(f)))&&!absGroups.some(g=>p.codes[0]==="SPN791FMI9"&&p.codes[1]==="SPN792FMI9"&&p.faults.every(f=>g.faults.includes(f))));
 const radar=radarNetworkPattern(items,vehicle);
 // Report-active rows can be grouped only within the same saved report batch.
 // A live group uses present status instead; neither group establishes causation.
 const defGroups=new Map();
 for(const {fault:f,verified} of items){
  const key=faultKey(f?.code),profile=defDeliveryOrder[key];if(verified||!profile||controllerKey(f)!==profile[1])continue;
  const batch=currentStatus(f)?"live":f.status==="unknown"&&f.reportEvidence?.status==="active"&&f.reportEvidence.reportBatchId?"report:"+f.reportEvidence.reportBatchId:"";
  if(!batch)continue;if(!defGroups.has(batch))defGroups.set(batch,[]);defGroups.get(batch).push(f);
 }
 const defReviews=[...defGroups.entries()].filter(([,faults])=>new Set(faults.map(f=>faultKey(f.code))).size>=2).map(([batch,faults])=>({kind:"def-delivery-review",title:"Review related DEF delivery faults together",reason:"Pressure leakage, loss of prime, low pressure and abnormal pump speed can describe related delivery behavior. Confirm configuration, fresh scan, supply integrity and applicable pressure test first. No shared cause, failed component or automatic test credit is established.",codes:faults.map(f=>faultKey(f.code)),faults,status:batch==="live"?"current":"confirm-status"}));
 const pressure=lowSideHighPressureGroup(items,vehicle);
 return [...availability,...remaining,...(radar?[radar]:[]),...defReviews,...absGroups,...(pressure?[pressure]:[])];
}
// Reference only: no result copying, stage skipping or automatic verification.
// Same-case low-side evidence only. A reference is neither a transferred pass nor
// authorization to skip a required OEM test. No cross-case or high-side reuse.
const complaintFuelStages={hard_start:"hard_start_fuel",crank_no_start:"fuel",engine_power_loss:"airfuel"};
const fuelFaultStages={
 P008A00:{step:"functional_fuel_compare",subsystem:"low_side_pressure",version:7,choices:["Actual low-side pressure outside specification"]},
 P008700:{step:"functional_fuel_compare",subsystem:"rail_pressure",version:7,choices:["Rail pressure low and low-side supply abnormal","Low-side supply passes but rail pressure or feedback abnormal"]},
 P016F00:{step:"p016f_low_side",choices:["Low-side pressure meets OEM specification under the fault conditions","Low-side pressure below OEM specification","Pressure unstable or air / restriction evidence found"]},
 P228F00:{step:"functional_regulator_compare",subsystem:"regulator_learning",version:9,choices:["Low-side delivery or applicable filter/vent defect established","Low-side supply meets criteria; regulator learning or rail feedback abnormal"]}
};
const complaintFuelChoices={
 hard_start:["Low-side supply delayed, low or air / restriction evidence","Low-side supply meets applicable criteria"],
 crank_no_start:["Supply outside specification","Air / restriction evidence","Fuel supply meets specification"]
};
const fuelText=value=>typeof value==="string"?value.trim():"";
// Evidence reuse is deliberately conservative after a recorded intervention.
// Applies to all live investigation paths; historical/archived rows are not live evidence.
function hasInterveningRepairOrRetest(record){
 if(record.repairPerformed||record.verification==="verified"||record.previousCaseOutcome?.repairPerformed||Object.values(record.guidedFaultOutcomes||{}).some(o=>o?.repairPerformed||o?.verification==="verified"))return true;
 return Object.entries(record.entries||{}).some(([key,e])=>isDirectFaultEntry(key)&&!e?.skipped&&e?.choice&&(/(?:^|::|_)retest$|(?:^|::|_)verify$/.test(key)||/\b(?:corrected|repaired|restored|repair completed|repair verified)\b/i.test(e.choice)));
}
function liveEvidenceTime(entry){return Date.parse(entry?.updatedAt||entry?.recordedAt||"");}
// Any independently recorded finding must take precedence over a reference.
// Empty nested UI containers do not count as readings; zero and false do.
function meaningfulFinding(value){
 if(value==null)return false;
 if(typeof value==="string")return Boolean(value.trim());
 if(typeof value==="object")return Object.values(value).some(meaningfulFinding);
 return true;
}
function hasTargetFinding(entry){
 return Boolean(entry&&(entry.skipped||meaningfulFinding(entry.choice)||meaningfulFinding(entry.notes)||meaningfulFinding(entry.measurements)||meaningfulFinding(entry.evidence)));
}
function fuelFaultStage(record,row){
 const f=row?.fault,code=faultKey(f?.code),config=fuelFaultStages[code];
 if(!config||!f?.id||row.verified||!currentStatus(f)||controllerKey(f)!=="EMS")return null;
 const id=flowKey(f),plan=record.guidedFaultFlows?.[id],step=plan?.steps?.find(s=>s.id===config.step);
 if(!plan?.faultGuidance||!step||!config.choices.every(choice=>step.choices?.includes(choice)))return null;
 if(config.subsystem?(plan.subsystem!==config.subsystem||plan.routingVersion!==config.version):plan.faultSpecific!==true||!String(plan.title||"").includes("P016F00"))return null;
 return {id,step:config.step,label:f.code+" · EMS",choices:config.choices};
}
export function fuelSupplyReferences(record,step){
 if(!mackVehicle(record?.vehicle)||!record?.id||record.faultEvidenceReviewRequired||record.faultEvidenceVersion!==1)return [];
 if(!["year","model","engine","emissions"].every(key=>fuelText(String(record.vehicle[key]??""))))return [];
 if(hasInterveningRepairOrRetest(record))return [];
 const entries=record.entries||{},rows=collectCaseFaults(record);
 const faultStages=rows.filter(row=>rows.filter(other=>faultKey(other.fault.code)===faultKey(row.fault.code)&&controllerKey(other.fault)===controllerKey(row.fault)).length===1).map(row=>fuelFaultStage(record,row)).filter(Boolean);
 const base=record.guidedFaultFlows?.[record.workflowId]?record.returnWorkflowId:record.workflowId;
 const baseStep=complaintFuelStages[base];
 const targetFault=faultStages.find(f=>f.id===record.workflowId&&step?.id===f.step&&rows.some(row=>row.fault.id===record.activeFaultId&&flowKey(row.fault)===f.id));
 const targetComplaint=base===record.workflowId&&baseStep===step?.id;
 if(!targetFault&&!targetComplaint)return [];
 const targetKey=targetFault?targetFault.id+"::"+targetFault.step:baseStep;
 if(hasTargetFinding(entries[targetKey]))return [];
 const sources=faultStages.map(f=>({...f,key:f.id+"::"+f.step}));
 if(baseStep&&complaintFuelChoices[base])sources.push({key:baseStep,label:base==="hard_start"?"Hard start": "Crank / no start",choices:complaintFuelChoices[base]});
 const candidates=[];
 for(const source of sources){
  if(source.key===targetKey)continue;
  const entry=entries[source.key],e=entry?.measurements?.mackTestEvidence,v=e?.values||{};
  if(!entry||entry.skipped||!source.choices.includes(entry.choice)||fuelText(entry.notes).includes("[Fuel test reference:"))continue;
  const sourceStep=source.key.split("::").at(-1);
  if(lowSideMeasurementConflict(record.vehicle,sourceStep,entry.choice,entry.measurements))continue;
  const pressure=fuelText(v["Actual low-side fuel pressure"]||v["Low-side fuel pressure"]),limit=fuelText(v["Applicable low-side pressure limit"]),condition=fuelText(v["Engine operating state / test conditions"]),point=fuelText(v["Documented low-side test point"]),specification=fuelText(v["OEM procedure / specification reference"]);
  const match=pressure.match(/^(?:\d+(?:\.\d+)?|\.\d+)\s*(?:psi|kpa|mpa|bar)$/i);
  const recordedAt=fuelText(entry.updatedAt||entry.recordedAt);
  if(!match||!Number.isFinite(Number.parseFloat(pressure))||!limit||!condition||!point||!specification||!Number.isFinite(Date.parse(recordedAt)))continue;
  candidates.push({source:source.label,key:source.key,recordedAt,observation:entry.choice,pressure,limit,condition,point,specification,extraCondition:fuelText(e.condition),extraSpecification:fuelText(e.specification),soak:fuelText(v["Time parked / temperature"]),attempt:fuelText(v["First crank / subsequent attempt"]),buildTime:fuelText(v["Time to build supply pressure"])});
 }
 return candidates.sort((a,b)=>Date.parse(b.recordedAt)-Date.parse(a.recordedAt)).slice(0,3);
}

// Prior readings from the identical dual-offline stages are contextual
// references only. Never copy observations, advance stages or grant a pass.
const dualOfflineControllers={U010087:"VECU",U114600:"ACM",U010000:"ACM"};
const sharedPowerStages={
 functional_network_shared_first:{choices:["Shared supply or ground defect proven","No power at supply fuse inputs / external fuse box","Engine ECU supply or ground abnormal; ACM passes","ACM supply or ground abnormal; engine ECU passes","Both modules have verified supplies, grounds and wake-up"],required:["Battery-post voltage (V)","Documented shared connection (if any)"],voltage:["EMS fuse input voltage (V)","EMS fuse output voltage (V)","EMS feed / wake-up reading (V)","EMS loaded ground voltage drop (V)","ACM fuse input voltage (V)","ACM fuse output voltage (V)","ACM feed / wake-up reading (V)","ACM loaded ground voltage drop (V)"]},
 functional_network_distribution_first:{choices:["Main incoming battery feed missing","Incoming battery feed present; switched circuits dead","Incoming feed and switched supply present"],required:["Battery-post voltage (V)","Documented fuse-box supply terminal"],voltage:["Main incoming fuse-box voltage (V)"]},
 functional_network_feed_first:{choices:["Broken cable / open connection found at firewall pass-through","Other upstream feed defect proven"],required:["Battery-post voltage (V)","Upstream connection / test point","Voltage before connection (V)","Voltage after connection (V)"],voltage:["Voltage before connection (V)","Voltage after connection (V)"]},
 functional_network_switch_first:{choices:["Switching or enable circuit defect proven"],required:["Switching device / circuit ID","Input voltage (V)","Command / enable state","Return test result"],voltage:["Switched output voltage (V)"]}
};
const dualOfflineChoice="Engine ECU and aftertreatment ECU both offline; other controllers respond";
function powerStageContext(entries,id,stepId){
 const get=s=>entries[id+"::functional_network_"+s];
 const valid=e=>e&&!e.skipped&&fuelText(e.choice)&&Number.isFinite(liveEvidenceTime(e));
 const initial=[get("confirm"),get("compare")].filter(e=>e?.choice||e?.skipped);
 if(!initial.length||initial.some(e=>!valid(e)))return null;
 const latest=initial.sort((a,b)=>liveEvidenceTime(b)-liveEvidenceTime(a));
 // At equal timestamps conflicting observations are ambiguous.
 if(latest.some(e=>liveEvidenceTime(e)===liveEvidenceTime(latest[0])&&e.choice!==dualOfflineChoice)||latest[0].choice!==dualOfflineChoice)return null;
 let time=liveEvidenceTime(latest[0]);
 const chain=stepId==="functional_network_shared_first"?[]:stepId==="functional_network_distribution_first"?[["shared_first","No power at supply fuse inputs / external fuse box"]]:[["shared_first","No power at supply fuse inputs / external fuse box"],["distribution_first",stepId==="functional_network_feed_first"?"Main incoming battery feed missing":"Incoming battery feed present; switched circuits dead"]];
 for(const [name,choice] of chain){
  const e=get(name);
  if(!valid(e)||e.choice!==choice||liveEvidenceTime(e)<time)return null;
  time=liveEvidenceTime(e);
 }
 return time;
}
export function sharedPowerReferences(record,step){
 const config=Object.hasOwn(sharedPowerStages,step?.id)?sharedPowerStages[step.id]:null;
 if(!config||!mackVehicle(record?.vehicle)||!record?.id||record.faultEvidenceVersion!==1||record.faultEvidenceReviewRequired||hasInterveningRepairOrRetest(record))return [];
 if(!["year","model","engine","emissions"].every(k=>fuelText(String(record.vehicle[k]??""))))return [];
 const entries=record.entries||{},rows=collectCaseFaults(record),flows=record.guidedFaultFlows||{};
 const eligible=rows.filter(row=>{
  const f=row.fault,code=faultKey(f.code),id=flowKey(f),plan=flows[id];
  return Object.hasOwn(dualOfflineControllers,code)&&f.id&&!row.verified&&currentStatus(f)&&controllerKey(f)===dualOfflineControllers[code]&&rows.filter(other=>faultKey(other.fault.code)===code).length===1&&rows.filter(other=>flowKey(other.fault)===id).length===1&&plan?.faultGuidance&&plan.subsystem==="source_message_integrity"&&plan.routingVersion===7&&plan.title?.startsWith("Diagnose "+code+" ·")&&plan.steps?.some(s=>JSON.stringify(s)===JSON.stringify(step))&&powerStageContext(entries,id,step.id)!==null;
 });
 const target=eligible.find(row=>row.fault.id===record.activeFaultId&&flowKey(row.fault)===record.workflowId);
 if(!target||hasTargetFinding(entries[record.workflowId+"::"+step.id]))return [];
 const refs=[];
 for(const {fault} of eligible){
  const id=flowKey(fault);
  if(id===record.workflowId)continue;
  const key=id+"::"+step.id,entry=entries[key],e=entry?.measurements?.mackTestEvidence,v=e?.values||{},time=liveEvidenceTime(entry);
  if(!entry||entry.skipped||!config.choices.includes(entry.choice)||!Number.isFinite(time)||time<powerStageContext(entries,id,step.id)||!fuelText(e?.condition)||!fuelText(e?.specification))continue;
  if(!config.required.every(label=>fuelText(v[label]))||!config.voltage.some(label=>/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*(?:v|volts?)?$/i.test(fuelText(v[label]))))continue;
  const readings=mackMeasurementFields(fault,record.vehicle,step).map(label=>[label,fuelText(v[label])]).filter(([,value])=>value);
  refs.push({sourceCode:fault.code,controller:fault.controller,key,recordedAt:entry.updatedAt||entry.recordedAt,readings,condition:e.condition,specification:e.specification});
 }
 return refs.sort((a,b)=>Date.parse(b.recordedAt)-Date.parse(a.recordedAt)).slice(0,2);
}

export function sharedInspectionReference(record,step){
 if(!mackVehicle(record?.vehicle)||!record?.id||record.faultEvidenceVersion!==1||record.faultEvidenceReviewRequired||step?.id!=="circuit_inspect"||hasInterveningRepairOrRetest(record))return null;
 const items=collectCaseFaults(record);
 const target=items.find(x=>x.fault.id===record.activeFaultId);
 if(!target||target.verified||!target.fault.id||record.workflowId!==flowKey(target.fault)||!currentStatus(target.fault)||!controllerKey(target.fault))return null;
 const pair=correlateFaults(items,record.vehicle).find(x=>x.kind==="shared-inspection"&&x.status==="current"&&x.faults.some(f=>f.id===target.fault.id));
 if(!pair)return null;
 const source=pair.faults.find(f=>f.id!==target.fault.id);
 if(!source?.id||flowKey(source)===record.workflowId||controllerKey(source)!==controllerKey(target.fault))return null;
 const sourceId=flowKey(source),targetId=record.workflowId,flows=record.guidedFaultFlows||{},entries=record.entries||{};
 const a=flows[sourceId],b=flows[targetId],prior=a?.steps?.find(s=>s.id===step.id);
 if(!a?.faultGuidance||!b?.faultGuidance||a.subsystem!=="inlet_nox_sensor"||b.subsystem!==a.subsystem||a.routingVersion!==6||b.routingVersion!==6||!prior||JSON.stringify(prior)!==JSON.stringify(step)||!b.steps.some(s=>JSON.stringify(s)===JSON.stringify(step)))return null;
 const targetEntry=entries[targetId+"::"+step.id];
 if(hasTargetFinding(targetEntry))return null;
 if(Object.entries(entries).some(([key,e])=>isDirectFaultEntry(key)&&/::(?:circuit_isolate|circuit_retest|circuit_verify)$/.test(key)&&e?.choice&&!e.skipped))return null;
 const validConfirm=e=>e&&!e.skipped&&e.choice==="Applicable circuit and procedure confirmed";
 const sourceConfirm=entries[sourceId+"::circuit_confirm"],targetConfirm=entries[targetId+"::circuit_confirm"];
 if(!validConfirm(sourceConfirm)||!validConfirm(targetConfirm)||!Number.isFinite(liveEvidenceTime(targetConfirm)))return null;
 const entry=entries[sourceId+"::"+step.id],when=liveEvidenceTime(entry),confirmedAt=liveEvidenceTime(sourceConfirm);
 const inspection=fuelText(entry?.measurements?.mackTestEvidence?.values?.["Connector / harness finding and location"])||fuelText(entry?.notes);
 if(!entry||entry.skipped||!["No visible defect; continue circuit test","Connector or harness defect identified"].includes(entry.choice)||!inspection||!Number.isFinite(when)||!Number.isFinite(confirmedAt)||confirmedAt>when)return null;
 return {sourceCode:source.code,controller:source.controller,observation:entry.choice,notes:inspection,recordedAt:entry.updatedAt||entry.recordedAt};
}

// Read-only aftertreatment evidence. Each source remains a distinct test,
// not an equivalent measurement, completed prerequisite or verified repair.
const outletScrCodes=["P22FE00","P229E13","P220F93","P225E00","P22A600","P22A313"];
const scrEvidenceStages={
 P20E800:{subsystem:"def_pressure",version:2,confirm:"def_pressure_confirm",confirmChoice:"Definition and applicable test confirmed",step:"def_pressure_test",choices:["Pressure meets OEM criteria","Pressure builds slowly or fails to build","Pressure builds but cannot be maintained","Pressure reading implausible"],required:["Requested DEF pressure","Actual DEF pressure","Build / hold duration","Fluid temperature","Applicable pressure / duration limits"],fields:["Requested DEF pressure","Actual DEF pressure","Build / hold duration","Fluid temperature","Applicable pressure / duration limits"]},
 P20EE00:{subsystem:"scr_efficiency",version:14,confirm:"functional_scrEfficiency_confirm",confirmChoice:"Applicable definition and test procedure confirmed",step:"functional_scrEfficiency_compare",choices:["DEF quality, delivery or deposit evidence abnormal","DEF supply meets criteria; NOx or conversion evidence abnormal","No abnormality established"],required:["SCR monitor status / verdict"],fields:["SCR monitor status / verdict","Inlet NOx (ppm)","Outlet NOx (ppm)","NOx readiness / stability","SCR temperature","DEF quality / concentration","Commanded dosing / actual approved delivery result"]},
 P103C00:{subsystem:"scr_efficiency",version:9,confirm:"functional_scrInducement_confirm",confirmChoice:"Applicable definition and test procedure confirmed",step:"functional_scrInducement_compare"},
 ...Object.fromEntries(outletScrCodes.map(code=>[code,{subsystem:"outlet_nox_sensor",version:8,confirm:"functional_outletNox_confirm",confirmChoice:"Applicable definition and test procedure confirmed",step:"functional_outletNox_compare",choices:code==="P225E00"?["Outlet NOx fails applicable evaluation; current repair direction confirmed","Outlet evaluation passes or only inlet fails","External supply or communication defect indicated"]:["Applicable OEM internal-failure direction and active or confirmed status documented","External supply or communication defect indicated"],required:["Applicable operation / service direction","NOx2 readiness / test conditions","Outlet evaluation verdict"],fields:["Applicable operation / service direction","NOx2 readiness / test conditions","Outlet evaluation verdict","Related supply / communication evidence"]}]))
};
// Same-case DEF pressure references: never copy a test into another fault,
// never grant pass credit, and invalidate on interventions or independent findings.
function defDeliveryReferences(record,step,rows,entries,flows){
 const eligible=rows.flatMap(row=>{
  const fault=row.fault,code=faultKey(fault.code),id=flowKey(fault),profile=defDeliveryOrder[code],plan=flows[id];
  if(!profile||!fault.id||row.verified||!currentStatus(fault)||controllerKey(fault)!==profile[1]||rows.filter(r=>faultKey(r.fault.code)===code).length!==1||rows.filter(r=>flowKey(r.fault)===id).length!==1||!plan?.faultGuidance||plan.subsystem!=="def_pressure"||plan.routingVersion!==4)return [];
  const test=plan.steps?.find(s=>s.id==="def_pressure_test"&&s.defDeliveryFocus===code),confirmation=entries[id+"::def_pressure_confirm"];
  if(!test||confirmation?.skipped||confirmation?.choice!=="Definition and applicable test confirmed"||!Number.isFinite(liveEvidenceTime(confirmation)))return [];
  return [{fault,id,test,confirmation}];
 });
 const target=eligible.find(x=>x.fault.id===record.activeFaultId&&x.id===record.workflowId&&JSON.stringify(x.test)===JSON.stringify(step));
 if(!target||hasTargetFinding(entries[target.id+"::def_pressure_test"]))return [];
 const required=["Requested DEF pressure","Actual DEF pressure","Build / hold duration","Fluid temperature","Applicable pressure / duration limits"];
 const refs=[];
 for(const source of eligible){
  if(source.id===target.id)continue;
  const key=source.id+"::def_pressure_test",entry=entries[key],e=entry?.measurements?.mackTestEvidence,v=e?.values||{},time=liveEvidenceTime(entry);
  if(!entry||entry.skipped||!source.test.choices.includes(entry.choice)||["Test incomplete","Supply or fluid concern found during inspection","Visible DEF leak found during inspection"].includes(entry.choice)||!Number.isFinite(time)||time<liveEvidenceTime(source.confirmation)||!required.every(label=>fuelText(v[label])))continue;
  const specification=fuelText(v["OEM procedure / specification reference"])||fuelText(e?.specification),condition=fuelText(v["Operating conditions / monitor readiness"])||fuelText(e?.condition);
  if(!specification||!condition)continue;
  refs.push({sourceCode:source.fault.code,controller:source.fault.controller,key,stage:source.test.title,recordedAt:entry.updatedAt||entry.recordedAt,condition,specification,readings:[...required,"Supply / prime test result","Requested pump speed","Actual pump speed","Pump command / enable state","Leakage test observation"].map(label=>[label,fuelText(v[label])]).filter(([,value])=>value)});
 }
 return refs.sort((a,b)=>Date.parse(b.recordedAt)-Date.parse(a.recordedAt)).slice(0,3);
}
export function aftertreatmentReferences(record,step){
 if(!mackVehicle(record?.vehicle)||!record?.id||record.faultEvidenceVersion!==1||record.faultEvidenceReviewRequired||hasInterveningRepairOrRetest(record))return [];
 if(!["year","model","engine","emissions"].every(k=>fuelText(String(record.vehicle[k]??""))))return [];
 const entries=record.entries||{},rows=collectCaseFaults(record),flows=record.guidedFaultFlows||{};
 if(step?.id==="def_pressure_test"&&step.defDeliveryFocus)return defDeliveryReferences(record,step,rows,entries,flows);
 const eligible=rows.flatMap(row=>{
  const fault=row.fault,code=faultKey(fault.code),id=flowKey(fault),plan=flows[id],config=scrEvidenceStages[code];
  if(!Object.hasOwn(scrEvidenceStages,code)||!fault.id||row.verified||!currentStatus(fault)||controllerKey(fault)!=="EMS"||rows.filter(r=>faultKey(r.fault.code)===code).length!==1||rows.filter(r=>flowKey(r.fault)===id).length!==1)return [];
  if(!plan?.faultGuidance||plan.subsystem!==config.subsystem||plan.routingVersion!==config.version||faultKey(String(plan.title||"").split(" · ")[0].replace(/^Diagnose /,""))!==code)return [];
  const test=plan.steps?.find(s=>s.id===config.step),confirm=plan.steps?.find(s=>s.id===config.confirm),confirmation=entries[id+"::"+config.confirm];
  if(!test||!confirm?.choices?.includes(config.confirmChoice)||confirmation?.skipped||confirmation?.choice!==config.confirmChoice||!Number.isFinite(liveEvidenceTime(confirmation)))return [];
  return [{fault,code,id,config,test,confirmation}];
 });
 const target=eligible.find(x=>x.fault.id===record.activeFaultId&&x.id===record.workflowId&&["P20EE00","P103C00"].includes(x.code)&&JSON.stringify(x.test)===JSON.stringify(step));
 if(!target||hasTargetFinding(entries[target.id+"::"+target.config.step]))return [];
 const refs=[];
 for(const source of eligible){
  const {fault,code,id,config,test,confirmation}=source;
  if(target.code==="P103C00"?code!=="P20EE00":!["P20E800",...outletScrCodes].includes(code))continue;
  const key=id+"::"+config.step,entry=entries[key],e=entry?.measurements?.mackTestEvidence,v=e?.values||{},time=liveEvidenceTime(entry);
  if(!entry||entry.skipped||!config.choices?.includes(entry.choice)||!test.choices?.includes(entry.choice)||!Number.isFinite(time)||time<liveEvidenceTime(confirmation))continue;
  const specification=fuelText(v["OEM procedure / specification reference"])||fuelText(e?.specification),condition=fuelText(v["Operating conditions / monitor readiness"])||fuelText(e?.condition);
  if(!specification||!condition||!config.required.every(label=>fuelText(v[label])))continue;
  if(code==="P20EE00"&&!["Inlet NOx (ppm)","Outlet NOx (ppm)","SCR temperature","Commanded dosing / actual approved delivery result"].some(label=>fuelText(v[label])))continue;
  refs.push({sourceCode:fault.code,controller:fault.controller,key,stage:test.title,recordedAt:entry.updatedAt||entry.recordedAt,readings:config.fields.map(label=>[label,fuelText(v[label])]).filter(([,value])=>value),condition,specification});
 }
 return refs.sort((a,b)=>Date.parse(b.recordedAt)-Date.parse(a.recordedAt)).slice(0,3);
}

 // Historical timing is advisory, not a dependency or shared-test authorization.
export function correlateReportEvents(items){
 const rows=items.filter(x=>x?.fault?.reportEvidence&&!x.verified);
 const parse=value=>{
 const m=String(value||"").match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})(Z|[+-]\d{2}:\d{2})?$/);
 if(!m)return null;
 const iso=m.slice(1,4).join("-")+"T"+m.slice(4,7).join(":");
 const wall=Date.parse(iso+"Z");if(!Number.isFinite(wall)||new Date(wall).toISOString().slice(0,19)!==iso)return null;
 const ms=Date.parse(iso+(m[7]||"Z"));return Number.isFinite(ms)?{ms,zone:m[7]?"offset":"local"}:null;
 };
 const pairs=[];
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
 const a=rows[i].fault,b=rows[j].fault,ea=a.reportEvidence,eb=b.reportEvidence;
 if(!ea.reportBatchId||ea.reportBatchId!==eb.reportBatchId||faultKey(a.code)===faultKey(b.code))continue;
 const matches=[];
 for(const field of ["firstOccurrence","lastOccurrence"]){
 const x=parse(ea[field]),y=parse(eb[field]);if(!x||!y||x.zone!==y.zone)continue;
 const seconds=Math.abs(x.ms-y.ms)/1000;if(seconds<=60)matches.push({field,seconds,earlier:x.ms===y.ms?null:x.ms<y.ms?0:1});
 }
 if(matches.length)pairs.push({faults:[a,b],matches,title:"Nearby reported fault events",reason:"Compare event conditions and controller availability. Confirm actual network topology and shared supply or return paths before testing; timing alone does not establish a common cause."});
 }
 return pairs;
}

// A correction to the actual code or reporting controller is a different
// investigation identity. Do not reuse the previous plan, result or scan metadata.
export function correctCaseFaultIdentity(record,prior,fields,newId){
 if(!prior)return {...fields,id:newId};
 const same=faultKey(prior.code)===faultKey(fields.code)&&controllerKey(prior)===controllerKey(fields);
 if(same)return {...prior,...fields,id:prior.id||newId};
 const entries=record.entries||=(Object.create(null));
 const oldId=flowKey(prior);
 const prefix="superseded::fault-identity::"+String(prior.id||newId);
 let key=prefix,n=1;while(Object.hasOwn(entries,key))key=prefix+"::"+n++;
 entries[key]={faultCodes:[{...prior}],notes:"Original fault identity retained after correction; historical reference only."};
 if(prior.id){
  archiveFaultPlanEntries(record,oldId,"identity-correction");
  if(record.guidedFaultOutcomes?.[oldId]){
   record.supersededFaultOutcomes||={};
   record.supersededFaultOutcomes[oldId]=record.guidedFaultOutcomes[oldId];
   delete record.guidedFaultOutcomes[oldId];
  }
 }
 // Retain the old plan and original research as historical data, but never
 // attach them to the replacement fault. The replacement gets a new ID.
 return {...fields,id:newId};
}

