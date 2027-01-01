import {valvePinConfig,valvePinLabels,renderValvePinReadings,bindValvePinReadings,valveContactConfig,valveContactField} from "./def-heater-valve-tests.js";
import {ahiMake,matchesAhiCircuitStep,matchesAhiFunctionalStep,matchesDpfFunctionalStep,dpfFunctionalCodes,fuelSystemControllerScope,mackOpenCircuitCandidate,valveInspectionStep} from "./fault-guidance-routing.js";
import {mackProcedureController} from "./oem-fault-guidance.js";
import oemCatalog from "../data/oem-fault-catalog.json" with {type:"json"};
import {escapeHtml as esc} from "./html-escape.js";
import {evaluateRecordedLimit,mountCircuitTraceControls,paintCircuitMeasurement,readValveCircuitTrace} from "./electrical-measurement-evidence.js";
import {ecuCircuitIllustrationId,getDccVoltageTraceOptions} from "./circuit-illustrator.js";
// Exact Mack catalog profiles only. Measurements support technician observations, never infer a pass/fail.

// Evidence collection only: these case-derived definitions have no verified
// exact repair procedure. Do not infer pinouts, limits or a completed test.
// Scan-derived preliminary investigations; no OEM limits or repair authorization.
const anthemReview={
 fuelPressure:{title:"Distinguish actual high low-side pressure from feedback error",instruction:"Save current low-pressure fuel data and operating conditions. Review P2539-13 event history before relying on pressure feedback; compare scan-indicated delivery pressure and an independent OEM-approved low-pressure measurement under the same conditions, if authorized. If actual pressure is high, follow current low-side regulation and restriction/return checks for the installed system; if the independent reading is normal but indicated pressure is high or unstable, investigate the documented sensor supply, return and signal circuit. Do not confuse supply pressure with rail pressure, loosen pressurized lines or condemn a regulator or sensor from the code alone.",fields:["Scan-indicated low-side pressure / units","Independent low-side pressure / units","OEM test point / conditions / reference criteria","P2539-13 status and event evidence"]},
 fuelSensor:{title:"Review intermittent low-pressure fuel feedback open circuit",instruction:"Review current and historical P2539-13 events and related high pressure codes. Identify the exact low-side sensor and powered or passive circuit from the current diagram. Inspect safely accessible harness and connector retention, damage and contamination. Use only the specified supply, return and signal or isolated continuity checks. Compare an approved independent low-pressure measurement with indicated pressure when applicable. No assumed terminal, voltage or sensor replacement.",fields:["Documented supply / return / signal test points","Actual circuit readings and applicable limits","Connector / harness finding","Indicated versus independently measured low-side pressure"]},
 network:{title:"Capture source and receiver availability",instruction:"Confirm the actual reporting ECU, named source, network type and gateway on the current diagram. Save the fresh scan, current module availability, source and receiver data and prior voltage/reset events. Missing messages are not proof of a defective module or physical bus; only use the authorized network and supply tests.",fields:["Reporting ECU / source ECU / actual network","Module availability / source and receiver data","Event history / documented supply checks"]},
 airPressure:{title:"Check transmission air-pressure indication",instruction:"Secure the vehicle and confirm the installed tank pressure sensor and circuit. Compare available indication with an applicable independent pressure reading using approved service equipment. Review related high/low signal and air-system concerns. Do not assume an electrical threshold or depressurize a system without the approved procedure.",fields:["Indicated tank pressure / units","Independent pressure / units","Documented sensor circuit / limits"]},
 clutch:{title:"Capture clutch actuator and load response",instruction:"Secure vehicle against movement. Confirm transmission and clutch actuator configuration. Record commanded and actual clutch state, available actuator/load data, air supply and event conditions using approved stationary checks. No forced shifts, actuator bypass or clutch replacement based solely on a historical code.",fields:["Clutch command / actual response","Transmission air supply / related DTCs","Authorized test result / conditions"]},
 gear:{title:"Review commanded versus actual gear engagement",instruction:"Secure vehicle against movement. Record requested and actual gear, neutral and brake/shift authorization, transmission air and clutch status using approved stationary checks. Do not force engagement, bypass interlocks or assume an internal obstruction.",fields:["Requested / actual gear","Brake, neutral and shift authorization","Applicable air / clutch evidence"]},
 brakeInput:{title:"Compare source and received speed or brake data",instruction:"With vehicle secured, identify the documented source and receiver, compare available data and current ABS and network status. Use only authorized stationary checks. Do not bypass braking or transmission interlocks or road-test an unsafe vehicle.",fields:["Source / receiver data","Current ABS availability and DTCs","Applicable stationary test / result"]},
 accCalibration:{title:"Review ACC configuration and source status",instruction:"Confirm installed ACC modules, current calibration/configuration and network availability using authorized service information. Record relevant service history and readiness. No programming, calibration or radar substitution from the code alone.",fields:["ACC module / configuration","Current calibration and network status","Authorized procedure / result"]},
 bodyInput:{title:"Compare switch request and module input",instruction:"Identify the documented switch and reporting module. Record available switch states and module-received request under safe conditions. Confirm circuit technology before electrical testing and obtain current special instructions for this FMI.",fields:["Switch request / received state","Documented circuit / applicable instructions","Related module faults"]},
 bodyLoad:{title:"Capture commanded load and actual response",instruction:"Identify the exact affected load and output circuit using the current diagram. Record command and observed operation; inspect accessible wiring and connectors. Follow authorized isolated or loaded circuit tests only. Do not jumper a controller output or assume a defective load.",fields:["Load command / observed response","Documented feed / return / control circuit","Actual test reading / criteria"]},
 legacyLink:{title:"Identify J1587 communication boundary",instruction:"Confirm TGW and documented J1587/J1708 installation and actual affected link. Record network availability and event history. Do not apply CAN termination or signal criteria to this link.",fields:["Documented J1587/J1708 link","Current availability / event status","Applicable test procedure / result"]},
 reference:{title:"Identify exact sensor-reference group",instruction:"Confirm group A, B or C assignments, sensor technology and any shared return from current VIN-specific wiring. Review concurrent low-reference events, then record authorized supply, return and isolated boundary measurements. Do not assume a common voltage, shared ground, terminal or failed sensor; never short or feed an unknown reference.",fields:["Exact supply group and documented loads","Actual supply / return readings and limits","Other affected reference groups / events"]},
 configuration:{title:"Confirm cruise-control brake message configuration",instruction:"Verify actual installed source and receiving ECU, hardware/software compatibility and authorized configuration requirements. Record related ABS/cruise status and any recent replacement or programming; do not bypass brakes or recode a module based solely on this DTC.",fields:["Installed source and receiver identity","Configuration / software applicability","Current brake and cruise status"]},
 telematics:{title:"Review SIM and telematics service status",instruction:"Confirm TGW and installed SIM arrangement, activation/provisioning, network registration, module power/status and current authorized service instructions. Do not assume a SIM or gateway replacement; this is separate from fuel delivery evidence.",fields:["SIM / TGW identity and provisioning","Network registration / module status","Applicable service procedure"]},
};
export const MACK_PRELIMINARY_REVIEW=Object.freeze({
 P008B00:anthemReview.fuelPressure, SPN94FMI16:anthemReview.fuelPressure,
 P253913:anthemReview.fuelSensor,
 U012900:anthemReview.network, U103A00:anthemReview.network, U012100:anthemReview.network, U024387:anthemReview.network,
 P105422:anthemReview.airPressure, P105421:anthemReview.airPressure,
 P106074:anthemReview.clutch,
 P107397:anthemReview.gear,
 U114286:anthemReview.brakeInput,
 U103F54:anthemReview.accCalibration,
 PSID108FMI14:anthemReview.bodyInput,
 PSID104FMI5:anthemReview.bodyLoad, PSID10FMI6:anthemReview.bodyLoad,
 U114288:anthemReview.legacyLink,
 P06B100:anthemReview.reference, P06B400:anthemReview.reference, P06E700:anthemReview.reference,
 U10404A:anthemReview.configuration,
 B150E09:anthemReview.telematics,
 SID231FMI2:{"title":"Capture network fault evidence","instruction":"Report identifies MID 223 as reporting controller. Identify the actual network segment and reporting ECU from authorized information. Save the fresh scan and available network status, module availability and documented supply/return evidence. Determine whether the complaint changes with an OEM-authorized stationary isolation test; do not infer a termination value, pinout or failed module.","fields":["Reporting ECU / documented network segment","Current module availability / scan","Documented supply, return or network test evidence"]},
 PSID205FMI9:{"title":"Capture missing-message evidence","instruction":"Report identifies MID 223 as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 PSID211FMI9:{"title":"Capture missing-message evidence","instruction":"Report identifies MID 216 as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 PSID202FMI9:{"title":"Capture missing-message evidence","instruction":"Report identifies MID 216 as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 U001088:{"title":"Capture network fault evidence","instruction":"Report identifies ECM as reporting controller. Identify the actual network segment and reporting ECU from authorized information. Save the fresh scan and available network status, module availability and documented supply/return evidence. Determine whether the complaint changes with an OEM-authorized stationary isolation test; do not infer a termination value, pinout or failed module.","fields":["Reporting ECU / documented network segment","Current module availability / scan","Documented supply, return or network test evidence"]},
 U103F87:{"title":"Capture missing-message evidence","instruction":"Report identifies VECU as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 U018287:{"title":"Capture missing-message evidence","instruction":"Report identifies VECU / IC as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 U104E87:{"title":"Capture missing-message evidence","instruction":"Report identifies IC as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 U105087:{"title":"Capture missing-message evidence","instruction":"Report identifies IC as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 U105187:{"title":"Capture missing-message evidence","instruction":"Report identifies IC as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 U104D87:{"title":"Capture missing-message evidence","instruction":"Report identifies IC as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 U105E87:{"title":"Capture missing-message evidence","instruction":"Report identifies IC as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 U104587:{"title":"Capture missing-message evidence","instruction":"Report identifies IC as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 P100887:{"title":"Capture missing-message evidence","instruction":"Report identifies IC as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 U104987:{"title":"Capture missing-message evidence","instruction":"Report identifies IC as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 U105287:{"title":"Capture missing-message evidence","instruction":"Report identifies IC as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 P100787:{"title":"Capture missing-message evidence","instruction":"Report identifies IC as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 SPN625FMI9:{"title":"Capture network fault evidence","instruction":"Report identifies SA 232 as reporting controller. Identify the actual network segment and reporting ECU from authorized information. Save the fresh scan and available network status, module availability and documented supply/return evidence. Determine whether the complaint changes with an OEM-authorized stationary isolation test; do not infer a termination value, pinout or failed module.","fields":["Reporting ECU / documented network segment","Current module availability / scan","Documented supply, return or network test evidence"]},
 SPN639FMI31:{"title":"Capture network fault evidence","instruction":"Report identifies SA 232 as reporting controller. Identify the actual network segment and reporting ECU from authorized information. Save the fresh scan and available network status, module availability and documented supply/return evidence. Determine whether the complaint changes with an OEM-authorized stationary isolation test; do not infer a termination value, pinout or failed module.","fields":["Reporting ECU / documented network segment","Current module availability / scan","Documented supply, return or network test evidence"]},
 SPN630FMI13:{"title":"Review calibration evidence","instruction":"Report identifies SA 11 as reporting controller. Identify the reporting controller and current software/calibration status. Save current and historical fault data and check the applicable authorized calibration procedure. Do not program or calibrate a module solely from this code.","fields":["Controller / software identity","Calibration status / event history","Applicable authorized calibration information"]},
 SPN639FMI12:{"title":"Capture network fault evidence","instruction":"Report identifies SA 11 as reporting controller. Identify the actual network segment and reporting ECU from authorized information. Save the fresh scan and available network status, module availability and documented supply/return evidence. Determine whether the complaint changes with an OEM-authorized stationary isolation test; do not infer a termination value, pinout or failed module.","fields":["Reporting ECU / documented network segment","Current module availability / scan","Documented supply, return or network test evidence"]},
 SPN639FMI5:{"title":"Capture network fault evidence","instruction":"Report identifies SA 11 as reporting controller. Identify the actual network segment and reporting ECU from authorized information. Save the fresh scan and available network status, module availability and documented supply/return evidence. Determine whether the complaint changes with an OEM-authorized stationary isolation test; do not infer a termination value, pinout or failed module.","fields":["Reporting ECU / documented network segment","Current module availability / scan","Documented supply, return or network test evidence"]},
 SPN168FMI3:{"title":"Capture high-voltage event evidence","instruction":"Report identifies SA 11 as reporting controller. Identify the reporting controller and actual supply circuit. Record key/charging state, documented battery-post and module supply/return readings if available, and any concurrent resets. Verify the applicable voltage criteria independently; do not assume that a network fault caused the voltage event.","fields":["Battery / charging state","Documented supply and return readings","Applicable voltage criteria / event conditions"]},
 SPN81FMI9:{"title":"Capture missing-message evidence","instruction":"Report identifies SA 23 as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 SPN91FMI9:{"title":"Capture missing-message evidence","instruction":"Report identifies SA 23 as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 SPN177FMI9:{"title":"Capture missing-message evidence","instruction":"Report identifies SA 23 as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 SPN190FMI9:{"title":"Capture missing-message evidence","instruction":"Report identifies SA 23 as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 SPN561FMI9:{"title":"Capture missing-message evidence","instruction":"Report identifies SA 23 as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 SPN598FMI9:{"title":"Capture missing-message evidence","instruction":"Report identifies SA 23 as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 SPN1586FMI9:{"title":"Capture missing-message evidence","instruction":"Report identifies SA 23 as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 SPN1711FMI9:{"title":"Capture missing-message evidence","instruction":"Report identifies SA 23 as reporting controller. Identify the reporting ECU, documented message source and actual network. Compare available source and receiver data under equivalent conditions. If many messages are absent, investigate shared supply and communication first; missing data is not proof of a failed named sensor or component.","fields":["Reporting ECU / documented message source","Available source / receiver data","Related network faults / event conditions"]},
 SPN62475FMI9:{"title":"Identify undocumented SPN","instruction":"Report identifies SA 23 as reporting controller. The source did not name this parameter. Record the exact SA, SPN, FMI and current status and obtain the current authorized definition before selecting a component or circuit test. Review related network faults without inferring a message source.","fields":["Reporting SA / exact SPN and FMI","Current authorized parameter definition","Related network faults / source evidence"]},
 SPN62478FMI9:{"title":"Identify undocumented SPN","instruction":"Report identifies SA 23 as reporting controller. The source did not name this parameter. Record the exact SA, SPN, FMI and current status and obtain the current authorized definition before selecting a component or circuit test. Review related network faults without inferring a message source.","fields":["Reporting SA / exact SPN and FMI","Current authorized parameter definition","Related network faults / source evidence"]},
 SPN62484FMI9:{"title":"Identify undocumented SPN","instruction":"Report identifies SA 23 as reporting controller. The source did not name this parameter. Record the exact SA, SPN, FMI and current status and obtain the current authorized definition before selecting a component or circuit test. Review related network faults without inferring a message source.","fields":["Reporting SA / exact SPN and FMI","Current authorized parameter definition","Related network faults / source evidence"]},
 SPN62954FMI9:{"title":"Identify undocumented SPN","instruction":"Report identifies SA 23 as reporting controller. The source did not name this parameter. Record the exact SA, SPN, FMI and current status and obtain the current authorized definition before selecting a component or circuit test. Review related network faults without inferring a message source.","fields":["Reporting SA / exact SPN and FMI","Current authorized parameter definition","Related network faults / source evidence"]},
 SPN791FMI1:{title:"Capture ABS wheel-channel evidence",instruction:"Identify the reporting ABS ECU and installed axle/channel mapping. Save current wheel-speed data already available from approved diagnostics and compare the indicated channel with the other channels at comparable conditions. Do not assume a Bendix definition or drive an unsafe vehicle.",fields:["ABS ECU / channel identity","Available wheel-speed readings / conditions","Related ABS faults / warning status"]},
 P111E00:{title:"Review conflicting temperature definitions",instruction:"Confirm the exact code in current engine-specific OEM information; historical wording conflicts with the case report. Record available event temperature, warning and current status. If overheating is suspected, stop safely; never open a hot cooling system. Do not infer a coolant sensor or thermostat defect.",fields:["Exact current OEM definition / conflict","Event temperature / warning","Available temperature reference / conditions"]},
 P108600:{title:"Capture engine oil-level concern",instruction:"Confirm the exact engine-specific definition and applicable oil-level checking method. Record warning status, available indicated level and any already established physical level evidence. Stop safely if an unsafe oil condition is suspected. Do not infer a pressure fault or add oil solely from the code.",fields:["Oil warning / scan status","Approved physical level evidence if available","Level-check conditions / oil-loss observations"]},
 P05E512:{title:"Identify parking-brake high-signal evidence",instruction:"Secure the vehicle against movement. Identify the actual park-brake source, reporting ECU and documented input architecture. Record available source and receiver states and any authorized signal readings. Do not borrow P05E6-62 or P05E4-00 pinouts, apply power or bypass an interlock.",fields:["Actual parking-brake state","Source / receiver parameter","Documented signal and supply readings if authorized"]},
 PID158FMI4:{title:"Identify the reporting display and voltage event",instruction:"Determine whether MID 140 or MID 234 reported the fault; record each separately if both did. Save key state and reset history, and any documented battery and module supply/return readings from approved testing. Do not transfer an ACM voltage procedure or assume a shared feed.",fields:["Actual reporting MID / display identity","Key state / reset timing","Battery-post / documented display voltage if available","Documented loaded return reading if available"]},
 PID171FMI6:{title:"Capture ambient temperature input evidence",instruction:"Confirm MID 140, exact FMI definition and installed input technology. Compare available ambient-temperature indication with an independent observation under comparable conditions. Record documented circuit evidence if authorized; do not assume a passive sensor or an FMI-specific pinout.",fields:["Ambient indication / independent reference","Operating conditions","Documented input architecture / authorized readings"]},
 PID96FMI6:{title:"Capture fuel-level input evidence",instruction:"Confirm MID 140 and the actual tank/sender and display architecture. Record available indicated quantity, independently established quantity if safe and applicable, and whether the discrepancy changes with operating conditions. Do not open the tank, energize an unknown circuit or assume a sender resistance range.",fields:["Indicated fuel quantity","Independent quantity evidence if available","Tank / sender architecture and event conditions"]},
 B100092:{title:"Capture TGW modem performance evidence",instruction:"Confirm TGW identity and the exact modem fault. Record available network registration, coverage, provisioning and module power/status observations. Do not assume antenna, subscription or hardware failure; distinguish a local connectivity condition from a repeat module fault.",fields:["TGW identity / software","Available registration / coverage status","Related supply or antenna faults"]},
 B100192:{title:"Capture TGW GPS performance evidence",instruction:"Confirm TGW identity and exact GPS fault. Record available positioning status under appropriate sky conditions, related antenna faults and documented module supply observations. Do not substitute the B1002-13 antenna-open procedure or assume the GPS module has failed.",fields:["GPS status / location availability","Sky conditions / related antenna codes","TGW supply or reset evidence if available"]},
 U300316:{title:"Capture TGW low-voltage event",instruction:"Confirm that TGW is the reporting controller. Save key state, wake-up and reset timing and any battery or documented TGW supply/return readings already obtained using approved tests. Do not import an electric-steering or ACM procedure for this code.",fields:["TGW / key state / wake-up evidence","Battery-post voltage if available","Documented TGW feed / return readings if available"]},
 SPN597FMI2:{title:"Capture transmission service-brake input evidence",instruction:"Secure the vehicle; do not attempt an unsafe shift. Confirm SA 3 and the installed service-brake input architecture. Record available pedal state, source parameter, received transmission state and shift authorization under approved conditions. Keep parking-brake input separate; never bypass an interlock.",fields:["Actual service-brake pedal state","Source brake parameter / transmission received state","Neutral / shift authorization / related faults"]}
});
export const MACK_MEASUREMENT_PROFILES=Object.freeze({
  P20B113:"openCircuit",SPN3363FMI5:"openCircuit",P24AE13:"openCircuit",
  ...Object.fromEntries(oemCatalog.records.filter(r=>r.manufacturer==="Mack"&&r.guidance_state==="definition-review").map(r=>[r.code,"caseDefinitionReview"])),
  "P204364": "uqls",
  "P205C00": "uqls",
  "P205A13": "uqls",
  "P206B64": "uqls",
  "P206C00": "uqls",
  "P206A13": "uqls",
  "P203C00": "uqls",
  "P203A13": "uqls",
  "P205B64": "uqls",
  "P056200": "ecu",
  "P245213": "dpf",
  "P242A15": "egtCircuit",
  "P204713": "doser",
  "SPN790FMI9": "wheel",
  "SPN791FMI9": "wheel",
  "SPN792FMI10": "wheel",
  "SPN792FMI7": "wheel",
  "SPN789FMI9": "wheel",
  "SPN639FMI2": "network",
  "U041500": "network",
  "PID84FMI9": "network",
  "U010087": "network",
  "PSID201FMI9": "network",
  "PSID204FMI9": "network",
  "P004607": "turbo",
  "P220013": "nox",
  "P05E662":"parkBrakeDual",
  "P00C600":"fuelMechanical","P009400":"fuelMechanical","P025700":"fuelMechanical","P2A1700":"fuelMechanical","P2A1F00":"fuelMechanical","P025614":"fuelCircuit","P025900":"fuelCircuit","P2A1614":"fuelCircuit","P2A1900":"fuelCircuit","P2A1E14":"fuelCircuit","P2A2100":"fuelCircuit","P009B13":"fuelCircuit","P064200":"referenceSupply","P064300":"referenceSupply","P065200":"referenceSupply","P222613":"baroCircuit","P222900":"baroCircuit","P021700":"overtemp","P02D100":"offset3","P226C00":"turbo","U010C00":"turboComm","P006964":"mapCorrelation",
  "P22FE00":"outletNox","P229E13":"outletNox","P220F93":"outletNox","P22A600":"outletNox","P22A313":"outletNox","P225E00":"outletNox",
  "P220513": "nox",
  "P203F00": "level",
  "P114500": "level",
  "P114000": "vcb",
  "P215A64": "speed",
  "P256000": "coolant",
  "P050700": "idle",
  "P117900": "pto",
  "PSID40FMI7": "input",
  "U104407": "input",
  "PSID33FMI12": "input",
  "SID244FMI12": "input",
  "PPID1592FMI12": "input",
  "PSID104": "load",
  "PSID10": "load",
  "PSID4FMI3": "load",
  "PSID14FMI3": "load",
  "P100D62": "brakeSource",
  "P008A00": "lowFuel",
  "P008700": "rail",
  "P016F00": "p016f",
  "P106063": "clutch",
  "P105594": "brake",
  "PSID230FMI9": "shutdown",
  "P040100": "egr",
  "P040200": "egr",
  "P029900": "boost",
  "P023400": "boost",
  "P208064": "egt",
  "P228F00": "regulator",
  "P24A400": "soot",
  "P246300": "soot",
  "P245364": "soot",
  "P103100":"pmTip",
  "P24D100":"pmRegen",
  "P102600":"injectorOffset",
  "P010800":"mapHigh",
  "P011700":"ectLow",
  "P24FF00":"defThermal", "P20BA00":"defThermal",
  "P20E800":"defPressure",
  "P202D00":"defPressure", "P20E892":"defPressure", "SPN4374FMI0":"defPressure", "SPN5392FMI31":"defPressure",
  "P20EE00":"scrEfficiency",
  "P20DC00":"ahiFuel",
  "P20DE00":"ahiPressure",
  "P20E000":"ahiCircuit",
  "P20DA00":"ahiCircuit",
  "P20D900":"ahiCircuit",
  "P269A00":"ahiCircuit",
  "P269900":"ahiCircuit",
  "P24FB00":"ahiCircuit",
  "P24FA00":"ahiCircuit",
  "P269713":"ahiCircuit",
  "P20D713":"ahiCircuit",
  "P24F813":"ahiCircuit",
  "P20DD00":"ahiCircuit",
  "P20DD13":"ahiCircuit",
  "P20E013":"ahiCircuit",
  "SPN5891FMI3":"transHigh",
  "PSID200FMI9":"network",
  "U114600":"network",
  "U010000":"network",
  "U02A200":"network",
  "SPN792FMI9":"wheel",
  "SPN1043FMI2":"absSupply",
  "P113713":"oilThermostat",
  "P113712":"oilThermostatHigh",
  "P103C00":"scrInducement",
  "P24F700":"ahiPurge",
  "P24F600":"ahiPurge",
  "P20CF7A":"ahiFuel",
  "P20D000":"ahiFuel",
  "P05E400":"parkBrakeLow",
  "B100213":"gps",
  "U000188":"network",
  "PSID230FMI5":"shutdown"
});
const fields=(...labels)=>labels;
const pressure=fields("Actual low-side fuel pressure","Applicable low-side pressure limit");
const rail=fields("Requested rail pressure","Actual rail pressure");
const fuelConditions=fields("Engine operating state / test conditions","OEM procedure / specification reference");
const lowSidePoint="Documented low-side test point";
const supplyContext=fields(...pressure,...fuelConditions,lowSidePoint);
const railContext=fields(...pressure,...rail,...fuelConditions,lowSidePoint);
const voltage=fields("Battery-post voltage (V)","Effective ECU voltage (V)","ECU reported voltage (V)");
const aftertreatmentContext=fields("OEM procedure / specification reference","Operating conditions / monitor readiness");
const profiles={
 outletNox:{
  functional_outletNox_confirm:fields("Current reporting controller / exact code","Outlet sensor identity / installed location"),
  functional_outletNox_compare:fields("Active / OEM Confirmed status","Applicable operation / service direction","NOx2 readiness / test conditions","Outlet evaluation verdict","Related supply / communication evidence"),
  functional_outletNox_second:fields("Documented supply / return reading","Outlet sensor communication","Applicable network check","Confirmed defect / location"),
  functional_outletNox_isolate:fields("Confirmed cause / affected assembly","Actual correction performed"),
  functional_outletNox_retest:fields("Outlet readiness","Repeat outlet evaluation / fault status"),
  functional_outletNox_verify:fields("Fresh scan / original fault status","Completed verification / complaint outcome")
 },
 overtemp:{functional_overtemp_compare:fields("Event temperature / conditions","Approved temperature reference","Actual cold coolant level","Cooling fan command / response","Current applicable limit"),functional_overtemp_retest:fields("Stable temperature / applicable criteria","Fan response","Cold coolant level / loss","Fresh scan")},
 offset3:{functional_offset3_compare:fields("Cylinder 3 learning offset","Comparison cylinder readings","Engine speed / temperature","Injection architecture / software","Applicable monitor status"),functional_offset3_retest:fields("Cylinder 3 learning offset","Comparison cylinder readings","Monitor completion / conditions","Fresh scan")},
 parkBrakeDual:{functional_parkBrakeDual_confirm:fields("Current reporting controller / exact code","Emissions / VECU / schematic reference","Dual input identity / safe setup"),functional_parkBrakeDual_compare:fields("Applied switch state","Released switch state","Applied sensor signal (V)","Released sensor signal (V)","Applied actual air pressure","Released actual air pressure","VECU input agreement / transition timing","EMS reported state"),functional_parkBrakeDual_first:fields("Documented switch circuit","Applied continuity","Released continuity","Diode forward reading","Diode reverse reading"),functional_parkBrakeDual_second:fields("Documented sensor feed / return / signal","Supply voltage (V)","Return reading","Signal voltage (V)","Actual air pressure / applicable OEM relationship"),functional_parkBrakeDual_retest:fields("Applied and released switch / sensor readings","Actual air pressure","VECU agreement / EMS state","Relevant interlock operation","Fresh scan")},
 caseDefinitionReview:{functional_legacy_definition:fields("Current reporting controller / exact code","Current status / observed scan data","Applicable OEM definition / procedure reference","Observed test result if authorized")},
 oilThermostatHigh:{functional_oilThermostatHigh_compare:fields("Isolated solenoid resistance (ohms)","Test temperature","Confirmed connector view / reference"),functional_oilThermostatHigh_first:fields("Repeat isolated solenoid resistance (ohms)"),functional_oilThermostatHigh_second:fields("Battery voltage (V)","Pin 2 supply voltage (V)","Pin 1 control voltage (V)","Command and connector state"),functional_oilThermostatHigh_retest:fields("Repeat original measurement","Comparable connector / key / command state","Commanded operation / fresh fault status")},
 scrInducement:{
  functional_scrInducement_compare:fields("Inducement status","Related SCR fault / monitor finding","SCR monitor status / verdict","Inlet NOx (ppm)","Outlet NOx (ppm)","NOx readiness","DEF delivery evidence","Exhaust temperatures"),
  functional_scrInducement_first:fields("Applicable investigation / actual result","Supported cause / location"),
  functional_scrInducement_second:fields("Applicable investigation / actual result","Supported cause / location","Authorized recovery completed / observed outcome"),
  functional_scrInducement_isolate:fields("Supported cause / location","Actual correction performed"),
  functional_scrInducement_retest:fields("Repeat SCR monitor verdict","Authorized recovery criteria / completion","Inducement warning / derate result"),
  functional_scrInducement_verify:fields("Fresh scan / original fault status","Original complaint / monitor outcome")
 },
 ahiPressure:{
  functional_ahiPressure_compare:fields("Active / OEM Confirmed status","Physical supply / delivery inspection finding","Approved actual pressure reference / units","Reported pressure / units","Command / operating state"),
  functional_ahiPressure_first:fields("Applicable boundary test / actual result","Confirmed defect / location","Upstream air / fuel contamination review","Approved actual pressure reference / units","Reported pressure / units","Command / operating state"),
  functional_ahiPressure_second:fields("Applicable feedback or circuit test / actual result","Confirmed defect / location"),
  functional_ahiPressure_isolate:fields("Supported cause / location","Actual correction performed"),
  functional_ahiPressure_retest:fields("Approved actual pressure reference / units","Reported pressure / units","Command / operating state","Original monitor / verdict","Fresh EMS status"),
  functional_ahiPressure_verify:fields("Fresh scan / original fault status","Original complaint / monitor outcome")
 },
 ahiPurge:{functional_ahiPurge_compare:fields("Purge command","Purge response / feedback","Documented air supply pressure / applicable limit","Test prerequisites / command issued","Active / OEM Confirmed status","Air line / coalescing filter finding"),functional_ahiPurge_first:fields("Applicable boundary test / actual result","Confirmed defect / location","Documented air supply pressure / applicable limit","Air line / coalescing filter finding"),functional_ahiPurge_second:fields("Applicable boundary test / actual result","Confirmed defect / location","Command issued / abnormal response","Upstream air / fuel contamination review"),functional_ahiPurge_isolate:fields("Supported cause / location","Actual correction performed"),functional_ahiPurge_retest:fields("Repeat purge command and response","Documented air supply pressure / applicable limit","Fresh EMS status","Original monitor / verdict"),functional_ahiPurge_verify:fields("Fresh scan / original fault status","Original complaint / monitor outcome")},
 parkBrakeLow:{functional_parkBrakeLow_compare:fields("Physical park brake state","Source controller parameter","EMS received state","Hardwired signal voltage if applicable","Input architecture / expected state in both positions"),functional_parkBrakeLow_retest:fields("Application / release response","Interlock verification / fresh scan")},
 oilThermostat:{functional_load_compare:fields("Isolated solenoid resistance (ohms)"),functional_load_first:fields("Repeat isolated solenoid resistance (ohms)"),functional_load_second:fields("Fuse supply voltage (V)","Solenoid supply voltage (V)","Isolated control wire continuity"),functional_load_retest:fields("Repeat original measurement","Commanded operation / fresh fault status")},
 gps:{functional_network_compare:fields("GPS reception / antenna status","Antenna type / approved cable check","TGW supply / input evidence"),functional_network_retest:fields("Repeat GPS reception","Antenna status","Fresh TGW fault status")},
 absSupply:{functional_network_compare:fields("ABS internal supply status","Documented external feed reading","Documented return reading"),functional_network_retest:fields("Repeat supply status","Repeat feed / return reading","Fresh ABS fault status")},
 ahiFuel:{functional_ahiFuel_compare:fields("Actual fuel supply pressure / applicable limit","Fuel contamination / filter condition","AHI command and actual response","Test prerequisites / command issued","Active / OEM Confirmed status"),functional_ahiFuel_first:fields("Applicable boundary test / actual result","Confirmed defect / location","Actual fuel supply pressure / applicable limit","Fuel contamination / filter condition"),functional_ahiFuel_second:fields("Applicable boundary test / actual result","Confirmed defect / location","Command issued / abnormal response","Upstream air / fuel contamination review"),functional_ahiFuel_isolate:fields("Supported cause / location","Actual correction performed"),functional_ahiFuel_retest:fields("Repeat fuel supply reading","Repeat AHI response","Fresh EMS status / monitor"),functional_ahiFuel_verify:fields("Fresh scan / original fault status","Original complaint / monitor outcome")},
 transHigh:{functional_transHigh_compare:fields("Exact transmission component / source definition","Documented test points / specified limit","Actual authorized electrical reading"),functional_transHigh_retest:fields("Identified circuit / test condition","Repeat electrical reading","Fresh SA 3 fault status")},
 scrEfficiency:{
  functional_scrEfficiency_compare:fields("DEF quality / concentration","Commanded dosing / actual approved delivery result","Deposit / leak inspection","NOx readiness / stability","SCR monitor status / verdict","Inlet NOx (ppm)","Outlet NOx (ppm)","SCR temperature"),
  functional_scrEfficiency_first:fields("Applicable boundary test / actual result","Confirmed defect / location"),
  functional_scrEfficiency_second:fields("Applicable boundary test / actual result","Confirmed defect / location"),
  functional_scrEfficiency_isolate:fields("Confirmed defect / location","Actual correction performed"),
  functional_scrEfficiency_retest:fields("Original failed test / repeat result","SCR monitor status / verdict","Inlet NOx (ppm)","Outlet NOx (ppm)","SCR temperature"),
  functional_scrEfficiency_verify:fields("Fresh scan / monitor status","Original complaint / inducement status")
 },
 mapHigh:{functional_mapHigh_compare:fields("MAP absolute pressure","Barometric reference pressure","Documented supply voltage (V)","Return measurement","Signal voltage (V)"),functional_mapHigh_retest:fields("MAP absolute pressure","Barometric reference pressure","Documented supply voltage (V)","Return measurement","Signal voltage (V)","Repeat electrical reading")},
 ectLow:{functional_ectLow_compare:fields("Scan coolant temperature","Ambient / comparison temperature","Signal voltage (V)","Return measurement","Isolated resistance if authorized"),functional_ectLow_retest:fields("Scan coolant temperature","Reference temperature","Repeat electrical reading")},
 defPressure:{def_pressure_test:fields("Requested DEF pressure","Actual DEF pressure","Build / hold duration","Fluid temperature","Applicable pressure / duration limits",...aftertreatmentContext),def_pressure_verify:fields("Repeat requested DEF pressure","Repeat actual DEF pressure","Fresh scan / monitor status",...aftertreatmentContext),
 def_pressure_supply:fields("DEF quantity / condition","Fluid temperature","Supply routing / vent / filter inspection","Supply / prime test result","Confirmed defect / location",...aftertreatmentContext),
 def_pressure_leak:fields("Pressure retention test result","Leak location / external inspection","Confirmed defect / location",...aftertreatmentContext),
 def_pressure_dosing:fields("Dosing test result / measured delivery","Applicable delivery criteria","Valve / internal leakage observation","Confirmed defect / location",...aftertreatmentContext),
 def_pressure_pump:fields("Pump command / enable state","Requested pump speed","Actual pump speed","Actual DEF pressure","Applicable electrical / hydraulic result","Pump control / delivery test result","Confirmed defect / location",...aftertreatmentContext),
 def_pressure_feedback:fields("Reported DEF pressure","Approved reference pressure","Pressure reference / feedback test result","Confirmed defect / location",...aftertreatmentContext)
 },
 pmRegen:{functional_pmRegen_confirm:fields("Exact code / current status","OEM Confirmed flag","Emissions / sensor identity"),functional_pmRegen_compare:fields("Active / Confirmed PM DTC","EMS / ACM calibration","Sensor readiness / monitor status","Related power / communication faults","Previous PM sensor repair history","Current applicable service direction"),functional_pmRegen_contamination:fields("Actual build date / one-box EATS","Exhaust routing / modifications","Existing pipe / clamp configuration","Contamination inspection result","Current applicable service direction"),functional_pmRegen_first:fields("Review / prerequisite outcome","Authorized correction / affected module or sensor"),functional_pmRegen_second:fields("Documented supply reading","Return reading","Actual interface check","Installation / harness finding","Applicable specification","Confirmed defect / location"),functional_pmRegen_isolate:fields("Supported cause / affected assembly","Actual correction performed"),functional_pmRegen_retest:fields("Fresh PM fault status","Sensor readiness","Monitor completion","Remaining related faults"),functional_pmRegen_verify:fields("Fresh scan / original fault status","Original complaint / monitor outcome")},
 pmTip:{functional_pmTip_compare:fields("EMS calibration","ACM calibration","Applicable campaign / bulletin status","Active / Confirmed PM DTC","Related codes / sensor readiness"),functional_pmTip_first:fields("Review / prerequisite outcome","Authorized correction / affected module or sensor"),functional_pmTip_second:fields("Installation / harness finding","Documented supply reading","Return reading","Actual interface check","Current applicable sensor repair direction","Confirmed defect / location"),functional_pmTip_isolate:fields("Supported cause / affected assembly","Actual correction performed"),functional_pmTip_retest:fields("Fresh PM fault status","Sensor readiness","Monitor completion"),functional_pmTip_verify:fields("Fresh scan / original fault status","Original complaint / monitor outcome")},
 injectorOffset:{functional_injectorOffset_compare:fields("Cylinder 5 learning offset","Comparison cylinder readings","Engine speed / temperature","Soak duration","PTO/load state"),functional_injectorOffset_retest:fields("Cylinder 5 learning offset","Comparison cylinder readings","Monitor completion / conditions")},
 regulator:{functional_regulator_compare:fields("Low-side fuel pressure",...rail,"Regulator learning / command","Applicable low-side pressure limit",...fuelConditions,lowSidePoint),functional_regulator_retest:fields("Low-side fuel pressure",...rail,"Regulator learning / command","Applicable low-side pressure limit",...fuelConditions,lowSidePoint)},
 soot:{
  functional_soot_compare:fields("Estimated soot load","DPF differential pressure","Exhaust flow / engine state","Exhaust temperature","Pressure feedback / sensing passage finding","Regeneration history / inhibit"),
  functional_soot_first:fields("Applicable investigation / actual result","Supported cause / location"),
  functional_soot_second:fields("Applicable investigation / actual result","Supported cause / location"),
  functional_soot_isolate:fields("Supported cause / location","Actual correction performed"),
  functional_soot_retest:fields("Estimated soot load","DPF differential pressure","Original monitor / inhibit outcome"),
  functional_soot_verify:fields("Fresh scan / original fault status","Original complaint / monitor outcome")
 },
 uqls:{p205b_quality:fields("DEF concentration (%)","Refractometer / instrument"),p205b_fill:fields("Actual tank quantity / level","Scan-tool reported DEF level"),p205b_cycle:fields("First high-idle RPM and duration","Key-off duration","Second high-idle RPM and duration","Fresh yellow-code statuses")},
 ecu:{functional_ecu_battery:fields("Battery-post voltage (V)"),functional_ecu_module:voltage,functional_ecu_supply_drop:fields("Loaded positive-side voltage drop (V)"),functional_ecu_return_drop:fields("Loaded return-side voltage drop (V)"),functional_ecu_retest:fields(...voltage,"Loaded positive-side voltage drop (V)","Loaded return-side voltage drop (V)")},
 dpf:{circuit_test:fields("Documented supply voltage (V)","Documented return reading","Signal reading","Applied reference pressure, if specified"),circuit_retest:fields("Original failed check","Repeat measurement")},
 egtCircuit:{circuit_test:fields("EGT sensor 3 temperature","Reference temperature","Authorized isolated resistance or signal reading, if applicable"),circuit_retest:fields("Original failed measurement","Repeat measurement")},
 egt:{functional_egt_compare:fields("Active / OEM Confirmed status","Current calibration / applicability","Current applicable EGT direction"),functional_egt_first:fields("Review / programming prerequisite outcome","Authorized correction / affected calibration"),functional_egt_second:fields("Installation / exhaust / harness finding","Applicable sensor or circuit test result","Supported cause / location"),functional_egt_condition:fields("Current OEM no-repair disposition / status","Independent complaint / remaining faults"),functional_egt_isolate:fields("Supported cause / location","Actual correction performed"),functional_egt_retest:fields("Fresh fault status","Original EGT assessment / verdict"),functional_egt_verify:fields("Fresh scan / original fault status","Original complaint / monitor outcome")},
 doser:{circuit_test:fields("Authorized circuit measurement","Actual valve circuit response","Documented circuit test points / applicable limit",...aftertreatmentContext),circuit_retest:fields("Original failed measurement","Repeat measurement",...aftertreatmentContext)},
 nox:{circuit_test:fields("Documented supply / return reading","Inlet sensor communication / status","Applicable network test result","Confirmed sensor identity / reporting controller",...aftertreatmentContext),circuit_retest:fields("Sensor readiness","Fresh communication / fault status",...aftertreatmentContext)},
 wheel:{functional_wheel_compare:fields("Affected wheel channel","Affected wheel speed / signal","Comparison channel and speed / signal"),functional_wheel_retest:fields("Affected channel","Repeat wheel speed / signal","Comparison channel and speed / signal")},
 speed:{functional_wheel_compare:fields("Vehicle-speed parameter","ABS source wheel-speed data","Receiving ECU vehicle-speed data"),functional_wheel_retest:fields("Vehicle-speed parameter","Repeat ABS source data","Receiving ECU data")},
 network:{functional_network_compare:fields("Source controller / local parameter","Receiver controller / received value","Message status / timestamp"),functional_network_retest:fields("Source local parameter","Received value","Fresh message status")},
 turbo:{functional_turbo_compare:fields("Commanded actuator position","Actual actuator position","Boost reading"),functional_turbo_retest:fields("Commanded actuator position","Actual actuator position","Boost reading")},
 level:{
  functional_level_compare:fields("Actual DEF quantity / level","Reported DEF level"),
  functional_level_fill:fields("DEF quantity restored / final level","Leak / abnormal consumption inspection"),
  functional_level_feedback:fields("Level feedback test result","Confirmed defect / location"),
  functional_level_isolate:fields("Confirmed defect / location","Actual correction performed"),
  functional_level_retest:fields("Actual DEF quantity / level","Reported DEF level","Original warning / monitor observation"),
  functional_level_verify:fields("Fresh scan / monitor status","Original warning / level indication")
 },
 vcb:{functional_vcb_compare:fields("Oil temperature","Engine-brake request","Enable / inhibit status","Event status / applicable informational article"),functional_vcb_retest:fields("Oil temperature","Engine-brake request","Enable / inhibit status")},
 coolant:{functional_coolant_compare:fields("Actual cold coolant level","Reported coolant level status","Coolant temperature"),functional_coolant_retest:fields("Actual cold coolant level","Reported coolant level status")},
 idle:{functional_idle_compare:fields("Requested idle (rpm)","Actual idle (rpm)","Pedal / PTO / remote-idle request"),functional_idle_retest:fields("Requested idle (rpm)","Actual idle (rpm)")},
 pto:{functional_pto_compare:fields("PTO request","PTO feedback","Neutral state","Starter authorization"),functional_pto_retest:fields("PTO feedback","Starter authorization","Normal start result")},
 input:{functional_input_compare:fields("Physical control state","Source ECU input","Received command"),functional_input_retest:fields("Physical control state","Source ECU input","Received command")},
 load:{functional_load_compare:fields("Commanded load state","Actual load operation","Driver protection status","Authorized voltage / current reading"),functional_load_retest:fields("Commanded load state","Actual load operation","Repeat authorized electrical measurement")},
 brakeSource:{functional_brakeSource_compare:fields("Actual brake application / release","Source brake parameter","Receiving ECU brake parameter"),functional_brakeSource_retest:fields("Actual brake state","Source brake parameter","Received brake parameter")},
 brake:{functional_brake_compare:fields("Pedal state","Brake input state","Shift authorization"),functional_brake_retest:fields("Brake input state","Transmission authorization")},
 lowFuel:{functional_fuel_compare:supplyContext,functional_fuel_retest:supplyContext},
 rail:{functional_fuel_compare:railContext,functional_fuel_retest:railContext},
 p016f:{p016f_low_side:supplyContext,p016f_low_side_isolate:supplyContext,p016f_low_side_retest:supplyContext,p016f_high_side:fields(...rail,...fuelConditions),p016f_high_side_isolate:fields(...rail,...fuelConditions),p016f_verify:fields(...rail,...fuelConditions)},
 clutch:{functional_clutch_compare:fields("Starting gear","Vehicle load","Clutch response / event data"),functional_clutch_retest:fields("Starting gear","Vehicle load","Repeat clutch response")},
 shutdown:{functional_shutdown_compare:fields("Key-transition / shutdown event","Documented ECU supply / return reading","Source / receiver availability"),functional_shutdown_retest:fields("Normal key-transition result","Repeat supply / return reading","Fresh communication status")},
 egr:{functional_egr_compare:fields("Commanded EGR valve position","Actual EGR valve position","EGR differential pressure","EGR temperature","Applicable turbo response"),functional_egr_retest:fields("Commanded EGR valve position","Actual EGR valve position","EGR differential pressure","EGR temperature","Applicable turbo response")}
};
function defDeliveryMeasurementFields(code,step){
  if(step.id==="def_pressure_test")return fields(...profiles.defPressure.def_pressure_test,...({P202D00:["Initial / retained pressure","Leakage test observation"],SPN5392FMI31:["Supply / prime test result"],SPN4374FMI0:["Pump command / enable state","Requested pump speed","Actual pump speed"],P20E892:[],P20E800:[]}[code]),"Original fault-specific repeat result");
  if(step.id==="def_pressure_isolate")return fields("Confirmed defect / location","Actual correction performed",...aftertreatmentContext);
  if(step.id==="def_pressure_verify")return fields(...profiles.defPressure.def_pressure_verify,"Original fault verification result");
 return profiles.defPressure[step?.id]||[];
}
export function mackMeasurementFields(fault,vehicle,step){
 if(step?.defLeakStepwise)return step.defLeakFields||[];
 if(valveInspectionStep(step))return [];
 const open=mackOpenCircuitCandidate(fault,vehicle?.make);
 if(open&&step?.openCircuitFocus===open.code){
  if(valvePinConfig(step))return valvePinLabels(step);
  if(valveContactConfig(step))return [valveContactField];
  const common={circuit_confirm:["Connector / harness observation","Actual circuit architecture / command status"],circuit_inspect:["Connector / terminal finding","Documented circuit segment"],circuit_test:["Actual supply / return / command reading","Isolated harness or approved component result","Documented test points / OEM limit"],circuit_isolate:["Failed measurement / localized defect","Actual correction"],circuit_retest:["Original failed check","Repeat result"],circuit_verify:["Authorized functional test / monitor result","Fresh exact fault status"]};
  const valveFields={circuit_valve_command:["Authorized dynamic test / result","Localized failed boundary"],circuit_test:["Feed conductor end-to-end resistance","Control conductor end-to-end resistance","Isolated valve resistance (if applicable) / actuator temperature"],circuit_retest:["Repeat feed conductor result","Repeat control conductor result"]};
  const specific=open.code==="P20B113"?(valveFields[step.id]||[]):step.id==="circuit_test"?(open.code==="SPN3363FMI5"?["Heater command / feedback or measured current"]:["PM sensor communication / readiness status"]):[];
  return fields(...(common[step.id]||[]),...specific);
 }

 const code=String(fault?.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 const make=String(vehicle?.make||"").trim().toLowerCase();
 if(step?.defDeliveryMake==="volvo")return ahiMake(make)==="volvo"&&code==="P20E892"&&step.defDeliveryFocus===code&&String(fault?.controller||"").trim().toUpperCase()==="ACM"?defDeliveryMeasurementFields(code,step):[];
 if(step?.fuelMechanicalFocus)return ahiMake(vehicle?.make)===step.fuelMechanicalMake&&code===step.fuelMechanicalFocus&&fuelSystemControllerScope(fault,vehicle?.make).status!=="conflict"?fields(...step.fuelMechanicalEvidence):[];
 if(step?.fuelCircuitFocus)return ahiMake(vehicle?.make)===step.fuelCircuitMake&&code===step.fuelCircuitFocus&&fuelSystemControllerScope(fault,vehicle?.make).status!=="conflict"?fields(...step.fuelCircuitEvidence):[];
 if(step?.referenceFocus)return ahiMake(vehicle?.make)===step.referenceMake&&code===step.referenceFocus&&mackProcedureController(fault).status!=="conflict"?fields(...step.referenceEvidence):[];
 if(step?.turboFocus)return ahiMake(vehicle?.make)===step.turboMake&&code===step.turboFocus&&mackProcedureController(fault).status!=="conflict"?fields(...step.turboEvidence):[];
 if(step?.boostFocus)return ahiMake(vehicle?.make)===step.boostMake&&code===step.boostFocus&&mackProcedureController(fault).status!=="conflict"?fields(...step.boostEvidence):[];
 if(step?.egrFocus)return ahiMake(vehicle?.make)===step.egrMake&&code===step.egrFocus&&mackProcedureController(fault).status!=="conflict"?fields(...step.egrEvidence):[];
 if(!fault&&ahiMake(vehicle?.make)&&step?.regen43Evidence)return fields(...step.regen43Evidence);
 if(!fault&&ahiMake(vehicle?.make)&&step?.id?.startsWith("after_ahi_"))return fields(...(step.ahiSymptomEvidence||[]));
 if(matchesAhiFunctionalStep(fault,vehicle,step)&&step?.ahiFocus===code){
  const base=profiles[["P24F600","P24F700"].includes(code)?"ahiPurge":"ahiFuel"][step.id]||[];
  if(!["P24F600","P20CF7A","P20D000"].includes(code))return base;
  const phase=step.id.split("_").at(-1);
  return fields(...base,...(["compare","second"].includes(phase)?["Expected valve state / actual delivery or shutoff"]:phase==="retest"?["Repeat expected valve state / actual response"]:[]),...(phase==="second"&&["P24F600","P20D000"].includes(code)?["Nozzle test / applicable fuel-air line service"]:[]));
 }
 if(matchesAhiFunctionalStep(fault,vehicle,step)&&code==="P20DE00"&&step?.ahiPressureFocus===code)return profiles.ahiPressure[step.id]||[];
 if(matchesAhiCircuitStep(fault,vehicle,step))return fields(...(step.ahiCircuitEvidence||[]));
 if(matchesDpfFunctionalStep(fault,vehicle,step)){
  const phase=step.id.split("_").at(-1);
  if(phase==="confirm")return fields("Exact reporting ECU / DTC and status","Installed EATS layout / actual applicability");
  const base=profiles.soot[step.id]||[];
  return fields(...base,...(["compare","second"].includes(phase)?["Applicable fitting / tube findings"]:phase==="retest"?["Repeat original pressure / sensing-path result"]:[]));
 }
 if(step?.dpfFunctionalMake||dpfFunctionalCodes.includes(code))return [];
 if(step?.ahiFunctionalMake||step?.ahiCircuitMake)return [];
 if(/^mack(?: trucks)?$/.test(make)&&code==="P208064"&&step?.egtFocus===code)return profiles.egt[step.id]||[];
 if(/^mack(?: trucks)?$/.test(make)&&code==="P242A15"&&step?.egtCircuitFocus&&step.egtCircuitEvidence?.length)return fields(...step.egtCircuitEvidence);
 if(/^mack(?: trucks)?$/.test(make)&&code==="P245213"&&step?.dpfPressureFocus&&step.dpfEvidence?.length)return fields(...step.dpfEvidence);
 if(/^mack(?: trucks)?$/.test(make)&&["P220013","P220513"].includes(code)&&step?.inletNoxFocus&&step.inletEvidence?.length)return fields(...step.inletEvidence);
 if(/^mack(?: trucks)?$/.test(make)&&code==="P204713"&&step?.defDoserFocus===code&&step.doserEvidence?.length)return fields(...step.doserEvidence,...aftertreatmentContext);
 if(/^mack(?: trucks)?$/.test(make)&&step?.thermalCode===code&&["P24FF00","P20BA00"].includes(code))return [...(step.thermalEvidence||[])];
 if(make!=="mack"){if(ahiMake(vehicle?.make)==="volvo"&&step?.commonRailMake==="volvo"&&(step.commonRailCode===code||code==="P016F00"&&step.id.startsWith("p016f_"))&&fuelSystemControllerScope(fault,make).status!=="conflict"){
 const base=profiles[MACK_MEASUREMENT_PROFILES[code]]?.[step.id]||[];
 if(step.id==="p016f_verify")return fields(...base,"Applicable rail tracking tolerance","Confirmed defect / actual correction","Fresh exact DTC status","Original monitor verdict");
 if(step.id.endsWith("_isolate")&&step.commonRailCode)return fields("Confirmed defect / location","Actual correction performed");
 if(step.id.endsWith("_retest")&&step.commonRailCode)return fields(...base,...(code==="P008A00"?[]:["Applicable rail tracking tolerance"]), "Original pressure test verdict");
 if(step.id.endsWith("_verify")&&step.commonRailCode)return fields("Fresh exact DTC status","Original monitor verdict");
 return base;
 }return [];}
 if(!code&&step?.id==="hard_start_fuel")return fields(...supplyContext,"Time parked / temperature","First crank / subsequent attempt","Time to build supply pressure");
 if(!code&&["fuel","fuel_retest"].includes(step?.id))return supplyContext;
 if(!code&&step?.id==="airfuel")return fields(...railContext,"Engine speed / load");
 if(["U010087","U114600","U010000"].includes(code)&&step?.id==="functional_network_distribution_first")return fields("Battery-post voltage (V)","Main incoming fuse-box voltage (V)","Switched output voltage (V)","Documented fuse-box supply terminal");
 if(["U010087","U114600","U010000"].includes(code)&&step?.id==="functional_network_feed_first")return fields("Battery-post voltage (V)","Upstream connection / test point","Voltage before connection (V)","Voltage after connection (V)","Physical defect / location");
 if(["U010087","U114600","U010000"].includes(code)&&step?.id==="functional_network_switch_first")return fields("Switching device / circuit ID","Input voltage (V)","Command / enable state","Return test result","Switched output voltage (V)");
 if(["U010087","U114600","U010000"].includes(code)&&step?.id==="functional_network_retest")return fields("Repeat failed test / reading","Incoming fuse-box voltage (V), if applicable","Switched output voltage (V), if applicable","EMS availability","ACM availability","ABS availability, if implicated","Fresh fault scan","Crank / start result, if applicable");
 if(["U010087","U114600","U010000"].includes(code)&&step?.id==="functional_network_shared_first")return fields("Battery-post voltage (V)","EMS supply fuse ID / rating","EMS fuse input voltage (V)","EMS fuse output voltage (V)","EMS feed / wake-up reading (V)","EMS loaded ground voltage drop (V)","ACM supply fuse ID / rating","ACM fuse input voltage (V)","ACM fuse output voltage (V)","ACM feed / wake-up reading (V)","ACM loaded ground voltage drop (V)","Documented shared connection (if any)");
 if(code==="U02A200"&&step?.id==="functional_network_first")return fields("Battery-post voltage (V)","ACM documented feed voltage (V)","ACM loaded ground voltage drop (V)","Reductant quality module feed voltage (V)","Reductant quality module return reading","Documented test point / applicable limit","Other smart-sensor availability");
 if(code==="U02A200"&&step?.id==="functional_network_retest")return fields("Repeat failed test / reading","ACM availability","Reductant quality module availability","Other implicated smart-sensor status","Fresh fault scan");
 if(["U010087","U114600","U010000"].includes(code)&&step?.id==="functional_network_first")return fields("Battery-post voltage (V)","Engine ECU fuse ID / rating","Fuse input voltage (V)","Fuse output voltage (V)","Engine ECU constant feed voltage (V)","Engine ECU ignition feed voltage (V)","Loaded engine ECU ground voltage drop (V)");
 if(step?.id==="functional_legacy_definition"&&code==="U010000"&&mackProcedureController(fault).controller==="TCM")return [...profiles.caseDefinitionReview.functional_legacy_definition,...anthemReview.network.fields];
 if(step?.id==="functional_legacy_definition"&&MACK_MEASUREMENT_PROFILES[code]==="caseDefinitionReview"&&Object.hasOwn(MACK_PRELIMINARY_REVIEW,code))return [...profiles.caseDefinitionReview.functional_legacy_definition,...MACK_PRELIMINARY_REVIEW[code].fields];
 if(["P202D00","P20E892","SPN5392FMI31","SPN4374FMI0","P20E800"].includes(code)&&step?.defDeliveryFocus===code)return defDeliveryMeasurementFields(code,step);
 return profiles[MACK_MEASUREMENT_PROFILES[code]]?.[step?.id]||[];
}
// Arithmetic only. Exact known comparable fields, explicit matching units, no
// automatic pass/fail or cross-unit assumptions. User confirms common conditions.
const pair=(first,second,label,units,defaultUnit="")=>({first,second,label,units,defaultUnit});
const pressureUnits=["psi","kpa","mpa","bar"];
const pressurePair=pair("Requested rail pressure","Actual rail pressure","Rail pressure difference",pressureUnits);
const egrPair=pair("Commanded EGR valve position","Actual EGR valve position","EGR position difference",["%"]);
const turboPair=pair("Commanded actuator position","Actual actuator position","Actuator position difference",["%","deg"]);
const comparisons={
 functional_fuel_compare:pressurePair,functional_fuel_retest:pressurePair,
 p016f_high_side:pressurePair,p016f_high_side_isolate:pressurePair,p016f_verify:pressurePair,
 functional_regulator_compare:pressurePair,functional_regulator_retest:pressurePair,
 functional_egr_compare:egrPair,functional_egr_retest:egrPair,
 functional_boost_retest:pair("Estimated boost pressure","Actual boost pressure","Boost pressure difference",pressureUnits),
 functional_turbo_compare:turboPair,functional_turbo_retest:turboPair,
 def_pressure_test:pair("Requested DEF pressure","Actual DEF pressure","DEF pressure difference",pressureUnits),
 def_pressure_verify:pair("Repeat requested DEF pressure","Repeat actual DEF pressure","DEF pressure difference",pressureUnits),
 functional_idle_compare:pair("Requested idle (rpm)","Actual idle (rpm)","Idle speed difference",["rpm"],"rpm"),
 functional_idle_retest:pair("Requested idle (rpm)","Actual idle (rpm)","Idle speed difference",["rpm"],"rpm"),
 functional_ecu_module:pair("Battery-post voltage (V)","Effective ECU voltage (V)","Battery-to-ECU voltage difference",["v"],"v"),
 functional_ecu_retest:pair("Battery-post voltage (V)","Effective ECU voltage (V)","Battery-to-ECU voltage difference",["v"],"v"),
 functional_baroCircuit_compare:pair("Reported BARO absolute pressure","Independent ambient absolute pressure","Actual absolute pressure difference",pressureUnits),
 functional_baroCircuit_retest:pair("Reported BARO absolute pressure","Independent ambient absolute pressure","Repeat absolute pressure difference",pressureUnits),
 functional_mapCorrelation_compare:pair("MAP absolute pressure","Barometric reference pressure","Actual absolute pressure difference",pressureUnits),
 functional_mapCorrelation_retest:pair("MAP absolute pressure","Barometric reference pressure","Repeat absolute pressure difference",pressureUnits),
 functional_mapHigh_compare:pair("MAP absolute pressure","Barometric reference pressure","Engine-off absolute pressure difference",pressureUnits),
 functional_mapHigh_retest:pair("MAP absolute pressure","Barometric reference pressure","Engine-off absolute pressure difference",pressureUnits),
 functional_ectLow_compare:pair("Scan coolant temperature","Ambient / comparison temperature","Temperature difference",["°c","°f"]),
 functional_ectLow_retest:pair("Scan coolant temperature","Reference temperature","Temperature difference",["°c","°f"])
};
function parseReading(raw,config){
 const match=String(raw??"").trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*([a-zA-Z%°]*)$/);
 if(!match)return null;
 const value=Number(match[1]),unit=(match[2]||config.defaultUnit).toLowerCase();
 return Number.isFinite(value)&&config.units.includes(unit)?{value,unit}:null;
}
export function mackComparisonConfig(fault,vehicle,step){
 const config=comparisons[step?.id],labels=mackMeasurementFields(fault,vehicle,step);
 return config&&labels.includes(config.first)&&labels.includes(config.second)?config:null;
}
export function compareMackReadings(config,values={},sameCondition=false){
 if(!config||!sameCondition)return null;
 const a=parseReading(values[config.first],config),b=parseReading(values[config.second],config);
 if(!a||!b||a.unit!==b.unit)return null;
 const delta=Math.abs(a.value-b.value);
 return Number.isFinite(delta)?{difference:Number(delta.toFixed(6)),unit:a.unit}:null;
}
const comparisonUnit=u=>({"v":"V","kpa":"kPa","mpa":"MPa","°c":"°C","°f":"°F"}[u]||u);
export function mackComparisonMarkup(config,existing={}){
 if(!config)return "";
 return '<div class="ik-reading-comparison"><b>'+esc(config.label)+'</b><label class="ik-comparison-check"><input type="checkbox" id="mackComparable" '+(existing.sameCondition===true?"checked":"")+'> Same test condition, units and measurement basis</label><p class="small">For percentages, the result is percentage points. Enter units with readings unless the field specifies them.</p><output id="mackComparisonResult" aria-live="polite">Enter comparable readings.</output><p class="small">Calculated difference only; compare with the current applicable OEM tolerance. Your observation determines the next step.</p><details class="ik-limit-details" '+(existing.limit?.source?"open":"")+'><summary>Compare difference with my OEM tolerance (optional)</summary><p class="small">Use the displayed difference unit, including percentage points. No built-in OEM limit.</p><div class="field"><label for="mackDiffMax">Maximum permitted difference</label><input id="mackDiffMax" type="number" min="0" step="any" value="'+esc(existing.limit?.upper??"")+'"></div><div class="field"><label for="mackDiffUnit">Difference unit</label><select id="mackDiffUnit"><option value="">Select unit</option>'+config.units.map(u=>'<option value="'+esc(u)+'" '+(existing.limit?.unit===u?"selected":"")+'>'+esc(u==="%"?"percentage points":comparisonUnit(u))+'</option>').join("")+'</select></div><div class="field"><label for="mackDiffSource">OEM source / revision</label><input id="mackDiffSource" value="'+esc(existing.limit?.source||"")+'"></div><label class="ik-comparison-check"><input id="mackDiffConfirmed" type="checkbox" '+(existing.limit?.confirmed?"checked":"")+'> I confirmed the tolerance applies to this vehicle, test condition and unit.</label><output id="mackDiffAssessment" aria-live="polite"></output></details></div>';
}
function readDifferenceLimit(panel,result){
 const get=id=>panel.querySelector("#"+id);
 const limit={upper:get("mackDiffMax")?.value||"",unit:get("mackDiffUnit")?.value||"",source:get("mackDiffSource")?.value.trim()||"",condition:get("mackTestCondition")?.value.trim()||"",confirmed:!!get("mackDiffConfirmed")?.checked,origin:"technician-entered"};
 const assessment=result&&limit.unit===result.unit&&limit.upper!==""&&Number(limit.upper)>=0?evaluateRecordedLimit({...limit,reading:result.difference}):null;
 return {limit,assessment};
}
export function assessSolenoidResistance(raw,confirmed=false){
 if(!confirmed)return null;
 const match=String(raw??"").trim().match(/^(\d+(?:\.\d+)?|\.\d+)\s*(?:ohms?|Ω)?$/i);
 if(!match)return null;
 const value=Number(match[1]);if(!Number.isFinite(value))return null;
 return {value,relation:value<6.5?"below":value>11.5?"above":"within"};
}
function resistanceLabel(fault,vehicle,step){
 return mackMeasurementFields(fault,vehicle,step).find(label=>/isolated solenoid resistance \(ohms\)/i.test(label));
}
function resistanceMarkup(fault,vehicle,step){
 if(!resistanceLabel(fault,vehicle,step))return "";
 return '<section class="ik-reading-comparison"><b>Reference resistance: 6.5–11.5 Ω</b><p class="small">Technician-supplied reference, not a universal limit. Confirm applicable configuration and test temperature.</p><label class="ik-comparison-check"><input type="checkbox" id="ikResistanceConfirmed"> I confirmed the reference applies and the component is isolated and de-energized.</label><output id="ikResistanceResult" aria-live="polite">Confirm applicability and enter resistance.</output></section>';
}
function resistanceAssessment(panel,label){
 if(!label)return null;
 const field=[...panel.querySelectorAll("[data-mack-reading]")].find(el=>el.dataset.mackReading===label);
 return assessSolenoidResistance(field?.value,!!panel.querySelector("#ikResistanceConfirmed")?.checked&&!!panel.querySelector("#mackTestCondition")?.value.trim());
}
// Only compare explicitly confirmed, current raw evidence with an exact observation.
// No automatic choice, pass, repair or diagnosis is produced.
// Recompute the confirmed tolerance from scoped raw readings; cached deltas
// or assessments alone cannot establish a contradiction.
export function currentMackDifferenceAssessment(stepId,evidence){
 const config=comparisons[stepId],saved=evidence?.comparison,limit=saved?.limit;
 if(!config||!limit||limit.origin!=="technician-entered"||limit.confirmed!==true||saved.sameCondition!==true||limit.condition!==evidence.condition||!String(limit.condition||"").trim()||!String(limit.source||"").trim()||limit.upper===""||limit.upper==null||!Number.isFinite(Number(limit.upper))||Number(limit.upper)<0)return null;
 const result=compareMackReadings(config,evidence.values,true);
 if(!result||result.unit!==limit.unit||result.unit!==saved.unit||result.difference!==saved.difference)return null;
 const actual=evaluateRecordedLimit({reading:result.difference,upper:limit.upper,source:limit.source,condition:limit.condition,confirmed:limit.confirmed});
 const prior=saved.assessment;
 return actual&&prior&&actual.reading===prior.reading&&actual.relation===prior.relation&&actual.lower===prior.lower&&actual.upper===prior.upper?{...actual,label:config.label,unit:result.unit}:null;
}
const differencePassChoices=Object.freeze({
 functional_turbo_compare:"Actuator tracks command but boost response abnormal",
 functional_egr_compare:"Valve and physical flow response normal; feedback implausible",
 functional_turbo_retest:"Original condition meets applicable criteria",
 functional_egr_retest:"Original condition meets applicable criteria",
 functional_boost_retest:"Original condition meets applicable criteria",
 functional_baroCircuit_retest:"Original condition meets applicable criteria",
 functional_mapCorrelation_retest:"Original condition meets applicable criteria",
 functional_mapHigh_retest:"Original condition meets applicable criteria",
 functional_ectLow_retest:"Original condition meets applicable criteria",
 functional_idle_retest:"Original condition meets applicable criteria",
 functional_ecu_retest:"Original voltage fault corrected; loaded tests pass",
 functional_fuel_retest:"Original condition meets applicable criteria",
 functional_regulator_retest:"Original condition meets applicable criteria",
 p016f_high_side:"Actual rail pressure tracks commanded within OEM specification",
 p016f_verify:"Cause and repair verified under original conditions",
 def_pressure_test:"Pressure meets OEM criteria",
 def_pressure_verify:"Cause and repair verified"
});
const individualPassRules=Object.freeze({
 functional_mapHigh_compare:{"Supply and return meet criteria; signal or pressure data abnormal":[["Documented supply voltage (V)","Return measurement"],["v","mv"]]},
 functional_mapHigh_retest:{"Original condition meets applicable criteria":[["Documented supply voltage (V)","Return measurement","Signal voltage (V)","Repeat electrical reading"],["v","mv"]]},
 functional_ectLow_retest:{"Original condition meets applicable criteria":[["Repeat electrical reading"],["v","mv","ohm"]]},
 functional_ahiFuel_compare:{"Fuel supply acceptable; AHI command or response abnormal":[["Actual fuel supply pressure / applicable limit"],pressureUnits]},
 functional_ahiFuel_first:{"First boundary passes; second boundary needs testing":[["Actual fuel supply pressure / applicable limit"],pressureUnits]},
 functional_ahiPurge_first:{"First boundary passes; second boundary needs testing":[["Documented air supply pressure / applicable limit"],pressureUnits]},
 functional_ahiFuel_retest:{"Original condition meets applicable criteria":[["Repeat fuel supply reading"],pressureUnits]},
 functional_ahiPurge_retest:{"Original condition meets applicable criteria":[["Documented air supply pressure / applicable limit"],pressureUnits]},
 def_pressure_test:{"Pressure meets OEM criteria":[["Actual DEF pressure"],pressureUnits]},
 def_pressure_verify:{"Cause and repair verified":[["Repeat actual DEF pressure"],pressureUnits]},
 functional_fuel_retest:{"Original condition meets applicable criteria":[["Actual low-side fuel pressure","Actual rail pressure"],pressureUnits]},
 functional_regulator_retest:{"Original condition meets applicable criteria":[["Low-side fuel pressure","Actual rail pressure"],pressureUnits]}
});
export function guMeasurementConflict(stepId,choice,measurements={}){
 const e=measurements?.mackTestEvidence;
 if(!e||typeof e!=="object"||!String(e.condition||"").trim())return null;
 const selected=String(choice||"").trim().toLowerCase();
 if(differencePassChoices[stepId]?.toLowerCase()===selected){
  const delta=currentMackDifferenceAssessment(stepId,e);
  if(delta?.relation==="above")return delta.label+" exceeds the confirmed entered tolerance. Reconcile the observation or repeat both readings under comparable original conditions before advancing. The difference does not identify a failed component.";
 }
 const rule=Object.entries(individualPassRules[stepId]||{}).find(([answer])=>answer.toLowerCase()===selected)?.[1];
 if(rule){
  const actual=currentMackIndividualAssessment(e,...rule);
  if(actual&&actual.relation!=="within")return actual.label+" is "+actual.relation+" the confirmed entered limit. Reconcile the observation or repeat the applicable test at the documented point and conditions before advancing.";
 }
 const ecuPassLabels={
  functional_ecu_battery:{"Battery supply meets applicable criteria":["Battery-post voltage (V)"]},
  functional_ecu_module:{"Effective ECU voltage low with battery supply acceptable":["Battery-post voltage (V)"],"ECU terminal voltage acceptable but reported voltage implausible":["Effective ECU voltage (V)"]},
  functional_ecu_supply_drop:{"Positive feed drop acceptable":["Loaded positive-side voltage drop (V)"]},
  functional_ecu_return_drop:{"Return drop acceptable; module reading remains abnormal":["Loaded return-side voltage drop (V)"]},
  functional_ecu_retest:{"Original voltage fault corrected; loaded tests pass":[...voltage,"Loaded positive-side voltage drop (V)","Loaded return-side voltage drop (V)"]}
 };
 const labels=ecuPassLabels[stepId]?.[choice];
 if(labels){
  const actual=currentMackIndividualAssessment(e,labels,["v","mv"]);
  if(actual&&actual.relation!=="within")return actual.label+" is "+actual.relation+" the confirmed entered limit. Reconcile the observation or repeat the loaded test at the documented points and original conditions before advancing. This does not establish a failed ECU or connection.";
 }
 if(stepId==="functional_oilThermostatHigh_compare"){
  const label="Isolated solenoid resistance (ohms)",saved=e.resistanceAssessment;
  if(!saved||!String(e.resistanceReference||"").includes("applicability confirmed by technician"))return null;
  const actual=assessSolenoidResistance(e.values?.[label],true);
  if(!actual||saved.value!==actual.value||saved.relation!==actual.relation)return null;
  if(choice==="Isolated resistance outside confirmed 6.5–11.5 ohm range"&&actual.relation==="within")return "Recorded isolated resistance is within the confirmed reference. Reconcile the observation or repeat the measurement; continue the control-circuit investigation if the result stands.";
  if(choice==="Isolated resistance within confirmed range"&&actual.relation!=="within")return "Recorded isolated resistance is outside the confirmed reference. Reconcile the observation or repeat the isolated measurement before advancing; this does not prove a short to battery.";
 }
 if(stepId==="functional_ahiPurge_compare"){
  const label="Documented air supply pressure / applicable limit";
  const actual=currentMackIndividualAssessment(e,[label],["psi","kpa","mpa","bar"]);
  if(!actual)return null;
  // A within result based on only one bound cannot prove pressure meets every criterion.
  if(choice==="Air supply acceptable but purge response abnormal"&&actual.relation!=="within")return "Recorded air pressure is outside the entered applicable limit. Reconcile the observation and establish the air-supply condition before judging valve response.";
 }
 return null;
}

export function assessIndividualReading(raw,unit,lower,upper,source,condition,confirmed){
 if(!["v","mv","psi","kpa","mpa","bar","ohm","a","ma"].includes(unit))return null;
 const match=String(raw??"").trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*([a-zA-ZΩ]+)$/);
 if(!match||match[2].toLowerCase().replace(/^ω$/,"ohm").replace(/^ohms$/,"ohm")!==unit)return null;
 const result=evaluateRecordedLimit({reading:match[1],lower,upper,source,condition,confirmed});
 return result?{value:result.reading,unit,lower:result.lower,upper:result.upper,relation:result.relation,source,condition,origin:"technician-entered"}:null;
}
// Revalidate saved assessments once, using their original scoped raw reading,
// supported label/unit, source and condition. Never promote cached results.
export function currentMackIndividualAssessment(evidence,labels=[],units=[]){
 const saved=evidence?.individualAssessment;
 if(!saved||saved.origin!=="technician-entered"||saved.source!==evidence.specification||saved.condition!==evidence.condition||!labels.includes(saved.label)||!units.includes(saved.unit))return null;
 const actual=assessIndividualReading(evidence.values?.[saved.label],saved.unit,saved.lower,saved.upper,evidence.specification,evidence.condition,true);
 return actual&&actual.value===saved.value&&actual.relation===saved.relation?{label:saved.label,...actual}:null;
}
// Only exact observations claiming acceptable low-side pressure are gated.
// A pressure inside one entered limit cannot establish every OEM criterion.
const lowSidePassChoices=Object.freeze({
 hard_start_fuel:["low-side supply meets applicable criteria"],
 fuel:["fuel supply meets specification"],
 fuel_retest:["fuel supply meets oem specification under cranking conditions"],
 p016f_low_side:["low-side pressure meets oem specification under the fault conditions"],
 p016f_low_side_retest:["low-side pressure meets oem specification under the original fault conditions"],
 functional_fuel_compare:["low-side supply passes but rail pressure or feedback abnormal","mechanical supply pressure normal but indicated value abnormal"],
 functional_regulator_compare:["low-side supply meets criteria; regulator learning or rail feedback abnormal"]
});
export function lowSideMeasurementConflict(vehicle,stepId,choice,measurements={}){
 if(!ahiMake(vehicle?.make)||(!/^mack$/i.test(String(vehicle?.make||"").trim())&&!/^(?:p016f_|functional_fuel_|functional_regulator_)/.test(stepId))||!lowSidePassChoices[stepId]?.includes(String(choice||"").trim().toLowerCase()))return null;
 const actual=currentMackIndividualAssessment(measurements?.mackTestEvidence,["Actual low-side fuel pressure","Low-side fuel pressure"],["psi","kpa","mpa","bar"]);
 if(!actual||actual.relation==="within")return null;
 return "Recorded low-side fuel pressure is "+actual.relation+" the confirmed entered limit. Reconcile the observation or repeat the pressure test at the documented point and original conditions before advancing. This does not identify a failed component.";
}
export function dccVoltageTraceOptions(fault,vehicle,step,circuitId=ecuCircuitIllustrationId(step?.visualType)){
 if(String(fault?.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"")!=="P056200"||String(vehicle?.make||"").trim().toLowerCase()!=="mack"||circuitId!==ecuCircuitIllustrationId(step?.visualType))return [];
 const labels=mackMeasurementFields(fault,vehicle,step);
 return getDccVoltageTraceOptions(circuitId,step?.id).filter(o=>labels.includes(o.id));
}
export function dccVoltageMeasuredEvidence(fault,vehicle,step,circuitId,evidence){
 const options=dccVoltageTraceOptions(fault,vehicle,step,circuitId);
 if(!options.length)return null;
 const actual=currentMackIndividualAssessment(evidence,options.map(o=>o.id),["v","mv"]);
 const selected=actual&&options.find(o=>o.id===actual.label);
 return selected&&actual.relation!=="within"?{label:actual.label,reading:actual.value,unit:actual.unit==="mv"?"mV":"V",relation:actual.relation,focus:actual.label,targets:selected.targets}:{focus:"none",targets:[]};
}
function individualLimitMarkup(labels,existing={},confirmed=false){
 return '<details class="ik-limit-details" '+(confirmed?"open":"")+'><summary>Evaluate a reading against my specification (optional)</summary><label>Reading<select id="ikLimitReading"><option value="">Select reading</option>'+labels.map(l=>'<option value="'+esc(l)+'" '+(existing.label===l?"selected":"")+'>'+esc(l)+'</option>').join("")+'</select></label><label>Unit<select id="ikLimitUnit"><option value="">Select unit</option>'+["v","mv","psi","kpa","mpa","bar","ohm","a","ma"].map(u=>'<option '+(existing.unit===u?"selected":"")+'>'+u+'</option>').join("")+'</select></label><label>Minimum<input id="ikLimitLower" type="number" step="any" value="'+esc(existing.lower??"")+'"></label><label>Maximum<input id="ikLimitUpper" type="number" step="any" value="'+esc(existing.upper??"")+'"></label><label><input type="checkbox" id="ikLimitConfirmed" '+(confirmed?"checked":"")+'> Confirm applicable specification, test point and conditions</label><output id="ikLimitResult" aria-live="polite"></output><p class="small">Enter explicit units in the reading and record the source above. No built-in limit or automatic test completion.</p></details>';
}
function individualLimit(panel){
 const get=id=>panel.querySelector("#"+id),label=get("ikLimitReading")?.value;
 const raw=[...panel.querySelectorAll("[data-mack-reading]")].find(el=>el.dataset.mackReading===label)?.value;
 const result=assessIndividualReading(raw,get("ikLimitUnit")?.value,get("ikLimitLower")?.value,get("ikLimitUpper")?.value,get("mackTestSpec")?.value.trim(),get("mackTestCondition")?.value.trim(),get("ikLimitConfirmed")?.checked);
 return result?{label,...result}:null;
}
export function bindMackMeasurements(root,fault,vehicle,step){
 bindValvePinReadings(root);
 const limitPanel=root.querySelector(".ik-mack-readings");
 if(limitPanel?.querySelector("#ikLimitResult")){
 const figure=root.querySelector(".ik-current-test .ik-circuit-illustration");
 const options=figure?dccVoltageTraceOptions(fault,vehicle,step,figure.dataset.circuitId):[];
 const reading=label=>[...limitPanel.querySelectorAll("[data-mack-reading]")].find(el=>el.dataset.mackReading===label)?.value.trim()||"";
 const refreshTrace=mountCircuitTraceControls(figure,limitPanel,options,{readingText:o=>reading(o.id).slice(0,80),fieldIdentity:el=>el.dataset.mackReading??null});
 const refresh=()=>{
  const result=individualLimit(limitPanel);
  limitPanel.querySelector("#ikLimitResult").textContent=result?result.relation+" entered reference range. Verify before drawing a conclusion.":"Select reading, matching unit, limits, source and condition; confirm applicability.";
  if(options.length){
   const values=Object.fromEntries(options.map(o=>[o.id,reading(o.id)]));
   const evidence={values,condition:limitPanel.querySelector("#mackTestCondition")?.value.trim(),specification:limitPanel.querySelector("#mackTestSpec")?.value.trim(),individualAssessment:result};
   paintCircuitMeasurement(figure,dccVoltageMeasuredEvidence(fault,vehicle,step,figure.dataset.circuitId,evidence));
   refreshTrace();
  }
 };
 const invalidate=event=>{if(event.target.id!=="ikLimitConfirmed")limitPanel.querySelector("#ikLimitConfirmed").checked=false;refresh();};
 limitPanel.addEventListener("input",invalidate);limitPanel.addEventListener("change",invalidate);refresh();
 }

 const resistancePanel=root.querySelector(".ik-mack-readings"),label=resistanceLabel(fault,vehicle,step);
 if(label&&resistancePanel?.querySelector("#ikResistanceConfirmed")){
 const refreshResistance=()=>{const result=resistanceAssessment(resistancePanel,label);resistancePanel.querySelector("#ikResistanceResult").textContent=result?(result.relation==="within"?"Within confirmed reference range. Continue circuit testing.":"Outside confirmed reference range. Repeat measurement before condemning the component."):"Confirm applicability, record test conditions and enter resistance in ohms.";};
 resistancePanel.addEventListener("input",event=>{if(event.target.id!=="ikResistanceConfirmed"&&(event.target.hasAttribute?.("data-mack-reading")||["mackTestCondition","mackTestSpec"].includes(event.target.id)))resistancePanel.querySelector("#ikResistanceConfirmed").checked=false;refreshResistance();});resistancePanel.addEventListener("change",refreshResistance);refreshResistance();
 }

 const config=mackComparisonConfig(fault,vehicle,step),panel=root.querySelector(".ik-mack-readings");
 if(!config||!panel)return;
 const refresh=()=>{
  const values=Object.fromEntries([...panel.querySelectorAll("[data-mack-reading]")].map(el=>[el.dataset.mackReading,el.value]));
  const result=compareMackReadings(config,values,panel.querySelector("#mackComparable").checked);
  panel.querySelector("#mackComparisonResult").textContent=result?"Difference: "+result.difference+" "+(result.unit==="%"?"percentage points":comparisonUnit(result.unit)):"Enter numeric readings with matching units and confirm comparable conditions.";
  const assessment=readDifferenceLimit(panel,result).assessment;
  panel.querySelector("#mackDiffAssessment").textContent=assessment?(assessment.relation==="above"?"Above":"Within")+" your entered tolerance.":"Enter a matching-unit tolerance, source and test condition; confirm applicability.";
 };
 panel.addEventListener("input",event=>{if(event.target.hasAttribute?.("data-mack-reading")||["mackDiffMax","mackDiffUnit","mackDiffSource","mackTestCondition","mackTestSpec","mackComparable"].includes(event.target.id))panel.querySelector("#mackDiffConfirmed").checked=false;refresh();});panel.addEventListener("change",refresh);refresh();
}

export function renderMackMeasurements(fault,vehicle,step,measurements={},options={}){
 const compact=options.compact===true&&Boolean(step?.openCircuitFocus);
 let labels=mackMeasurementFields(fault,vehicle,step);
 if(compact&&step.openCircuitFocus==="P20B113"&&step.id==="circuit_test")labels=["Feed conductor end-to-end resistance","Control conductor end-to-end resistance","Documented test points / OEM limit","Isolated valve resistance (if applicable) / actuator temperature","Actual supply / return / command reading","Isolated harness or approved component result"].filter(label=>labels.includes(label));
 if(!labels.length)return "";
 const existing=measurements.mackTestEvidence||{},values=existing.values||{};
 if(step.defLeakStepwise)return '<section class="ik-mack-readings" aria-label="Test readings"><h3>Record actual findings</h3>'+labels.map((label,i)=>'<div class="field"><label for="mackReading'+i+'">'+esc(label)+'</label><input id="mackReading'+i+'" data-mack-reading="'+esc(label)+'" value="'+esc(values[label]||"")+'" placeholder="Actual observation / reading"></div>').join("")+'</section>';
 if(valvePinConfig(step))return renderValvePinReadings(step,values);
 if(valveContactConfig(step))return '<section class="ik-mack-readings" aria-label="Test readings"><h3>Record observed terminal defect</h3><div class="field"><label>Actual finding<input data-mack-reading="'+esc(valveContactField)+'" value="'+esc(values[valveContactField]||"")+'" placeholder="Confirmed physical or measured contact defect"></label></div></section>';
 if(compact){
  const inputMarkup=(label,i)=>'<div class="field"><label for="mackReading'+i+'">'+esc(label)+'</label><input id="mackReading'+i+'" data-mack-reading="'+esc(label)+'" value="'+esc(values[label]||"")+'" placeholder="Not recorded"></div>';
  const mainCount=step.openCircuitFocus==="P20B113"&&step.id==="circuit_test"?3:labels.length;
  const additional=labels.slice(mainCount),showExtra=Boolean(existing.condition||existing.specification||additional.some(label=>values[label]));
  return '<section class="ik-mack-readings" aria-label="Test readings"><h3>Record your findings</h3><p class="small">Enter actual results and units. Leave untested items blank.</p>'+labels.slice(0,mainCount).map(inputMarkup).join("")+'<details '+(showExtra?"open":"")+'><summary>Test setup'+(additional.length?" &amp; other circuit checks":"")+' (optional)</summary>'+additional.map((label,i)=>inputMarkup(label,mainCount+i)).join("")+'<div class="field"><label for="mackTestCondition">Test condition / documented test point</label><input id="mackTestCondition" value="'+esc(existing.condition||"")+'" placeholder="Key state, operating condition, location"></div><div class="field"><label for="mackTestSpec">Applicable specification / reference</label><input id="mackTestSpec" value="'+esc(existing.specification||"")+'" placeholder="Current OEM limits or source"></div></details>'+(options.keepLimit&&step.id!=="circuit_isolate"?individualLimitMarkup(labels,existing.individualAssessment||{},!!currentMackIndividualAssessment(existing,labels,["v","mv","psi","kpa","mpa","bar","ohm","a","ma"])):"")+'</section>';
 }
 const traceOptions=dccVoltageTraceOptions(fault,vehicle,step);
 const restoreLimit=!!currentMackIndividualAssessment(existing,traceOptions.map(o=>o.id),["v","mv"]);
 const egtStatus=step?.egtFocus==="P208064"&&step.id!=="functional_egt_second";
 const ahiSymptom=Boolean(!fault&&ahiMake(vehicle?.make)&&(step?.regen43Evidence||(step?.ahiSymptomEvidence&&step.id.startsWith("after_ahi_"))));
 return '<section class="ik-mack-readings" aria-label="Test readings"><h3>'+(ahiSymptom?"Record test evidence":egtStatus?"Record actual status &amp; outcome":"Record actual test readings")+'</h3><p class="small">'+(ahiSymptom?"Record actual results and current OEM reference. Do not infer an unmeasured result.":egtStatus?"Record actual findings and outcome; enter temperatures in the comparison panel when required.":"Enter observed values with units. Leave unmeasured fields blank.")+'</p>'+labels.map((label,i)=>'<div class="field"><label for="mackReading'+i+'">'+esc(label)+'</label><input id="mackReading'+i+'" data-mack-reading="'+esc(label)+'" value="'+esc(values[label]||"")+'" placeholder="Not recorded"></div>').join("")+(egtStatus?"":'<div class="field"><label for="mackTestCondition">Test condition / documented test point</label><input id="mackTestCondition" value="'+esc(existing.condition||"")+'" placeholder="Key state, operating condition, location"></div><div class="field"><label for="mackTestSpec">Applicable specification / reference</label><input id="mackTestSpec" value="'+esc(existing.specification||"")+'" placeholder="Current OEM limits or source"></div>')+(egtStatus||ahiSymptom?"":individualLimitMarkup(labels,existing.individualAssessment||{},restoreLimit))+resistanceMarkup(fault,vehicle,step)+mackComparisonMarkup(mackComparisonConfig(fault,vehicle,step),existing.comparison||{})+'<p class="small">Use the applicable procedure to evaluate the result. Recorded readings do not prove a component failure.</p></section>';
}
export function readMackMeasurements(root,manual,fault,vehicle,step){
 if(step?.openCircuitFocus==="P20B113"){
  const trace=readValveCircuitTrace(root);
  if(trace)manual={...(manual&&typeof manual==="object"&&!Array.isArray(manual)?manual:{actual:String(manual??"")}),valveCircuitTrace:trace};
 }
 const panel=root.querySelector(".ik-mack-readings");if(!panel)return manual;
 const values=Object.fromEntries([...panel.querySelectorAll("[data-mack-reading]:not(:disabled)")].map(el=>[el.dataset.mackReading,el.type==="checkbox"?(el.checked?"Confirmed":""):el.value.trim()]).filter(([,value])=>value!==""));
 const condition=panel.querySelector("#mackTestCondition")?.value.trim()||"",specification=panel.querySelector("#mackTestSpec")?.value.trim()||"";
 if(!Object.keys(values).length&&!condition&&!specification)return manual;
 const original=manual&&typeof manual==="object"&&!Array.isArray(manual)?manual:{actual:String(manual??"")};
 const manualActual=String(original.actual??"");
 const actual=[manualActual,...Object.entries(values).map(([label,value])=>label+": "+value),condition&&"Condition / point: "+condition,specification&&"Specification / reference: "+specification].filter(Boolean).join("\n");
 const config=mackComparisonConfig(fault,vehicle,step),sameCondition=!!panel.querySelector("#mackComparable")?.checked;
 const result=compareMackReadings(config,values,sameCondition);
 const comparison=config?{sameCondition,...(result||{}),...readDifferenceLimit(panel,result)}:undefined;
 return {...original,manualActual,actual,mackTestEvidence:{values,condition,specification,...(individualLimit(panel)?{individualAssessment:individualLimit(panel)}:{}),...(comparison?{comparison}:{}),...(resistanceAssessment(panel,resistanceLabel(fault,vehicle,step))?{resistanceAssessment:resistanceAssessment(panel,resistanceLabel(fault,vehicle,step)),resistanceReference:"Technician-supplied 6.5–11.5 ohms; applicability confirmed by technician"}:{})}};
}


// Volvo pressure workflows cannot close from the observation selector alone.
export function volvoPressureRetestComplete(code,measurements={}){
 const e=measurements.mackTestEvidence,v=e?.values||{},has=x=>typeof x==="string"&&Boolean(x.trim());
 const pressure=x=>{const m=/^(\d+(?:\.\d+)?)\s*(psi|kpa|mpa|bar)$/i.exec(String(x||"").trim());return m&&{value:Number(m[1]),unit:m[2].toLowerCase()};};
 if(!has(e?.condition)||!has(e?.specification)||!has(v["Engine operating state / test conditions"])||!has(v["OEM procedure / specification reference"]))return false;
 if(code!=="P016F00"){
  const low=currentMackIndividualAssessment(e,["Actual low-side fuel pressure","Low-side fuel pressure"],pressureUnits);
  if(!low||low.relation!=="within"||!has(v["Documented low-side test point"])||!has(v["Applicable low-side pressure limit"])||String(v["Original pressure test verdict"]).trim().toLowerCase()!=="pass")return false;
 }
 if(code!=="P008A00"){
  const a=pressure(v["Requested rail pressure"]),b=pressure(v["Actual rail pressure"]),t=pressure(v["Applicable rail tracking tolerance"]);
  if(!a||!b||!t||a.unit!==b.unit||a.unit!==t.unit||e.comparison?.sameCondition!==true||Math.abs(a.value-b.value)>t.value)return false;
 }
 return code!=="P228F00"||has(v["Regulator learning / command"]);
}
