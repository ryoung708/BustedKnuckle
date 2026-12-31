import {ahiMake,matchesAhiCircuitStep,matchesAhiFunctionalStep,fuelSystemControllerScope,mackOpenCircuitCandidate} from "./fault-guidance-routing.js";
import {mackProcedureController} from "./oem-fault-guidance.js";
import {currentScanFaults,isArchivedFaultEntry,faultFlowKey} from "./fault-evidence-scope.js";
import {escapeHtml as esc} from "./html-escape.js";
// Only recommend existing workflows from exact Mack fault + current test.
// No topology, terminal assignment or receiving observation is inferred.
const codeOf=x=>String(x||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
const analog={P010800:["functional_mapHigh_first","functional_mapHigh_second"],P245213:["circuit_inspect","circuit_test","circuit_isolate"]};
const lighting={PSID10:["functional_load_first","functional_load_second"],PSID4FMI3:["functional_load_first","functional_load_second"],PSID14FMI3:["functional_load_first","functional_load_second"]};
const power={PSID200FMI9:["functional_network_first"],P056200:["functional_ecu_module","functional_ecu_supply_drop","functional_ecu_return_drop"],PSID104:["functional_load_first","functional_load_second"],PSID230FMI9:["functional_shutdown_first"]};
const network={PSID200FMI9:["functional_network_second"],SPN639FMI2:["functional_network_second"],U010087:["functional_network_second"],PSID201FMI9:["functional_network_second"],PSID204FMI9:["functional_network_second"]};
export function focusedWiringTarget(vehicle,fault,step){
 const code=codeOf(fault?.code),id=String(step?.id||"");
 const open=mackOpenCircuitCandidate(fault,vehicle?.make);
 if(open&&step?.openCircuitFocus===code&&["circuit_confirm","circuit_inspect","circuit_test","circuit_valve_coil","circuit_valve_control","circuit_valve_supply","circuit_valve_command"].includes(id)&&mackProcedureController(fault).status==="candidate-match"&&["active","confirmed"].includes(String(fault.status||"").toLowerCase())){
  return {code,stepId:id,workflow:open.workflow,label:open.component+" circuit",reason:"Open-circuit investigation: inspect the documented connector and isolate the failed external circuit segment with actual readings. Verify installed architecture and OEM test criteria; no inferred pinout, failed component or automatic repair credit."};
 }

 // Delivery tests remain in DCC. Only a documented external electrical
 // boundary is offered to WiringHound; never infer a sensor/pump architecture.
 if(step?.defElectricalFocus){
  const make=ahiMake(vehicle?.make),controller={P202D00:"ACM",P20E892:"ACM",SPN4374FMI0:"SA 61",SPN5392FMI31:"SA 61"}[code];
  if(!controller||!make||step.defElectricalFocus!==code||step.defElectricalMake!==make||make==="volvo"&&code!=="P20E892"||!step.defDeliveryBranch||String(fault?.controller||"").trim().toUpperCase()!==controller||!["active","confirmed"].includes(String(fault?.status||"").trim().toLowerCase())||!["def_pressure_feedback","def_pressure_pump"].includes(id))return null;
  return {code,stepId:id,workflow:"general_electrical",label:id==="def_pressure_feedback"?"DEF pressure-feedback external circuit":"DEF pump supply / control circuit",reason:"Use only if the applicable pressure reference or pump-response tests support electrical investigation. Confirm the installed architecture and current documented external supply, return, signal or control tests. No inferred pinout, external power, pump or sensor failure, or completed test."};
 }
 if(matchesAhiCircuitStep(fault,vehicle,step)&&["circuit_inspect","circuit_test"].includes(id))return {code,stepId:id,workflow:"general_electrical",label:step.ahiCircuitComponent+" circuit",reason:"Confirm actual architecture, current make-specific diagram and approved electrical test. Carry only fault-specific evidence; do not infer pinout, output polarity or isolated component type."};
 if(matchesAhiFunctionalStep(fault,vehicle,step)&&code==="P20DE00"&&id==="functional_ahiPressure_second")return {code,stepId:id,workflow:"general_electrical",label:"AHI pressure-feedback circuit",reason:"Use the exact reference comparison and current sensor electrical procedure. Distinguish actual pressure from feedback; no assumed pinout."};
 if(step?.fuelMechanicalFocus){
  if(step.fuelMechanicalFocus!==code||step.fuelMechanicalMake!==ahiMake(vehicle?.make)||fuelSystemControllerScope(fault,vehicle?.make).status==="conflict")return null;
  const phase=id.split("_").at(-1),kind=step.fuelMechanicalKind;
  if(!(kind==="crank"&&phase==="second"||kind==="meter"&&phase==="first"))return null;
  return {code,stepId:id,workflow:"general_electrical",label:kind==="crank"?"Documented rail pressure feedback":"Documented metering channel "+step.fuelMechanicalChannel+" electrical boundary",reason:"Use only the current VIN-specific supply, return and signal/control tests as applicable. Do not probe internal circuits, inject external power or assume a failed component."};
 }
 if(step?.fuelCircuitFocus){
  if(step.fuelCircuitFocus!==code||step.fuelCircuitMake!==ahiMake(vehicle?.make)||fuelSystemControllerScope(fault,vehicle?.make).status==="conflict"||!["first","second"].includes(id.split("_").at(-1)))return null;
  return {code,stepId:id,workflow:"general_electrical",label:"Documented fuel control "+step.fuelCircuitChannel+" circuit",reason:"Confirm actual circuit, command and OEM test criteria. No assumed component mapping, pin, external power or fuel-system bypass."};
 }
 if(step?.referenceFocus){
  if(step.referenceFocus!==code||step.referenceMake!==ahiMake(vehicle?.make)||mackProcedureController(fault).status==="conflict")return null;
  const phase=id.split("_").at(-1),supply=step.referencePrefix==="referenceSupply";
  if(phase!=="first"&&!(supply&&phase==="second"))return null;
  return {code,stepId:id,workflow:"general_electrical",label:supply?"Documented reference supply group":"ECU supply / documented external pressure path",reason:supply?"Use actual current group, test point and return architecture; no assumed reference voltage, pin or external power. Isolate only as authorized.":"Check documented loaded ECU power and return. External sensor tests only when confirmed; never probe inside the ECU."};
 }
 if(step?.turboFocus){
  if(step.turboFocus!==code||step.turboMake!==ahiMake(vehicle?.make)||mackProcedureController(fault).status==="conflict")return null;
  const target= ["P004607","P226C00"].includes(code)&&id==="functional_turbo_first"?["electronic_actuator","Turbo actuator external circuits"]:code==="U010C00"&&["functional_turboComm_first","functional_turboComm_second"].includes(id)?["general_electrical","Turbo actuator supply / data interface"]:code==="P006964"&&id==="functional_mapCorrelation_second"?["sensor_circuit","Pressure-feedback sensor circuit"]:null;
  return target?{code,stepId:id,workflow:target[0],label:target[1],reason:"Confirm current exact diagram and installed interface; carry actual fault-specific observations only. No universal terminal or bus assignment."}:null;
 }
 if(!/\bmack\b/i.test(vehicle?.make||""))return null;
 if(!code||!id)return null;
 let workflow="",label="",reason="";
 if((code==="P004607"&&id==="functional_turbo_first")||(code==="P204713"&&["circuit_inspect","circuit_test","circuit_isolate"].includes(id))){workflow="electronic_actuator";label="Electronic actuator";reason="Confirm actual actuator architecture and applicable procedure. Separate documented electrical control from mechanical or fluid response; no external power or unapproved activation.";}


 else if(code==="P242A15"&&id==="circuit_test"){workflow="general_electrical";label="EGT sensor 3 circuit";reason="Confirm passive versus powered sensor architecture, exact diagram and applicable electrical procedure. Localize signal/return open or short to supply using authorized isolated tests; never assume a universal resistance or energize the sensor.";}
 else if(code==="P24D100"&&id==="functional_pmRegen_second"){workflow="smart_sensor";label="PM sensor external circuits";reason="Confirm the documented PM sensor supply, return and interface. Carry the exact fault context; do not probe internal elements or assume a universal pinout.";}
 else if(["P22FE00","P229E13","P220F93","P225E00","P22A600","P22A313"].includes(code)&&id==="functional_outletNox_second"){workflow="smart_sensor";label="Outlet NOx external circuits";reason="Confirm the installed downstream NOx2 sensor, applicable procedure and documented external supply, return and data interface. Do not test internal heater or sensing elements, substitute the inlet sensor procedure or infer a failed sensor.";}
 else if(["P220013","P220513"].includes(code)&&["circuit_inspect","circuit_test"].includes(id)){workflow="smart_sensor";label="Smart sensor electronics";reason="Confirm inlet NOx identity and current service direction. Test only documented external power, return and interface; do not test internal sensing elements.";}
 else if(code==="P113712"&&id==="functional_oilThermostatHigh_second"){workflow="general_electrical";label="Oil thermostat control circuit";reason="Carry saved isolated resistance and test conditions as reference. Confirm installed circuit and isolate unintended supply on the documented control wire. Never apply external power.";}
 else if(code==="P113713"&&id==="functional_load_second"){workflow="general_electrical";label="Oil thermostat wiring";reason="Carry saved component resistance and test conditions as reference. Confirm the installed circuit, then check documented supply and isolated control-wire continuity. Do not energize the controller output externally.";}
 else if(["U114600","U010000","U02A200","U000188"].includes(code)&&["functional_network_first","functional_network_second"].includes(id)){workflow="general_electrical";label="Controller communication investigation";reason="Identify the actual reporting controller, source controller and network type. Review documented supply and return paths and local controller availability before selecting bus-specific testing. No shared physical network is assumed.";}
 else if(analog[code]?.includes(id)){workflow="sensor_circuit";label="Sensor circuit";reason="Confirm sensor architecture, then test documented supply, return and signal.";}
 else if(lighting[code]?.includes(id)){workflow="light_inop";label="Lighting circuit";reason="Trace the indicated lamp command, protection and loaded circuit. Do not assume a failed lamp.";}
 else if(power[code]?.includes(id)){workflow="general_electrical";label="General electrical";reason="Identify the actual circuit architecture; isolate documented feeds, returns or control path. Do not substitute generic load tests for smart-device procedures.";}
 else if(network[code]?.includes(id)){workflow="j1939_network";label="J1939 network";reason="Use only if the affected bus is confirmed J1939 and local source data are valid. A message fault alone is not a bus failure.";}
 else if(code==="P117900"&&id==="functional_pto_handoff"){workflow="starting_system";label="Starting system";reason="Start enable is established but starter engagement is not. Reconfirm symptom and interlocks; never bypass.";}
 return workflow?{code,stepId:id,workflow,label,reason}:null;
}
export function focusedHandoffContext(record,step){
 if(!record?.activeFaultId||!record?.guidedFaultFlows?.[record.workflowId]?.faultGuidance)return null;
 const flow=record.guidedFaultFlows[record.workflowId];
 const current=flow.steps?.find(s=>s.id===step?.id);
 if(!current)return null;
 const candidates=currentScanFaults(record).filter(f=>f?.id===record.activeFaultId);
 if(candidates.length!==1||faultFlowKey(candidates[0])!==record.workflowId)return null;
 const fault=candidates[0];
 const target=focusedWiringTarget(record.vehicle,fault,current);
 return target?{...target,reportedCode:String(fault.code||""),controller:String(fault.controller||""),status:String(fault.status||"unknown"),stepTitle:String(current.title||"")}:null;
}
export function scopeFocusedHandoff(record,context){
 const entries={},prefix=record.workflowId+"::";
 for(const [key,entry] of Object.entries(record.entries||{})){
  if(isArchivedFaultEntry(key))continue;
  if(key.startsWith(prefix))entries[key]=entry;
  else if(Array.isArray(entry?.faultCodes)&&entry.faultCodes.length)entries["scan_reference::"+key]={faultCodes:entry.faultCodes};
 }
 // Scan context is retained, but other fault tests and their notes are excluded.
 return {...record,entries};
}
export function focusedHandoffMarkup(record,step){
 const context=focusedHandoffContext(record,step);if(!context)return "";

 return '<section class="ik-focused-handoff"><button type="button" class="btn" data-ik-handoff data-ik-focused-handoff>Continue in WiringHound · '+esc(context.label)+'</button><p class="small">Transfer saved '+esc(context.reportedCode)+' findings and select the suggested workflow. '+esc(context.reason)+'</p></section>';
}
