import assert from "node:assert/strict";
import { analyzeDiagnosticCase } from "../js/diagnostic-brain.js";
import {scopeFaultEvidence,currentScanFaults} from "../js/fault-evidence-scope.js";
import { getP016F00Guidance } from "../js/fault-guidance-routing.js";
import { getMackP205B64Guidance } from "../js/oem-fault-guidance.js";
import { workflows, createSession, recordStep, evaluateSession } from "../js/diagnostic-engine.js";

const electricalSteps = [
  {id:"baseline",title:"Baseline"},
  {id:"resistance",title:"Resistance"},
  {id:"addon",title:"Add-on isolation"},
  {id:"verify",title:"Verify"},
  {id:"network_supply",title:"Controller supplies"},
  {id:"network_identity",title:"Identify data link"},
  {id:"network_specific",title:"Link-specific procedure"}
];
const powertrainSteps = [
  {id:"complaint",title:"Define complaint"},
  {id:"inspect",title:"Inspect"},
  {id:"verify",title:"Verify"}
];
const base = {workflowId:"j1939_network",vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},entries:{}};
const empty = analyzeDiagnosticCase(base,electricalSteps);
assert.equal(empty.status,"ready-to-start");
assert.equal(empty.recommendation.stepId,"baseline");
assert.equal(empty.specialist.id,"wiringhound");
assert.equal(empty.evidence.stagesWithObservations,0);
assert.equal(empty.vehicleContext.platformId,"mack-volvo");
assert.equal(empty.vehicleContext.engineFamilyId,"mack-mp8");
assert.equal(empty.vehicleContext.applicabilityStatus,"unverified");
assert.ok(empty.vehicleContext.missingIdentityFields.includes("engineManufacturer"));

const measuredOnly = analyzeDiagnosticCase({...base,currentStep:0,entries:{baseline:{measurements:{actual:"0.4 V",condition:"Key ON"}}}},electricalSteps);
assert.equal(measuredOnly.status,"evidence-needed");
assert.match(measuredOnly.limitations.join(" "),/no result has been inferred/i);

const branch = analyzeDiagnosticCase({...base,entries:{baseline:{choice:"Multiple modules offline",updatedAt:"2026-11-16T10:00:00Z",measurements:{actual:"0.4 V",testPoints:"CAN H to ground"}}}},electricalSteps);
assert.equal(branch.recommendation.stepId,"network_supply");
assert.equal(branch.evidence.stagesWithObservations,1);
assert.equal(branch.evidence.stagesWithMeasurements,1);
assert.ok(branch.caution.length>20);
assert.match(branch.recommendation.explanation,/Multiple modules offline/);
assert.match(branch.recommendation.explanation,/0.4 V/);
assert.match(branch.recommendation.explanation,/CAN H to ground/);
assert.equal(branch.recommendation.evidenceTrail.length,1);
assert.equal(branch.recommendation.latestFinding.stepTitle,"Baseline");

const history = analyzeDiagnosticCase({
  ...base,currentStep:2,
  entries:{
    baseline:{choice:"Multiple modules offline",updatedAt:"2026-11-16T10:00:00Z",measurements:{condition:"Key ON",testPoints:"CAN H to ground",actual:"0.4 V"},notes:"Both controllers dropped offline"},
    resistance:{choice:"Approximately 60Ω under this test setup",updatedAt:"2026-11-16T11:00:00Z",measurements:{condition:"Key OFF",testPoints:"CAN H to CAN L",actual:"60 ohms"},notes:"ELD still connected"}
  }
},electricalSteps);
assert.equal(history.recommendation.stepId,"network_identity");
assert.equal(history.recommendation.evidenceTrail.length,2);
assert.match(history.recommendation.explanation,/Approximately 60Ω/);
assert.match(history.recommendation.explanation,/60 ohms/);
assert.match(history.recommendation.explanation,/Key OFF/);
assert.match(history.recommendation.explanation,/Resistance/);

const missingVehicle = analyzeDiagnosticCase({workflowId:"light_inop",vehicle:{},entries:{}},electricalSteps);
assert.deepEqual(missingVehicle.vehicleContext.missing,["make","model","engine"]);
assert.equal(missingVehicle.specialist.id,"wiringhound");
assert.match(missingVehicle.limitations.join(" "),/Vehicle context is incomplete/);

const engineLowPowerSystem = analyzeDiagnosticCase({
  workflowId:"engine_power_loss",
  vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},
  complaint:"Low engine power under load with an engine derate",
  entries:{}
},powertrainSteps);
assert.equal(engineLowPowerSystem.specialist.id,"powertrain");

const vehiclePowerLossSystem = analyzeDiagnosticCase({
  workflowId:"power_loss",
  vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},
  complaint:"Complete vehicle electrical power loss",
  entries:{}
},powertrainSteps);
assert.equal(vehiclePowerLossSystem.specialist.id,"wiringhound");

const powertrain = analyzeDiagnosticCase({
  workflowId:"crank_no_start",
  vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},
  complaint:"Cranks but will not start; intermittent J1939 communication loss reported.",
  entries:{complaint:{choice:"Cranks but will not start"}}
},powertrainSteps);
assert.equal(powertrain.specialist.id,"powertrain");
assert.equal(powertrain.crossSystemSignals[0].system,"electrical");
assert.match(powertrain.crossSystemSignals[0].action,/do not assume/i);
assert.equal(powertrain.recommendation.stepId,"inspect");

const verifiedReference = {
  id:"verified-001",workflowId:"crank_no_start",
  vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},
  complaint:"Cranks but will not start",
  entries:{complaint:{choice:"Cranks but will not start",faultCodes:[{code:"SPN 123 FMI 4"}]}},
  rootCause:"Corroded engine harness connector",
  repairPerformed:"Repaired connector and verified start",
  verification:"verified",status:"confirmed"
};
const currentWithCode = {
  workflowId:"crank_no_start",
  vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},
  complaint:"Cranks but will not start",
  entries:{complaint:{choice:"Cranks but will not start",faultCodes:[{code:"SPN 123 FMI 4"}]}}
};
const withReference = analyzeDiagnosticCase(currentWithCode,powertrainSteps,{relatedCases:[verifiedReference]});
assert.equal(withReference.verifiedCaseMatches.length,1);
assert.equal(withReference.verifiedCaseMatches[0].id,"verified-001");
assert.match(withReference.verifiedCaseMatches[0].caveat,/not proof/i);

const unverified = {...verifiedReference,id:"draft-002",verification:"unverified"};
const noUnverifiedReference = analyzeDiagnosticCase(currentWithCode,powertrainSteps,{relatedCases:[unverified]});
assert.equal(noUnverifiedReference.verifiedCaseMatches.length,0);

// Powertrain recommendations now consume the latest submitted result instead of
// blindly returning the next array position.
const crankSteps = [
  {id:"codes",title:"Scan controllers"},
  {id:"enable",title:"Check start authorization and synchronization"},
  {id:"fuel",title:"Verify fuel supply and delivery"},
  {id:"air_exhaust",title:"Check air and mechanical prerequisites"},
  {id:"verify",title:"Confirm root cause",terminal:true}
];
const noStartBase = {workflowId:"crank_no_start",vehicle:{make:"Cummins",model:"N14",engine:"N14"},complaint:"Cranks but will not start"};
const incomplete = analyzeDiagnosticCase({...noStartBase,currentStep:1,entries:{codes:{choice:"Scan incomplete"}}},crankSteps);
assert.equal(incomplete.recommendation.stepId,"codes");
assert.equal(incomplete.recommendation.state,"hold");
assert.match(incomplete.recommendation.action,/Do not advance/i);
const abnormalFuel = analyzeDiagnosticCase({...noStartBase,currentStep:3,entries:{codes:{choice:"Relevant active faults present"},enable:{choice:"Enable and sync appear valid"},fuel:{choice:"Supply pressure below specification",measurements:{actual:"Below engine-specific limit",condition:"Cranking"}}}},crankSteps);
assert.equal(abnormalFuel.recommendation.stepId,"fuel");
assert.equal(abnormalFuel.recommendation.state,"hold");
assert.match(abnormalFuel.recommendation.action,/localize the affected circuit or subsystem/i);
const normalFuel = analyzeDiagnosticCase({...noStartBase,currentStep:3,entries:{codes:{choice:"Relevant active faults present"},enable:{choice:"Enable and sync appear valid"},fuel:{choice:"Fuel supply meets specification"}}},crankSteps);
assert.equal(normalFuel.recommendation.stepId,"air_exhaust");
assert.equal(normalFuel.recommendation.state,"next");
assert.match(normalFuel.recommendation.action,/exact vehicle-specific procedure/i);
const measuredNoChoice = analyzeDiagnosticCase({...noStartBase,currentStep:1,entries:{codes:{measurements:{actual:"Several codes stored"}}}},crankSteps);
assert.equal(measuredNoChoice.recommendation.stepId,"codes");
assert.equal(measuredNoChoice.recommendation.state,"hold");

// Mack P016F00 low-side outcomes must branch into isolation and a mandatory retest.
const p016fCase = {
  workflowId:"fault_guidance_p016f",
  vehicle:{make:"Mack",model:"Anthem",year:"2020",engine:"MP8",emissions:"US17+OBD16"},
  complaint:"P016F00 common-rail fuel pressure fault",
  entries:{scan:{faultCodes:[{code:"P016F00",status:"active",controller:"EMS"}]}}
};
const p016fPlan = getP016F00Guidance({code:"P016F00"},p016fCase);
assert.ok(p016fPlan);
const lowSideFail = analyzeDiagnosticCase({
  ...p016fCase,
  entries:{
    scan:{faultCodes:[{code:"P016F00",status:"active",controller:"EMS"}]},
    p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"},
    p016f_low_side:{choice:"Low-side pressure below OEM specification"}
  }
},p016fPlan.steps);
assert.equal(lowSideFail.recommendation.stepId,"p016f_low_side_isolate");
assert.equal(lowSideFail.recommendation.state,"next");
assert.match(lowSideFail.recommendation.action,/transfer-pump output/i);

const lowSidePass = analyzeDiagnosticCase({
  ...p016fCase,
  entries:{
    scan:{faultCodes:[{code:"P016F00",status:"active",controller:"EMS"}]},
    p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"},
    p016f_low_side:{choice:"Low-side pressure meets OEM specification under the fault conditions"}
  }
},p016fPlan.steps);
assert.equal(lowSidePass.recommendation.stepId,"p016f_high_side");
assert.equal(lowSidePass.recommendation.state,"next");

// Lack of PTT must not strand the technician. Use an authorized alternate OEM
// service procedure, while preserving the K010 CBR inspection when its full
// trigger-code and vehicle candidate scope are present.
const noPttCase={
  ...p016fCase,
  entries:{
    scan:{faultCodes:[{code:"P016F00",status:"active",controller:"EMS"}]},
    p016f_confirm:{choice:"PTT unavailable or below 2.7.85; use alternate OEM service information"}
  }
};
const noPttDecision=analyzeDiagnosticCase(noPttCase,p016fPlan.steps);
assert.equal(noPttDecision.recommendation.stepId,"p016f_low_side");
assert.equal(noPttDecision.recommendation.state,"next");
assert.match(noPttDecision.recommendation.action,/authorized current Mack\/Volvo service procedure/i);
assert.match(noPttDecision.recommendation.action,/Do not use generic pressure limits/i);

const noPttK010Case={
  ...p016fCase,
  vehicle:{...p016fCase.vehicle,model:"AN"},
  entries:{
    scan:{faultCodes:[
      {code:"P0087-00",status:"active",controller:"EMS"},
      {code:"P016F-00",status:"active",controller:"EMS"},
      {code:"P228F-00",status:"active",controller:"EMS"}
    ]},
    p016f_confirm:{choice:"PTT unavailable or below 2.7.85; use alternate OEM service information"}
  }
};
const noPttK010Decision=analyzeDiagnosticCase(noPttK010Case,p016fPlan.steps);
assert.equal(noPttK010Decision.recommendation.stepId,"p016f_cbr_filter");
assert.equal(noPttK010Decision.recommendation.state,"next");
assert.match(noPttK010Decision.recommendation.action,/K01029637 physical inspection/i);

const lowSideCorrected = analyzeDiagnosticCase({
  ...p016fCase,
  entries:{p016f_low_side_isolate:{choice:"Defect confirmed and corrected"}}
},p016fPlan.steps);
assert.equal(lowSideCorrected.recommendation.stepId,"p016f_low_side_retest");

const lowSideRetestPass = analyzeDiagnosticCase({
  ...p016fCase,
  entries:{p016f_low_side_retest:{choice:"Low-side pressure meets OEM specification under the original fault conditions"}}
},p016fPlan.steps);
assert.equal(lowSideRetestPass.recommendation.stepId,"p016f_high_side");

const k010Codes = [{code:"P0087-00",status:"active"},{code:"P016F-00",status:"active"},{code:"P228F-00",status:"active"}];
const k010EligibleCase = {
  ...p016fCase,
  vehicle:{...p016fCase.vehicle,model:"AN"},
  entries:{
    scan:{faultCodes:k010Codes},
    p016f_confirm:{choice:"P0087-00, P016F-00 and P228F-00 all present; K01029637 applicability confirmed"}
  }
};
const k010Plan = getP016F00Guidance({code:"P016F00"},k010EligibleCase);
assert.equal(k010Plan.caseFlags.k010Candidate,true);
const k010Ready = analyzeDiagnosticCase(k010EligibleCase,k010Plan.steps);
assert.equal(k010Ready.recommendation.stepId,"p016f_cbr_filter");
assert.equal(k010Ready.recommendation.state,"next");

// The selected K010/non-K010 branch must agree with attached codes and their status.
const p009bActiveCase={...p016fCase,entries:{scan:{faultCodes:[{code:"P016F00",status:"active"},{code:"P009B-13",status:"active"}]},p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"}}};
const p009bActiveDecision=analyzeDiagnosticCase(p009bActiveCase,getP016F00Guidance({code:"P016F00"},p009bActiveCase).steps);
assert.equal(p009bActiveDecision.recommendation.stepId,"p016f_eprv_scope");
assert.equal(p009bActiveDecision.recommendation.state,"next");
assert.match(p009bActiveDecision.recommendation.reason,/diagnosed before continuing the related P016F pressure path/i);
assert.match(p009bActiveDecision.recommendation.action,/do not apply K94743326 pinouts/i);

const p009b2019Case={...p016fCase,vehicle:{...p016fCase.vehicle,year:"2019"},entries:{scan:{faultCodes:[{code:"P016F00",status:"active"},{code:"P009B-13",status:"active"}]},p016f_confirm:{choice:"P009B-13 is also active"}}};
const p009b2019Decision=analyzeDiagnosticCase(p009b2019Case,getP016F00Guidance({code:"P016F00"},p009b2019Case).steps);
assert.equal(p009b2019Decision.recommendation.state,"next");
assert.match(p009b2019Decision.recommendation.action,/K94743326 scope/i);

const p009bUnattached=analyzeDiagnosticCase({...p016fCase,entries:{scan:{faultCodes:[{code:"P016F00",status:"active"}]},p016f_confirm:{choice:"P009B-13 is also active"}}},p016fPlan.steps);
assert.equal(p009bUnattached.recommendation.state,"hold");
assert.match(p009bUnattached.recommendation.reason,/no attached P009B-13 fault/i);

const p009bUnknownCase={...p016fCase,entries:{scan:{faultCodes:[{code:"P016F00",status:"active"},{code:"P009B-13",status:"unknown"}]},p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"}}};
const p009bUnknownDecision=analyzeDiagnosticCase(p009bUnknownCase,getP016F00Guidance({code:"P016F00"},p009bUnknownCase).steps);
assert.equal(p009bUnknownDecision.recommendation.stepId,"p016f_low_side","Unknown P009B status must not block the primary P016F path");

const p009bInactiveCase={...p016fCase,entries:{scan:{faultCodes:[{code:"P016F00",status:"active"},{code:"P009B-13",status:"inactive"}]},p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"}}};
const p009bInactiveDecision=analyzeDiagnosticCase(p009bInactiveCase,getP016F00Guidance({code:"P016F00"},p009bInactiveCase).steps);
assert.equal(p009bInactiveDecision.recommendation.stepId,"p016f_low_side");

const k010ContradictionCase={...k010EligibleCase,entries:{scan:{faultCodes:k010Codes},p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"}}};
const k010Contradiction=analyzeDiagnosticCase(k010ContradictionCase,getP016F00Guidance({code:"P016F00"},k010ContradictionCase).steps);
assert.equal(k010Contradiction.recommendation.stepId,"p016f_confirm");
assert.equal(k010Contradiction.recommendation.state,"hold");

const k010UnknownCase={...k010EligibleCase,entries:{scan:{faultCodes:k010Codes.map(item=>({...item,status:item.code==="P228F-00"?"unknown":"active"}))},p016f_confirm:{choice:"P0087-00, P016F-00 and P228F-00 all present; K01029637 applicability confirmed"}}};
const k010Unknown=analyzeDiagnosticCase(k010UnknownCase,getP016F00Guidance({code:"P016F00"},k010UnknownCase).steps);
assert.equal(k010Unknown.recommendation.stepId,"p016f_cbr_filter","Unknown P228F status must not block an explicitly confirmed K01029637 combination");

const missingCodesCase = {
  ...p016fCase,
  entries:{scan:{faultCodes:[{code:"P016F00",status:"active"}]},p016f_confirm:{choice:"P0087-00, P016F-00 and P228F-00 all present; K01029637 applicability confirmed"}}
};
const missingCodesPlan = getP016F00Guidance({code:"P016F00"},missingCodesCase);
const missingCodesDecision = analyzeDiagnosticCase(missingCodesCase,missingCodesPlan.steps);
assert.equal(missingCodesDecision.recommendation.stepId,"p016f_confirm");
assert.equal(missingCodesDecision.recommendation.state,"hold");
assert.match(missingCodesDecision.recommendation.action,/full scan-report fault set/i);

const incompleteApplicabilityCase = {
  ...k010EligibleCase,
  vehicle:{make:"Mack",model:"AN",year:"2020",engine:"MP8",emissions:""}
};
const incompleteApplicabilityPlan = getP016F00Guidance({code:"P016F00"},incompleteApplicabilityCase);
assert.equal(incompleteApplicabilityPlan.caseFlags.k010Candidate,false);
const incompleteApplicabilityDecision = analyzeDiagnosticCase(incompleteApplicabilityCase,incompleteApplicabilityPlan.steps);
assert.equal(incompleteApplicabilityDecision.recommendation.stepId,"p016f_confirm");
assert.equal(incompleteApplicabilityDecision.recommendation.state,"hold");
assert.match(incompleteApplicabilityDecision.recommendation.action,/do not apply K01029637/i);

const lowSideIncomplete = analyzeDiagnosticCase({
  ...p016fCase,
  entries:{p016f_low_side:{choice:"Low-side test incomplete / specification unavailable"}}
},p016fPlan.steps);
assert.equal(lowSideIncomplete.recommendation.stepId,"p016f_low_side");
assert.equal(lowSideIncomplete.recommendation.state,"hold");
assert.match(lowSideIncomplete.recommendation.action,/Do not treat missing data as a pass/i);

const pendingLowSideRepair = analyzeDiagnosticCase({
  ...p016fCase,
  entries:{p016f_low_side_isolate:{choice:"Defect identified; repair pending"}}
},p016fPlan.steps);
assert.equal(pendingLowSideRepair.recommendation.stepId,"p016f_low_side_isolate");
assert.equal(pendingLowSideRepair.recommendation.state,"hold");
assert.match(pendingLowSideRepair.recommendation.action,/Do not proceed to high-side testing/i);

// Mack UQLS CBR must hard-stop excluded AN(4) / PR(4) variants.
const p205Plan=getMackP205B64Guidance({code:"P205B64"},{make:"Mack",model:"AN(4)"});
const p205Excluded=analyzeDiagnosticCase({
  workflowId:"fault_guidance_p205b",
  vehicle:{make:"Mack",model:"AN(4)",engine:"MP8"},
  entries:{p205b_applicability:{choice:"AN(4), PR(4), or emissions applicability unknown — stop"}}
},p205Plan.steps);
assert.equal(p205Excluded.recommendation.stepId,"p205b_applicability");
assert.equal(p205Excluded.recommendation.state,"hold");
assert.match(p205Excluded.recommendation.action,/Stop this guided path/i);

// Check Engine Light: require attached DTCs, primary-fault review and confirmed repair before review.
const celSteps=workflows.check_engine_light.steps;
const celBase={workflowId:"check_engine_light",vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},complaint:"Check Engine Light"};
const celNoCodes=analyzeDiagnosticCase({...celBase,entries:{complaint:{choice:"Check Engine Light confirmed on; fault code(s) retrieved and attached"}}},celSteps);
assert.equal(celNoCodes.recommendation.stepId,"complaint");
assert.equal(celNoCodes.recommendation.state,"hold");
assert.match(celNoCodes.recommendation.action,/actual codes/i);

const celWithCodes=analyzeDiagnosticCase({...celBase,entries:{complaint:{choice:"Check Engine Light confirmed on; fault code(s) retrieved and attached",faultCodes:[{code:"P016F00"}]}}},celSteps);
assert.equal(celWithCodes.recommendation.stepId,"prioritize");

const celNoFaults=analyzeDiagnosticCase({...celBase,entries:{complaint:{choice:"Check Engine Light on; scan attempted but no fault codes retrieved"}}},celSteps);
assert.equal(celNoFaults.recommendation.stepId,"complaint");
assert.equal(celNoFaults.recommendation.state,"hold");

const celNoLamp=analyzeDiagnosticCase({...celBase,entries:{complaint:{choice:"Check Engine Light not illuminated; complaint or warning not reproduced"}}},celSteps);
assert.equal(celNoLamp.recommendation.state,"hold");

const celPrimary=analyzeDiagnosticCase({...celBase,entries:{prioritize:{choice:"One fault clearly leads the investigation"}}},celSteps);
assert.equal(celPrimary.recommendation.stepId,"test");

const celRelated=analyzeDiagnosticCase({...celBase,entries:{prioritize:{choice:"Several faults appear related"}}},celSteps);
assert.equal(celRelated.recommendation.stepId,"prioritize");
assert.equal(celRelated.recommendation.state,"hold");

const celElectrical=analyzeDiagnosticCase({...celBase,entries:{prioritize:{choice:"Fault data points to shared power / ground / network issue"}}},celSteps);
assert.equal(celElectrical.recommendation.state,"hold");
assert.match(celElectrical.recommendation.action,/WiringHound General Electrical/i);

const celTestPass=analyzeDiagnosticCase({...celBase,entries:{test:{choice:"Test results are within specification"}}},celSteps);
assert.equal(celTestPass.recommendation.stepId,"test");
assert.equal(celTestPass.recommendation.state,"hold");

const celDifferentSystem=analyzeDiagnosticCase({...celBase,entries:{test:{choice:"Test points to a different system"}}},celSteps);
assert.equal(celDifferentSystem.recommendation.state,"hold");

const celRepaired=analyzeDiagnosticCase({...celBase,entries:{test:{choice:"Fault isolated and repaired per OEM procedure"}}},celSteps);
assert.equal(celRepaired.recommendation.stepId,"verify");

const celPending=analyzeDiagnosticCase({...celBase,entries:{verify:{choice:"Repair complete; verification pending"}}},celSteps);
assert.equal(celPending.recommendation.state,"hold");

const celVerified=analyzeDiagnosticCase({...celBase,entries:{verify:{choice:"Repair verified under original conditions"}}},celSteps);
assert.equal(celVerified.recommendation.state,"review");

// General complaint triage must route by evidence and hold on incomplete/ambiguous inputs.
const triageSteps=workflows.complaint_triage.steps;
const triageBase={workflowId:"complaint_triage",vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},complaint:"General engine complaint"};
const triageVague=analyzeDiagnosticCase({...triageBase,entries:{complaint_baseline:{choice:"Driver description needs clarification"}}},triageSteps);
assert.equal(triageVague.recommendation.stepId,"complaint_baseline");
assert.equal(triageVague.recommendation.state,"hold");

const triageNoEvent=analyzeDiagnosticCase({...triageBase,entries:{complaint_baseline:{choice:"Unable to reproduce; no event data available"}}},triageSteps);
assert.equal(triageNoEvent.recommendation.state,"hold");

const triageIntermittent=analyzeDiagnosticCase({...triageBase,entries:{complaint_baseline:{choice:"Intermittent pattern documented but not reproduced"}}},triageSteps);
assert.equal(triageIntermittent.recommendation.stepId,"controller_scan");

const triageActiveFault=analyzeDiagnosticCase({...triageBase,entries:{controller_scan:{choice:"Relevant active fault(s) identified; not yet reviewed"}}},triageSteps);
assert.equal(triageActiveFault.recommendation.stepId,"controller_scan");
assert.equal(triageActiveFault.recommendation.state,"hold");

const triageScanIncomplete=analyzeDiagnosticCase({...triageBase,entries:{controller_scan:{choice:"Scan incomplete / controller not communicating"}}},triageSteps);
assert.equal(triageScanIncomplete.recommendation.state,"hold");

const triageScanClear=analyzeDiagnosticCase({...triageBase,entries:{controller_scan:{choice:"No relevant faults found after complete scan"}}},triageSteps);
assert.equal(triageScanClear.recommendation.stepId,"data_review");

const triageDataSubsystem=analyzeDiagnosticCase({...triageBase,entries:{data_review:{choice:"Data points toward a specific subsystem"}}},triageSteps);
assert.equal(triageDataSubsystem.recommendation.stepId,"targeted_inspection");

const triageDataImplausible=analyzeDiagnosticCase({...triageBase,entries:{data_review:{choice:"Data is implausible or inconsistent"}}},triageSteps);
assert.equal(triageDataImplausible.recommendation.state,"hold");
assert.match(triageDataImplausible.recommendation.action,/related sensors/i);

const triageNoSubsystem=analyzeDiagnosticCase({...triageBase,entries:{targeted_inspection:{choice:"No subsystem isolated"}}},triageSteps);
assert.equal(triageNoSubsystem.recommendation.stepId,"targeted_inspection");
assert.equal(triageNoSubsystem.recommendation.state,"hold");

const triageFocused=analyzeDiagnosticCase({...triageBase,entries:{targeted_inspection:{choice:"Specific subsystem isolated for focused diagnosis"}}},triageSteps);
assert.equal(triageFocused.recommendation.stepId,"triage_verify");

const triageUnresolved=analyzeDiagnosticCase({...triageBase,entries:{triage_verify:{choice:"More evidence required"}}},triageSteps);
assert.equal(triageUnresolved.recommendation.state,"hold");

const triageDone=analyzeDiagnosticCase({...triageBase,entries:{triage_verify:{choice:"Focused diagnostic direction established"}}},triageSteps);
assert.equal(triageDone.recommendation.state,"review");

// Engine low-power/derate path must not confuse powertrain faults with vehicle electrical power loss.
const lowPowerSteps=workflows.engine_power_loss.steps;
const lowPowerBase={workflowId:"engine_power_loss",vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},complaint:"Low power / derate under load"};
const lowPowerNoEvent=analyzeDiagnosticCase({...lowPowerBase,entries:{conditions:{choice:"Complaint not reproduced; no event data available"}}},lowPowerSteps);
assert.equal(lowPowerNoEvent.recommendation.stepId,"conditions");
assert.equal(lowPowerNoEvent.recommendation.state,"hold");

const lowPowerEvent=analyzeDiagnosticCase({...lowPowerBase,entries:{conditions:{choice:"Complaint not reproduced; event data available"}}},lowPowerSteps);
assert.equal(lowPowerEvent.recommendation.stepId,"codes");

const lowPowerDerate=analyzeDiagnosticCase({...lowPowerBase,entries:{codes:{choice:"Active derate request identified; reason not isolated"}}},lowPowerSteps);
assert.equal(lowPowerDerate.recommendation.stepId,"codes");
assert.equal(lowPowerDerate.recommendation.state,"hold");
assert.match(lowPowerDerate.recommendation.action,/requesting controller/i);

const lowPowerScanClear=analyzeDiagnosticCase({...lowPowerBase,entries:{codes:{choice:"No active faults found after complete scan"}}},lowPowerSteps);
assert.equal(lowPowerScanClear.recommendation.stepId,"airfuel");

const lowPowerAir=analyzeDiagnosticCase({...lowPowerBase,entries:{airfuel:{choice:"Air-path discrepancy"}}},lowPowerSteps);
assert.equal(lowPowerAir.recommendation.state,"next");
assert.equal(lowPowerAir.recommendation.stepId,"air_isolate");
assert.match(lowPowerAir.recommendation.action,/charge-air leak/i);

const lowPowerFuel=analyzeDiagnosticCase({...lowPowerBase,entries:{airfuel:{choice:"Fuel delivery discrepancy"}}},lowPowerSteps);
assert.equal(lowPowerFuel.recommendation.state,"next");
assert.equal(lowPowerFuel.recommendation.stepId,"delivery_isolate");
assert.match(lowPowerFuel.recommendation.action,/low-pressure supply or high-pressure rail/i);

const lowPowerSensor=analyzeDiagnosticCase({...lowPowerBase,entries:{airfuel:{choice:"Sensor plausibility issue"}}},lowPowerSteps);
assert.equal(lowPowerSensor.recommendation.state,"next");
assert.equal(lowPowerSensor.recommendation.stepId,"plausibility_isolate");
assert.match(lowPowerSensor.recommendation.action,/sensor power, ground, signal/i);

const lowPowerAirFuelPass=analyzeDiagnosticCase({...lowPowerBase,entries:{airfuel:{choice:"No discrepancy identified"}}},lowPowerSteps);
assert.equal(lowPowerAirFuelPass.recommendation.stepId,"exhaust");

const lowPowerAftertreatment=analyzeDiagnosticCase({...lowPowerBase,entries:{exhaust:{choice:"Aftertreatment issue supported by data"}}},lowPowerSteps);
assert.equal(lowPowerAftertreatment.recommendation.stepId,"exhaust");
assert.equal(lowPowerAftertreatment.recommendation.state,"hold");
assert.match(lowPowerAftertreatment.recommendation.action,/Aftertreatment Fault workflow/i);

const lowPowerRestriction=analyzeDiagnosticCase({...lowPowerBase,entries:{exhaust:{choice:"Exhaust restriction suspected"}}},lowPowerSteps);
assert.equal(lowPowerRestriction.recommendation.state,"hold");
assert.match(lowPowerRestriction.recommendation.action,/restriction test/i);

const lowPowerUnresolved=analyzeDiagnosticCase({...lowPowerBase,entries:{exhaust:{choice:"Values within specification but power loss unresolved"}}},lowPowerSteps);
assert.equal(lowPowerUnresolved.recommendation.state,"hold");

const lowPowerVerifyPending=analyzeDiagnosticCase({...lowPowerBase,entries:{verify:{choice:"Verification pending"}}},lowPowerSteps);
assert.equal(lowPowerVerifyPending.recommendation.stepId,"verify");
assert.equal(lowPowerVerifyPending.recommendation.state,"hold");

const lowPowerVerified=analyzeDiagnosticCase({...lowPowerBase,entries:{verify:{choice:"Repair verified under load"}}},lowPowerSteps);
assert.equal(lowPowerVerified.recommendation.state,"review");

// Drivetrain path: active codes, data mismatches, physical findings and road-test safety must branch.
const driveSteps=workflows.drivetrain_fault.steps;
const driveBase={workflowId:"drivetrain_fault",vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},complaint:"Harsh transmission shift"};
const driveNoEvent=analyzeDiagnosticCase({...driveBase,entries:{complaint:{choice:"Complaint not reproduced; no event data available"}}},driveSteps);
assert.equal(driveNoEvent.recommendation.stepId,"complaint");
assert.equal(driveNoEvent.recommendation.state,"hold");

const driveEvent=analyzeDiagnosticCase({...driveBase,entries:{complaint:{choice:"Complaint not reproduced; event data available"}}},driveSteps);
assert.equal(driveEvent.recommendation.stepId,"codes");

const driveActiveCodes=analyzeDiagnosticCase({...driveBase,entries:{codes:{choice:"Relevant active fault(s) found; not yet diagnosed"}}},driveSteps);
assert.equal(driveActiveCodes.recommendation.state,"hold");
assert.match(driveActiveCodes.recommendation.action,/code-specific OEM diagnostic path/i);

const driveScanClear=analyzeDiagnosticCase({...driveBase,entries:{codes:{choice:"No relevant faults retrieved after complete scan"}}},driveSteps);
assert.equal(driveScanClear.recommendation.stepId,"data");

const driveCommandMismatch=analyzeDiagnosticCase({...driveBase,entries:{data:{choice:"Command and actual state disagree"}}},driveSteps);
assert.equal(driveCommandMismatch.recommendation.stepId,"data");
assert.equal(driveCommandMismatch.recommendation.state,"hold");
assert.match(driveCommandMismatch.recommendation.action,/requested gear/i);

const driveRatioAbnormal=analyzeDiagnosticCase({...driveBase,entries:{data:{choice:"Speed / ratio evidence abnormal"}}},driveSteps);
assert.equal(driveRatioAbnormal.recommendation.state,"hold");
assert.match(driveRatioAbnormal.recommendation.action,/ratio chart/i);

const driveDataPass=analyzeDiagnosticCase({...driveBase,entries:{data:{choice:"Data agrees with expected operation"}}},driveSteps);
assert.equal(driveDataPass.recommendation.stepId,"inspection");

const driveMechanicalFinding=analyzeDiagnosticCase({...driveBase,entries:{inspection:{choice:"Mechanical driveline defect found"}}},driveSteps);
assert.equal(driveMechanicalFinding.recommendation.stepId,"inspection");
assert.equal(driveMechanicalFinding.recommendation.state,"hold");

const driveControlFinding=analyzeDiagnosticCase({...driveBase,entries:{inspection:{choice:"Control / electrical issue indicated"}}},driveSteps);
assert.equal(driveControlFinding.recommendation.state,"hold");
assert.match(driveControlFinding.recommendation.action,/module power\/ground/i);

const driveDefectCorrected=analyzeDiagnosticCase({...driveBase,entries:{inspection:{choice:"Defect isolated and corrected per OEM procedure"}}},driveSteps);
assert.equal(driveDefectCorrected.recommendation.stepId,"verify");

const driveRoadTestUnsafe=analyzeDiagnosticCase({...driveBase,entries:{verify:{choice:"Road test / verification not yet safe"}}},driveSteps);
assert.equal(driveRoadTestUnsafe.recommendation.stepId,"verify");
assert.equal(driveRoadTestUnsafe.recommendation.state,"hold");

const driveVerified=analyzeDiagnosticCase({...driveBase,entries:{verify:{choice:"Repair verified under original conditions"}}},driveSteps);
assert.equal(driveVerified.recommendation.state,"review");

// After-treatment path: active faults, data anomalies, inspection and verification must branch explicitly.
const afterSteps=workflows.aftertreatment_fault.steps;
const afterBase={workflowId:"aftertreatment_fault",vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},complaint:"After-treatment derate"};
const afterComplaintMissing=analyzeDiagnosticCase({...afterBase,entries:{complaint:{choice:"Complaint not currently present"}}},afterSteps);
assert.equal(afterComplaintMissing.recommendation.stepId,"complaint");
assert.equal(afterComplaintMissing.recommendation.state,"hold");

const afterHistoricalData=analyzeDiagnosticCase({...afterBase,entries:{complaint:{choice:"Complaint not currently present; event data available"}}},afterSteps);
assert.equal(afterHistoricalData.recommendation.stepId,"codes");
const afterNoHistoricalData=analyzeDiagnosticCase({...afterBase,entries:{complaint:{choice:"Complaint not currently present; no event data available"}}},afterSteps);
assert.equal(afterNoHistoricalData.recommendation.stepId,"complaint");
assert.equal(afterNoHistoricalData.recommendation.state,"hold");

const afterActiveCodes=analyzeDiagnosticCase({...afterBase,entries:{codes:{choice:"Active after-treatment fault(s) present; not yet diagnosed"}}},afterSteps);
assert.equal(afterActiveCodes.recommendation.stepId,"codes");
assert.equal(afterActiveCodes.recommendation.state,"hold");
assert.match(afterActiveCodes.recommendation.action,/code-specific guided diagnostic/i);

const afterScanIncomplete=analyzeDiagnosticCase({...afterBase,entries:{codes:{choice:"Scan incomplete / controller not communicating"}}},afterSteps);
assert.equal(afterScanIncomplete.recommendation.state,"hold");
assert.match(afterScanIncomplete.recommendation.action,/repeat the complete/i);

const afterScanClear=analyzeDiagnosticCase({...afterBase,entries:{codes:{choice:"No relevant faults found after complete scan"}}},afterSteps);
assert.equal(afterScanClear.recommendation.stepId,"data");

const afterSensorConcern=analyzeDiagnosticCase({...afterBase,entries:{data:{choice:"Sensor or data plausibility concern"}}},afterSteps);
assert.equal(afterSensorConcern.recommendation.state,"next");
assert.equal(afterSensorConcern.recommendation.stepId,"after_sensor_isolate");
assert.match(afterSensorConcern.recommendation.action,/related sensors/i);

const afterPressureConcern=analyzeDiagnosticCase({...afterBase,entries:{data:{choice:"Pressure / restriction evidence"}}},afterSteps);
assert.equal(afterPressureConcern.recommendation.state,"next");
assert.equal(afterPressureConcern.recommendation.stepId,"after_pressure_isolate");
assert.match(afterPressureConcern.recommendation.action,/pressure tubes/i);

const afterDosingConcern=analyzeDiagnosticCase({...afterBase,entries:{data:{choice:"Dosing / DEF system concern"}}},afterSteps);
assert.equal(afterDosingConcern.recommendation.state,"next");
assert.equal(afterDosingConcern.recommendation.stepId,"after_dosing_isolate");
assert.match(afterDosingConcern.recommendation.action,/DEF\/dosing pinpoint procedure/i);

const afterDataPass=analyzeDiagnosticCase({...afterBase,entries:{data:{choice:"Values appear within specification"}}},afterSteps);
assert.equal(afterDataPass.recommendation.stepId,"inspection");

const afterDefectFound=analyzeDiagnosticCase({...afterBase,entries:{inspection:{choice:"Electrical or connector concern found"}}},afterSteps);
assert.equal(afterDefectFound.recommendation.stepId,"inspection");
assert.equal(afterDefectFound.recommendation.state,"hold");
assert.match(afterDefectFound.recommendation.action,/Localize the exact defect/i);

const afterDefectCorrected=analyzeDiagnosticCase({...afterBase,entries:{inspection:{choice:"Defect isolated and corrected per OEM procedure"}}},afterSteps);
assert.equal(afterDefectCorrected.recommendation.stepId,"verify");

const afterNoDefect=analyzeDiagnosticCase({...afterBase,entries:{inspection:{choice:"No physical defect confirmed"}}},afterSteps);
assert.equal(afterNoDefect.recommendation.stepId,"inspection");
assert.equal(afterNoDefect.recommendation.state,"hold");

const afterVerifyPending=analyzeDiagnosticCase({...afterBase,entries:{verify:{choice:"Repair complete; verification pending"}}},afterSteps);
assert.equal(afterVerifyPending.recommendation.stepId,"verify");
assert.equal(afterVerifyPending.recommendation.state,"hold");
assert.match(afterVerifyPending.recommendation.action,/never force a regeneration/i);

const afterVerified=analyzeDiagnosticCase({...afterBase,entries:{verify:{choice:"Repair and verification complete"}}},afterSteps);
assert.equal(afterVerified.recommendation.state,"review");

// Real crank/no-start workflow: explicit outcome routing and optional fuel branch stages.
const crankPlan = workflows.crank_no_start.steps;
const crankBase = {workflowId:"crank_no_start",vehicle:{make:"Mack",model:"Anthem",engine:"MP8"},complaint:"Cranks but will not start"};
const scanIncomplete = analyzeDiagnosticCase({...crankBase,entries:{codes:{choice:"Scan incomplete"}}},crankPlan);
assert.equal(scanIncomplete.recommendation.stepId,"codes");
assert.equal(scanIncomplete.recommendation.state,"hold");
assert.match(scanIncomplete.recommendation.action,/repeat the full scan/i);

const scanClear = analyzeDiagnosticCase({...crankBase,entries:{codes:{choice:"No relevant faults found"}}},crankPlan);
assert.equal(scanClear.recommendation.stepId,"enable");

const activeFaults = analyzeDiagnosticCase({...crankBase,entries:{codes:{choice:"Relevant active faults present"}}},crankPlan);
assert.equal(activeFaults.recommendation.stepId,"codes");
assert.equal(activeFaults.recommendation.state,"hold");
assert.match(activeFaults.recommendation.action,/attach every relevant code/i);

const enableMissing = analyzeDiagnosticCase({...crankBase,entries:{enable:{choice:"Start enable missing"}}},crankPlan);
assert.equal(enableMissing.recommendation.stepId,"enable_isolate");
assert.equal(enableMissing.recommendation.state,"next");
assert.match(enableMissing.recommendation.action,/inhibit reason/i);

const enableValid = analyzeDiagnosticCase({...crankBase,entries:{enable:{choice:"Enable and sync appear valid"}}},crankPlan);
assert.equal(enableValid.recommendation.stepId,"fuel");

const fuelFail = analyzeDiagnosticCase({...crankBase,entries:{fuel:{choice:"Supply outside specification"}}},crankPlan);
assert.equal(fuelFail.recommendation.stepId,"fuel_isolation");

const fuelCorrected = analyzeDiagnosticCase({...crankBase,entries:{fuel_isolation:{choice:"Defect confirmed and corrected"}}},crankPlan);
assert.equal(fuelCorrected.recommendation.stepId,"fuel_retest");

const fuelRetestPass = analyzeDiagnosticCase({...crankBase,entries:{fuel_retest:{choice:"Fuel supply meets OEM specification under cranking conditions"}}},crankPlan);
assert.equal(fuelRetestPass.recommendation.stepId,"injection_check");

const fuelRetestFail = analyzeDiagnosticCase({...crankBase,entries:{fuel_retest:{choice:"Supply remains outside OEM specification"}}},crankPlan);
assert.equal(fuelRetestFail.recommendation.stepId,"fuel_isolation");

const airRepair = analyzeDiagnosticCase({...crankBase,entries:{air_exhaust:{choice:"Concern isolated and corrected; prerequisites now pass"}}},crankPlan);
assert.equal(airRepair.recommendation.stepId,"verify");
const noCause = analyzeDiagnosticCase({...crankBase,entries:{air_exhaust:{choice:"No abnormality identified"}}},crankPlan);
assert.equal(noCause.recommendation.stepId,"air_exhaust");
assert.equal(noCause.recommendation.state,"hold");
assert.match(noCause.recommendation.action,/Do not mark the engine diagnosed/i);

const verifiedCrank = analyzeDiagnosticCase({...crankBase,entries:{verify:{choice:"Cause and repair verified"}}},crankPlan);
assert.equal(verifiedCrank.recommendation.state,"review");

// Optional branch steps must not prevent a normal, fully verified no-start path from completing.
const normalCrankSession=createSession({workflowId:"crank_no_start",make:"Mack",model:"Anthem",engine:"MP8"});
recordStep(normalCrankSession,0,{choice:"No relevant faults found"});
recordStep(normalCrankSession,1,{choice:"Enable and sync appear valid"});
recordStep(normalCrankSession,2,{choice:"Fuel supply meets specification"});
recordStep(normalCrankSession,5,{choice:"No abnormality identified"});
recordStep(normalCrankSession,6,{choice:"Cause and repair verified"});
const normalCrankResult=evaluateSession(normalCrankSession);
assert.equal(normalCrankResult.status,"ready-for-review");
assert.equal(normalCrankResult.completed,5);
assert.equal(normalCrankResult.total,5);

const branchedCrankSession=createSession({workflowId:"crank_no_start",make:"Mack",model:"Anthem",engine:"MP8"});
recordStep(branchedCrankSession,0,{choice:"No relevant faults found"});
recordStep(branchedCrankSession,1,{choice:"Enable and sync appear valid"});
recordStep(branchedCrankSession,2,{choice:"Supply outside specification"});
recordStep(branchedCrankSession,3,{choice:"Defect confirmed and corrected"});
recordStep(branchedCrankSession,4,{choice:"Fuel supply meets OEM specification under cranking conditions"});
recordStep(branchedCrankSession,5,{choice:"Concern isolated and corrected; prerequisites now pass"});
recordStep(branchedCrankSession,6,{choice:"Cause and repair verified"});
const branchedCrankResult=evaluateSession(branchedCrankSession);
assert.equal(branchedCrankResult.status,"ready-for-review");
assert.equal(branchedCrankResult.completed,5);
assert.equal(branchedCrankResult.total,5);


// High-side isolation must not be mistaken for a completed repair.
// The isolated fault and pending-repair outcomes stay on the current stage;
// only an explicitly repaired outcome advances to final verification.
const highSideIsolated=analyzeDiagnosticCase({...p016fCase,entries:{
  p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"},
  p016f_low_side:{choice:"Low-side pressure meets OEM specification under the fault conditions"},
  p016f_high_side:{choice:"Actual rail pressure falls below commanded / cannot track target"},
  p016f_high_side_isolate:{choice:"A specific high-pressure control / delivery fault is isolated"}
}},p016fPlan.steps);
assert.equal(highSideIsolated.recommendation.stepId,"p016f_high_side_isolate");
assert.equal(highSideIsolated.recommendation.state,"hold");
assert.match(highSideIsolated.recommendation.action,/Complete the authorized repair first/i);

const highSideRepairPending=analyzeDiagnosticCase({...p016fCase,entries:{
  p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"},
  p016f_low_side:{choice:"Low-side pressure meets OEM specification under the fault conditions"},
  p016f_high_side:{choice:"Actual rail pressure falls below commanded / cannot track target"},
  p016f_high_side_isolate:{choice:"Repair pending"}
}},p016fPlan.steps);
assert.equal(highSideRepairPending.recommendation.stepId,"p016f_high_side_isolate");
assert.equal(highSideRepairPending.recommendation.state,"hold");

const highSideRepaired=analyzeDiagnosticCase({...p016fCase,entries:{
  p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"},
  p016f_low_side:{choice:"Low-side pressure meets OEM specification under the fault conditions"},
  p016f_high_side:{choice:"Actual rail pressure falls below commanded / cannot track target"},
  p016f_high_side_isolate:{choice:"Specific high-pressure fault repaired"}
}},p016fPlan.steps);
assert.equal(highSideRepaired.recommendation.stepId,"p016f_verify");
assert.equal(highSideRepaired.recommendation.state,"next");

const highSideNoCause=analyzeDiagnosticCase({...p016fCase,entries:{
  p016f_confirm:{choice:"P016F-00 present; K01029637 combination not present; vehicle and current PTT applicability confirmed"},
  p016f_low_side:{choice:"Low-side pressure meets OEM specification under the fault conditions"},
  p016f_high_side:{choice:"Actual rail pressure falls below commanded / cannot track target"},
  p016f_high_side_isolate:{choice:"No abnormality found during the prescribed tests"}
}},p016fPlan.steps);
assert.equal(highSideNoCause.recommendation.stepId,"p016f_high_side_isolate");
assert.equal(highSideNoCause.recommendation.state,"hold");
assert.match(highSideNoCause.recommendation.action,/Do not move to repair verification/i);


// P205B64 final replacement decision must be backed by every required CBR stage.
const p205Steps=p205Plan.steps;
const p205Base={workflowId:"fault_guidance_p205b",vehicle:{make:"Mack",model:"Anthem",year:"2020",engine:"MP8",emissions:"US17+OBD16"}};
const p205FinalChoice="One or more listed yellow UQLS faults returned active/confirmed after repeat test";
const p205ExcludedModel=analyzeDiagnosticCase({...p205Base,vehicle:{...p205Base.vehicle,model:"AN(4)"},entries:{
  p205b_applicability:{choice:"At least one listed yellow UQLS fault active/confirmed and applicability verified"},
  p205b_connector:{choice:"No pin, wire, corrosion or moisture damage found"},
  p205b_quality:{choice:"DEF quality acceptable per Mack specification"},
  p205b_freeze:{choice:"Tank is not frozen"},
  p205b_fill:{choice:"Tank adequately filled per Mack procedure"},
  p205b_cycle:{choice:"Repeat sequence completed; one or more listed yellow UQLS faults returned active/confirmed"},
  p205b_result:{choice:p205FinalChoice}
}},p205Steps);
assert.equal(p205ExcludedModel.recommendation.stepId,"p205b_applicability");
assert.equal(p205ExcludedModel.recommendation.state,"hold");

const p205UnknownEmissions=analyzeDiagnosticCase({...p205Base,vehicle:{...p205Base.vehicle,emissions:""},entries:{
  p205b_applicability:{choice:"At least one listed yellow UQLS fault active/confirmed and applicability verified"},
  p205b_connector:{choice:"No pin, wire, corrosion or moisture damage found"},
  p205b_quality:{choice:"DEF quality acceptable per Mack specification"},
  p205b_freeze:{choice:"Tank is not frozen"},
  p205b_fill:{choice:"Tank adequately filled per Mack procedure"},
  p205b_cycle:{choice:"Repeat sequence completed; one or more listed yellow UQLS faults returned active/confirmed"},
  p205b_result:{choice:p205FinalChoice}
}},p205Steps);
assert.equal(p205UnknownEmissions.recommendation.stepId,"p205b_applicability");
assert.equal(p205UnknownEmissions.recommendation.state,"hold");

const p205IntermediateEmissions=analyzeDiagnosticCase({...p205Base,vehicle:{...p205Base.vehicle,emissions:"US18+OBD18"},entries:{p205b_applicability:{choice:"At least one listed yellow UQLS fault active/confirmed and applicability verified",faultCodes:[{code:"P205B64",controller:"EMS",status:"active"}]}}},p205Steps);
assert.equal(p205IntermediateEmissions.recommendation.stepId,"p205b_connector");
assert.equal(p205IntermediateEmissions.recommendation.state,"next");

const p205OutOfYear=analyzeDiagnosticCase({...p205Base,vehicle:{...p205Base.vehicle,year:"2025"},entries:{p205b_applicability:{choice:"At least one listed yellow UQLS fault active/confirmed and applicability verified",faultCodes:[{code:"P205B64",controller:"EMS",status:"active"}]}}},p205Steps);
assert.equal(p205OutOfYear.recommendation.stepId,"p205b_applicability");
assert.equal(p205OutOfYear.recommendation.state,"hold");

const p205Bypass=analyzeDiagnosticCase({...p205Base,entries:{p205b_result:{choice:p205FinalChoice}}},p205Steps);
assert.equal(p205Bypass.recommendation.stepId,"p205b_applicability");
assert.equal(p205Bypass.recommendation.state,"hold");

const p205ActiveCodeEvidence={scan:{faultCodes:[{code:"P205B64",controller:"EMS",status:"active"}]}};
for (const status of ["not active","previously active","not confirmed","inactive","unknown","active / inactive"]) {
  const result=analyzeDiagnosticCase({...p205Base,entries:{p205b_applicability:{choice:"At least one listed yellow UQLS fault active/confirmed and applicability verified",faultCodes:[{code:"P205B64",controller:"EMS",status}]}}},p205Steps);
  assert.equal(result.recommendation.stepId,"p205b_applicability",status);
  assert.match(result.recommendation.reason,/No attached listed yellow UQLS fault/i,status);
}
const p205Prerequisites={
  p205b_applicability:{choice:"At least one listed yellow UQLS fault active/confirmed and applicability verified"},
  p205b_connector:{choice:"No pin, wire, corrosion or moisture damage found"},
  p205b_quality:{choice:"DEF quality acceptable per Mack specification"},
  p205b_freeze:{choice:"Tank is not frozen"},
  p205b_fill:{choice:"Tank adequately filled per Mack procedure"},
  p205b_cycle:{choice:"Repeat sequence completed; one or more listed yellow UQLS faults returned active/confirmed"}
};
const p205NoAttachedCode=analyzeDiagnosticCase({...p205Base,entries:{...p205Prerequisites,p205b_cycle:{choice:"Repeat sequence completed; one or more listed yellow UQLS faults returned active/confirmed"},p205b_result:{choice:p205FinalChoice}}},p205Steps);
assert.equal(p205NoAttachedCode.recommendation.stepId,"p205b_applicability");
assert.equal(p205NoAttachedCode.recommendation.state,"hold");
const p205Eligible=analyzeDiagnosticCase({...p205Base,entries:{...p205ActiveCodeEvidence,...p205Prerequisites,p205b_result:{choice:p205FinalChoice}}},p205Steps);
assert.equal(p205Eligible.recommendation.stepId,"p205b_postrepair");
assert.equal(p205Eligible.recommendation.state,"next");
assert.match(p205Eligible.recommendation.action,/RECOMMENDATION: Replace the DEF Level \/ UQLS sensor/i);

const p205Conflicting=analyzeDiagnosticCase({...p205Base,entries:{...p205ActiveCodeEvidence,...p205Prerequisites,p205b_cycle:{choice:"Repeat sequence completed; none of the nine listed yellow UQLS faults returned active"},p205b_result:{choice:p205FinalChoice}}},p205Steps);
assert.equal(p205Conflicting.recommendation.stepId,"p205b_cycle");
assert.equal(p205Conflicting.recommendation.state,"hold");
assert.match(p205Conflicting.recommendation.reason,/does not confirm that outcome/i);

const p205NoneReturned=analyzeDiagnosticCase({...p205Base,entries:{...p205ActiveCodeEvidence,...p205Prerequisites,p205b_cycle:{choice:"Repeat sequence completed; none of the nine listed yellow UQLS faults returned active"},p205b_result:{choice:"None of the nine listed yellow UQLS faults returned active after repeat test"}}},p205Steps);
assert.equal(p205NoneReturned.recommendation.stepId,"p205b_result");
assert.equal(p205NoneReturned.recommendation.state,"review");
assert.match(p205NoneReturned.recommendation.stepTitle,/No UQLS replacement indicated/i);

console.log("IronKnuckle Diagnostic Brain v3 specialist and knowledge tests passed.");

for(const [id,choice,target] of [["enable","Engine speed / sync data abnormal","sync_isolate"],["enable_isolate","Inhibit cause corrected","enable"],["sync_isolate","Speed or synchronization cause corrected","enable"],["injection_check","Injection delivery or authorization abnormal","injection_isolate"],["injection_isolate","Injection defect corrected","injection_check"],["injection_check","Injection delivery and authorization meet OEM criteria","air_exhaust"]]){const result=analyzeDiagnosticCase({...crankBase,entries:{[id]:{choice}}},crankPlan);assert.equal(result.recommendation.stepId,target);}

for(const [base,steps,repeat,ids] of [[lowPowerBase,lowPowerSteps,"airfuel",["air_isolate","delivery_isolate","plausibility_isolate"]],[afterBase,afterSteps,"data",["after_sensor_isolate","after_pressure_isolate","after_dosing_isolate"]]]){
 for(const id of ids){
  const stage=steps.find(x=>x.id===id);assert.ok(stage?.optional);
  for(const choice of stage.choices){const decision=analyzeDiagnosticCase({...base,entries:{[id]:{choice}}},steps).recommendation;assert.equal(decision.state,choice==="Defect isolated and corrected"?"next":"hold");assert.equal(decision.stepId,choice==="Defect isolated and corrected"?repeat:id);}
 }
 const retest=analyzeDiagnosticCase({...base,entries:{[repeat]:{choice:"Original symptom resolved after confirmed correction"}}},steps).recommendation;assert.equal(retest.stepId,"verify");
}

const eprvRoutes=[["p016f_eprv_scope","Current OEM conversion procedure confirmed applicable; original EPRV fitted","p016f_eprv_repair"],["p016f_eprv_scope","Conversion already completed or current OEM procedure directs different repair","p016f_eprv_alternate"],["p016f_eprv_repair","Authorized repair completed; hardware and software requirements satisfied","p016f_eprv_retest"],["p016f_eprv_alternate","Authorized repair completed; hardware and software requirements satisfied","p016f_eprv_retest"],["p016f_eprv_retest","P009B inactive after repair; reassess P016F","p016f_confirm"],["p016f_eprv_retest","P009B remains active or intermittent","p016f_eprv_scope"]];
for(const [id,choice,target] of eprvRoutes){const d=analyzeDiagnosticCase({...p016fCase,entries:{[id]:{choice}}},p016fPlan.steps).recommendation;assert.equal(d.stepId,target);assert.equal(d.state,"next");}
for(const id of ["p016f_eprv_scope","p016f_eprv_repair","p016f_eprv_alternate","p016f_eprv_retest"]){const stage=p016fPlan.steps.find(x=>x.id===id);assert.equal(stage.optional,true);const choice=stage.choices.at(-1);const d=analyzeDiagnosticCase({...p016fCase,entries:{[id]:{choice}}},p016fPlan.steps).recommendation;assert.equal(d.state,"hold");}
const bothInactive={...p016fCase,entries:{scan:{faultCodes:[{code:"P016F00",status:"inactive"},{code:"P009B13",status:"inactive"}]},p016f_eprv_retest:{choice:"P009B inactive after repair; reassess P016F",recordedAt:"2026-01-01T00:00:00Z"},p016f_confirm:{choice:"Both faults inactive after EPRV repair; original conditions reproduced",recordedAt:"2026-01-01T00:01:00Z"}}};
assert.equal(analyzeDiagnosticCase(bothInactive,p016fPlan.steps).recommendation.stepId,"p016f_verify");
assert.equal(analyzeDiagnosticCase({...bothInactive,entries:{...bothInactive.entries,scan:{faultCodes:[{code:"P016F00",status:"inactive"},{code:"P009B13",status:"active"}]}}},p016fPlan.steps).recommendation.state,"hold");

const pairCase={...k010EligibleCase,entries:{scan:{faultCodes:k010Codes.slice(0,2)},p016f_confirm:{choice:"P016F-00 and one other K01029637 code present; current OEM applicability confirmed"}}};
assert.equal(analyzeDiagnosticCase(pairCase,p016fPlan.steps).recommendation.stepId,"p016f_cbr_filter");
assert.equal(analyzeDiagnosticCase({...pairCase,entries:{...pairCase.entries,scan:{faultCodes:[{code:"P016F00",status:"active"}]}}},p016fPlan.steps).recommendation.state,"hold");
assert.equal(analyzeDiagnosticCase({...pairCase,vehicle:{...pairCase.vehicle,emissions:""}},p016fPlan.steps).recommendation.state,"hold");

// A corrected fault remains in stored history but must never authorize a new
// decision, inflate evidence counts, or create an exact-code case match.
for(const archivedKey of ["superseded::fault-identity::old","scan_reference::superseded::old","scan_reference::scan_reference::superseded::old"]){
 const archived={faultCodes:[{code:"P205B64",controller:"EMS",status:"active"}],choice:"Historical finding",notes:"J1939 harness issue"};
 const entries={...p205Prerequisites,[archivedKey]:archived,p205b_result:{choice:p205FinalChoice}};
 const record={...p205Base,entries};
 const blocked=analyzeDiagnosticCase(record,p205Steps);
 assert.equal(blocked.recommendation.stepId,"p205b_applicability",archivedKey);
 assert.equal(blocked.recommendation.state,"hold",archivedKey);
 assert.equal(blocked.evidence.faultCodeCount,0,archivedKey);
 assert.equal(currentScanFaults(record).length,0);
 assert.equal(record.entries[archivedKey],archived,"Original history retained");
 const flowId="fault_guidance_p205b";
 const guided={...record,guidedFaultFlows:{[flowId]:{faultGuidance:true,steps:p205Steps}},entries:{[archivedKey]:archived,[flowId+"::p205b_applicability"]:p205Prerequisites.p205b_applicability}};
 const scoped=scopeFaultEvidence(guided,p205Steps);
 assert.equal(currentScanFaults(scoped).length,0);
 assert.equal(analyzeDiagnosticCase(guided,p205Steps).recommendation.state,"hold");
 const current={...guided,entries:{...guided.entries,scan:{faultCodes:[{code:"P205B64",controller:"EMS",status:"active"}]}}};
 assert.equal(analyzeDiagnosticCase(current,p205Steps).recommendation.stepId,"p205b_connector");
 const historicalCandidate={...verifiedReference,complaint:"",entries:{[archivedKey]:{faultCodes:[{code:"SPN 123 FMI 4"}]}}};
 assert.equal(analyzeDiagnosticCase({...currentWithCode,complaint:""},powertrainSteps,{relatedCases:[historicalCandidate]}).verifiedCaseMatches.length,0);
}

{
 const {rankFaults,correlateFaults}=await import("../js/dcc-fault-queue.js");
 const fault=(code,controller="EMS",status="active",id=code)=>({id,code,controller,status});
 const scr=fault("P20EE00"),inducement=fault("P103C00"),unrelated=fault("P106063");
 for(const code of ["P20E800","P245213","P242A15"]){
  const upstream=fault(code),rows=[scr,inducement,upstream,unrelated].map(fault=>({fault}));
  const ordered=rankFaults(rows,afterBase.vehicle);
  assert.equal(ordered[0].fault.code,code);
  assert.equal(ordered.find(x=>x.fault===unrelated).priority,20);
  assert.ok(ordered.findIndex(x=>x.fault===scr)<ordered.findIndex(x=>x.fault===inducement));
  assert.equal(correlateFaults(rows,afterBase.vehicle).length,2);
  for(const choice of ["Multiple related faults; primary not identified","Active after-treatment fault(s) present; not yet diagnosed"]){
   const record={...afterBase,entries:{codes:{choice,faultCodes:[scr,inducement,upstream,unrelated]}}};
   const before=JSON.stringify(record),decision=analyzeDiagnosticCase(record,afterSteps).recommendation;
   assert.equal(decision.state,"hold");
   assert.equal(decision.stepId,"codes");
   assert.ok(decision.action.includes("Open Fault queue and select "+code+" (EMS)"),decision.action);
   assert.match(decision.action,/Review P20EE00 independently afterward/);
   assert.equal(JSON.stringify(record),before,"Advisory ranking must not mutate evidence");
  }
  for(const inactive of [fault(code,"EMS","inactive"),fault(code,"EMS","unknown"),fault(code,"ACM"),fault(code,"")]){
   assert.notEqual(rankFaults([{fault:inactive},{fault:scr}],afterBase.vehicle).find(x=>x.fault===inactive).priority,10);
  }
  const independent={...afterBase,entries:{codes:{choice:"Multiple related faults; primary not identified",faultCodes:[scr,fault(code,"ACM"),unrelated]}}};
  assert.doesNotMatch(analyzeDiagnosticCase(independent,afterSteps).recommendation.action,/Open Fault queue and select/);
  const verified={...afterBase,guidedFaultOutcomes:{["fault_guidance_"+code]:{verification:"verified"}},entries:{codes:{choice:"Multiple related faults; primary not identified",faultCodes:[scr,upstream]}}};
  assert.doesNotMatch(analyzeDiagnosticCase(verified,afterSteps).recommendation.action,/Open Fault queue and select/);
  const duplicate={...afterBase,entries:{codes:{choice:"Multiple related faults; primary not identified",faultCodes:[scr,upstream,fault(code,"EMS","active","duplicate")]}}};
  assert.doesNotMatch(analyzeDiagnosticCase(duplicate,afterSteps).recommendation.action,/Open Fault queue and select/);
  assert.doesNotMatch(analyzeDiagnosticCase({...independent,vehicle:{...afterBase.vehicle,make:"Volvo"},entries:{codes:{choice:"Multiple related faults; primary not identified",faultCodes:[scr,upstream]}}},afterSteps).recommendation.action,/Open Fault queue and select/);
 }
}

{
 const decision=(entries)=>analyzeDiagnosticCase({...crankBase,entries},crankPlan).recommendation;
 const e=(choice,minute=0)=>({choice,updatedAt:"2026-12-12T12:"+String(minute).padStart(2,"0")+":00Z"});
 for(const [id,choice,target,pattern] of [
 ["enable","Engine physically turns; scan shows no engine speed","sync_isolate",/zero scan RPM alone/i],
 ["enable","Cranking speed below applicable specification","sync_isolate",/WiringHound Starting System/i],
 ["enable","Cranking speed meets criteria; synchronization abnormal","sync_isolate",/phase comparison/i],
 ["enable","Engine does not actually crank","enable",/WiringHound Starting System/i],
 ["injection_check","Injection authorization denied","injection_isolate",/actual injection inhibit/i],
 ["injection_check","Injection authorized; applicable delivery evidence abnormal","injection_isolate",/common rail only/i]
 ]){
  assert.ok(crankPlan.find(s=>s.id===id).choices.includes(choice));
  const d=decision({[id]:e(choice)});
  assert.equal(d.stepId,target,choice);
  assert.equal(d.state,id===target?"hold":"next",choice);
  assert.match(d.action,pattern);
 }
 const denied=e("Injection authorization denied",1);
 assert.match(decision({injection_check:denied,injection_isolate:e("Cause remains unresolved",2)}).action,/actual injection inhibit/i);
 assert.equal(decision({injection_check:denied,injection_isolate:e("Injection defect corrected",2)}).stepId,"injection_check");
 for(const [source,choice,isolate] of [["enable","Start enable missing","enable_isolate"],["enable","Cranking speed below applicable specification","sync_isolate"],["injection_check","Injection authorization denied","injection_isolate"]]){
  const entries={[source]:e(choice,1),[isolate]:e("Defect corrected; engine starts under original conditions",2)};
  assert.ok(crankPlan.find(s=>s.id===isolate).choices.includes(entries[isolate].choice));
  assert.equal(decision(entries).stepId,"verify");
  assert.equal(decision({...entries,verify:e("Cause and repair verified",3)}).state,"review");
  assert.equal(decision({[source]:e(choice,1),verify:e("Cause and repair verified",3)}).stepId,source);
  assert.equal(decision({...entries,[source]:e(choice,4),verify:e("Cause and repair verified",5)}).state,"hold");
  assert.equal(decision({...entries,[isolate]:{...entries[isolate],skipped:true},verify:e("Cause and repair verified",3)}).state,"hold");
 }
 const failedFuel={fuel:e("Supply outside specification",1),fuel_isolation:e("Defect confirmed and corrected",2)};
 assert.equal(decision({...failedFuel,verify:e("Cause and repair verified",4)}).stepId,"fuel_retest");
 const retest=e("Fuel supply meets OEM specification under cranking conditions",3);
 assert.equal(decision({...failedFuel,fuel_retest:retest,verify:e("Cause and repair verified",4)}).state,"review");
 assert.equal(decision({...failedFuel,fuel_isolation:e("Defect confirmed and corrected",4),fuel_retest:retest,verify:e("Cause and repair verified",5)}).stepId,"fuel_retest");
 const {assessIndividualReading}=await import("../js/mack-measurement-profiles.js");
 const label="Actual low-side fuel pressure",condition="Fixture cranking state",specification="Synthetic test range only";
 const evidence={mackTestEvidence:{condition,specification,values:{[label]:"5 psi"},individualAssessment:{label,...assessIndividualReading("5 psi","psi",10,20,specification,condition,true)}}};
 const conflict={...e("Fuel supply meets specification",1),measurements:evidence};
 assert.equal(decision({fuel:conflict,verify:e("Cause and repair verified",2)}).stepId,"fuel");
 assert.equal(decision({...failedFuel,fuel_retest:{...retest,measurements:evidence},verify:e("Cause and repair verified",4)}).stepId,"fuel_retest");
}


 // Historical common-rail reference scope is shared by the plan and runtime.
 // A suffix/prefix fragment or non-EMS fault cannot authorize its branch.
 for(const emissions of ["US17+OBD160","XUS17+OBD16","US17+OBD16 unknown","US17+OBD",""]){
  const record={...k010EligibleCase,vehicle:{...k010EligibleCase.vehicle,emissions}};
  const plan=getP016F00Guidance({code:"P016F00"},record);
  assert.equal(plan.caseFlags.k010Candidate,false,emissions);
  assert.equal(analyzeDiagnosticCase(record,plan.steps).recommendation.stepId,"p016f_confirm",emissions);
 }
 for(const emissions of ["US17+OBD16","US17+OBD2016","US17+OBD18","US17+OBD2019"]){
  const record={...k010EligibleCase,vehicle:{...k010EligibleCase.vehicle,emissions}};
  const plan=getP016F00Guidance({code:"P016F00"},record);
  assert.equal(plan.caseFlags.k010Candidate,true,emissions);
  assert.equal(analyzeDiagnosticCase(record,plan.steps).recommendation.stepId,"p016f_cbr_filter",emissions);
 }
 {
  const wrongReporter={...k010EligibleCase,entries:{...k010EligibleCase.entries,scan:{faultCodes:k010Codes.map(f=>({...f,controller:f.code==="P228F-00"?"ABS":"EMS"}))}}};
  assert.equal(analyzeDiagnosticCase(wrongReporter,k010Plan.steps).recommendation.stepId,"p016f_confirm");
  const unrelatedEprv={...p009bActiveCase,entries:{...p009bActiveCase.entries,scan:{faultCodes:[{code:"P016F00",status:"active",controller:"EMS"},{code:"P009B13",status:"active",controller:"ABS"}]}}};
  assert.equal(analyzeDiagnosticCase(unrelatedEprv,p016fPlan.steps).recommendation.stepId,"p016f_low_side");
  const staleScope={...k010EligibleCase,vehicle:{...k010EligibleCase.vehicle,emissions:""},entries:{...k010EligibleCase.entries,p016f_cbr_filter:{choice:"Both CBR inspection areas checked; no defect found"}}};
  assert.equal(analyzeDiagnosticCase(staleScope,k010Plan.steps).recommendation.stepId,"p016f_confirm");
  assert.equal(analyzeDiagnosticCase(staleScope,k010Plan.steps).recommendation.state,"hold");
 }

// Neutral-lock with active shift-related faults: do not authorize component tests.
{
 const base={...driveBase,complaint:"Unit stuck in neutral"};
 const decide=choice=>analyzeDiagnosticCase({...base,entries:{codes:{choice}}},driveSteps).recommendation;
 const active=decide("Relevant active fault(s) found; not yet diagnosed");
 assert.equal(active.state,"hold"); assert.match(active.action,/SPN 597 FMI 2/); assert.match(active.action,/shift-inhibit/); assert.match(active.action,/Never bypass/);
 const missing=decide("Related controller data unavailable");
 assert.equal(missing.state,"hold"); assert.match(missing.action,/WiringHound/); assert.match(missing.action,/configuration/);
 assert.equal(decide("No relevant faults retrieved after complete scan").stepId,"data");
}

// Radar-connected no-shift case: targeted shared guidance, no fabricated verification.
{
 const vehicle={make:"Mack",model:"Anthem",emissions:"US21"};
 const complaint="When front radar is plugged in it won't go into gear";
 const steps=workflows.drivetrain_fault.steps;
 const r={workflowId:"drivetrain_fault",vehicle,complaint,currentStep:1,entries:{complaint:{choice:"No shift / gear unavailable"},codes:{choice:"Relevant active fault(s) found; not yet diagnosed"}}};
 const result=analyzeDiagnosticCase(r,steps);
 assert.equal(result.recommendation.state,"hold");assert.match(result.recommendation.action,/forward radar connection/);assert.match(result.recommendation.action,/not proof of a failed module/);
 assert.equal(result.fieldCaseReferences.length,1);assert.equal(result.verifiedCaseMatches.length,0);
 const wh=analyzeDiagnosticCase({workflowId:"j1939_network",vehicle,complaint,entries:{baseline:{choice:"Multiple modules offline"}}},electricalSteps);
 assert.equal(wh.recommendation.stepId,"network_supply");assert.match(wh.recommendation.action,/forward radar connection/);assert.equal(wh.fieldCaseReferences.length,1);
 const normal=analyzeDiagnosticCase({...r,complaint:"Harsh shift",entries:{codes:{choice:"Relevant active fault(s) found; not yet diagnosed"}}},steps);
 assert.doesNotMatch(normal.recommendation.action,/forward radar connection/);assert.equal(normal.fieldCaseReferences.length,0);
}

// Historical branch identity checks share the exact same scope evaluator.
for(const v of [{engineMake:"Cummins"},{engine:"DD13"},{engine:"MP8 or MP10"}]){
 const record={...k010EligibleCase,vehicle:{...k010EligibleCase.vehicle,...v}};
 const plan=getP016F00Guidance({code:"P016F00"},record);
 assert.equal(plan.caseFlags.k010Candidate,false);
 assert.equal(analyzeDiagnosticCase(record,plan.steps).recommendation.stepId,"p016f_confirm");
}

// Diagnostic Brain delegates powered CAN evidence to the existing WiringHound adapter.
{
 const stages=[...electricalSteps,{id:"network_signal",title:"Check CAN signal integrity"},{id:"all_isolated",title:"Check isolated network paths"}];
 const entry=(choice,n)=>({choice,updatedAt:"2026-12-15T12:0"+n+":00Z"});
 const network={...base,entries:{network_supply:entry("All affected controller supplies and grounds meet OEM criteria",1),network_identity:entry("CAN pair, topology and resistance procedure confirmed",2),resistance:entry("Resistance meets documented specification for this setup",3)}};
 assert.equal(analyzeDiagnosticCase(network,stages).recommendation.stepId,"network_signal");
 const observed={...network,entries:{...network.entries,network_signal:entry("One line stuck or behaves abnormally",4)}};
 assert.equal(analyzeDiagnosticCase(observed,stages).recommendation.stepId,"all_isolated");
 assert.match(analyzeDiagnosticCase(observed,stages).recommendation.action,/documented pair and individual conductor isolation/);
}


{
 const {rankFaults,correlateFaults}=await import("../js/dcc-fault-queue.js");
 const vehicle={make:"Mack"};
 const row=(code,controller,status="active",batch="",verified=false)=>({fault:{id:code+"-"+controller+"-"+batch,code,controller,status,...(batch?{reportEvidence:{reportBatchId:batch}}:{})},verified});
 const groups=(rows,v=vehicle)=>correlateFaults(rows,v).filter(g=>g.availabilityTarget);
 const vecu=row("U010087","VECU","active","scan1"),acm=row("U010000","ACM","confirmed","scan1"),subnet=row("U114600","ACM","active","scan1");
 const lcmVecu=row("U018287","VECU","active","scan1"),lcmIC=row("U018287","Instrument Cluster","confirmed","scan1");
 const independent=row("P106063","EMS"),all=[independent,vecu,acm,subnet,lcmVecu,lcmIC];
 const relationships=correlateFaults(all,vehicle);
 assert.equal(relationships.length,2,"target groups replace covered network pairs, not fault rows");
 assert.deepEqual(groups(all).map(g=>g.availabilityTarget),["EMS","LCM"]);
 assert.equal(groups(all)[0].faults.length,3);
 assert.equal(groups(all)[1].faults.length,2);
 assert.deepEqual(groups(all)[1].codes,["U018287"]);
 assert.equal(groups(all)[1].faults[0],lcmVecu.fault);
 assert.match(groups(all)[0].reason,/same live scan/);
 assert.match(groups(all)[0].reason,/not proof of a failed module or common physical bus/);
 const ordered=rankFaults(all,vehicle);
 assert.equal(ordered.length,all.length);
 assert.equal(ordered.find(r=>r.fault===lcmIC.fault).priority,0);
 assert.match(ordered.find(r=>r.fault===acm.fault).reason,/Confirm live availability/);
 assert.equal(ordered.find(r=>r.fault===independent.fault).priority,20);
 assert.ok(ordered.every(r=>!r.verified));
 for(const candidates of [
  [lcmVecu,row("U018287","Vehicle ECU","active","scan1")],
  [lcmVecu,row("U018287","","active","scan1")],
  [lcmVecu,row("U018287","LCM","active","scan1")],
  [lcmVecu,row("U018287","IC","inactive","scan1")],
  [lcmVecu,row("U018287","IC","intermittent","scan1")],
  [lcmVecu,row("U018287","IC","unknown","scan1")],
  [lcmVecu,row("U018287","IC","active","scan1",true)],
  [lcmVecu,row("U018287","IC","active","scan2")],
  [lcmVecu,row("U018287","IC")],
  [vecu,lcmIC],
  [vecu,row("U0100","ACM","active","scan1")],
  [vecu,row("U010087","ACM","active","scan1")],
  [acm,subnet]
 ])assert.equal(groups(candidates).length,0,"must not infer an independent reporter, target, batch or active status");
 assert.equal(groups([lcmVecu,lcmIC],{make:"Volvo"}).length,0);
 assert.equal(groups([row("U018287","VECU"),row("U018287","IC")]).length,1);
}
