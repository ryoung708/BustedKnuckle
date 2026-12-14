import assert from "node:assert/strict";
import {getMackP205B64Guidance,MACK_UQLS_YELLOW_CODES} from "../js/oem-fault-guidance.js";
import {analyzeDiagnosticCase} from "../js/diagnostic-brain.js";
const codes=["P205B64","P203A13","P203C00","P206A13","P206C00","P206B64","P205A13","P205C00","P204364"];
assert.deepEqual(Object.keys(MACK_UQLS_YELLOW_CODES),codes);
for (const code of codes) {
 const plan=getMackP205B64Guidance({code},{make:"Mack",model:"Anthem",year:"2022",emissions:"US17+OBD16"});
 assert.ok(plan,code+" should launch the Mack UQLS bulletin workflow");
 assert.equal(plan.steps.length,8);
 assert.deepEqual(plan.relatedFaultCodes,codes);
 assert.match(plan.steps[0].instruction,new RegExp(code));
 assert.match(plan.steps[5].instruction,/ANY of the nine listed yellow UQLS faults/i);
 assert.match(plan.steps[6].instruction,/ANY of the nine yellow UQLS faults/i);
}
assert.match(getMackP205B64Guidance({code:"P203A13"},{make:"Mack"}).steps[0].instruction,/Reductant Level Sensor/);
assert.equal(getMackP205B64Guidance({code:"P203A13"},{make:"Volvo"}),null);
assert.equal(getMackP205B64Guidance({code:"P205A13"},{make:"Mack"}).steps[0].choices[0],"At least one listed yellow UQLS fault active/confirmed and applicability verified");
const plan=getMackP205B64Guidance({code:"P205B64"},{make:"Mack"});
const steps=plan.steps;
const base={workflowId:"fault_guidance_p205b64",vehicle:{make:"Mack",model:"Anthem",year:"2020",engine:"MP8",emissions:"US17+OBD16"},entries:{scan:{faultCodes:[{code:"P205B64",controller:"EMS",status:"active"}]}}};
const stopped=analyzeDiagnosticCase({...base,entries:{p205b_applicability:{choice:"AN(4), PR(4), or emissions applicability unknown — stop"}}},steps);
assert.equal(stopped.recommendation.state,"hold");
assert.match(stopped.recommendation.action,/Stop this guided path/i);
const inactive=analyzeDiagnosticCase({...base,entries:{scan:{faultCodes:[{code:"P205B64",controller:"EMS",status:"inactive"}]},p205b_applicability:{choice:"None of the listed yellow UQLS faults active/confirmed — no troubleshooting required"}}},steps);
assert.equal(inactive.recommendation.state,"review");
const active=analyzeDiagnosticCase({...base,entries:{...base.entries,p205b_applicability:{choice:"At least one listed yellow UQLS fault active/confirmed and applicability verified"}}},steps);
assert.equal(active.recommendation.stepId,"p205b_connector");
const cleanConnector=analyzeDiagnosticCase({...base,entries:{...base.entries,
 p205b_applicability:{choice:"At least one listed yellow UQLS fault active/confirmed and applicability verified"},
 p205b_connector:{choice:"No pin, wire, corrosion or moisture damage found"}
}},steps);
assert.equal(cleanConnector.recommendation.stepId,"p205b_quality");
assert.equal(cleanConnector.recommendation.state,"next");
const damagedConnector=analyzeDiagnosticCase({...base,entries:{...base.entries,
 p205b_applicability:{choice:"At least one listed yellow UQLS fault active/confirmed and applicability verified"},
 p205b_connector:{choice:"Damage, corrosion or water intrusion found"}
}},steps);
assert.equal(damagedConnector.recommendation.stepId,"p205b_connector");
assert.equal(damagedConnector.recommendation.state,"hold");
const completedPrerequisites={
 p205b_applicability:{choice:"At least one listed yellow UQLS fault active/confirmed and applicability verified"},
 p205b_connector:{choice:"No pin, wire, corrosion or moisture damage found"},
 p205b_quality:{choice:"DEF quality acceptable per Mack specification"},
 p205b_freeze:{choice:"Tank is not frozen"},
 p205b_fill:{choice:"Tank adequately filled per Mack procedure"}
};
const result=analyzeDiagnosticCase({...base,entries:{...base.entries,
 ...completedPrerequisites,
 p205b_cycle:{choice:"Repeat sequence completed; one or more listed yellow UQLS faults returned active/confirmed"},
 p205b_result:{choice:"One or more listed yellow UQLS faults returned active/confirmed after repeat test"}
}},steps);
assert.equal(result.recommendation.state,"next");
assert.match(result.recommendation.action,/Replace the DEF Level \/ UQLS sensor/i);
assert.equal(result.recommendation.stepTitle,"Replace DEF Level / UQLS sensor");
const exactUiChoice=analyzeDiagnosticCase({...base,entries:{...base.entries,
 ...completedPrerequisites,
 p205b_cycle:{choice:"Repeat sequence completed; one or more listed yellow UQLS faults returned active/confirmed"},
 p205b_result:{choice:"The yellow faults returned"}
}},steps);
assert.equal(exactUiChoice.recommendation.state,"next");
assert.equal(exactUiChoice.recommendation.stepTitle,"Replace DEF Level / UQLS sensor");
assert.match(exactUiChoice.recommendation.action,/RECOMMENDATION: Replace the DEF Level \/ UQLS sensor/i);
assert.match(exactUiChoice.recommendation.explanation,/Verify completed UQLS repair/i);
assert.equal(exactUiChoice.recommendation.verificationEligible,false);
const noYellowReturn=analyzeDiagnosticCase({...base,entries:{...base.entries,
 ...completedPrerequisites,
 p205b_cycle:{choice:"Repeat sequence completed; none of the nine listed yellow UQLS faults returned active"},
 p205b_result:{choice:"None of the yellow faults returned"}
}},steps);
assert.equal(noYellowReturn.recommendation.state,"review");
assert.match(noYellowReturn.recommendation.action,/Do not replace the UQLS/i);
console.log("Mack CBR 2107-22 all-nine-code workflow tests passed.");

import {renderTestVisual} from "../js/guided-test-library.js";
for(const code of codes){
 const plan=getMackP205B64Guidance({code},base.vehicle);
 for(const step of plan.steps)assert.match(renderTestVisual(step),/role="img"/,code+" "+step.id);
 const scan={faultCodes:[{code,status:"active",controller:"EMS"}]};
 const prior={scan,...completedPrerequisites,p205b_cycle:{choice:"Repeat sequence completed; one or more listed yellow UQLS faults returned active/confirmed"},p205b_result:{choice:"One or more listed yellow UQLS faults returned active/confirmed after repeat test"}};
 const decision=analyzeDiagnosticCase({...base,entries:prior},plan.steps).recommendation;
 assert.equal(decision.stepId,"p205b_postrepair");assert.equal(decision.verificationEligible,false);
 const verified=analyzeDiagnosticCase({...base,entries:{...prior,p205b_postrepair:{choice:"Authorized UQLS repair completed; fresh scan and prescribed verification pass"}}},plan.steps).recommendation;
 assert.equal(verified.state,"review");assert.equal(verified.verificationEligible,true);
 assert.equal(analyzeDiagnosticCase({...base,entries:{scan,p205b_postrepair:{choice:"Authorized UQLS repair completed; fresh scan and prescribed verification pass"}}},plan.steps).recommendation.state,"hold");
 assert.equal(analyzeDiagnosticCase({...base,entries:{...prior,p205b_postrepair:{choice:"Repair pending or verification incomplete"}}},plan.steps).recommendation.state,"hold");
}
assert.equal(noYellowReturn.recommendation.verificationEligible,false);
assert.equal(inactive.recommendation.verificationEligible,false);

// Mid-procedure navigation and resumed evidence cannot bypass the scope gate.
{
 const scan={faultCodes:[{code:"P205B64",controller:"ACM",status:"active"}]};
 const entries={scan,...completedPrerequisites,p205b_cycle:{choice:"Repeat sequence completed; one or more listed yellow UQLS faults returned active/confirmed"}};
 const decide=(vehicle,entries)=>analyzeDiagnosticCase({...base,vehicle,entries},steps).recommendation;
 assert.equal(decide(base.vehicle,entries).stepId,"p205b_result");
 for(const vehicle of [{...base.vehicle,model:"AN(4)"},{...base.vehicle,model:"PR(4)"},{...base.vehicle,year:"2025"},{...base.vehicle,emissions:""}])assert.equal(decide(vehicle,entries).stepId,"p205b_applicability");
 for(const controller of ["ABS","VECU","unknown",""])assert.equal(decide(base.vehicle,{...entries,scan:{faultCodes:[{code:"P205B64",controller,status:"active"}]}}).stepId,"p205b_applicability");
 const {p205b_applicability,...bypass}=entries;
 assert.equal(decide(base.vehicle,bypass).stepId,"p205b_applicability");
 assert.equal(decide(base.vehicle,{...entries,p205b_applicability:{...p205b_applicability,skipped:true}}).stepId,"p205b_applicability");
 const result={...entries,p205b_result:{choice:"One or more listed yellow UQLS faults returned active/confirmed after repeat test"}};
 assert.equal(decide(base.vehicle,{...result,p205b_cycle:{...result.p205b_cycle,skipped:true}}).stepId,"p205b_cycle");
}
