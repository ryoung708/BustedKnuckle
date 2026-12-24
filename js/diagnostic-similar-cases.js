import {currentScanFaults} from "./fault-evidence-scope.js";
import {radarNetworkPattern} from "./dcc-fault-queue.js";
import {hasNeutralShiftComplaint,hasRadarShiftComplaint} from "./wiringhound-complaint-engine.js";
// Complaint-intake similarity search across technician local and private saved cases.
// Similarity is a retrieval aid only; it never infers a diagnosis.
const STOP = new Set(["this","that","with","from","when","where","what","have","been","were","will","your","into","then","than","only","both","after","before","under","over","there","their","they","them","does","did","could","would","should","fault","issue","case","test","check","reading","actual","vehicle","truck","engine","system","module","modules","found","not","yes","and","for","the","complaint","customer","reported"]);
const ELECTRICAL_IDS = /j1939|network|electrical|voltage|short|open_circuit|light_inop|intermittent|wiring|power_ground/i;
function text(value) { return String(value ?? "").trim(); }
function norm(value) { return text(value).toLowerCase(); }
function tokens(value) { return [...new Set(norm(value).split(/[^a-z0-9]+/).filter(word => word.length > 3 && !STOP.has(word)))]; }
function faultIdentities(record = {}) {
  const fromEntries = currentScanFaults(record);
  const direct = Array.isArray(record.faultCodes) ? record.faultCodes : [];
  return [...fromEntries, ...direct].map(fault => {
    const item = typeof fault === "string" ? { code: fault } : (fault || {});
    const rawCode = text(item.code || item.faultCode || item.spn);
    const embeddedFmi = rawCode.match(/\bFMI\s*[:#-]?\s*(\d+)\b/i)?.[1] || "";
    const code = rawCode.toUpperCase().replace(/\bFMI\s*[:#-]?\s*\d+\b/ig, "").replace(/[^A-Z0-9]/g, "").replace(/^SPN/, "");
    const fmi = (text(item.fmi) || embeddedFmi).replace(/[^0-9]/g, "");
    const controller = norm(item.controller || item.module || item.ecu).replace(/[^a-z0-9]/g, "");
    return { code, fmi, controller, display: [rawCode || code, fmi ? "FMI " + fmi : "", text(item.controller || item.module || item.ecu)].filter(Boolean).join(" · ") };
  }).filter(item => item.code);
}
function matchFaultIdentities(current, candidate) {
  const matches = [];
  for (const a of current) for (const b of candidate) {
    if (a.code !== b.code) continue;
    if (a.fmi && b.fmi && a.fmi !== b.fmi) continue;
    if (a.controller && b.controller && a.controller !== b.controller) continue;
    matches.push({
      code: a.code,
      fmi: a.fmi || b.fmi,
      controller: a.controller || b.controller,
      fmiConfirmed: Boolean(a.fmi && b.fmi && a.fmi === b.fmi),
      controllerConfirmed: Boolean(a.controller && b.controller && a.controller === b.controller),
      score: 100 + (a.fmi && b.fmi ? 20 : 0) + (a.controller && b.controller ? 15 : 0)
    });
  }
  const unique = new Map();
  for (const match of matches) {
    const key = [match.code, match.fmi, match.controller].join("|");
    if (!unique.has(key) || unique.get(key).score < match.score) unique.set(key, match);
  }
  return [...unique.values()];
}
function candidateSystem(record, workflows = {}) {
  const id = text(record.workflowId || record.workflow || record.pathId);
  if (ELECTRICAL_IDS.test(id)) return "electrical";
  const category = norm(workflows[id]?.category || record.category);
  if (/electrical|network/.test(category)) return "electrical";
  if (/engine|after.?treatment|drivetrain|powertrain|fuel|cooling|transmission/.test(category)) return "powertrain";
  const complaint = norm(record.complaint || record.symptom || record.customerComplaint);
  if (/j1939|can network|data link|voltage drop|short to ground|harness|lighting|no crank|starter/.test(complaint)) return "electrical";
  if (/dpf|def|regen|transmission|gearbox|low power|derate|engine/.test(complaint)) return "powertrain";
  return "general";
}
function vehicleOf(record = {}) {
  const v = record.vehicle || {};
  return {make:text(v.make || record.make || record.truckMake),model:text(v.model || record.model || record.truckModel),engineMake:text(v.engineMake || v.engineManufacturer || record.engineMake || record.engineManufacturer),engine:text(v.engineModel || v.engine || record.engine || record.engineModel),transmissionMake:text(v.transmissionMake || v.transmissionManufacturer),transmission:text(v.transmissionModel || v.transmission),emissions:text(v.emissionsFamily || v.emissions),year:text(v.year || record.year || record.modelYear)};
}
function complaintOf(record = {}) { return text(record.complaint || record.symptom || record.customerComplaint || record.description); }
function verified(record = {}) { return record.verification === "verified" || record.status === "confirmed"; }
function hasUsefulOutcome(record = {}) { return Boolean(text(record.rootCause || record.confirmedCause || record.cause) && text(record.repairPerformed || record.repair || record.resolution)); }
// Published anonymized field observation, NOT a saved private case, verified
// OEM procedure or verified internal failure mechanism. Keep retrieval separate
// from the existing technician-verified case pipeline.
export function radarFieldCaseReference(current={}){
 const vehicle=vehicleOf(current);
 if(norm(vehicle.make)!=="mack")return null;
 const complaint=complaintOf(current);
 const faults=currentScanFaults(current).map(fault=>({fault}));
 const linked=hasRadarShiftComplaint(complaint);
 const pattern=radarNetworkPattern(faults,current.vehicle||{make:vehicle.make});
 if(!linked&&!(hasNeutralShiftComplaint(complaint)&&pattern))return null;
 return {id:"field-mack-anthem-radar-20261215",title:"Mack Anthem · US21 · forward radar / gear engagement",complaint:"Customer reported no gear engagement when the forward radar was connected.",repairPerformed:"Technician reported replacing the forward radar; faults cleared and gear engagement returned.",verified:false,fieldReference:true,rootCause:"",matchReason:(linked?"Similar reported connection-dependent shift symptom.":"Current backbone/ACC fault pattern with a similar shift complaint.")+" Historical case from one truck, model year 2025 as reported, ENG-VE13 / ATO2612F. Internal failure mechanism, topology, calibration and applicability to this truck are unverified. Not a replacement recommendation; verify the actual branch and complete required radar setup and safety-system checks before release.",score:150};
}
export function findSimilarDiagnosticCases(current = {}, candidates = [], workflows = {}) {
  const complaint = complaintOf(current), currentTokens = tokens(complaint);
  const currentVehicle = vehicleOf(current), currentFaults = faultIdentities(current);
  const system = current.system || candidateSystem(current, workflows);
  const field=radarFieldCaseReference(current);
  const saved=candidates.filter(candidate => candidate && candidate.id && candidate.id !== current.id && candidate.id!==field?.id).map(candidate => {
    const candidateComplaint = complaintOf(candidate);
    const candidateFaults = faultIdentities(candidate);
    const faultMatches = matchFaultIdentities(currentFaults, candidateFaults);
    // A fault-code-only lookup is valid; do not require complaint prose for it.
    if (!candidateComplaint && !faultMatches.length) return null;
    const candidateType = candidateSystem(candidate, workflows);
    if (system !== "general" && candidateType !== "general" && candidateType !== system) return null;
    const candidateTokens = tokens(candidateComplaint + " " + text(workflows[candidate.workflowId]?.title));
    const sharedTerms = currentTokens.filter(token => candidateTokens.includes(token));
    const vehicle = vehicleOf(candidate);
    const sameMake = Boolean(currentVehicle.make && norm(currentVehicle.make) === norm(vehicle.make));
    const sameModel = Boolean(currentVehicle.model && norm(currentVehicle.model) === norm(vehicle.model));
    const sameEngineMake = Boolean(currentVehicle.engineMake && norm(currentVehicle.engineMake) === norm(vehicle.engineMake));
    const sameEngine = Boolean(currentVehicle.engine && norm(currentVehicle.engine) === norm(vehicle.engine));
    const sameYear = Boolean(currentVehicle.year && vehicle.year && norm(currentVehicle.year) === norm(vehicle.year));
    const sameTransmission = Boolean(currentVehicle.transmissionMake && currentVehicle.transmission && norm(currentVehicle.transmissionMake) === norm(vehicle.transmissionMake) && norm(currentVehicle.transmission) === norm(vehicle.transmission));
    const sameEmissions = Boolean(currentVehicle.emissions && vehicle.emissions && norm(currentVehicle.emissions) === norm(vehicle.emissions));
    const sameVehicle = sameMake && sameModel;
    const thresholdMet = faultMatches.length > 0 || (sharedTerms.length >= 2 && (sameEngine || sameVehicle)) || sharedTerms.length >= 4;
    if (!thresholdMet) return null;
    const bestFaultScore = faultMatches.reduce((best, item) => Math.max(best, item.score), 0);
    const score = bestFaultScore + sharedTerms.length * 8 + (sameMake ? 5 : 0) + (sameModel ? 8 : 0) + (sameEngineMake ? 5 : 0) + (sameEngine ? 10 : 0) + (sameYear ? 5 : 0) + (sameTransmission ? 4 : 0) + (sameEmissions ? 4 : 0) + (verified(candidate) && hasUsefulOutcome(candidate) ? 15 : 0);
    const cause = text(candidate.rootCause || candidate.confirmedCause || candidate.cause);
    const repair = text(candidate.repairPerformed || candidate.repair || candidate.resolution);
    const faultReason = faultMatches.length ? "Matching SPN/code: " + faultMatches.map(item => [item.code, item.fmi ? "FMI " + item.fmi + (item.fmiConfirmed ? "" : " (not recorded on both cases)") : "FMI not recorded", item.controller ? item.controller + (item.controllerConfirmed ? "" : " (not recorded on both cases)") : "controller not recorded"].join(" · ")).join(", ") : "";
    const sameVehicleGeneration = sameMake && sameModel && sameYear;
    const vehicleMatch = {sameMake,sameModel,sameYear,sameEngineMake,sameEngine,sameTransmission,sameEmissions,sameVehicleGeneration};
    const contextReason = [sameVehicleGeneration && "same make/model/year",sameMake && sameModel && !sameYear && "same make/model; model year differs or is missing",sameEngineMake && sameEngine && "same engine family",sameTransmission && "same transmission",sameEmissions && "same emissions family"].filter(Boolean).join(", ");
    const crossVehicleCaveat = faultMatches.length && !sameVehicleGeneration ? " Cross-vehicle code match only; verify exact platform, engine, emissions and source applicability before using the case." : "";
    return {id:String(candidate.id),title:[vehicle.year,vehicle.make,vehicle.model,vehicle.engine].filter(Boolean).join(" ") || candidateComplaint.slice(0,80) || "Saved diagnostic case",complaint:candidateComplaint,rootCause:cause,repairPerformed:repair,verified:verified(candidate) && hasUsefulOutcome(candidate),sharedTerms:sharedTerms.slice(0,6),faultMatches,vehicleMatch,matchReason:(faultReason || sharedTerms.length + " shared symptom terms") + (contextReason ? " Vehicle context: "+contextReason+"." : ".") + crossVehicleCaveat,score};
  }).filter(Boolean).sort((a,b) => b.score-a.score);
  return (field?[field,...saved]:saved).slice(0,5);
}
