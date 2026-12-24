// IronKnuckle branching diagnostic decision engine v1.
// Deterministic, evidence-led routing. Recommendations are not diagnoses.
import {electricalMeasurementDirection} from "./electrical-measurement-evidence.js";
import {scopeCaptureText} from "./can-scope-capture.js";
import {POWER_LOSS_CORRECTED} from "./wiringhound-complaint-engine.js";
const powerLossRepairStages=new Set(["battery_baseline","battery_connections","main_disconnect","main_distribution","grounds","ignition_feed","intermittent_localization"]);
const powerLossStable={scope:["all vehicle electrical power is lost","cab and dash go dark or reboot; some chassis power remains"],battery_baseline:["battery-post voltage stays stable during the event"],battery_connections:["connection checks are within applicable limits","all battery connections pass"],main_disconnect:["switch path remains stable during event","vehicle has no separate master disconnect / not applicable"],main_distribution:["main distribution feed remains stable","distribution remains stable"],grounds:["ground paths remain within applicable limits","all primary grounds pass"],ignition_feed:["switched feeds remain stable during event","ignition and run feeds stable"]};
const recordedTime=e=>Date.parse(e?.updatedAt||e?.recordedAt||"");
const CAN_LINK="can pair, topology and resistance procedure confirmed";
const OTHER_LINK="other documented data-link method confirmed";
const NETWORK_CORRECTED="documented link defect localized and repaired";
const SIGNAL_CORRECTED="repair verified; original signal abnormality corrected";
const signalAbnormal=new Set(["ringing or distorted transitions","one line stuck or behaves abnormally","both lines track with missing differential during expected traffic","no activity when communication is expected","intermittent signal degradation or dropout"]);
const canNetworkStages=new Set(["resistance","network_signal","addon","addon_review","module_isolation","module_branch_review","all_isolated","segment","harness"]);
const linkChoice=e=>e&&!e.skipped?String(e.choice||"").trim().toLowerCase():"";
function currentLinkIdentity(entries={}){
 const identity=entries.network_identity;
 const lastSupply=Math.max(...[entries.network_supply,entries.network_retest].filter(e=>e&&!e.skipped).map(recordedTime).filter(Number.isFinite),-Infinity);
 return Number.isFinite(recordedTime(identity))&&recordedTime(identity)>=lastSupply?linkChoice(identity):"";
}
export function canScopeEvidenceAllowed(record,stepId){
 return record?.workflowId==="j1939_network"&&currentLinkIdentity(record.entries)===CAN_LINK&&
  (stepId==="network_signal"||(stepId==="verify"&&Boolean(linkChoice(record.entries?.network_signal))));
}
const documentedLinkCorrection=e=>linkChoice(e)===NETWORK_CORRECTED&&String(e.notes||"").trim()&&Number.isFinite(recordedTime(e));
const documentedPowerCorrection=e=>e&&!e.skipped&&e.choice===POWER_LOSS_CORRECTED&&String(e.notes||"").trim()&&Number.isFinite(recordedTime(e));
const has=(value,...terms)=>terms.some(term=>value.includes(term));
const result=(stepId,reason,action,state="next")=>({stepId,reason,action,state});
function explicitlyAbnormal(value=""){
  const text=String(value||"").toLowerCase()
    .replace(/not\s+(?:excessive|abnormal|too high|too low|out of spec)/g,"")
    .replace(/no\s+(?:excessive|abnormal)\s+(?:drop|reading|condition)/g,"");
  // Compare only explicit voltage-drop readings and stated voltage maxima in the same entry.
  const pair=text.match(/(\d+(?:\.\d+)?)\s*(mv|v)\s+drop\b[^;\n]*;\s*spec(?:ification)?\s+max(?:imum)?\s+(\d+(?:\.\d+)?)\s*(mv|v)\b/i);
  if(pair){
    const volts=(n,u)=>Number(n)*(u.toLowerCase()==="mv"?0.001:1);
    if(volts(pair[1],pair[2])>volts(pair[3],pair[4]))return true;
  }
  return /out of spec|outside (?:the )?spec|above (?:the )?(?:spec|limit)|below (?:the )?(?:spec|limit)|excessive|abnormal|too high|too low|large voltage drop|high voltage drop|fails? (?:the )?spec|voltage drop.{0,24}(?:excessive|too high)/i.test(text);
}
function inspectionAction(stepId){
  const actions={
    battery_baseline:"Pause before moving downstream. Recheck the battery bank directly at the lead posts under the same load, then inspect battery condition, interconnects and charging/source conditions. Record the exact OEM limit and retest result.",
    battery_connections:"Inspect the specific battery post, clamp, interconnect or cable connection where the drop was measured. Look for looseness, corrosion, heat, discoloration, damaged crimps or poor terminal contact. Measure across each connection separately under the same load; do not disturb energized high-current connections.",
    main_disconnect:"Do not continue to main distribution yet. Inspect the master disconnect switch and both cable terminations for loose hardware, corrosion, heat/discoloration, damaged contacts or poor terminal fit. Measure voltage drop directly across the closed switch and separately across each cable-to-terminal connection under the same load. Do not bypass or bridge the switch.",
    main_distribution:"Inspect the identified main fuse, fusible link, junction and terminal connections. Compare voltage at the input and output under the same load, then isolate the exact boundary where the voltage is lost. Verify the correct diagram and protection rating.",
    grounds:"Inspect the affected ground terminal, cable, strap and chassis/engine attachment for looseness, corrosion, paint, heat or damaged crimps. Measure each ground-path segment separately under the same load.",
    ignition_feed:"Inspect the identified ignition/run relay, socket terminals, switched feed and control connections. Monitor relay input, control and output under the same operating condition; do not condemn the relay or controller from one reading.",
    intermittent_localization:"Inspect the exact segment or connection where the dropout was captured. Check routing, retention, terminal fit, moisture, chafing and prior repairs, then repeat the same monitored test."
  };
  return actions[stepId]||"Pause progression and investigate the exact test point and circuit boundary that produced the abnormal result. Verify the vehicle-specific specification, inspect the connection/component and repeat the same test before moving on.";
}

// Technician-observed circuit labels from a single LR configuration; not a released
// pinout or applicable OEM specification. Never use this note to authorize a test.
export function vecuSupplyContext(record={},stepId=""){
 const v=record.vehicle||{},make=String(v.make||"").trim().toLowerCase(),model=String(v.model||"").trim().toUpperCase();
 if(make!=="mack"||model!=="LR"||!["network_supply","network_feed","network_retest"].includes(stepId))return [];
 const complaint=String(record.complaint||"");
 if(!/\b(?:vecu|vehicle ecu|vehicle electronic unit)\b/i.test(complaint))return [];
 const context=[
  "Confirm the actual LR build and complete A17 VECU schematic before probing; observed circuit labels from one truck are not a universal pinout.",
  "Trace the documented VECU incoming feed(s), ignition/wake-up and module ground(s). One observed circuit is F16 (10 A, VECU/EMS power) to A17 A11 (EMS power); confirm circuit function and connector view. Compare fuse input/output and module voltage under the prescribed load.",
  "A17 C28 is the 12 V pedal switch supply for this technician-confirmed LR configuration; it is not an incoming VECU power feed. C26 is the 5 V accelerator-pedal supply and C35 is accelerator-pedal ground. These peripheral circuits do not establish primary module supply or ground. Confirm the exact build, prescribed operating state and circuit function before measuring. If C28 is missing or low, establish primary VECU power and grounds first, then isolate the pedal-switch supply and its downstream loads per the approved procedure; never inject voltage or bridge terminals.",
  "A17 has separately labeled DL1 (C31 H / C32 L), DL2 (A15 H / A16 L), DL4 (C37 H / C38 L) and DL5 (C33 H / C34 L). Identify the implicated link and its actual topology before any network test; do not combine pairs or assume a common termination value."
 ];
 if(stepId==="network_retest")context.push("After the documented feed/return repair, recheck VECU live communication, and if the original complaint involves gear engagement, compare brake-pedal input (A5 label), receiving-controller status and shift permission. Do not bypass interlocks; verify stationary operation only under approved safe conditions.");
 return context;
}

export function recommendNextStep(caseRecord,steps){
  if(!Array.isArray(steps)||!steps.length)return null;
  const entries=caseRecord?.entries||{};
  const currentIndex=Math.max(0,Math.min(Number(caseRecord?.currentStep)||0,steps.length-1));
  const currentStep=steps[currentIndex],currentEntry=entries[currentStep?.id]||{};
  const currentChoice=String(currentEntry.choice||"").trim();
  const currentMeasurements=currentEntry.measurements||{};
  const currentDirection=electricalMeasurementDirection(caseRecord?.workflowId,currentStep,currentChoice,currentMeasurements.electricalEvidence);
  if(currentDirection&&!currentEntry.skipped)return result(currentStep.id,currentDirection.reason,currentDirection.action,"hold");
  const hasCurrentDetails=[
    currentEntry.notes,currentMeasurements.condition,currentMeasurements.testPoints,
    currentMeasurements.actual,currentMeasurements.canH,currentMeasurements.canL,
    currentMeasurements.voltage,currentMeasurements.resistance
  ].some(value=>String(value??"").trim()) ||
    Object.values(currentMeasurements.electricalEvidence?.values||{}).some(value=>typeof value==="number"&&Number.isFinite(value)) ||
    Boolean(scopeCaptureText(currentMeasurements.scopeCapture)) ||
    (Array.isArray(currentEntry.faultCodes)&&currentEntry.faultCodes.length>0) ||
    (Array.isArray(currentEntry.evidence)&&currentEntry.evidence.length>0);
  const currentText=[currentMeasurements.actual,currentMeasurements.condition,currentMeasurements.testPoints,currentEntry.notes].filter(Boolean).join(" ");
  if(!currentChoice && caseRecord?.workflowId==="power_loss" && explicitlyAbnormal(currentText))
    return result(currentStep.id,"The recorded reading or notes explicitly describe an out-of-spec or abnormal result. This is an active finding, not a pass; investigate this test point before continuing.",inspectionAction(currentStep.id),"hold");
  if(!currentChoice && hasCurrentDetails)
    return result(currentStep.id,"This stage has saved notes, measurements, fault codes or attachments but no selected observation. That evidence cannot be treated as a pass or used to guess the next test.","Select the observation that best matches the test, or record why the check could not be completed. If none of the options fits, leave the stage open and clarify the finding.","hold");
  const recorded=steps.map((step,index)=>({step,index,entry:entries[step.id]}))
    .filter(x=>x.entry&&!x.entry.skipped&&String(x.entry.choice||"").trim());
  if(!recorded.length)return result(steps[0].id,"No test result has been recorded yet.","Begin by confirming the complaint and capturing the baseline.");
  recorded.sort((a,b)=>{
    const ta=Date.parse(a.entry.updatedAt||a.entry.recordedAt||"");
    const tb=Date.parse(b.entry.updatedAt||b.entry.recordedAt||"");
    if(Number.isFinite(ta)&&Number.isFinite(tb)&&ta!==tb)return ta-tb;
    return a.index-b.index;
  });
  const latest=recorded[recorded.length-1],id=latest.step.id;
  const answer=String(latest.entry.choice||"").toLowerCase();
  const workflow=caseRecord.workflowId||"j1939_network";
  const hold=(why,action)=>result(id,why,action,"hold");
  const go=(target,why,action)=>result(target,why,action);
  const direction=electricalMeasurementDirection(workflow,latest.step,answer,latest.entry.measurements?.electricalEvidence);
  if(direction)return hold(direction.reason,direction.action);
  // A correction can retain the original failed readings as historical evidence.
  // The separate verification stage must establish the post-repair result.
  if(workflow==="power_loss"&&powerLossRepairStages.has(id)&&latest.entry.choice===POWER_LOSS_CORRECTED){
    if(!documentedPowerCorrection(latest.entry))return hold("The correction has not been documented.","Record the exact failed connection or circuit boundary and the repair in test notes before proceeding.");
    return go("verify","A documented correction is recorded at "+latest.step.title+".","Repeat the original operating conditions and measure the same affected points. Confirm the dropout no longer occurs; do not treat the earlier failed reading as a post-repair pass.");
  }
  if(workflow==="power_loss" && explicitlyAbnormal([
    latest.entry.measurements?.actual,latest.entry.measurements?.condition,
    latest.entry.measurements?.testPoints,latest.entry.notes,answer
  ].filter(Boolean).join(" "))){
    return hold("An out-of-spec or abnormal result was recorded at "+latest.step.title+". Investigate this test point before advancing; do not treat the finding as a pass.",inspectionAction(id));
  }

  if(id==="verify"&&workflow==="power_loss"&&["repair verified","repair verified under original conditions","failure no longer occurs","repair verified; original dropout no longer occurs"].includes(answer.trim())){
    const repairs=steps.filter(s=>powerLossRepairStages.has(s.id)&&documentedPowerCorrection(entries[s.id])).sort((a,b)=>recordedTime(entries[b.id])-recordedTime(entries[a.id]));
    if(!repairs.length)return hold("No documented power-distribution correction is recorded.","Return to the actual failed boundary in test history, record the confirmed defect and repair in notes, and select the correction observation. Then repeat the original conditions.");
    const repairedAt=recordedTime(entries[repairs[0].id]),verifiedAt=recordedTime(latest.entry);
    if(!Number.isFinite(verifiedAt)||verifiedAt<repairedAt)return hold("Verification must follow the recorded repair.","Repeat the original operating conditions after the correction and record a fresh verification observation.");
    for(const stage of steps){
      if(stage.id==="verify")continue;
      const e=entries[stage.id];
      if(!e||e.skipped||!String(e.choice||"").trim()||!Number.isFinite(recordedTime(e))||recordedTime(e)<=repairedAt)continue;
      const conflict=electricalMeasurementDirection(workflow,stage,e.choice,e.measurements?.electricalEvidence);
      if(conflict)return result(stage.id,conflict.reason,conflict.action,"hold");
      if(!powerLossStable[stage.id]?.includes(String(e.choice).trim().toLowerCase()))return result(stage.id,"A later power-distribution finding remains unresolved.","Resolve this finding before repeating the original conditions and verifying the repair.","hold");
    }
  }
  if(id==="verify"&&workflow==="j1939_network"&&["repair verified","repair verified under original conditions","failure no longer occurs",SIGNAL_CORRECTED].includes(answer.trim())){
    const supply=entries.network_supply,feed=entries.network_feed,retest=entries.network_retest;
    const chosen=e=>e&&!e.skipped?String(e.choice||"").trim().toLowerCase():"";
    const supplied=chosen(supply),retested=chosen(retest),verifiedAt=recordedTime(latest.entry);
    const dated=e=>e&&!e.skipped&&Number.isFinite(recordedTime(e));
    const supplyOK=supplied==="all affected controller supplies and grounds meet oem criteria";
    const retestOK=["supplies and grounds pass; original communication fault resolved","supplies and grounds pass; communication fault remains"].includes(retested);
    const needsRetest=Boolean(feed||retest||(!supplyOK&&supplied));
    let establishedAt=recordedTime(supply);
    if(needsRetest){
      if(chosen(feed)!=="electrical defect localized and repaired"||!dated(feed))
        return result("network_feed","A localized supply or return correction is not documented.","Record the actual failed boundary and repair before accepting a post-repair supply retest.","hold");
      if(!retestOK||!dated(retest)||recordedTime(retest)<recordedTime(feed)||!dated(supply)||recordedTime(feed)<recordedTime(supply))
        return result("network_retest","Controller supply integrity or its post-repair retest is still unresolved.","Review the recorded supply finding and repeat the applicable supply, ground, wake-up and communication checks before verification.","hold");
      establishedAt=recordedTime(retest);
    }else if(!supplyOK||!dated(supply)){
      return result("network_supply","Affected controller supply integrity has not been established.","Confirm documented power, return and wake-up under the fault condition before judging the data link.","hold");
    }
    const supplyStage=needsRetest?"network_retest":"network_supply",supplyEvidence=entries[supplyStage];
    const conflict=electricalMeasurementDirection(workflow,steps.find(s=>s.id===supplyStage),supplyEvidence.choice,supplyEvidence.measurements?.electricalEvidence);
    if(conflict)return result(supplyStage,conflict.reason,conflict.action,"hold");
    if(!Number.isFinite(verifiedAt)||verifiedAt<establishedAt)return hold("Verification must follow the current controller supply evidence.","Repeat the original conditions and record a fresh verification observation.");
    const identity=entries.network_identity,link=chosen(identity);
    const physicalFindings={
      addon_review:["device wiring / installation fault found","connector or harness branch defect found"],
      module_branch_review:["branch power / ground defect found","connector or harness defect found"],
      harness:["reading changed at a repeatable location"]
    };
    // Restored supply alone is sufficient only when the original communication
    // complaint actually resolved. Otherwise require subsequent localization.
    if(!needsRetest||retested==="supplies and grounds pass; communication fault remains"){
      if(!dated(identity)||![CAN_LINK,OTHER_LINK].includes(link)||recordedTime(identity)<establishedAt||recordedTime(identity)>verifiedAt)return result("network_identity","The applicable link and test procedure have not been confirmed after controller power was established.","Identify the exact affected link and documented procedure before accepting a physical network repair.","hold");
      const linkEstablishedAt=recordedTime(identity);
      const localized=link===CAN_LINK?Object.entries(physicalFindings).filter(([stage,choices])=>dated(entries[stage])&&choices.includes(chosen(entries[stage]))&&recordedTime(entries[stage])>=linkEstablishedAt&&recordedTime(entries[stage])<=verifiedAt):[];
      const specific=link===OTHER_LINK&&documentedLinkCorrection(entries.network_specific)&&recordedTime(entries.network_specific)>=linkEstablishedAt&&recordedTime(entries.network_specific)<=verifiedAt;
      if(!localized.length&&!specific)return result(link===CAN_LINK?"resistance":"network_specific","The physical communication fault has not been localized after the link was confirmed.","Continue the documented link-specific investigation, identify the failed boundary, record the correction and repeat the original communication test.","hold");
      const signal=entries.network_signal;
      const applicableSignal=link===CAN_LINK&&dated(signal)&&recordedTime(signal)>=linkEstablishedAt;
      if(applicableSignal){
        const signalConflict=electricalMeasurementDirection(workflow,steps.find(s=>s.id==="network_signal"),signal.choice,signal.measurements?.electricalEvidence);
        if(signalConflict)return result("network_signal",signalConflict.reason,signalConflict.action,"hold");
      }
      if(applicableSignal&&signalAbnormal.has(chosen(signal))){
        const localizedAt=Math.max(...localized.map(([stage])=>recordedTime(entries[stage])));
        if(recordedTime(signal)>localizedAt)return result("network_signal","A later abnormal signal finding remains unresolved.","Localize the new finding and document the actual correction before repeating the signal test.","hold");
        if(answer!==SIGNAL_CORRECTED)return hold("The recorded signal abnormality needs a specific post-repair retest.","Repeat the original approved signal check and select the signal-corrected observation only if the abnormality is no longer present.");
        const m=latest.entry.measurements||{};
        const hasRepeat=String(m.actual||"").trim()||String(latest.entry.notes||"").trim();
        if(!hasRepeat)return hold("The repeated signal result has not been documented.","Record the after-repair signal measurement or waveform observation, comparable conditions and controller communication.");
      }
      if(answer===SIGNAL_CORRECTED&&!(link===CAN_LINK&&dated(signal)&&recordedTime(signal)>=linkEstablishedAt&&signalAbnormal.has(chosen(signal))))return hold("No applicable recorded signal abnormality supports this verification choice.","Use the ordinary original-condition verification observation, or document the actual abnormal signal and retest.");

    }else{
      const signal=entries.network_signal;
      if(dated(signal)&&recordedTime(signal)>=establishedAt&&signalAbnormal.has(chosen(signal)))return result("network_retest","A signal abnormality was recorded after communication was reported restored.","Repeat the controller communication and supply retest; if communication remains abnormal continue with the confirmed link investigation.","hold");
      if(answer===SIGNAL_CORRECTED)return hold("This supply-restoration case does not contain an applicable localized signal defect.","Use the original-condition verification observation after confirming communication.");
    }
  }
  if(id==="verify"&&workflow==="intermittent"&&["repair verified","repair verified under original conditions","failure no longer occurs"].includes(answer.trim())){
    const isolate=entries.isolate,when=e=>Date.parse(e?.updatedAt||e?.recordedAt||"");
    const newer=(a,b)=>Number.isFinite(when(a))&&Number.isFinite(when(b))&&when(a)>when(b);
    if(!isolate||isolate.skipped||String(isolate.choice||"").trim().toLowerCase()!=="defect repaired; ready for verification"||["pattern","baseline","manipulate"].some(stage=>newer(entries[stage],isolate))||newer(isolate,latest.entry))return result("isolate","A localized correction is missing or an earlier finding was changed after the correction.","Record the exact repeatably failed boundary and confirmed repair, then repeat the original conditions and document the monitoring duration.","hold");
  }
  if(id==="verify"){
    if(["repair verified","repair verified under original conditions","failure no longer occurs","repair verified; original dropout no longer occurs"].includes(answer.trim())||(workflow==="j1939_network"&&answer===SIGNAL_CORRECTED))return result("verify","The technician recorded a successful verification.","Review original complaint conditions, before/after evidence and related faults before closing.","review");
    return hold("The cause or repair has not been fully verified.","Keep the case open and identify the missing proof or repeat the original failure conditions.");
  }

  if(workflow==="power_loss"){
    switch(id){
      case "scope":
        if(has(answer,"all vehicle electrical power is lost","cab and dash go dark or reboot")) return go("battery_baseline","The symptom is consistent with a vehicle-level power interruption.","Measure directly at the battery posts and, if possible, capture voltage during the actual dropout.");
        if(has(answer,"engine shuts off but cab and accessories stay powered")) return hold("The engine shuts off, but vehicle electrical power remains available; this is not a complete vehicle-power-loss event.","Use the DCC Unexpected Shutdown / engine-control path. Preserve engine and controller event data; do not start replacing battery cables or master disconnect components from this symptom.");
        if(has(answer,"no crank; cab and accessories remain powered")) return hold("The cab and accessories remain powered, so the complaint is a no-crank/start-circuit issue rather than complete vehicle power loss.","Use the dedicated WiringHound Starting System workflow; normal crank with no start belongs in DCC. Verify start authorization and starter control separately from the main battery-distribution path.");
        if(has(answer,"only one system or branch loses power")) return hold("The loss is limited to one system or branch, not the complete vehicle electrical supply.","Use the General Electrical or Light INOP workflow for the affected branch. Identify the exact load, fuse/protection device and power/ground boundary.");
        if(has(answer,"could not reproduce")) return hold("The complete-power-loss event was not reproduced.","Record when it occurs, what remains powered and what returns first. Preserve event data and capture the dropout before disturbing connections.");
        return hold("The scope of the electrical power loss is not established.","Determine whether the entire vehicle, cab/chassis supply, starting circuit or one branch loses power. Do not assume a battery/disconnect fault until the scope is confirmed.");
      case "battery_baseline":
        if(has(answer,"battery-post voltage stays stable during the event")) return go("battery_connections","Battery-post voltage stayed stable during the event; continue to the high-current connection boundaries.","Measure loaded voltage drop across each battery post, clamp, interconnect and main cable using the OEM procedure.");
        if(has(answer,"battery-post voltage collapses during the event","voltage is low before the event")) return hold("The source voltage at the battery posts is abnormal during or before the event.","Verify battery-bank configuration, state of charge and condition with the OEM-approved load/conductance test. Check charging/source conditions as indicated and repeat the post measurement under the same load; do not move downstream until the source is proven.");
        if(has(answer,"event not reproduced","no event reading","test condition unclear")) return hold("The battery-post reading has not been captured under the failure condition.","Monitor directly at the lead posts during a safe reproduction and record the operating load and exact reading. A static reading alone does not clear the source.");
        return hold("The battery-post baseline is inconclusive.","Capture the voltage directly at the lead posts during the event and compare it with the vehicle-specific battery test criteria.");
      case "battery_connections":
        if(has(answer,"connection checks are within applicable limits","all battery connections pass")) return go("main_disconnect","The tested battery connections meet the applicable limits under the recorded conditions.","Verify the master disconnect path if equipped. Do not bypass or bridge it.");
        if(has(answer,"not tested","result uncertain","intermittent change reproduced")) return hold("The battery connection checks are incomplete or the connection changes intermittently.","Measure voltage drop across each post, clamp, interconnect and cable termination separately under the same load. Localize the changing boundary before moving downstream.");
        if(has(answer,"excessive drop","loose","damaged","hot","corroded","poor terminal contact")) return hold("A battery connection abnormality is indicated and must be isolated before downstream checks.","Inspect the specific battery post, clamp, interconnect or cable where the drop was measured. Repair only the confirmed connection and repeat the same loaded test.");
        return hold("The battery connections have not been proven within limits.","Complete the loaded voltage-drop checks at every relevant battery connection and record each result before proceeding.");
      case "main_disconnect":
        if(has(answer,"switch path remains stable during event","no separate master disconnect","not applicable")) return go("main_distribution","The master disconnect path is stable or is not fitted on this vehicle.","Trace the primary feed through main protection and distribution points using the correct vehicle diagram.");
        if(has(answer,"power is lost upstream of the switch")) return hold("Power is being lost before it reaches the master disconnect.","Trace the cable from the battery/interconnect to the switch input. Measure at each boundary under the same load and inspect the exact terminal/cable where voltage disappears.");
        if(has(answer,"power is present at input but lost at output","excessive drop across closed switch")) return hold("The master disconnect input is powered but its output is not stable.","Measure voltage drop directly across the closed switch and separately across each terminal connection under load. Inspect the switch contacts and terminations; do not bypass or bridge the switch.");
        if(has(answer,"not tested","result uncertain")) return hold("The master disconnect path has not been verified.","Measure the switch input and output during the event and compare the drop across the closed switch with the OEM limit.");
        return hold("The master disconnect result is inconclusive.","Identify whether the vehicle has a separate disconnect and prove input-to-output continuity under load before continuing.");
      case "main_distribution":
        if(has(answer,"main distribution feed remains stable","distribution remains stable")) return go("grounds","The primary distribution feed remained stable during this test.","Check primary negative, engine, frame and cab ground paths with loaded voltage-drop tests.");
        if(has(answer,"feed disappears before main protection","missing at output","power is lost between protection and distribution")) return hold("The primary feed is lost at or before a main protection/distribution boundary.","Use the correct vehicle diagram to measure at the protection input and output and each downstream junction under the same load. Inspect the exact fuse, fusible link, terminal or junction; do not bridge protection.");
        if(has(answer,"not isolated","diagram or test point unavailable","not tested")) return hold("The main distribution feed has not been isolated to a specific boundary.","Obtain the correct vehicle diagram and test points, then compare voltage at each protection/distribution boundary under load.");
        return hold("The main distribution result is inconclusive.","Identify the exact point where the feed is lost using the vehicle diagram and loaded measurements.");
      case "grounds":
        if(has(answer,"ground paths remain within applicable limits","all primary grounds pass")) return go("ignition_feed","The tested primary ground paths meet the applicable limits.","If source and main distribution remain stable, monitor switched ignition/run and controller wake-up feeds.");
        if(has(answer,"not tested","ground architecture unclear","result uncertain")) return hold("The primary ground paths have not been proven.","Identify the vehicle's actual ground architecture and perform loaded voltage-drop checks at the battery, engine, frame and cab ground boundaries.");
        if(has(answer,"excessive drop","ground path abnormal","ground connection damaged")) return hold("A primary ground-path abnormality is indicated.","Measure each ground segment separately under load, inspect the terminal/strap/chassis attachment and repair only the confirmed boundary.");
        return hold("The primary ground result is inconclusive.","Complete the OEM loaded ground voltage-drop checks and document each test point before proceeding.");
      case "ignition_feed":
        if(has(answer,"switched feeds remain stable during event","ignition and run feeds stable")) return go("intermittent_localization","The monitored switched feeds remained stable during this test.","Continue safe event capture at another documented boundary; avoid replacing a relay or controller without proof.");
        if(has(answer,"ignition or run command disappears","relay control remains; relay output drops","relay output remains; downstream feed drops")) return hold("A switched ignition/run feed or relay boundary drops out during the event.","Identify whether the loss is at the command/input, relay coil/control, relay output or downstream feed. Monitor each boundary under the same event condition and use the correct wiring diagram before replacing a relay or controller.");
        if(has(answer,"control strategy or test point not established","not tested","result uncertain")) return hold("The ignition/run control strategy or test point has not been established.","Use the vehicle-specific diagram and controller logic to identify the command source, relay control and downstream feeds before testing.");
        return hold("The switched ignition/run feed has not been proven stable.","Capture the command, relay input/output and downstream voltage during the same dropout event.");
      case "intermittent_localization":
        if(has(answer,"dropout localized to repeatable connection or segment")) return go("verify","The intermittent dropout has been localized to a repeatable boundary.","Document the exact location and physical evidence, complete the confirmed repair, then repeat the original operating conditions while monitoring the same upstream/downstream points.");
        if(has(answer,"dropout follows vibration or harness movement","dropout follows heat, cold or moisture","no dropout reproduced during monitoring","multiple boundaries remain possible")) return hold("The intermittent dropout has not been localized to one repeatable boundary.","Continue monitoring across the suspected connector, harness segment and upstream/downstream reference points. Change one condition at a time and record exactly where voltage is lost; do not replace parts based only on correlation.");
        return hold("The intermittent power-loss boundary remains unproven.","Capture the event while monitoring the known-good upstream point and downstream feed, then isolate the exact segment before repair.");
    }
  }

  if(workflow==="j1939_network"){
    const link=currentLinkIdentity(entries);
    const currentIdentity=Boolean(link);
    if((canNetworkStages.has(id)||id==="network_specific")&&!currentIdentity)return go("network_identity","The link identification is missing or predates the latest controller supply check.","Confirm the affected link and test method after establishing controller supply integrity.");
    if(canNetworkStages.has(id)&&link!==CAN_LINK)return go(link===OTHER_LINK?"network_specific":"network_identity","CAN-specific testing requires confirmation of the affected link and procedure.","Identify the exact protocol, topology and approved measurement method before interpreting network readings.");
    if(id==="network_specific"&&link!==OTHER_LINK)return go("network_identity","The documented link method has not been confirmed.","Identify the exact link and applicable procedure before proceeding.");
    switch(id){
      case "baseline":
        if(has(answer,"complaint not reproduced"))return hold("The original communication failure was not reproduced.","Capture operating conditions, affected controllers and fault history before selecting another test.");
        if(["both readings remain present / stable","both legs drop out / fall very low","only one leg drops or behaves abnormally","intermittent / changes with key cycle","multiple modules offline","one module offline; others respond"].includes(answer))return go("network_supply","Controller availability or observed link behavior alone cannot distinguish a supply/ground problem from a network fault.","Verify affected controller supplies, grounds and wake-up against the exact diagram before interpreting physical data-link measurements.");
        return hold("The affected network or controllers have not been established.","Record which controllers respond, which are offline, and whether the symptom is present.");
      case "network_supply":
        if(answer==="all affected controller supplies and grounds meet oem criteria")return go("network_identity","The affected controller feeds and grounds were reported within applicable criteria.","Confirm the actual link and approved test method before any protocol-specific test.");
        if(["supply missing at protection or distribution input","supply, return or wake-up abnormal at an affected controller"].includes(answer))return go("network_feed","A controller supply, return or wake-up defect is indicated; do not assume the data link is the primary fault.","Trace the documented affected circuit upstream or along its return and isolate the exact failed boundary.");
        return hold("Controller power, return or wake-up integrity is not established.","Obtain the applicable wiring diagram and record affected circuit readings under the fault condition.");
      case "network_feed":
        if(answer==="electrical defect localized and repaired")return go("network_retest","A localized electrical defect was reported repaired.","Repeat the supply, ground, wake-up and communication observations under original conditions.");
        return hold("The electrical defect has not been localized and repaired.","Use documented source and load-side test points to locate the failed boundary; keep the case open.");
      case "network_retest":
        if(answer==="supplies and grounds pass; original communication fault resolved")return go("verify","The original communication failure was reported resolved after electrical repair.","Record the confirmed defect and repeat original conditions; check remaining faults independently.");
        if(answer==="supplies and grounds pass; communication fault remains")return go("network_identity","Controller power is now established but communication remains abnormal.","Confirm the actual link and its test procedure; do not assume the supply repair resolved every fault.");
        if(answer==="supply, return or wake-up remains abnormal")return go("network_feed","The electrical abnormality remains after repair.","Return to the affected supply, return or wake-up boundary and isolate the remaining defect.");
        return hold("The post-repair retest is incomplete.","Repeat original conditions and verify both electrical supply and controller communication.");
      case "network_identity":
        if(answer===CAN_LINK)return go("resistance","The CAN pair, topology and applicable resistance method were confirmed.","Use the documented de-energized test setup, not a generic resistance target.");
        if(answer===OTHER_LINK)return go("network_specific","A different documented link method was confirmed.","Follow that exact procedure and record measured results and the failed boundary.");
        return hold("The affected link or test method is not confirmed.","Obtain the exact vehicle diagram and applicable procedure. Do not use a CAN pinout or resistance criterion for an unidentified link.");
      case "network_specific":
        if(answer===NETWORK_CORRECTED&&documentedLinkCorrection(latest.entry))return go("verify","A documented link-specific defect was reported corrected.","Repeat the original conditions and confirm affected-controller communication and remaining faults.");
        return hold("A link-specific correction has not been documented.","Follow the applicable test method and document the exact failed boundary and repair in test notes before verifying.");
      case "resistance":
        if(answer==="resistance meets documented specification for this setup")return go("network_signal","Resistance was reported within the documented criterion; a static reading cannot establish powered signal quality.","Repeat the applicable powered link check during expected traffic. Use a scope only if appropriate; a documented alternate check is available.");
        if(answer==="lower than expected")return go("all_isolated","Lower-than-documented pair resistance can indicate an extra parallel path, extra termination or an unwanted connection between conductors.","Review the actual termination layout and isolate documented branches or loads per procedure. Repeat the de-energized pair and applicable conductor checks; do not condemn a resistor or module from this reading.");
        if(answer==="higher than expected / open")return go("all_isolated","Higher resistance or OL can indicate a missing termination path, connector issue or open conductor, depending on the documented topology.","Confirm which termination paths should remain connected; check each specified terminated segment and conductor for continuity with power isolated. OL can be expected after intentional isolation.");
        if(has(answer,"lower than","higher than","open"))return go("all_isolated","Resistance differs from the expected value. Remaining connected paths and topology must be accounted for.","Safely isolate the network per the vehicle procedure and repeat the test with connected devices documented.");
        if(has(answer,"unstable"))return go("segment","The resistance reading is unstable; use controlled segmentation to check repeatability.","Divide the network only at approved junctions and identify which segment retains the abnormal reading.");
        return hold("The resistance result or test setup is unclear.","Confirm de-energized state, test pins, meter range and connected terminators/modules.");
      case "network_signal":
        if(answer==="signal matches documented active-traffic criteria")return go("addon","The observed signal was reported within applicable criteria at this point and time. It does not prove all messages or branches are healthy.","Compare affected-controller status during the original event and check documented add-on branches; repeat the same applicable signal check.");
        if(answer==="ringing or distorted transitions")return go("addon","Distorted transitions can be associated with reflections, impedance discontinuities, stubs or loading; the trace alone does not identify a missing resistor.","Check the documented termination and add-on/stub layout. Isolate one approved branch at a time and compare captures at the same points and conditions.");
        if(answer==="one line stuck or behaves abnormally")return go("all_isolated","A fixed or asymmetric line during expected traffic can suggest a conductor, unintended path, connection or transceiver problem.","After approved shutdown and voltage-absence confirmation, compare documented pair and individual conductor isolation checks. Follow the procedure for suspected shorts to return or supply; do not assume the controller failed.");
        if(answer==="both lines track with missing differential during expected traffic")return go("all_isolated","Both lines tracking without valid differential activity during expected traffic is suspicious, but equal levels during recessive idle are normal.","Confirm the traffic state and simultaneous differential measurement first. Isolate the documented link per procedure; check for an unintended H-to-L path and other connected loads only when de-energized.");
        if(answer==="no activity when communication is expected")return go("addon","No observed traffic does not by itself prove a short or an open; wake-up, required transmitting nodes, gateway path and measurement setup also matter.","Confirm required transmitters are awake, the correct link is selected and traffic is expected at the test point; inspect approved add-on branches before narrowing modules and harness.");
        if(answer==="intermittent signal degradation or dropout")return go("segment","A captured intermittent signal change is useful for localization, not proof of a specific component.","Preserve the failing capture, compare approved segment boundaries during the same event and narrow it to a repeatable location.");
        if(answer==="scope unavailable; documented alternate check available")return go("addon","No waveform conclusion has been made. A documented alternative method can still narrow the fault.","Use the applicable scan/meter observation and approved isolation sequence; record the actual result rather than assuming signal integrity.");
        return hold("The powered test method, traffic state or result is unconfirmed.","Confirm the applicable link procedure and expected traffic. Use an approved alternate method if a scope is unavailable; do not infer a fault from an idle or uncertain trace.");
      case "addon":
        if(has(answer,"returns to normal"))return go("addon_review","Network behavior changed after add-on equipment was isolated. This identifies a branch, not automatically a failed device.","Inspect device wiring, connector, power/ground and installation; repeat the test before drawing a conclusion.");
        if(has(answer,"no change","no add-on"))return go("module_isolation","Add-on equipment did not explain the symptom.","Continue controlled one-at-a-time module/branch isolation using the vehicle-specific procedure.");
        return hold("The add-on isolation result is inconclusive.","Repeat the same test and record exactly what was disconnected and the before/after readings.");
      case "addon_review":
        if(["no issue found in add-on branch","no fault found in the add-on branch","no fault found","no damage found","no defect confirmed"].includes(answer))return go("module_isolation","The add-on branch did not reveal a confirmed defect.","Continue with controlled module/branch isolation.");
        if(["device wiring / installation fault found","connector or harness branch defect found"].includes(answer))return go("verify","A physical issue has been identified in the add-on branch.","Document the actual defect and repair, then repeat the original network tests.");
        return hold("The add-on branch has not been conclusively evaluated.","Record connector, wiring, power/ground and installation findings.");
      case "module_isolation":
        if(has(answer,"returned when a particular module"))return go("module_branch_review","Communication recovered after one module was disconnected. The module itself is not yet proven faulty.","Inspect that module's branch, connector, power and ground; repeat isolation to confirm.");
        if(has(answer,"dropout remained","no clear change"))return go("all_isolated","No single module isolation restored communication.","Establish a fully isolated network baseline using the vehicle-specific procedure.");
        return hold("Module isolation was not completed safely or the result is unclear.","Confirm topology and the approved isolation procedure before disconnecting more modules.");
      case "module_branch_review":
        if(["no branch fault / no defect","no branch defect found","no damage found"].includes(answer))return go("all_isolated","The module branch did not reveal a confirmed wiring, connector, power or ground defect.","Continue network isolation; do not condemn the module without its required checks.");
        if(["branch power / ground defect found","connector or harness defect found"].includes(answer))return go("verify","A branch-level defect has been identified for confirmation.","Document physical evidence and repair, then repeat the original communication tests.");
        return hold("The isolated module branch still needs evidence.","Capture connector, power/ground checks and symptom repeatability.");
      case "all_isolated":
        if(!["ol / open circuit","finite resistance remains","very low resistance / near short","reading unstable"].includes(answer))return hold("Complete network isolation has not been confirmed.","Verify OEM network layout, terminator locations and safe disconnect procedure.");
        return go("segment","The isolated-network reading is captured. Localize the affected physical segment next.","Split the network only at approved connectors and compare each segment using the same test.");
      case "segment":
        if(!["abnormal reading remains on cab side","abnormal reading remains on chassis side","both sides show an abnormal path","neither side shows the abnormal reading after separation"].includes(answer))return hold("The network has not been divided into a clearly identified segment.","Confirm connector identity, pinout and which devices remain on each side.");
        return go("harness","The investigation has narrowed the network to a segment or shown a change after segmentation.","Inspect routing, clamps, pass-throughs, moisture paths and prior repairs while monitoring the same measurement.");
      case "harness":
        if(has(answer,"repeatable location","visible damage","corrosion"))return go("verify","A repeatable location or physical defect has been identified; confirm it is causal before closing.","Document exact location, repair and before/after readings, then reproduce the original communication test.");
        if(has(answer,"steady","no change"))return go("segment","The current harness inspection did not localize the fault.","Return to the network split and investigate another documented branch or connector.");
        return hold("The fault location is still broad or not repeatable.","Capture the exact conditions and narrow one accessible harness section at a time.");
    }
  }

  if(workflow==="light_inop"||workflow==="general_electrical"){
    switch(id){
      case "complaint":
        if(has(answer,"not reproduced"))return hold("The complaint is not currently present.","Record command, operating conditions and intermittent pattern before disturbing the circuit.");
        return go("protection","The affected function and scope have been identified.","Use the exact wiring diagram to verify the protected feed at its input and output.");
      case "protection":
        if(has(answer,"no power at protection input"))return go("upstream_feed","The protected device has no incoming supply.","Trace the upstream feed, relay/contact and source using the vehicle diagram and approved test points.");
        if(has(answer,"missing at output","opens","trips"))return go("protection_review","The protected feed is not passing normally or protection is opening.","Verify the correct device/rating and isolate downstream branches before replacing protection.");
        if(has(answer,"input and output","feed appear correct"))return go("control","Power reaches the protection device and its output.","Identify the control strategy and verify switch, relay or controller command.");
        return hold("The protected-feed test is incomplete.","Record device identifier/rating, input/output readings, key state and load condition.");
      case "upstream_feed":
        if(has(answer,"restored","feed repaired","supply present"))return go("protection","The upstream supply has been restored or confirmed.","Repeat the protection input/output test under the original operating condition.");
        return hold("The upstream supply is still missing or has not been isolated.","Trace the feed one documented segment at a time; do not bypass circuit protection.");
      case "protection_review":
        if(has(answer,"downstream overload","short identified"))return hold("A downstream overload or short has been identified but not isolated.","Use the OEM-approved de-energized isolation method to separate downstream branches and identify the load or harness segment causing the protection event. Confirm the correct protection rating; never install a larger fuse or bypass the device.");
        if(has(answer,"fault found","defect found","repaired"))return go("control","A protection/feed issue has been identified for confirmation.","After the approved repair, verify protected output and continue to the control command.");
        if(has(answer,"no fault","no defect"))return go("upstream_feed","The protection device itself has not been shown to be the cause.","Investigate upstream supply and downstream short/overload conditions using the wiring diagram.");
        return hold("The protection device or downstream load has not been isolated.","Confirm rating, terminal condition and whether the circuit opens under load.");
      case "control":
        if(has(answer,"command not present","command is not present"))return go("control_inputs","The expected output command is absent.","Check switch inputs, interlocks, enable conditions and controller data before suspecting the output device.");
        if(has(answer,"command present","command is present","changes correctly","changes state correctly","reports output or protection fault","reports output fault"))return go("load","The control command or output state has been observed.","Test supply and ground at the load connector under the commanded operating condition.");
        return hold("The control strategy or command state is not established.","Identify whether the circuit is direct-switched, relayed or module-controlled.");
      case "control_inputs":
        if(has(answer,"missing input","missing input / enable condition identified"))return hold("A required switch input or enable condition is missing.","Identify the exact input and source controller. Compare the signal at the switch/sensor and receiving controller using the OEM diagram; verify configured interlocks and repair the proven input path before repeating the command test.");
        if(has(answer,"required data or procedure unavailable"))return hold("The command-input test cannot be completed with the available information.","Obtain the correct vehicle-specific control strategy, wiring diagram and expected input state. Do not assume a controller fault while the required input logic is unknown.");
        if(has(answer,"corrected","restored","input present","inputs and enables appear correct"))return go("control","The input/enable checks are complete or the missing condition has changed.","Repeat the control-command test and verify expected output.");
        return hold("The command input or enable condition remains unresolved.","Check documented switch inputs, interlocks, module power/ground and related faults.");
      case "load":
        if(has(answer,"supply missing"))return go("protection","Power is missing at the load.","Return upstream and trace the protected feed and control output.");
        if(has(answer,"ground path abnormal","collapses"))return go("drop","The load test suggests a supply or return path problem under load.","Measure positive-side and ground-side voltage drop separately under the same load.");
        if(has(answer,"correct supply and ground present","correct power and ground"))return go("load_review","Power and ground are present at the load connector; the load itself still needs proof.","Test the load using the approved method and inspect connector terminal fit.");
        if(has(answer,"connector"))return go("harness","Connector or terminal damage has been observed.","Inspect and localize the affected connector/branch.");
        return hold("The load-side result is incomplete.","Record actual voltage, reference point, connected load state and test pins.");
      case "drop":
        if(has(answer,"reading changes when harness is moved"))return go("harness","The loaded voltage-drop reading changes when the harness is moved; localize the intermittent segment.","Divide the affected side at documented connectors/splices and monitor the same loaded measurement while moving one accessible harness section at a time.");
        if(has(answer,"excessive drop"))return go("harness","A voltage drop has been localized to a side of the circuit.","Divide that side at documented connectors/splices and identify the segment containing the drop.");
        if(has(answer,"both paths within"))return go("load_review","Both measured paths appear within the applicable specification under this test condition.","Verify the load, connector and operating command before considering a module issue.");
        return hold("A valid loaded voltage-drop result is not yet available.","Reproduce the load and record exact positive/ground measurement points and OEM limits.");
      case "load_review":
        if(has(answer,"load failed","lamp failed","connector fault","terminal fault","connector / terminal defect found"))return go("verify","A load or connection defect has been identified for confirmation.","Document the defect and repair, then verify the original function under load.");
        if(has(answer,"load passes","known-good load"))return go("harness","The load itself passed the approved check.","Return to the wiring diagram and isolate the harness/connector path.");
        return hold("The load has not been independently proven.","Use an approved component test or known-good comparison; do not infer failure from missing operation alone.");
      case "harness":
        if(has(answer,"no physical fault"))return go("drop","No physical defect was found in the inspected area.","Return to loaded voltage-drop testing and divide the circuit into smaller documented segments.");
        if(has(answer,"isolated to a segment","found","damage"))return go("verify","A physical or circuit defect has been localized.","Document the exact finding and repair, then repeat the original loaded test.");
        return hold("The circuit fault has not been localized.","Record branch boundaries, connector/pin references and the measurement that changes.");
    }
  }

  // Dedicated short-to-ground path: a branch finding is not a repair or verification.
  if(workflow==="short_ground"){
    switch(id){
      case "scope":
        return go("powerdown","The affected circuit and failure condition have been identified.","Use the exact vehicle diagram and approved isolation procedure. Do not apply power to an unknown circuit.");
      case "powerdown":
        if(has(answer,"circuit confirmed de-energized"))return go("loads","The circuit is confirmed de-energized for isolation testing.","Separate loads and branch connectors one at a time. Record the exact isolation point and whether the abnormal condition changes.");
        return hold("The circuit has not been proven safe for resistance or continuity testing.","Stop. Follow the OEM power-down/isolation procedure and confirm absence of voltage before disconnecting loads or using resistance mode.");
      case "loads":
        if(has(answer,"not safely isolated"))return hold("The affected circuit has not been safely isolated.","Do not continue probing or disconnecting components. Obtain the correct diagram and approved isolation procedure, then verify the circuit is de-energized.");
        return go("segment","Load and branch isolation has provided a direction for the next physical inspection.","Inspect the implicated branch for chafing, pinched wiring, moisture, connector damage and unintended ground contact. Confirm any continuity path against the exact schematic.");
      case "segment":
        if(has(answer,"defect repaired; ready for verification"))return go("verify","The isolated short-to-ground defect has been repaired and is ready for verification.","Restore connectors and protection, then repeat the original circuit operating condition and confirm the fuse/load operates normally.");
        if(has(answer,"physical contact","damage found","unexpected continuity"))return hold("A possible short-to-ground path has been found, but the defect is not yet documented as repaired.","Record the exact harness location, connector/branch boundary and confirming de-energized test. Repair only the proven defect using the approved method, then select the repaired outcome.");
        return hold("The short-to-ground path has not been isolated to a confirmed repair.","If the abnormality was not reproduced, repeat the OEM-approved test under the original conditions. If circuit information is missing, obtain the exact diagram and legitimate ground-path details before proceeding.");
    }
  }

  // Dedicated short-to-power path: distinguish normal backfeed from a true cross-contact.
  if(workflow==="short_power"){
    switch(id){
      case "scope":
        return go("isolate","The circuit and unexpected-voltage condition have been scoped.","Identify normal shared feeds and module connections from the wiring diagram, then isolate connected devices one at a time using the approved procedure.");
      case "isolate":
        if(has(answer,"isolation incomplete"))return hold("The connected devices and branches have not been fully isolated.","Complete the OEM-approved isolation sequence and record each device disconnected and the voltage response.");
        return go("branches","The device-isolation result is recorded; the affected circuit path now needs segmentation.","Separate the circuit at documented connectors and compare each segment. Account for normal backfeed and shared-feed behavior before calling it a short.");
      case "branches":
        if(has(answer,"one branch contains unexpected voltage"))return go("inspect","Unexpected voltage has been localized to one branch.","Inspect that branch for melted insulation, connector bridging, moisture and aftermarket splices. Confirm the suspected cross-contact with the exact circuit diagram and approved test.");
        if(has(answer,"multiple branches affected","no branch isolated"))return hold("The unexpected voltage has not been localized to one branch.","Recheck shared feeds, module paths and approved branch boundaries. Change one connection at a time and record where the voltage remains; do not assume harness damage.");
        return hold("The observed voltage may be normal shared-feed or backfeed behavior, but the complaint is not yet explained.","Compare the expected circuit state with the OEM diagram and controller strategy. Verify whether the voltage is a designed shared feed before continuing.");
      case "inspect":
        if(has(answer,"defect repaired; ready for verification"))return go("verify","The confirmed cross-contact/connector defect has been repaired.","Restore the circuit and verify voltage behavior in every original operating state. Confirm all related functions and rescan if the OEM procedure requires it.");
        if(has(answer,"physical cross-contact found","connector contamination found"))return hold("A cross-contact or connector contamination finding needs to be localized and repaired before verification.","Photograph the defect, identify the exact conductors/terminals and follow the approved repair procedure. Do not advance based on a visual finding alone.");
        return hold("The suspected short-to-power has not been confirmed or repaired.","Continue the approved pinpoint tests for shared feeds, backfeed, moisture and harness cross-contact. Keep the cause unconfirmed until the abnormal voltage is isolated.");
    }
  }

  // Open-circuit path: missing supply/ground is a lead, not proof of a broken conductor.
  if(workflow==="open_circuit"){
    switch(id){
      case "scope":
        return go("supply","The failed load and operating condition have been identified.","Verify supply and ground at the specified points under the prescribed load. Record actual values and conditions.");
      case "supply":
        if(has(answer,"not tested yet"))return hold("Power and ground have not been tested under the required load.","Perform the specified loaded checks and record the actual values, test points and OEM limits.");
        return go("connectors","The supply/ground result has been recorded; connector and terminal condition is the next discriminator.","Inspect terminal retention, pin fit, corrosion, water intrusion and fretting with approved terminal test tools.");
      case "connectors":
        if(has(answer,"not yet inspected"))return hold("Connector and terminal inspection has not been completed.","Inspect both connector halves and verify terminal fit using the approved tools; do not spread terminals with improvised probes.");
        return go("segment","The connector inspection is complete or has identified an area for focused circuit segmentation.","Use the diagram to test progressively between documented connectors and components. Confirm the open/high-resistance boundary before repair.");
      case "segment":
        if(has(answer,"defect repaired; ready for verification"))return go("verify","The isolated open/high-resistance defect has been repaired.","Repeat loaded operation and the original symptom test. Confirm the circuit can carry its required load, not merely pass continuity.");
        if(has(answer,"open isolated","high resistance localized"))return hold("The failed circuit segment has been localized but is not yet recorded as repaired.","Record exact endpoints and loaded/continuity results, repair the confirmed conductor or connection using the approved method, then select the repaired outcome.");
        return hold("The open-circuit boundary remains unproven.","If no abnormality was reproduced, repeat the test under the original load/conditions. If segment boundaries are unknown, obtain the correct diagram and identify approved connector breakpoints.");
    }
  }

  // Voltage-drop path: passing one side does not clear the other; abnormal results
  // stay at the affected side until repair and a repeat test are recorded.
  if(workflow==="voltage_drop"){
    switch(id){
      case "conditions":
        if(has(answer,"failure reproduced under load"))return go("positive","The failure is reproduced under load and the test conditions are recorded.","Measure positive-side voltage drop across documented segments while the circuit is loaded. Record the applicable OEM limit.");
        return hold("A valid loaded voltage-drop test condition has not been established.","Reproduce the original load safely. If the load cannot be applied safely or the failure is absent, obtain an approved controlled test method or capture the event with secured logging.");
      case "positive":
        if(has(answer,"positive path within specification"))return go("ground","The positive path passed under the recorded load; the return path still needs its own test.","Measure ground-side voltage drop under the same load and compare with the exact circuit specification.");
        if(has(answer,"positive-path defect repaired; retest passed"))return go("ground","The positive-side defect was repaired and the repeat loaded test passed.","Continue by testing the ground return under the same load; preserve the positive-side before/after readings.");
        return hold("The positive-side voltage-drop result is abnormal, ambiguous or incomplete.","Localize the exact positive-side segment using documented endpoints. Repair only a confirmed defect and repeat the same loaded test before moving to the ground path.");
      case "ground":
        if(has(answer,"ground path within specification"))return go("repair","The ground path passed under the same load; both sides have been checked.","Review the recorded positive and ground results. If no defect is confirmed, do not replace a component; gather a more discriminating test for the original complaint.");
        if(has(answer,"ground-path defect repaired; retest passed"))return go("repair","The ground-side defect was repaired and the repeat loaded test passed.","Review both before/after sides and document the exact connection repair before final verification.");
        return hold("The ground-side voltage-drop result is abnormal, ambiguous or incomplete.","Localize the exact ground segment and inspect its terminal, cable, strap or chassis attachment. Repair only the confirmed defect and repeat the same loaded test.");
      case "repair":
        if(has(answer,"repair completed; retest pending"))return go("verify","A confirmed connection repair is complete; final loaded verification remains.","Repeat the original load test at the same positive and ground test points. Confirm both drops meet the applicable OEM limits and the complaint is resolved.");
        if(has(answer,"connection defect found"))return hold("A connection defect has been found but repair completion is not recorded.","Document the exact terminal/cable/splice and supporting voltage-drop result. Complete the approved repair, then select the repair-completed outcome.");
        return hold("No voltage-drop defect has been confirmed for repair.","Do not replace a connection or component by elimination. Recheck the load, test points, operating conditions and OEM limits; obtain further evidence if both paths passed.");
    }
  }

  // Intermittent path: no repeatable location means keep capturing evidence, not verify.
  if(workflow==="intermittent"){
    switch(id){
      case "pattern":
        if(["heat-related pattern","vibration / movement pattern","moisture-related pattern","random / not yet repeatable"].includes(answer))return go("baseline","The reported intermittent pattern has been documented or identified as not yet repeatable.","Capture stable and failed-state measurements at the relevant circuit points. Preserve temperature, vibration, moisture, load and timing.");
        return hold("The event pattern is not established.","Identify the affected function, what stays operational, and original safe event conditions.");
      case "baseline":
        if(has(answer,"baseline captured","failure state captured"))return go("manipulate","A baseline or failed-state measurement has been recorded.","Monitor the same signal while safely checking one accessible harness/connector section at a time. Do not disturb the baseline before documenting it.");
        return hold("The intermittent fault has not been captured in a measurable state.","Continue event logging or reproduce only under safe controlled conditions. Record the original trigger conditions before manipulating the harness.");
      case "manipulate":
        if(answer==="upstream and downstream change together")return hold("Both monitored points change during the same event; the intervening segment is not yet isolated.","Move the monitoring boundary toward the documented source and verify the meter reference and return. Compare both points during the same event before replacing anything.");
        if(answer==="upstream stable; downstream changes at documented boundary")return go("isolate","The same-event comparison supports a suspect local boundary, not yet a confirmed defect.","Repeat the same loaded comparison at both sides of the documented connector or segment. Confirm the return/reference and physical evidence before repair.");
        if(answer==="supply remains stable; command, return or load changes")return hold("Stable supply does not establish that the load, return or control is healthy.","Compare documented command, return and load response during the same event. Follow the applicable circuit architecture to isolate which changes first; do not assume a bad feed or component.");
        if(has(answer,"repeatable change at one location","connector movement changes symptom"))return go("isolate","A repeatable change has narrowed the suspected location.","Use the wiring diagram to separate the affected segment, connector and load. Confirm the same response at a documented boundary.");
        if(has(answer,"no change","location remains broad"))return hold("Harness manipulation did not isolate a repeatable location.","Continue monitored capture across upstream/downstream reference points and vary one condition at a time. Do not replace a component from a broad correlation.");
        return hold("The controlled manipulation result is not recognized or is inconclusive.","Record the exact monitored signal, location, conditions and whether the symptom changed. Do not proceed to branch isolation until the observation is clear.");
      case "isolate":
        if(has(answer,"defect repaired; ready for verification"))return go("verify","The intermittent defect has been localized and repaired.","Repeat the original temperature, vibration, moisture, load and duration conditions as safely as possible. Record the monitoring period and result.");
        if(has(answer,"specific segment isolated","specific connector isolated"))return hold("The intermittent fault is localized but not yet recorded as repaired.","Document the exact connector/segment and repeatable evidence. Complete the approved repair, then select the repaired outcome.");
        return hold("The intermittent fault has not been isolated to a repairable boundary.","Obtain the correct vehicle-specific diagram or continue event logging and controlled testing until one segment/connector is repeatably implicated.");
    }
  }

  return hold("No validated branch is available for this result.","Review the evidence and obtain the vehicle-specific service procedure before proceeding.");
}
