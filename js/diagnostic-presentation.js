import {escapeHtml as esc} from "./html-escape.js";
import {defPressureInspectionActions,defPressureOperationActions} from "./fault-guidance-routing.js";
// Shared presentation only; preserve every original sentence and all diagnostic semantics.

export function actionSentences(value){
 const text=String(value??"").trim();
 if(!text)return [];
 // Split only sentence ends followed by an uppercase word. Keep decimal values,
 // identifiers, abbreviations and semicolon-linked safety conditions intact.
 return text.split(/(?<=[.!?])\s+(?=[A-Z][a-z])/).filter(Boolean);
}
export function renderActionList(value){
 const sentences=actionSentences(value);
 if(!sentences.length)return "";
 if(sentences.length===1)return '<p class="instruction">'+esc(sentences[0])+'</p>';
 return '<ol class="ik-action-list" aria-label="What to do">'+sentences.map(sentence=>'<li>'+esc(sentence)+'</li>').join("")+'</ol>';
}

const egrActions={
 functional_egr_confirm:["Check engine, emissions, turbo architecture and EMS software.","Save EGR, turbo and pressure/temperature faults with event data.","Identify the current PTT EGR analysis for this build."],
 functional_egr_compare:["Secure the truck and provide safe ventilation.","Run the approved EGR analysis under its specified conditions.","Record commanded vs. actual valve position, differential pressure, temperature and applicable turbo response."],
 functional_egr_first:["Use the flow-test results to separate valve movement from a restricted cooler or passage.","Shut down and cool the engine before inspection.","Check the applicable venturi and sensing passages; do not replace parts from the code alone."],
 functional_egr_second:["Inspect sensing tubes and ports for blockage, moisture or damage.","Compare pressure and temperature readings with the approved reference test.","Confirm sensor technology, circuit integrity and applicable software before replacement."],
 functional_egr_isolate:["Correct only the proven flow, valve, sensor, circuit or calibration defect.","Use the current OEM procedure. Never bypass or disable EGR."],
 functional_egr_retest:["Repeat the original approved test under comparable conditions.","Record before/after flow evidence, valve response and a fresh scan."],
 functional_egr_verify:["Confirm the EGR monitor completed and the original complaint is resolved.","Keep returning faults or incomplete verification open."]
};
const egtActions={
 functional_egt_confirm:["Save the scan and related EGT codes. Identify sensor 1 from the applicable exhaust layout.","Check emissions and software applicability in OEM references.","Secure the truck. Do not force regeneration."],
 functional_egt_compare:["Check applicable software and Confirmed DTC status first.","When physical diagnosis is appropriate, cold-soak as specified and record temperatures below.","Compare against the applicable OEM limits; hot exhaust readings need not agree."],
 functional_egt_first:["Confirm authorized software action and programming prerequisites.","Perform programming once at the correction step; no sensor replacement from software alone."],
 functional_egt_condition:["Confirm current software and applicable non-confirmed status.","Record the OEM no-repair disposition; investigate separate complaints independently."],
 functional_egt_second:["Let the exhaust cool. Confirm sensor identity, placement and connector routing.","Inspect for leakage, terminal damage, heat or chafing.","Use the documented sensor technology and test points. Never resistance-test an energized circuit."],
 functional_egt_isolate:["Carry out the supported software, installation, leak, harness or sensor correction once.","Record the actual work performed."],
 functional_egt_retest:["Repeat the original temperature test after a physical correction; otherwise follow the applicable software/no-repair evaluation.","Record actual verdict and fresh scan status. No forced regeneration."],
 functional_egt_verify:["Confirm original monitor conditions, fresh scan and applicable Confirmed DTC status.","Keep an incomplete monitor or returning fault open."]
};
const legacyRepairActions={
 functional_ecu_confirm:["Save controller, key state and event data.","Identify the actual ECU power and return paths.","If ACM voltage and smart-sensor communication faults coexist, check GDC21-001 applicability."],
 functional_ecu_battery:["Confirm battery configuration and condition.","Measure directly at the battery-bank posts under the specified load, including the event if safe.","Evaluate battery and charging condition against current service criteria."],
 functional_ecu_module:["Measure across documented ECU feed and return with the specified load present.","Record simultaneous battery-post voltage and ECU-reported voltage.","Use approved breakout tools and compare against the applicable limit."],
 functional_ecu_supply_drop:["Measure from the documented source to ECU positive feed under specified load.","If excessive, divide the feed into safe accessible segments.","Record measured drop and applicable maximum."],
 functional_ecu_return_drop:["Measure from documented ECU return to battery negative under specified load.","Check individual return paths where required.","Never bypass the return or measure resistance on an energized circuit."],
 functional_mapHigh_first:["Check related reference faults and loaded supply/return readings.","Isolate the affected branch using its actual wiring diagram.","Never jumper the reference to battery or ground."],
 functional_mapHigh_second:["Compare documented sensor and controller signal points under the same conditions.","Inspect connector, sensing port and signal path; use approved reference pressure if specified.","Isolate wiring only in the prescribed de-energized state; prove the defect."],
 functional_ectLow_first:["Use the documented circuit and safe isolation sequence.","Check for short to return, connector damage, shared return or input fault.","Do not bridge terminals or apply external power."],
 functional_ectLow_second:["Compare sensor response at a known temperature using the applicable procedure.","Test passive resistance only after safe isolation; use the documented signal method for powered sensors.","Prove sensor or wiring defect before replacement."],
 functional_scrEfficiency_confirm:["Save the scan and active/confirmed status.","Check applicable campaigns, emissions and EATS layout; address upstream and DEF/NOx prerequisites.","Secure the truck; no forced regeneration without authorization."],
 functional_scrEfficiency_compare:["Check level, frozen/contaminated fluid, leaks and applicable tank/pump/inlet screens and filters.","Test DEF quality and approved dosing quantity; inspect deposits safely.","If DEF passes, assess NOx readiness and use the applicable SCR test. Record the actual finding."],
 functional_scrEfficiency_first:["Use the approved DEF quality, dosing and deposit checks.","Locate the abnormality; consult the applicable crystallization bulletin if needed.","Record the failed test and defect, or the passing boundary result."],
 functional_scrEfficiency_second:["Validate NOx sensor identity, readiness, temperature and exhaust integrity.","Run the applicable SCR assessment after prerequisites are satisfied.","Record the test verdict; do not condemn a catalyst from transient ppm readings."],
 functional_scrEfficiency_isolate:["Correct only the demonstrated defect using the applicable procedure.","Record the defect location and actual correction."],
 functional_scrEfficiency_retest:["Repeat the original test under comparable required conditions.","Record the original failed test’s repeat result and SCR verdict."],
 functional_scrEfficiency_verify:["Record a fresh scan and verify the original complaint/inducement.","Keep incomplete monitors and returning or independent faults open."],
 functional_mapHigh_confirm:["Save the EMS scan and related reference-voltage faults.","Identify the actual pressure sensor and its supply, return and signal architecture.","Secure the truck and use approved test points."],
 functional_mapHigh_compare:["At the specified engine-off condition, compare MAP with barometric pressure in matching absolute units.","For a documented analog sensor, record supply, return and signal readings.","High signal does not establish excessive boost."],
 functional_ectLow_confirm:["Save fault and related temperature/supply codes.","Identify sensor technology and circuit.","Cool the engine; never open a hot pressurized system."],
 functional_ectLow_compare:["Compare coolant and applicable reference temperatures under approved cold-soak conditions.","Record documented signal and return readings.","Use isolated resistance tests only for a documented passive sensor."],
 functional_pmTip_confirm:["Save P1031 and related codes with the Confirmed flag.","Check emissions and SCR layout. Review applicable KC-274 software before replacement.","Cool exhaust before handling."],
 functional_pmTip_compare:["For the applicable KC-274 configuration, check PI0883 first, then FSB 284-067 if needed.","Record EMS/ACM calibration, code status and sensor readiness.","Use current PM troubleshooting if software is current or scope differs."],
 functional_injectorOffset_confirm:["Save event data and related codes.","Confirm engine, cylinder numbering and applicable cold-start monitor.","Record soak, temperature, engine speed and PTO/load state."],
 functional_injectorOffset_compare:["Run the approved cylinder contribution and learning check.","Compare cylinder 5 with the other applicable channels.","Check monitor prerequisites and shared fuel/load evidence before replacing parts."],
 functional_regulator_confirm:["Save EMS scan and event data. Confirm common-rail build and current PTT.","Check related P0087-00 and P016F-00; verify K01029637 scope if applicable.","Never open pressurized fuel lines."],
 functional_regulator_compare:["Use the approved low-side pressure test under fault conditions.","Record requested and actual rail pressure and regulator learning data.","If the code combination qualifies, inspect the tank vent and secondary-filter lip seal. A learning limit does not prove regulator failure."],
 functional_soot_confirm:["Save soot estimate, pressure/temperature faults and regeneration history.","Check inhibit status, emissions, engine architecture and software.","Do not force regeneration or exceed OEM soot-load restrictions."],
 functional_soot_compare:["Use the applicable safe DPF assessment.","Record soot estimate, differential pressure, engine state and exhaust temperature.","Validate pressure feedback and sensing passages; check regeneration inhibit history."]
};
// Read-only visual projection of the existing result-to-test transitions.
const defFlowFocus=new Set(["P202D00","P20E892","SPN4374FMI0","SPN5392FMI31"]);
const defFlowDestinations={
 functional_fuelMechanical_confirm:"Confirm exact fault and architecture",
 functional_fuelMechanical_compare:"Compare original measurements / observations",
 functional_fuelMechanical_first:"Check delivery, external defect or control",
 functional_fuelMechanical_second:"Evaluate internal leak / pressure / mechanical boundary",
 functional_fuelMechanical_isolate:"Correct supported cause",
 functional_fuelMechanical_retest:"Repeat independent original test",
 functional_fuelMechanical_verify:"Verify original condition & fresh scan",
 functional_fuelCircuit_confirm:"Confirm exact control / channel",
 functional_fuelCircuit_compare:"Check circuit & test availability",
 functional_fuelCircuit_first:"Localize external defect / service direction",
 functional_fuelCircuit_second:"Evaluate component / controller boundary",
 functional_fuelCircuit_isolate:"Correct supported cause",
 functional_fuelCircuit_retest:"Repeat original circuit test",
 functional_fuelCircuit_verify:"Verify monitor & fresh scan",
 functional_referenceSupply_confirm:"Confirm group & current wiring",
 functional_referenceSupply_compare:"Measure actual reference",
 functional_referenceSupply_first:"Localize reference group branch",
 functional_referenceSupply_second:"Investigate group source / return",
 functional_referenceSupply_isolate:"Correct proven defect",
 functional_referenceSupply_retest:"Repeat loaded voltage",
 functional_referenceSupply_verify:"Verify original monitor & scan",
 functional_baroCircuit_confirm:"Confirm installed sensor architecture",
 functional_baroCircuit_compare:"Compare actual absolute pressure",
 functional_baroCircuit_first:"Test documented external boundary",
 functional_baroCircuit_second:"Use authorized ECU-level test",
 functional_baroCircuit_isolate:"Correct proven defect",
 functional_baroCircuit_retest:"Repeat absolute pressure check",
 functional_baroCircuit_verify:"Verify monitor & scan",
 functional_turbo_confirm:"Confirm exact fault and current procedure",
 functional_turbo_compare:"Evaluate actual sweep and boost response",
 functional_turbo_first:"Isolate supply / actuator / turbo mechanism",
 functional_turbo_second:"Check air path and pressure feedback",
 functional_turbo_isolate:"Document defect and actual correction",
 functional_turbo_retest:"Repeat original applicable test",
 functional_turbo_verify:"Verify monitor and fresh scan",
 functional_turboComm_confirm:"Confirm exact fault and current procedure",
 functional_turboComm_compare:"Check actuator availability and network scope",
 functional_turboComm_first:"Test actuator loaded supply and connector",
 functional_turboComm_second:"Test documented engine subnet",
 functional_turboComm_isolate:"Document defect and actual correction",
 functional_turboComm_retest:"Repeat original applicable test",
 functional_turboComm_verify:"Verify monitor and fresh scan",
 functional_mapCorrelation_confirm:"Confirm exact fault and current procedure",
 functional_mapCorrelation_compare:"Compare absolute MAP and reference",
 functional_mapCorrelation_first:"Compare sensing ports and actual reference",
 functional_mapCorrelation_second:"Test documented sensor supply and signal",
 functional_mapCorrelation_isolate:"Document defect and actual correction",
 functional_mapCorrelation_retest:"Repeat original applicable test",
 functional_mapCorrelation_verify:"Verify monitor and fresh scan",

 functional_boost_confirm:"Confirm exact fault and applicable procedure",
 functional_boost_compare:"Compare credible actual and estimated pressure",
 functional_boost_first:"Test air path / turbo response",
 functional_boost_second:"Test pressure feedback / control",
 functional_boost_isolate:"Document proven defect and correction",
 functional_boost_retest:"Repeat original pressure comparison",
 functional_boost_verify:"Verify monitor and fresh scan",

 def_pressure_supply:"Check supply & prime",
 def_pressure_leak:"Locate pressure loss",
 def_pressure_dosing:"Check dosing & internal leakage",
 def_pressure_pump:"Check pump command, speed & delivery",
 def_pressure_feedback:"Check pressure feedback",
 def_pressure_isolate:"Document supported defect & correction",
 def_pressure_test:"Repeat original DEF test",
 def_pressure_verify:"Verify original fault & fresh scan",
 functional_level_confirm:"Confirm fault and level procedure",
 functional_level_compare:"Compare actual and reported level",
 functional_level_fill:"Restore DEF quantity; inspect for loss",
 functional_level_feedback:"Test level feedback",
 functional_level_isolate:"Localize supported defect & correct",
 functional_level_retest:"Repeat physical and scan comparison",
 functional_level_verify:"Verify level, warnings & fresh scan",
 circuit_confirm:"Confirm fault and valve circuit",
 circuit_related:"Check related DEF sensor circuit",
 circuit_inspect:"Inspect valve connector and harness",
 circuit_test:"Measure applicable valve circuit",
 circuit_isolate:"Localize and correct supported defect",
 circuit_retest:"Repeat failed circuit measurement",
 circuit_verify:"Verify dosing operation & fresh scan",
 functional_ahiPressure_confirm:"Confirm AHI pressure feedback & scope",
 functional_ahiPressure_compare:"Compare actual pressure & scan reading",
 functional_ahiPressure_first:"Isolate actual supply / delivery issue",
 functional_ahiPressure_second:"Isolate pressure feedback",
 functional_ahiPressure_isolate:"Carry out supported correction",
 functional_ahiPressure_retest:"Repeat actual vs reported pressure",
 functional_ahiPressure_verify:"Verify original monitor & fresh scan",
 functional_ahiFuel_confirm:"Confirm AHI fault & fuel architecture",
 functional_ahiFuel_compare:"Inspect fuel & test supply",
 functional_ahiFuel_first:"Localize upstream fuel issue",
 functional_ahiFuel_second:"Test AHI module, lines or circuit",
 functional_ahiFuel_isolate:"Carry out supported correction",
 functional_ahiFuel_retest:"Repeat supply & AHI response test",
 functional_ahiFuel_verify:"Verify original monitor & fresh scan",
 functional_ahiPurge_confirm:"Confirm AHI purge fault & scope",
 functional_ahiPurge_compare:"Inspect air supply & compare purge response",
 functional_ahiPurge_first:"Localize upstream air issue",
 functional_ahiPurge_second:"Test module, passage or circuit",
 functional_ahiPurge_isolate:"Carry out supported correction",
 functional_ahiPurge_retest:"Repeat purge air & command/response",
 functional_ahiPurge_verify:"Verify original monitor & fresh scan",
 functional_egt_confirm:"Confirm sensor 1, code & scope",
 functional_egt_compare:"Review software & compare temperatures",
 functional_egt_first:"Confirm authorized software direction",
 functional_egt_second:"Inspect installation, leaks & signal path",
 functional_egt_condition:"Confirm applicable no-repair disposition",
 functional_egt_isolate:"Carry out supported correction",
 functional_egt_retest:"Repeat applicable EGT evaluation",
 functional_egt_verify:"Verify original condition & fresh scan",
 functional_pmTip_confirm:"Confirm code & software scope",
 functional_pmTip_compare:"Review software & sensor evidence",
 functional_pmTip_first:"Confirm required software direction",
 functional_pmTip_second:"Evaluate installation & external circuits",
 functional_pmTip_isolate:"Carry out supported correction",
 functional_pmTip_retest:"Repeat PM sensor monitor",
 functional_pmTip_verify:"Verify monitor & fresh scan",
 functional_pmRegen_confirm:"Confirm PM sensor regeneration fault",
 functional_pmRegen_compare:"Review sensor status & contamination history",
 functional_pmRegen_first:"Confirm authorized sensor direction",
 functional_pmRegen_second:"Test external circuits",
 functional_pmRegen_contamination:"Inspect applicable exhaust configuration",
 functional_pmRegen_isolate:"Carry out supported correction",
 functional_pmRegen_retest:"Repeat PM sensor monitor",
 functional_pmRegen_verify:"Verify monitor & fresh scan",
 functional_scrInducement_confirm:"Confirm SCR fault & inducement status",
 functional_scrInducement_compare:"Review SCR monitor and warning",
 functional_scrInducement_first:"Investigate related SCR efficiency",
 functional_scrInducement_second:"Review remaining recovery conditions",
 functional_scrInducement_isolate:"Record supported underlying correction",
 functional_scrInducement_retest:"Repeat SCR monitor & recovery assessment",
 functional_scrInducement_verify:"Verify warning, derate & fresh scan",
 functional_soot_confirm:"Confirm DPF soot & safe service conditions",
 functional_soot_compare:"Compare validated pressure & soot evidence",
 functional_soot_first:"Investigate excessive soot / failed regen",
 functional_soot_second:"Validate sensing tubes & pressure feedback",
 functional_soot_isolate:"Correct supported cause",
 functional_soot_retest:"Repeat approved DPF assessment",
 functional_soot_verify:"Verify monitor & fresh scan",
 functional_outletNox_confirm:"Confirm downstream sensor & code",
 functional_outletNox_compare:"Check applicable NOx2 diagnosis",
 functional_outletNox_second:"Test external power, return & network",
 functional_outletNox_isolate:"Carry out supported correction",
 functional_outletNox_retest:"Repeat original check",
 functional_outletNox_verify:"Verify readiness & fresh scan",
 functional_scrEfficiency_confirm:"Confirm SCR scope & prerequisite faults",
 functional_scrEfficiency_compare:"Check DEF delivery & SCR evidence",
 functional_scrEfficiency_first:"Isolate DEF delivery or deposits",
 functional_scrEfficiency_second:"Validate NOx & SCR assessment",
 functional_scrEfficiency_isolate:"Document and correct proven defect",
 functional_scrEfficiency_retest:"Repeat original test",
 functional_scrEfficiency_verify:"Verify complaint & fresh scan",
 hold:"Keep investigation open",
 review:"Review repair evidence",
 normal_review:"Review normal quantity restoration",
 normal_recovery:"Review authorized recovery (no part defect)",
 egt_no_repair:"Review applicable no-repair disposition"
};
export function renderDefDecisionFlowchart(step={}){
 const focused=defFlowFocus.has(step.defDeliveryFocus);
 const branch=step.defDeliveryBranch===true&&Object.hasOwn(defFlowDestinations,step.id);
 const level=step.id?.startsWith("functional_level_")&&Object.hasOwn(defFlowDestinations,step.id);
 const doser=step.defDoserFocus==="P204713"&&step.id?.startsWith("circuit_")&&Object.hasOwn(defFlowDestinations,step.id);
 const scr=step.id?.startsWith("functional_scrEfficiency_")&&Object.hasOwn(defFlowDestinations,step.id);
 const outlet=!!step.outletNoxFocus&&step.id?.startsWith("functional_outletNox_")&&Object.hasOwn(defFlowDestinations,step.id);
 const inlet=step.inletNoxFocus===true&&step.id?.startsWith("circuit_")&&Object.hasOwn(defFlowDestinations,step.id);
 const dpf=step.dpfPressureFocus===true&&step.id?.startsWith("circuit_")&&Object.hasOwn(defFlowDestinations,step.id);
 const induce=step.aftertreatmentFocus==="P103C00"&&Object.hasOwn(defFlowDestinations,step.id);
 const soot=(step.aftertreatmentFocus==="P24A400"||Boolean(step.dpfFunctionalMake))&&Object.hasOwn(defFlowDestinations,step.id);
 const pm=["P103100","P24D100"].includes(step.pmFocus)&&Object.hasOwn(defFlowDestinations,step.id);
 const egt=step.egtFocus==="P208064"&&Object.hasOwn(defFlowDestinations,step.id);
 const egtCircuit=step.egtCircuitFocus===true&&step.id?.startsWith("circuit_")&&Object.hasOwn(defFlowDestinations,step.id);
 const ahi=(["P20DC00","P24F700","P24F600","P20CF7A","P20D000"].includes(step.ahiFocus)||step.ahiPressureFocus==="P20DE00")&&Object.hasOwn(defFlowDestinations,step.id);
 const ahiCircuit=!!step.ahiCircuitFocus&&!!step.ahiCircuitMake&&Object.hasOwn(defFlowDestinations,step.id);
 const fuelMechanical=!!step.fuelMechanicalFocus&&Object.hasOwn(defFlowDestinations,step.id);
 const fuelCircuit=!!step.fuelCircuitFocus&&Object.hasOwn(defFlowDestinations,step.id);
 const reference=!!step.referenceFocus&&Object.hasOwn(defFlowDestinations,step.id);
 const turbo=!!step.turboFocus&&Object.hasOwn(defFlowDestinations,step.id);
 const boost=!!step.boostFocus&&Object.hasOwn(defFlowDestinations,step.id);
 if(!fuelMechanical&&!fuelCircuit&&!reference&&!turbo&&!boost&&!ahi&&!ahiCircuit&&!egt&&!egtCircuit&&!pm&&!dpf&&!induce&&!soot&&!inlet&&!outlet&&!scr&&!doser&&!level&&!branch&&!(focused&&["def_pressure_test","def_pressure_isolate","def_pressure_verify"].includes(step.id)))return "";
 if(!Array.isArray(step.choices)||!step.choices.length)return "";
 const rows=step.choices.flatMap(choice=>{
  if(step.id==="def_pressure_test"&&choice==="Pressure meets OEM criteria"){
   const initial=step.defDeliveryFocus==="SPN4374FMI0"?"def_pressure_pump":step.defDeliveryFocus==="SPN5392FMI31"?"def_pressure_supply":"hold";
   return [{choice:choice+" · before correction",next:initial,note:initial==="def_pressure_pump"?"Pressure alone does not verify speed.":initial==="def_pressure_supply"?"Pressure alone does not verify prime.":"No cause established."},{choice:choice+" · after supported correction",next:"def_pressure_verify",note:"Original fault-specific repeat test and applicable limits must be recorded."}];
  }
  let next=step.transitions?.[choice];
  if((level||scr||outlet||induce||soot||pm||egt||ahi||boost||turbo||reference||fuelCircuit||fuelMechanical)&&typeof next==="string"){
   if(next==="review-condition")next=egt?"egt_no_repair":induce?"normal_recovery":fuelMechanical||fuelCircuit||reference||turbo||boost||scr||outlet||soot||pm||ahi?"hold":"normal_review";
   else if(next==="review-repair")next="review";
   else next="functional_"+next;
  }
  if(step.id==="def_pressure_isolate"&&choice==="Defect confirmed and corrected")next="def_pressure_test";
  if(step.id==="def_pressure_verify"&&choice==="Cause and repair verified")next="review";
  if(!Object.hasOwn(defFlowDestinations,next))next="hold";
  const note=ahiCircuit&&next==="circuit_isolate"?(step.ahiCircuitServiceDirection?"Record actual localized defect or applicable documented sensor direction.":"Record actual localized electrical defect and evidence."):ahiCircuit&&next==="circuit_retest"?"Record actual supported correction.":ahiCircuit&&next==="circuit_verify"?"Repeat original applicable test, monitor and fresh scan.":ahi&&choice==="Nozzle defect confirmed; applicable line service reviewed"?"Record nozzle test, defect and applicable line service.":ahi&&next.endsWith("_isolate")?"Record localized defect; review air/fuel contamination before condemning module.":ahi&&next.endsWith("_retest")?"Record actual supported correction.":ahi&&next.endsWith("_verify")?"Record repeat supply and actual response, monitor outcome and fresh status.":next==="egt_no_repair"?"Applicable current no-repair direction and fresh verification; not a component repair.":egt&&next.endsWith("_isolate")?"Record applicable software direction or localized physical defect.":egt&&next.endsWith("_retest")?"Record actual correction or authorized no-repair disposition.":egt&&next.endsWith("_verify")?"Record actual original evaluation and fresh status.":egtCircuit&&next==="circuit_isolate"?"Localize the electrical open or short; temperature deviation alone is not proof.":egtCircuit&&next==="circuit_retest"?"Record actual supported correction.":egtCircuit&&next==="circuit_verify"?"Record repeat electrical evidence.":pm&&next.endsWith("_isolate")?"Record the applicable direction or localized defect.":pm&&next.endsWith("_retest")?"Record actual correction.":pm&&next.endsWith("_verify")?"Record completed PM monitor and repeat result.":next==="normal_recovery"?"Authorized completed recovery and fresh verification; not a component repair.":dpf&&next==="circuit_isolate"?"Document the electrical defect; tube blockage alone is not proof.":dpf&&next==="circuit_retest"?"Record supported correction.":dpf&&next==="circuit_verify"?"Record before/after electrical evidence.":next==="functional_scrInducement_isolate"||next==="functional_soot_isolate"?"Record applicable investigation and supported cause.":next==="functional_scrInducement_retest"?"Record actual correction or authorized normal recovery.":next==="functional_soot_retest"?"Record supported correction.":inlet&&next==="circuit_isolate"?"Applicable service direction or localized circuit defect required.":inlet&&next==="circuit_retest"?"Record the actual correction.":inlet&&next==="circuit_verify"?"Record the original repeat result and readiness.":next==="functional_outletNox_isolate"?"Applicable sensor direction or localized circuit defect required.":next==="functional_outletNox_retest"?"Record the actual correction.":next==="functional_outletNox_verify"?"Record the original repeat result and readiness.":next==="functional_scrEfficiency_isolate"?"Record the actual test and localized defect.":next==="functional_scrEfficiency_retest"?"Record the actual correction.":next==="functional_scrEfficiency_verify"?"Record repeat test and applicable SCR verdict.":next==="def_pressure_isolate"?"Test evidence and defect location required.":next==="def_pressure_test"?"Supported defect and actual correction required.":next==="review"?"Document original test, repair and fresh scan; review before closing.":next==="normal_review"?"Document quantity, repeat readings and fresh scan; not a component repair.":next==="functional_level_retest"?"Record refill or supported correction first.":next==="functional_level_isolate"?"Record the observed loss or supported feedback defect.":next==="circuit_isolate"?"Record the observed location or failed measurement.":next==="circuit_retest"?"Supported defect and actual correction required.":next==="circuit_verify"?"Record the original and repeat measurement.":"";
  return [{choice,next,note}];
 });
 // Group identical destinations and conditions without rewriting the route.
 const inletDestinations={circuit_confirm:"Confirm NOx1 status & service direction",circuit_inspect:"Inspect inlet connector and harness",circuit_test:"Test external power, return & network",circuit_isolate:"Carry out supported correction",circuit_retest:"Repeat original applicable check",circuit_verify:"Verify readiness & fresh scan"};
 const dpfDestinations={circuit_confirm:"Confirm DPF pressure sensor & circuit",circuit_inspect:"Inspect connector and harness",circuit_test:"Test actual pressure sensor circuit",circuit_isolate:"Correct proven electrical defect",circuit_retest:"Repeat failed electrical measurement",circuit_verify:"Verify pressure feedback & fresh scan"};
 const egtDestinations={circuit_confirm:"Confirm sensor 3 circuit and exact code",circuit_inspect:"Inspect sensor connector and harness",circuit_test:"Test applicable EGT sensor 3 circuit",circuit_isolate:"Correct localized electrical defect",circuit_retest:"Repeat failed electrical measurement",circuit_verify:"Verify EGT feedback & fresh scan"};
 const ahiDestinations={circuit_confirm:"Confirm exact AHI circuit",circuit_inspect:"Inspect AHI connector & harness",circuit_test:"Test documented AHI circuit",circuit_isolate:"Correct supported circuit defect",circuit_retest:"Repeat original electrical check",circuit_verify:"Verify original monitor & fresh scan"};
 const destination=next=>ahiCircuit&&ahiDestinations[next]?ahiDestinations[next]:egtCircuit&&egtDestinations[next]?egtDestinations[next]:dpf&&dpfDestinations[next]?dpfDestinations[next]:inlet&&inletDestinations[next]?inletDestinations[next]:defFlowDestinations[next];
 const groups=new Map();
 for(const row of rows){
  const key=row.next+"|"+row.note;
  const group=groups.get(key)||{...row,choices:[]};
  group.choices.push(row.choice);groups.set(key,group);
 }
 const box='padding:8px 10px;border:1px solid currentColor;border-radius:8px;overflow-wrap:anywhere;min-width:0;font-size:.88em;line-height:1.35';
 return '<details class="ik-step-reference ik-def-decision-flow"'+(fuelMechanical||fuelCircuit||reference||turbo||boost||scr||outlet||inlet||dpf||induce||soot||pm||egt||egtCircuit||ahi||ahiCircuit?'':' open')+'><summary>Diagnostic flowchart · result → next step</summary><figure aria-label="'+(fuelMechanical?"Common-rail pressure and performance flowchart":fuelCircuit?"Common-rail control diagnostic flowchart":reference?"Reference and barometric diagnostic flowchart":turbo?"Turbo and feedback diagnostic flowchart":boost?"Boost diagnostic flowchart":ahi||ahiCircuit?"AHI diagnostic flowchart":egt||egtCircuit?"EGT diagnostic flowchart":pm?"PM sensor diagnostic flowchart":dpf||soot?"DPF diagnostic flowchart":outlet||inlet?"NOx diagnostic flowchart":scr||induce?"SCR diagnostic flowchart":"DEF diagnostic flowchart")+'" style="margin:12px 0 4px"><div style="display:grid;grid-template-columns:minmax(0,1fr) 18px minmax(0,1fr);gap:6px;align-items:center"><strong style="font-size:.8em">TEST RESULT</strong><span></span><strong style="font-size:.8em">NEXT STEP</strong>'+[...groups.values()].map(row=>'<div style="'+box+'">'+row.choices.map(item=>'<div>'+esc(item)+'</div>').join('<div style="margin:3px 0;font-size:.8em">OR</div>')+'</div><span aria-hidden="true" style="text-align:center;font-weight:700">→</span><div data-next-step="'+esc(row.next)+'" style="'+box+';border-color:'+(row.next==="hold"?"#a97838":"#647b83")+'"><strong>'+esc(destination(row.next))+'</strong>'+(row.note?'<div style="font-size:.92em;margin-top:4px">'+esc(row.note)+'</div>':'')+'</div>').join("")+'</div><figcaption style="font-size:.8em;margin-top:8px">Possible paths only. Actual progression requires the recorded observation, applicable OEM criteria and supporting evidence.</figcaption></figure></details>';
}
export function renderStepActions(step={}){
 let short=step.visualType==="egr_flow"?egrActions[step.id]:step.visualType==="egt1_plausibility"?egtActions[step.id]:legacyRepairActions[step.id];
 if(step.fuelMechanicalFocus){
  const phase=step.id.split("_").at(-1),kind=step.fuelMechanicalKind,crank=kind==="crank",leak=kind==="leak";
  short={confirm:[crank?"Confirm crank/no-start versus no-crank and supported starting conditions.":leak?"Check oil level/dilution and external fuel leakage before operation.":"Confirm actual pumping channel and assembled camshaft architecture.","Confirm exact code, VIN and current authorized procedure."],compare:[crank?"Record actual supply and requested/actual rail pressure with current minima and tracking tolerance.":leak?"Record actual oil/leak evidence, monitor status and test availability.":"Record actual low-side, electrical and pumping contribution results.","Use actual criteria; an unavailable or blocked test is not a pass."],first:[crank?"Inspect actual fuel delivery, restriction, vent and prime.":leak?"Localize actual leak or contamination; stop operation if unsafe.":"Prove actual supply or documented electrical defect.","Use current permitted tests only."],second:[crank?"Confirm feedback, enable and applicable pressure generation / leak test.":leak?"Check OEM monitor/software scope and independent physical leak result.":"Confirm actual pumping contribution and authorized cam-lobe inspection.","Never diagnose from the code alone."],isolate:["Correct the proven cause or current authorized service direction.","Follow fuel-system safety and cleanliness requirements."],retest:[crank?"Repeat actual supply and rail pressure with current criteria.":leak?"Repeat independent physical leak test and oil/fuel safety assessment.":"Repeat the actual pumping contribution and original performance test.","Record actual result and explicit completed pass/fail/not run."],verify:["Save fresh exact status, original complaint and independent test evidence.",leak?"A removed monitor is not a passing test; document current OEM removal applicability.":"Record completed monitor verdict; keep independent faults open."]}[phase]||short;
 }
 if(step.fuelCircuitFocus){
  const phase=step.id.split("_").at(-1),relief=step.fuelCircuitChannel==="ePRV";
  short={confirm:["Confirm exact DTC and actual "+step.fuelCircuitChannel+" channel / current wiring.",relief?"Confirm installed relief hardware and current VIN-specific direction.":"Confirm the exact current suffix definition; do not assume pinout."],compare:["Record actual circuit finding, test criterion and leak-test permission.","A PTT exception is not a leak result."],first:[relief?"Prove external wiring defect or record current authorized relief service direction.":"Check actual documented connector, harness, supply and command state.","Record measured result and applicable limit; no external voltage."],second:["Confirm external circuits before component or ECU testing.","Use current OEM pinpoint test; record actual result."],isolate:["Correct proven cause or applicable authorized service direction.",relief?"Confirm required hardware and software configuration.":"Restore connections according to current OEM repair procedure."],retest:["Repeat original authorized circuit test and monitor.","Record actual repeat criterion and explicit pass/fail/not run."],verify:["Save fresh exact scan and completed monitor verdict.","Verify fuel pressure or leakage independently; never bypass prerequisite."]}[phase]||short;
 }
 if(step.referenceFocus){
  const phase=step.id.split("_").at(-1),supply=step.referencePrefix==="referenceSupply";
  const actions=supply?{confirm:["Identify group "+step.referenceGroup+" on actual current wiring.","Confirm exact code, related faults and safe test condition."],compare:["Measure documented reference point; record actual and current limits in volts.","Check loaded ECU supply/return; if inaccessible, choose authorized source test."],first:["Inspect documented branches and isolate only as authorized.","Record before/after and localized defect; never inject voltage."],second:["Check loaded source/return and event data.","Use current OEM fault trace; no automatic module replacement."],isolate:["Correct only the proven cause; restore every branch."],retest:["Repeat actual voltage with all branches restored and current limits."],verify:["Save fresh original monitor and affected sensor plausibility; keep independent faults open."]}:{confirm:["Confirm internal versus external BARO sensing.","Confirm current authorized procedure."],compare:["Compare actual BARO to independent absolute ambient pressure in matching units.","Use ECU-level path if feedback is unavailable."],first:["Check loaded ECU power/return and only documented external sensing boundary."],second:["Use authorized ECU-level monitor.","Never open or probe internal circuits."],isolate:["Correct documented cause; complete required setup."],retest:["Repeat independent absolute pressure comparison with current allowed difference and original monitor."],verify:["Save fresh monitor, scan and complaint outcome."]};
  short=actions[phase]||short;
 }
 if(step.turboFocus){
  const phase=step.id.split("_").at(-1),kind=step.turboPrefix;
  short={
   confirm:["Save exact ECU/code, installed architecture and current OEM procedure.","Review related faults and safe setup."],
   compare:kind==="turbo"?["Review actual travel and status trace, not the test completion icon.","Record command and actual position, boost and monitor. If approved graph omits command, enter graph-only and document actual trace/status."]:kind==="turboComm"?["Confirm actuator and other subnet device availability.","Record actual loaded supply and interface findings."]:["Compare actual MAP and approved reference in matching absolute units.","Record conditions and feedback/circuit finding."],
   first:kind==="turbo"?["Prove supply and interface, then distinguish installed and authorized unloaded actuator response.","Inspect cooled assembly for applicable coolant leakage and software direction."]:kind==="turboComm"?["Inspect fuse, terminals and cooled actuator connector.","Test documented loaded feed and return."]:["Inspect the sensing ports and seals.","Compare actual pressure with the approved reference."],
   second:kind==="turbo"?["If position tracks, investigate air-path leakage, restriction or pressure feedback.","Prove the localized boundary."]:kind==="turboComm"?["Confirm actual engine subnet type and device availability.","Use approved branch/interface isolation."]:["Check correct sensor identity, supply, return and signal using current wiring.","Prove the localized circuit defect."],
   isolate:["Document the proven defect and actual correction.","Follow applicable installation and calibration requirements."],
   retest:["Repeat the original authorized test under comparable conditions.","Record actual repeat observations and original monitor result."],
   verify:["Save fresh exact DTC/monitor and complaint outcome.","Keep independent faults open."]
  }[phase]||short;
 }
 if(step.boostFocus){
  short={
   functional_boost_confirm:["Save exact ECU/code, events and engine/turbo configuration.","Confirm current OEM procedure and safe setup; a gauge reading alone does not prove underboost."],
   functional_boost_compare:["Record estimated and actual pressure in matching units and the same absolute or gauge basis.","Record load, speed, monitor status and feedback credibility."],
   functional_boost_first:[step.boostFocus==="P029900"?"Inspect intake/charge-air and exhaust path; test applicable turbo response.":"Evaluate the installed turbo-control architecture and commanded versus actual response without inducing overboost.","Prove the localized defect under the applicable test."],
   functional_boost_second:["Compare approved pressure reference with scan feedback.","Check documented sensor/control circuit and relevant software as indicated."],
   functional_boost_isolate:["Record proven defect and actual correction.","Follow current installation, calibration and safety requirements."],
   functional_boost_retest:["Repeat the approved original comparison under safe conditions.","Record actual pressure pair, basis and monitor result."],
   functional_boost_verify:["Save fresh scan, original monitor and complaint outcome.",step.boostFocus==="P029900"?"Record applicable downstream DPF risk disposition; keep independent faults open.":"Keep independent faults open."]
  }[step.id]||short;
 }
 if(step.egrFocus){
  short={
   functional_egr_confirm:["Save exact ECU/code, scan, engine and turbo architecture.","Confirm applicable OEM operation and safe setup; review related temperature/boost/pressure faults."],
   functional_egr_compare:["Secure truck and provide ventilation.","Record applicable closed-valve versus activated flow response, or current equivalent; compare valve, differential pressure, temperature and turbo data.","Use only the applicable limits."],
   functional_egr_first:[step.egrFocus==="P040200"?"Check valve sealing, response and charge-air leakage as supported by the test.":"Distinguish valve response from cooler/flow restriction.","Shut down and cool before inspecting; record the localized finding."],
   functional_egr_second:["Check cooled venturi and sensing ports for obstruction or moisture.","Compare pressure/temperature feedback, inspect connections and use the applicable sensor/circuit test."],
   functional_egr_isolate:["Correct only the proven defect; record actual work.","Check sensor generation, applicable installation and learning requirements."],
   functional_egr_retest:["Repeat the original approved comparison under equivalent conditions.","Record actual response and original monitor result."],
   functional_egr_verify:["Save fresh exact DTC/monitor result and complaint outcome.","Keep independent faults open."]
  }[step.id]||short;
 }
 if(step.regen43Evidence){
  short={
   after_regen43_review:["Confirm the PTT result and current VIN-specific procedure.","Review scan and enable conditions for EGT sensors, coolant level, AHI, VGT, boost and injection.","Investigate any related active or recurring fault, including an inactive fault that returned. Use the existing fault queue.","Record actual findings and correction status. Do not regenerate with unresolved enables; never open a hot coolant system."],
   after_regen43_retest:["Confirm the cause, actual repair and current enable conditions.","Run only the authorized routine in safe conditions. Record completion and temperature response.","Save fresh fault scan; if Error 43 or related conditions return, continue diagnosis."]
  }[step.id]||short;
 }
 if(step.ahiPressureFocus==="P20DE00"){
  short={
   functional_ahiPressure_confirm:["Confirm current exact fault and installed AHI pressure sensor.","Identify current approved pressure reference and safe test conditions."],
   functional_ahiPressure_compare:["Inspect fuel/filter, air supply/coalescing filter, air/fuel lines and leaks.","If safe, record actual pressure and scan feedback at equivalent approved conditions.","Stop for unsafe fuel delivery, heat or leakage."],
   functional_ahiPressure_first:["Localize actual restriction, leak, air supply, nozzle or line concern.","Before module correction, record actual module test and upstream air/fuel contamination review."],
   functional_ahiPressure_second:["Use documented pressure sensor and circuit tests; compare supply, return and signal as applicable.","Prove actual feedback defect rather than assuming low pressure means bad sensor."],
   functional_ahiPressure_isolate:["Correct only the localized defect; record actual work."],
   functional_ahiPressure_retest:["Repeat actual versus reported pressure under equivalent approved conditions.","Record original monitor and fresh status."],
   functional_ahiPressure_verify:["Verify original pressure feedback/monitor and fresh scan; keep separate faults open."]
  }[step.id]||short;
 }
 if(step.ahiCircuitFocus){
  const sensor=step.visualType==="ahi_pressure_sensor_circuit",mode=step.ahiCircuitMode,component=step.ahiCircuitComponent||"AHI control",faultMode=mode==="high"?"unintended high potential or open/return concern":mode==="low"?"low potential, short to return or loss of supply":mode==="open"?"open/high resistance or terminal contact concern":"the exact circuit failure mode specified by the current OEM test";
  short={
   circuit_confirm:["Save exact active/Confirmed status and applicable current diagram/test.","Confirm installed "+component+" architecture; circuit fault is not a hydraulic verdict.",...(step.ahiCircuitDefinitionConflict?["Published label high and suffix 13 differ. Record current exact OEM definition before testing."]:mode==="open"?["Confirm the open-circuit candidate against the current exact fault definition."]:[])],
   circuit_inspect:["Cool and safely isolate truck. Inspect documented connector, terminal fit, chafe and corrosion.","Record a localized defect if found."],
   circuit_test:sensor?["Compare applicable supply, return and signal; localize "+faultMode+".",step.ahiCircuitServiceDirection?"If current Mack sensor service direction applies, record actual external checks and that direction.":("Use the current "+(step.ahiCircuitMake==="volvo"?"Volvo":"Mack")+" approved sensor test; no direct replacement direction for this exact code.")]:["Check actual command/enable and circuit response at the documented points.","Localize "+faultMode+" as specified. Prove feeds/returns and wiring before module correction."],
   circuit_isolate:[step.ahiCircuitServiceDirection?"Correct only supported wiring/component defect or applicable documented sensor direction.":"Correct only the documented wiring or component defect.","Follow safe isolation and current installation requirements."],
   circuit_retest:["Repeat original applicable circuit check and record before/after results."],
   circuit_verify:["Confirm valid feedback or control response, original monitor and fresh scan."]
  }[step.id]||short;
 }
 if(step.ahiFocus){
  const actions={
   functional_ahiFuel_confirm:["Save exact EMS active/Confirmed status, related fuel codes and event data.","Confirm installed AHI hardware, flow type and current procedure; cool and secure truck."],
   functional_ahiFuel_compare:["Check fuel level/quality, filter type/service, leaks, restriction and air ingress.","Measure fuel supply at approved points; if supply passes, check actual AHI command and response."],
   functional_ahiFuel_first:["Localize fuel contamination, filter/seal, air ingress or supply-line defect.","If supply passes after further checks, record the result before module tests."],
   functional_ahiFuel_second:["Use the applicable AHI test to isolate module, line or circuit.","Before condemning the module, evaluate upstream air and fuel contamination."],
   functional_ahiPurge_confirm:["Save exact EMS active/Confirmed status and related codes.","Confirm purge-air plumbing and nozzle flow type; cool exhaust and isolate safely."],
   functional_ahiPurge_compare:["Check purge air line for oil, moisture, debris, leaks and restriction; confirm correct coalescing filter.","Measure air supply; if it passes, confirm an issued purge command and actual response.","Check fuel aeration by the applicable approved procedure if indicated."],
   functional_ahiPurge_first:["Localize air supply/regulator, restriction, contamination or leakage.","Verify air-dryer cartridge; depressurize before disconnection."],
   functional_ahiPurge_second:["Use the applicable purge test; missing command is not a stuck valve.","Localize module, passage or electrical defect; review air and fuel contamination before module replacement."],
   functional_ahiFuel_isolate:["Correct only the supported defect; record actual work.","Follow applicable cleaning, priming and leak checks."],
   functional_ahiPurge_isolate:["Correct only the documented air, passage, module or electrical defect.","Follow approved isolation, cleaning and leak checks."],
   functional_ahiFuel_retest:["Repeat supply and actual AHI response at comparable approved conditions.","Record fresh status and original monitor verdict."],
   functional_ahiPurge_retest:["Repeat approved air pressure and purge command/response.","Record fresh status and monitor verdict; no forced regeneration."],
   functional_ahiFuel_verify:["Verify original complaint, completed monitor and fresh scan.","Keep independent remaining faults open."],
   functional_ahiPurge_verify:["Verify original purge complaint, completed monitor and fresh scan.","Keep independent DPF, SCR and fuel faults open."]
  };
  short=actions[step.id]||short;
  const phase=step.id.split("_").at(-1);
  const mode={
   P24F600:{confirm:"Stuck open: review unintended continued purge.",compare:"Under the approved test, record off command and actual purge shutoff.",second:"Distinguish failed module shutoff from nozzle, passage or circuit defect. Record nozzle test and applicable line service if implicated.",retest:"Verify commanded purge and actual shutoff."},
   P20CF7A:{confirm:"Stop testing if uncontrolled fuel delivery or unsafe exhaust heat is suspected.",compare:"If safe under the applicable test, record off command and actual unintended delivery or failed shutoff.",second:"Localize abnormal actual fuel delivery with the off command; stop if uncontrolled fuel delivery is suspected.",retest:"Verify commanded fuel delivery and normal shutoff."},
   P20D000:{confirm:"Identify the actual seventh-injector nozzle and module.",compare:"Record an issued delivery command and absent or insufficient response; no command is not a plugged injector.",second:"Isolate module, nozzle, line or circuit using the approved delivery test; record nozzle test and applicable line service if implicated.",retest:"Verify actual commanded fuel delivery and normal shutoff."}
  }[step.ahiFocus]?.[phase];
  if(mode&&short)short=[mode,...short];
 }
 if(step.egtCircuitFocus){
  const actions={
   circuit_confirm:["Confirm installed sensor 3, exact code and relevant circuit diagram.","Save scan readings and related faults. This is open/short to supply, not a plausibility-only fault."],
   circuit_inspect:["Cool and secure truck per the OEM procedure.","Inspect the connector and harness for terminal damage, corrosion, heat and chafing."],
   circuit_test:["Use the applicable sensor test and isolated signal/return checks.","Check for open or short to supply at documented test points; never resistance-test an energized circuit.","Record the failed test and location."],
   circuit_isolate:["Correct the localized sensor, connector or wiring defect.","Prove relevant controller feeds, grounds and circuit integrity before considering ACM replacement."],
   circuit_retest:["Repeat the failed electrical measurement under comparable conditions.","Record before/after evidence and check valid temperature feedback."],
   circuit_verify:["Confirm valid EGT feedback and fresh scan.","Keep independent faults open; no forced regeneration."]
  };
  short=actions[step.id]||short;
 }
 if(step.dpfPressureFocus){
  const actions={
   circuit_confirm:["Confirm exact sensor location, reporting controller and circuit diagram.","Save pressure reading and related reference/temperature faults.","An electrical open does not establish DPF restriction."],
   circuit_inspect:["Cool and safely isolate exhaust as required.","Inspect connector and harness for heat, chafe, corrosion and loose terminals."],
   circuit_test:["Use applicable supply, return, signal and approved sensor tests.","If pressure is suspect, inspect cooled sensing tubes and ports for blockage, leaks, kinks or incorrect routing.","Record the actual failed electrical test; a plugged tube alone does not establish an open."],
   circuit_isolate:["Localize the supported electrical defect and record actual correction.","Prove feed, return and circuit integrity before considering controller failure."],
   circuit_retest:["Repeat the failed electrical test under comparable conditions.","Record before/after results and valid pressure feedback."],
   circuit_verify:["Verify pressure feedback and fresh scan.","Assess soot/restriction separately if indicated; do not force regeneration."]
  };
  short=actions[step.id]||short;
 }
 if(step.aftertreatmentFocus==="P103C00"||step.aftertreatmentFocus==="P24A400"||step.dpfFunctionalMake){
  const actions={
   functional_scrInducement_confirm:["Save current SCR faults and warning/derate.","Confirm installed emissions system and current procedure."],
   functional_scrInducement_compare:["Record actual SCR monitor evidence and inducement status.","If related SCR faults remain, review their applicable tests; reuse still-current findings as reference."],
   functional_scrInducement_first:["Use the existing SCR efficiency investigation; check DEF delivery, NOx and monitor conditions.","Record the supported cause; do not repeat a completed repair."],
   functional_scrInducement_second:["Check remaining active faults, monitor completion and OEM recovery criteria.","Record the actual recovery result; no bypass or replacement from pending recovery alone."],
   functional_scrInducement_isolate:["Record the supported underlying correction already performed or make the applicable repair.","Do not replace parts solely to remove inducement."],
   functional_scrInducement_retest:["Repeat applicable SCR monitor and authorized recovery assessment.","Record the actual warning/derate outcome."],
   functional_scrInducement_verify:["Record fresh scan and original warning/derate status.","Normal recovery is not a component repair."],
   functional_soot_confirm:["Save soot estimate, pressure/temperature faults and regeneration inhibit/history.","Confirm OEM safe service limits; do not force regeneration."],
   functional_soot_compare:["Check soot estimate and DPF differential pressure at the approved operating conditions.","Validate pressure sensor and cooled sensing tubes before judging restriction.","Record observed pressure, soot and test conditions."],
   functional_soot_first:["Investigate regeneration inhibit, air management, exhaust and applicable software.","Follow current soot-load service direction; never force regeneration without authorization."],
   functional_soot_second:["Check pressure sensor reference and approved response.","Inspect cooled tubes/ports for blockage, leakage, kinks, condensate and routing.","Verify temperature and soot-monitor inputs before condemning the DPF."],
   functional_soot_isolate:["Correct only the supported cause under OEM soot-service direction.","Do not reset soot history without authorized completed service."],
   functional_soot_retest:["Repeat the applicable DPF assessment under comparable approved conditions.","Record soot, pressure and monitor outcome."],
   functional_soot_verify:["Record fresh scan and original complaint/monitor outcome.","Keep unsafe or incomplete cases open."]
  };
  short=(step.dpfFunctionalMake?{
   functional_soot_confirm:["Confirm the exact reporting ECU, installed pressure-sensing layout and current DPF procedure.","Review the applicable bulletin and safe soot-service restrictions."],
   functional_soot_compare:["Compare pressure response, engine conditions and available soot data.","Review cooled pressure tubes and fitting integrity under applicable OEM directions; a guided No Fault Found is not verification."],
   functional_soot_first:["Determine why restriction or soot loading exists; investigate regeneration permission and temperature response using current procedure.","Do not force regeneration or change parts from the code."],
   functional_soot_second:["Use approved pressure-sensor and circuit tests; document sensing passage and fitting condition.","Where K18013154 applies, check leakage, thread damage and specified tightness even if guided diagnosis passed."],
   functional_soot_isolate:["Correct only the localized sensing, restriction or regeneration defect.","Use current authorized procedures; never bypass emissions controls or reset soot without completed service."],
   functional_soot_retest:["Repeat the original pressure or soot assessment under comparable approved conditions.","Record original monitor and repeat sensing-path result."],
   functional_soot_verify:["Record fresh exact fault status and original monitor/complaint outcome.","Review the related pressure or soot code separately."]
  }[step.id]:null)||actions[step.id]||short;
 }
 if(step.pmFocus){
  const actions={
   functional_pmTip_confirm:["Save exact P1031 status, Confirmed flag and related faults.","Identify emissions and SCR layout; check applicable software direction."],
   functional_pmTip_compare:["For applicable KC-274, review PI0883 first; if not applicable, FSB 284-067.","Record calibration, status and any related sensor/circuit concern."],
   functional_pmTip_first:["Identify the authorized software correction and affected module.","Confirm programming prerequisites; record the result before correction."],
   functional_pmTip_second:["With exhaust cool, check installation, orientation and harness.","Use current sensor repair direction or localize the external failure; no internal probing."],
   functional_pmRegen_confirm:["Save P24D1 status and OEM Confirmed flag.","Confirm downstream PM sensor; this is not a DPF service regeneration fault."],
   functional_pmRegen_compare:["Check OEM sensor direction, readiness and related electrical faults.","Review previous repairs and applicable contamination history."],
   functional_pmRegen_first:["Confirm current repair direction and actual sensor status.","Record applicable contamination and external circuit review."],
   functional_pmRegen_second:["Use applicable external power, return and communication tests.","Record the failed check and location; do not probe internal sensing elements."],
   functional_pmRegen_contamination:["Cool exhaust; confirm actual build, routing and installed pipe/clamp configuration.","Check applicable contamination direction before ordering hardware."],
   functional_pmTip_isolate:["Carry out the documented software, sensor or circuit correction once.","Record the actual correction."],
   functional_pmRegen_isolate:["Correct the supported sensor, circuit or contamination cause.","Record the actual correction and required installation checks."],
   functional_pmTip_retest:["Repeat the applicable PM sensor evaluation.","Record fresh status, sensor readiness and completed monitor."],
   functional_pmRegen_retest:["Repeat the PM sensor monitor under applicable conditions.","Record readiness, completed monitor and fresh fault status; no forced DPF regeneration."],
   functional_pmTip_verify:["Record fresh scan and original PM monitor outcome.","Keep remaining faults independent."],
   functional_pmRegen_verify:["Record fresh scan and original PM monitor outcome.","Keep DPF, SCR and other faults independent."]
  };
  short=actions[step.id]||short;
 }
 if(step.inletNoxFocus){
  const actions={
   circuit_confirm:["Save exact NOx1 status including Active/Confirmed.","Confirm inlet sensor identity and applicable OEM direction.","If current internal-failure direction applies, document it; otherwise inspect the external circuit."],
   circuit_inspect:["Inspect documented connector and harness for heat, rubbing, corrosion or terminal damage.","Record visible defects or move to the applicable circuit test."],
   circuit_test:["Use the designated smart-sensor supply, return and network check.","Record the actual failed external test and its location.","Do not resistance-test internal sensing elements or apply external power."],
   circuit_isolate:["Carry out the authorized sensor or proven external circuit repair.","Record the actual correction and required setup."],
   circuit_retest:["Repeat the original applicable check under required conditions.","Record NOx1 readiness and repeat result."],
   circuit_verify:["Record fresh scan and original fault outcome.","Keep any outlet, SCR or communication fault independent."]
  };
  short=actions[step.id]||short;
 }
 if(step.outletNoxFocus){
  const actions={
   functional_outletNox_confirm:["Save the original EMS scan and Active/Confirmed status.","Confirm downstream NOx2 identity, emissions and current OEM procedure.","Do not swap sensors or cut their harnesses."],
   functional_outletNox_compare:step.outletNoxFocus==="P225E00"?["Run the applicable NOx evaluation for the confirmed emissions level.","Record outlet readiness, actual test verdict and current service direction.","If only inlet fails, keep the outlet fault open."]:["Review the applicable OEM internal-failure category and current Active/Confirmed status.","Record the current service direction, or related supply/communication findings.","Do not condemn the sensor from inactive status alone."],
   functional_outletNox_second:["Inspect outlet connector and harness for heat, chafe, contamination and terminal damage.","Use the approved power, return and data-link tests.","Record the actual failed test and defect location; no internal-element resistance tests."],
   functional_outletNox_isolate:["Carry out the supported sensor or external circuit correction.","Record what was repaired; follow required setup procedures."],
   functional_outletNox_retest:["Repeat the original applicable check under the required conditions.","Record the outlet readiness and repeat result."],
   functional_outletNox_verify:["Record a fresh scan and original fault outcome.","Keep other NOx, SCR and communication faults independent."]
  };
  short=actions[step.id]||short;
 }
 // Existing saved plans may retain earlier instruction text. Display the same
 // basic recommendations without resetting previously recorded case evidence.
 if(step.defLeakStepwise)return renderActionList(step.instruction);
 if(["def_pressure_confirm","def_pressure_test"].includes(step.id)){
  const recommendations=step.id==="def_pressure_confirm"?defPressureInspectionActions:defPressureOperationActions;
  const instruction=String(step.instruction||step.copy||"");
  const missing=recommendations.filter(action=>!instruction.includes(action));
  return renderActionList([instruction,...missing].filter(Boolean).join(" "))+renderDefDecisionFlowchart(step);
 }
 if(!short)return renderActionList(step.instruction??step.copy)+renderDefDecisionFlowchart(step);
 return '<ol class="ik-action-list" aria-label="What to do">'+short.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ol><details class="ik-step-reference"><summary>Full test instructions &amp; applicability</summary>'+renderActionList(step.instruction)+'</details>'+renderDefDecisionFlowchart(step);
}

const egtFields=[["ambient","Ambient reference"],["sensor1","EGT sensor 1"],["comparison","Comparison EGT sensor"]];
const finiteReading=value=>value!==null&&value!==undefined&&String(value).trim()!==""&&Number.isFinite(Number(value))?Number(value):null;
export function egtTemperatureDifferences(values={}){
 const a=finiteReading(values.ambient),s=finiteReading(values.sensor1),b=finiteReading(values.comparison);
 return {ambient:a===null||s===null?null:Math.abs(s-a),comparison:b===null||s===null?null:Math.abs(s-b)};
}
export function convertEgtReading(value,from,to){
 const n=finiteReading(value);if(n===null)return "";
 return String(Number((from===to?n:to==="C"?(n-32)*5/9:n*9/5+32).toFixed(2)));
}
export function renderEgtMeasurementPanel(step={},measurements={}){
 if(step.visualType!=="egt1_plausibility"||!["functional_egt_compare","functional_egt_retest"].includes(step.id))return "";
 const data=measurements.temperatureComparison||{},unit=data.unit==="C"?"C":"F";
 return '<section class="ik-egt-readings" aria-label="EGT temperature readings"><h3>Record scan-tool temperatures</h3><p class="small">Enter actual temperatures when the applicable procedure calls for a comparison. Leave blank for an OEM-authorized software/status-only review.</p><div class="ik-egt-unit"><label for="egtUnit">Temperature unit</label><select id="egtUnit"><option value="F" '+(unit==="F"?"selected":"")+'>°F</option><option value="C" '+(unit==="C"?"selected":"")+'>°C</option></select></div>'+egtFields.map(([id,label])=>'<div class="ik-egt-field"><label for="egt_'+id+'">'+label+'</label><input id="egt_'+id+'" type="number" step="any" inputmode="decimal" value="'+esc(finiteReading(data[id])??"")+'" placeholder="Not measured"></div>').join("")+'<div class="field"><label for="egtComparisonSensor">Comparison sensor ID / location</label><input id="egtComparisonSensor" value="'+esc(data.comparisonSensor||"")+'" placeholder="As shown in scan tool"></div><div class="field"><label for="egtReferenceCondition">Reference test condition / OEM specification used</label><input id="egtReferenceCondition" value="'+esc(data.referenceCondition||"")+'" placeholder="Cold soak duration, key state, tolerance reference"></div><div id="egtDifferences" class="ik-egt-differences" aria-live="polite"></div><p class="small">Differences are not an automatic pass/fail. Use the current OEM tolerance and test conditions.</p></section>';
}
function getEgtValues(root){
 const unit=root.querySelector("#egtUnit");if(!unit)return null;
 return {unit:unit.value,...Object.fromEntries(egtFields.map(([id])=>[id,finiteReading(root.querySelector("#egt_"+id).value)])),comparisonSensor:root.querySelector("#egtComparisonSensor").value.trim(),referenceCondition:root.querySelector("#egtReferenceCondition").value.trim()};
}
export function bindEgtMeasurementPanel(root){
 const unit=root.querySelector("#egtUnit");if(!unit)return;
 let previous=unit.value;
 const refresh=()=>{const data=getEgtValues(root),delta=egtTemperatureDifferences(data),fmt=n=>n===null?"—":n.toFixed(1)+"°"+data.unit;
 root.querySelector("#egtDifferences").innerHTML='<div><span>Sensor 1 vs. ambient</span><strong>'+fmt(delta.ambient)+'</strong></div><div><span>Sensor 1 vs. comparison</span><strong>'+fmt(delta.comparison)+'</strong></div>';};
 for(const [id] of egtFields)root.querySelector("#egt_"+id).addEventListener("input",refresh);
 unit.addEventListener("change",()=>{for(const [id] of egtFields){const input=root.querySelector("#egt_"+id);input.value=convertEgtReading(input.value,previous,unit.value);}previous=unit.value;refresh();});
 refresh();
}
export function readEgtMeasurements(root,manual){
 const data=getEgtValues(root);if(!data)return manual;
 if(egtFields.every(([id])=>data[id]===null)&&!data.comparisonSensor&&!data.referenceCondition)return manual;
 const original=manual&&typeof manual==="object"&&!Array.isArray(manual)?manual:{actual:String(manual??"")};
 const manualActual=String(original.actual??"");
 const values=egtFields.filter(([id])=>data[id]!==null).map(([id,label])=>label+": "+data[id]+" °"+data.unit);
 if(data.comparisonSensor)values.push("Comparison sensor: "+data.comparisonSensor);
 if(data.referenceCondition)values.push("Reference condition: "+data.referenceCondition);
 return {...original,manualActual,temperatureComparison:data,actual:[manualActual,values.join("; ")].filter(Boolean).join("\n")};
}

// Shared export presentation; keep the URL alive briefly so the browser can
// begin downloading before cleanup. Content and filenames remain caller-owned.
export function downloadJson(name,content){
 const url=URL.createObjectURL(new Blob([content],{type:"application/json"}));
 try{
  const a=document.createElement("a");a.href=url;a.download=name;a.click();
 }finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
}

 // Shared evidence presentation; retain the workspace's existing visual class
 // and distinction between recorded findings and verified specifications.
export function renderRecommendationEvidence(recommendation={},workspace="dcc"){
 const wiring=workspace==="wiringhound";
 const trail=(recommendation.evidenceTrail||[]).map(item=>{
  const details=[item.condition&&"Condition: "+item.condition,item.testPoints&&"Test points: "+item.testPoints,item.actual&&"Measured: "+item.actual,item.faultCodes?.length&&"Fault codes: "+item.faultCodes.join(", "),item.notes&&"Notes: "+item.notes].filter(Boolean);
  const tag=wiring?"div":"article",cls=wiring?"similar-item":"case-card";
  const observation=item.observation?'<p><b>Recorded observation:</b> '+esc(item.observation)+'</p>':'<p class="'+(wiring?"notice":"small")+'">Details recorded; no selected observation</p>';
  return '<'+tag+' class="'+cls+'"><b>'+esc(item.stepTitle)+'</b>'+observation+(details.length?'<p>'+esc(details.join(" · "))+'</p>':"")+'</'+tag+'>';
 }).join("");
 if(!trail)return "";
 const caution='<p class="'+(wiring?"notice":"small")+'">These are technician-recorded findings, not independently validated measurements. Confirm test conditions and OEM specifications before acting.</p>';
 return wiring?'<div class="similar-item"><b>FINDINGS USED IN THIS DECISION</b>'+trail+caution+'</div>':'<div class="caution" style="margin-top:12px"><b>FINDINGS USED IN THIS DECISION</b><div class="history">'+trail+'</div>'+caution+'</div>';
}


// A match is a read-only investigation lead, not proof of the same failure.
export function renderSimilarCaseReferences(matches,className="similar-case"){
 return matches.map(match=>{
  const status=match.fieldReference?"Reported field outcome · reference only":match.verified?"Technician-verified outcome":"Outcome not verified";
  const cause=match.verified&&match.rootCause?'<p><b>Recorded cause:</b> '+esc(match.rootCause)+'</p>':"";
  const repair=(match.verified||match.fieldReference)&&match.repairPerformed?'<p><b>Recorded repair:</b> '+esc(match.repairPerformed)+'</p>':"";
  const link=match.fieldReference?"":'<div class="case-actions"><a class="btn" href="./case-vault.html?reference='+encodeURIComponent(match.id)+'" target="_blank" rel="noopener">View reference in Case Vault ↗</a></div>';
  return '<article class="'+esc(className)+'"><div class="similar-case-top"><b>'+esc(match.title)+'</b><span class="case-status">'+esc(status)+'</span></div><p>'+esc(match.complaint||"No complaint recorded")+'</p>'+cause+repair+'<p>'+esc(match.matchReason)+'</p>'+link+'</article>';
 }).join("");
}
