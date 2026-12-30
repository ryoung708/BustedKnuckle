// IronKnuckle original circuit illustration engine.
// Data-driven vector artwork for conceptual electrical tests only.
// This is not the circuit solver, a vehicle wiring database, or a pinout source.
// All models below are independently authored functional examples. Nothing in
// this module accepts VIN, OEM drawings, guessed specifications or scan data.
import {escapeHtml as esc} from "./html-escape.js";

const W=360;
const colors={background:"#111c26",panel:"#203140",muted:"#8399aa",text:"#e5edf4",focus:"#ffb655",return:"#b8c9d6",signal:"#64c9ef",canHigh:"#e7b949",canLow:"#65cf9c"};
const shapes={
 battery:{ports:{positive:[25,0],negative:[0,22]},draw:()=>'<rect x="-25" y="-22" width="50" height="44" rx="5"/><path d="M25 0H16V-15H0V-6M-13 -6H13M-8 5H8M0 5V22M-18 -15H-10M-14 -19V-11M-18 14H-10" stroke="currentColor" stroke-width="2" fill="none"/>'},
 bank:{ports:{positive:[-27,-24],negative:[27,-24]},draw:()=>'<rect x="-43" y="-24" width="86" height="48" rx="6"/><path d="M-27 -24V-14M-34 -8H-20M-27 -15V-1M27 -24V-14M20 -8H34M-28 11H28M-17 17H17" fill="none" stroke="currentColor" stroke-width="2"/>'},
 fuse:{ports:{left:[-22,0],right:[22,0]},draw:()=>'<rect x="-22" y="-11" width="44" height="22" rx="4"/><path d="M-22 0H-13Q-7 -5 0 0T13 0H22" fill="none" stroke="currentColor" stroke-width="2"/>'},
 junction:{ports:{left:[-16,0],right:[16,0]},draw:()=>'<rect x="-16" y="-14" width="32" height="28" rx="4"/><path d="M-16 0H-4M4 0H16M-4 -5V5M4 -5V5M-4 0H4" stroke="currentColor" stroke-width="2" fill="none"/>'},
 load:{ports:{left:[-22,0],bottom:[0,22]},draw:()=>'<rect x="-22" y="-22" width="44" height="44" rx="6"/><path d="M-22 0H-12L-8 -7L-2 7L4 -7L10 7L14 0H15V13H0V22" fill="none" stroke="currentColor" stroke-width="2"/>'},
 lamp:{ports:{left:[-22,0],bottom:[0,22]},draw:()=>'<circle r="22"/><path d="M-15 -15L15 15M15 -15L-15 15" stroke="currentColor" stroke-width="2"/>'},
 // These abstract blocks do not claim a particular electrical driver or pin count.
 terminalModule:{ports:{positive:[-27,-24],negative:[27,-24]},draw:()=>'<rect x="-43" y="-24" width="86" height="48" rx="6"/><path d="M-27 -24V-12H-17M27 -24V-12H17M-17 -5H17M-17 3H17M-17 11H4" fill="none" stroke="currentColor" stroke-width="2"/>'},
 module:{ports:{left:[-28,0],right:[28,0],bottom:[0,22],top:[0,-22]},draw:()=>'<rect x="-28" y="-22" width="56" height="44" rx="6"/><path d="M-16 -8H16M-16 0H16M-16 8H4" stroke="currentColor" stroke-width="2" fill="none"/>'},
 switchBoundary:{ports:{left:[-27,0],right:[27,0],bottom:[0,22]},draw:()=>'<rect x="-27" y="-22" width="54" height="44" rx="6"/><path d="M-27 0H-12M12 0H27M-12 0H12M0 22V11M-7 -10H7M-7 10H7" fill="none" stroke="currentColor" stroke-width="2"/>'},
 command:{ports:{top:[0,-16]},draw:()=>'<rect x="-45" y="-16" width="90" height="32" rx="5"/><path d="M-31 -1H-22L-18 -6L-12 6L-6 -1H31" stroke="currentColor" fill="none" stroke-width="2"/>'},
 // Visual positions are example functional paths, not terminal assignments.
 interface:{ports:{left1:[-39,-36],left2:[-39,0],left3:[-39,36],right1:[39,-36],right2:[39,0],right3:[39,36]},draw:()=>'<rect x="-39" y="-50" width="78" height="100" rx="7"/><rect x="-23" y="-21" width="46" height="42" rx="4" fill="#111c26"/><path d="M-16 -11H16M-16 -3H16M-16 5H16M-16 13H5" fill="none" stroke="currentColor" stroke-width="1.6"/>'},
 valveBoundary:{ports:{left1:[-39,-36],left3:[-39,36]},draw:()=>'<rect x="-39" y="-50" width="78" height="100" rx="7"/><path d="M-39 -36H-23M-39 36H-23" fill="none" stroke="currentColor" stroke-width="2"/><rect x="-20" y="-29" width="40" height="22" rx="4" fill="#111c26"/><path d="M-12 -20H12M-12 -15H6M0 -7V9M-19 17H19M-14 8L0 17L-14 26ZM14 8L0 17L14 26Z" fill="none" stroke="currentColor" stroke-width="1.8"/>'},
 meter:{ports:{v:[-19,22],com:[19,22]},draw:n=>'<rect x="-43" y="-22" width="86" height="44" rx="6"/><rect x="-33" y="-14" width="66" height="22" rx="3" fill="#cee1da" stroke="none"/><text x="0" y="2" text-anchor="middle" font-size="13" font-weight="700" fill="#253e3b" stroke="none">'+esc(n.display)+'</text><circle cx="-19" cy="15" r="3" fill="#ed805c"/><circle cx="19" cy="15" r="3" fill="#b8c9d6"/>'},
 // A second orientation keeps the return-test probes below the return conductor.
 meterUp:{ports:{v:[19,-22],com:[-19,-22]},draw:n=>'<rect x="-43" y="-22" width="86" height="44" rx="6"/><rect x="-33" y="-8" width="66" height="22" rx="3" fill="#cee1da" stroke="none"/><text x="0" y="8" text-anchor="middle" font-size="13" font-weight="700" fill="#253e3b" stroke="none">'+esc(n.display)+'</text><circle cx="19" cy="-15" r="3" fill="#ed805c"/><circle cx="-19" cy="-15" r="3" fill="#b8c9d6"/>'},
 starter:{ports:{left:[-22,0],bottom:[0,22]},draw:()=>'<circle r="22"/><text x="0" y="5" fill="currentColor" stroke="none" text-anchor="middle" font-size="15" font-weight="700">M</text>'},
 closedSwitch:{ports:{left:[-22,0],right:[22,0]},draw:()=>'<rect x="-22" y="-12" width="44" height="24" rx="4"/><path d="M-22 0H-9M9 0H22M-9 0H9" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="-9" r="2.5"/><circle cx="9" r="2.5"/>'},
 passiveCoil:{ports:{left:[-30,0],right:[30,0]},draw:()=>'<rect x="-30" y="-20" width="60" height="40" rx="6"/><path d="M-30 0H-18Q-15 -14 -9 0T3 0T15 0H30" stroke="currentColor" stroke-width="2" fill="none"/>'},
 temperatureProbe:{ports:{left:[-27,0],right:[27,0]},draw:()=>'<rect x="-27" y="-22" width="54" height="44" rx="6"/><path d="M-17 -9H-8V8H8V-9H17M0 8V17" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="0" cy="-9" r="4" fill="currentColor" stroke="none"/>'},
 pressureGauge:{ports:{left:[-25,0],right:[25,0]},draw:()=>'<circle r="25"/><path d="M-15 8A17 17 0 1 1 15 8M0 2L10 -10M-13 -7L-10 -5M0 -16V-12M13 -7L10 -5" stroke="currentColor" stroke-width="2" fill="none"/><circle cy="2" r="3" fill="currentColor" stroke="none"/>'},
 endpoint:{ports:{point:[0,0]},draw:()=>'<circle r="3.5" fill="#111c26" stroke="currentColor" stroke-width="2"/>'},
 tap:{ports:{point:[0,0]},draw:()=>'<circle r="3.5" fill="currentColor" stroke="none"/>'}
};
const node=(id,type,x,y,label="",labelSide="top",display="")=>({id,type,x,y,label,labelSide,display});
const link=(id,from,to,role,focus=false,via=[])=>({id,from,to,role,focus,via});
const point=(id,on,x,y,label,side="bottom")=>({id,on,x,y,label,side});
const note=(x,y,text,tone="normal")=>({x,y,text,tone});
function scene(id,title,focus,aria,caption,nodes,links,points,notes,height=206,measurementFocus=""){
 return {id,title,focus,aria,caption,nodes,links,points,notes,height,measurementFocus,provenance:"original-conceptual"};
}

function feed(mode){
 const protection=mode==="protection",controller=mode==="controller";
 const focus=protection?"protection-boundary":controller?"controller-feed":"distribution-boundary";
 const nodes=[
  node("source","battery",42,87,"Battery / source"),
  node("protection","fuse",126,87,"Protection"),
  node("junction","junction",219,87,"Junction"),
  node("load",controller?"module":"load",318,87,controller?"Affected ECU":"Affected load")
 ];
 const links=[
  link("source-feed","source.positive","protection.left","power",protection),
  link("protected-feed","protection.right","junction.left","power",true),
  link("downstream-feed","junction.right","load.left","power",!protection),
  link("return","load.bottom","source.negative","return",false,[[318,145],[42,145]])
 ];
 const points=protection?[point("a","source-feed",85,87,"A"),point("b","protected-feed",175,87,"B")]:[point("a","protected-feed",175,87,"A"),point("b","downstream-feed",267,87,"B")];
 const caption=(controller?"Positive-feed localization example; check documented return and wake-up separately. Offline modules alone do not prove a shared feed. ":protection?"Compare input and output; if input is missing, trace its upstream source. ":"Trace actual protection, cable, junction and firewall pass-through if fitted to the affected distribution. ")+
  "Use the exact vehicle diagram. A and B are example points, not pins. Take sequential voltage readings to the same documented reference under the approved load/key state; voltage drop across a segment is a separate test. Never bypass protection; isolate power before disturbing high-current connections.";
 return scene(mode,protection?"PROTECTION INPUT / OUTPUT":"PRIMARY FEED BOUNDARY",focus,"Conceptual feed boundary; compare input and output voltage to the same documented reference",caption,nodes,links,points,[
  note(180,137,"Documented return • shown conceptually"),
  note(180,169,"V DC   A then B → same documented reference","focus"),
  note(180,186,"Same approved load / key state")
 ],208);
}
function switched(){
 const nodes=[node("feed","module",38,87,"Protected feed"),node("switch","switchBoundary",137,87,"Relay / module"),node("connector","junction",244,87,"Connection"),node("load","load",322,87,"Load"),node("enable","command",137,153,"Command / enable","bottom")];
 const links=[link("input","feed.right","switch.left","power",true),link("output","switch.right","connector.left","power",true),link("downstream","connector.right","load.left","power",true),link("enable","enable.top","switch.bottom","command",false)];
 return scene("switched","SWITCHED POWER","switched-feed","Conceptual switched feed and separate control state; compare input output and downstream voltage","Conceptual only; actual switching, protection, wake-up and return architecture varies. A input · B output · C downstream. Record command separately during the event. Take sequential readings to the same documented reference under equivalent conditions. If command is missing, investigate its documented input strategy; if input and command remain but output drops, investigate the switching boundary. Never bridge terminals or bypass protection.",nodes,links,[point("a","input",87,87,"A"),point("b","output",196,87,"B"),point("c","downstream",282,87,"C")],[note(260,137,"Return / wake-up"),note(260,153,"confirm separately"),note(180,207,"V DC · one point at a time","focus")],226);
}
function loaded(lighting){
 const nodes=[node("source","battery",42,87,"Source"),node("protection","fuse",126,87,"Protection"),node("switch","switchBoundary",220,87,"Command"),node("load",lighting?"lamp":"load",318,87,lighting?"Lamp":"Load")];
 const links=[link("source-feed","source.positive","protection.left","power"),link("protected-feed","protection.right","switch.left","power"),link("load-feed","switch.right","load.left","power",true),link("return","load.bottom","source.negative","return",true,[[318,145],[42,145]])];
 return scene(lighting?"lighting-load":"loaded-circuit","LOADED CIRCUIT","load-supply-return","Conceptual loaded circuit supply and return voltage checks","Conceptual conventional loaded circuit. Confirm actual architecture and approved meter points; switching and protection may be integrated elsewhere. Compare the load supply and documented return under the approved commanded-on condition. A voltage reading alone does not prove current delivery or a sound return.",nodes,links,[point("a","load-feed",275,87,"A"),point("r","return",318,130,"R","left")],[note(180,137,"Documented return"),note(180,169,"V DC · approved load points A / R","focus"),note(180,186,"Commanded on · evaluate loaded return separately")],208);
}
function analog(signal){
 const selected=signal?"signal":"supply",wire=signal?"Signal":"Supply";
 const nodes=[node("controller","interface",54,100,"Controller"),node("sensor","interface",306,100,"Analog sensor")];
 const links=[link("supply","controller.right1","sensor.left1","power",!signal),link("signal","controller.right2","sensor.left2","signal",signal),link("return","controller.right3","sensor.left3","return",true)];
 return scene(signal?"analog-signal":"analog-supply",wire.toUpperCase()+" / SENSOR RETURN","analog-"+selected,"Conceptual powered analog sensor "+selected+" voltage measured to documented sensor return","Illustrative powered analog sensor only. Confirm architecture, terminals and OEM test conditions. Measure "+selected+" to the documented return (sensor return) where specified; never jumper or apply battery voltage to a reference circuit. Example points "+(signal?"A (sensor end), C (controller end) and R; compare signal ends separately at the same input.":"A and R do not identify pins.")+" They are not terminal assignments.",nodes,links,[point("a",selected,231,signal?100:64,"A"),point("r","return",231,136,"R"),...(signal?[point("c","signal",120,100,"C")]:[])],[note(170,56,"Supply"),note(170,92,"Signal"),note(170,128,"Return"),note(180,169,signal?"V DC · A or C to documented R":"V DC · A to R, where specified","focus"),note(180,186,"Supply / signal & return roles are illustrative")],208,selected);
}
const externalPresets={
 "def-pump-external":{title:"DEF PUMP EXTERNAL CIRCUIT",label:"DEF pump",aria:"DEF pump external supply, return and command or data interface",caption:"Compare approved supply/return and command availability only where fitted. Record requested and actual pump speed where supported alongside actual pressure under the same test condition. Electrical response does not prove hydraulic delivery or pump failure.",primary:"Command + speed + pressure"},
 "nox-inlet-external":{title:"INLET NOx SENSOR EXTERNAL CIRCUIT",label:"Inlet NOx1",aria:"Inlet NOx sensing unit and external supply, return and documented data interface",caption:"Confirm the installed upstream/inlet NOx sensing unit and applicable sensor identity. Verify external supply, return and communication under the authorized conditions. Do not interchange inlet and outlet sensors or cut the integral harness.",primary:"Confirm inlet identity / communication"},
 "nox-outlet-external":{title:"OUTLET NOx SENSOR EXTERNAL CIRCUIT",label:"Outlet NOx2",aria:"Outlet NOx2 sensing unit and external supply, return and documented data interface",caption:"Confirm the installed downstream SCR sensor identity. Verify external supply, return and communication under the authorized conditions. Do not interchange inlet and outlet sensors or cut the integral harness.",primary:"Confirm outlet identity / communication"},
 "def-tank-sensor-external":{title:"DEF TANK SENSOR EXTERNAL CIRCUIT",label:"DEF tank sensor",aria:"DEF tank smart sensor and documented external connections",caption:"Identify the actual integrated tank sensor, its external connections and applicable procedure. Inspect and secure both connector halves in the prescribed key-off state; perform powered tests only if authorized. Do not cut the integral sensor harness.",primary:"Inspect documented connector halves",inspection:true}
};
function integrated(actuator,variant=""){
 const preset=externalPresets[variant],component=actuator?"Integrated actuator":"Smart sensor";
 const nodes=[node("vehicle","interface",54,100,"Vehicle circuits"),node("component","interface",306,100,preset?.label||(actuator?"Actuator":"Sensor module"))];
 const links=[link("supply","vehicle.right1","component.left1","power",true),link("return","vehicle.right2","component.left2","return",true),link("interface","vehicle.right3","component.left3","command",!!preset)];
 const caption=preset?preset.caption+" Use documented points and test conditions; the interface is a functional path, not a protocol or wire count. No external power or internal probing/resistance.":"Identify the actual architecture and OEM test method. Check external supply and return at approved points; interface shown only as a functional path, not a protocol or wire count. Do not apply external power or probe internal elements. No internal resistance tests.";
 return scene(preset?variant:actuator?"integrated-actuator":"smart-sensor",preset?.title||"EXTERNAL SUPPLY / RETURN",preset?variant:"integrated-component",preset?.aria||"External power, return and interface checks for "+component,caption,nodes,links,preset?.inspection?[]:[point("a","supply",231,64,"A"),point("r","return",231,100,"R")],[note(170,56,"External supply"),note(170,92,"Documented return"),note(170,128,"Actual interface"),note(180,169,preset?.primary||"V DC · approved external points","focus"),note(180,186,"Dashed path ≠ wire count or protocol")],208);
}
function starterCommand(){
 const nodes=[node("command","module",56,87,"Start control"),node("starter","module",304,87,"Starter input"),node("reference","endpoint",304,145,"Verified reference","left")];
 const links=[link("command","command.right","starter.left","command",true)];
 return scene("starter-command","STARTER CONTROL BOUNDARY","starter-control","Conceptual starter command path with meter at documented control and reference points","Concept only, not a pinout. Confirm control architecture and OEM test method first; use this voltage connection only for an applicable voltage-based control test. Secure vehicle and leads before attempted start. Never bridge starter terminals.",nodes,links,[point("a","command",246,87,"A")],[note(180,77,"Documented command path"),note(321,145,"R","focus"),note(180,169,"V DC · A to verified reference R","focus"),note(180,186,"Confirm enable / interlock; high-current path separate")],208);
}
function battery(){
 const nodes=[node("bank","bank",180,141,"Battery bank · lead posts","bottom"),node("meter","meter",180,64,"","top","V DC")];
 const links=[link("positive-probe","meter.v","bank.positive","probe-positive",true,[[161,100],[153,100]]),link("negative-probe","meter.com","bank.negative","probe-return",true,[[199,100],[207,100]])];
 return scene("battery-voltage","BATTERY BANK VOLTAGE","battery-voltage","DC voltmeter connected in parallel across battery bank positive and negative posts","Conceptual connection — confirm bank configuration. Red: V input to positive; black: COM to negative. Use approved meter connections and secure leads before attempting crank. Record applicable load / key state and compare against the approved specification.",nodes,links,[],[note(108,111,"V / positive"),note(251,111,"COM / negative")],202);
}
function ecuTerminalVoltage(){
 const nodes=[node("bank","bank",90,145),node("ecu","terminalModule",270,145),node("battery-meter","meter",90,61,"","top","V DC"),node("ecu-meter","meter",270,61,"","top","V DC")];
 const links=[
  link("battery-positive","battery-meter.v","bank.positive","probe-positive",true,[[71,99],[63,99]]),
  link("battery-com","battery-meter.com","bank.negative","probe-return",true,[[109,99],[117,99]]),
  link("ecu-positive","ecu-meter.v","ecu.positive","probe-positive",true,[[251,99],[243,99]]),
  link("ecu-com","ecu-meter.com","ecu.negative","probe-return",true,[[289,99],[297,99]])
 ];
 return scene("ecu-terminal-voltage","BATTERY / EFFECTIVE ECU VOLTAGE","ecu-terminal-voltage","Battery-post and effective ECU terminal voltage measured separately across their documented supply and return points","Two conceptual meter connections, not a complete vehicle circuit. Measure directly at the battery posts and across the reporting ECU's actual documented supply and return under comparable approved load; capture simultaneously when the procedure or event requires it. Compare ECU-reported scan voltage separately. Use approved access and secure leads. Do not infer a shared feed, failed ECU or pin assignment.",nodes,links,[],[note(90,189,"Battery posts"),note(270,189,"ECU supply / return"),note(180,211,"Compare equivalent loaded conditions","focus"),note(180,229,"ECU-reported value is separate scan data")],248);
}
function canResistance(){
 const nodes=[node("high-l","endpoint",47,110),node("high-tap","tap",118,110),node("high-r","endpoint",313,110),node("low-l","endpoint",47,155),node("low-tap","tap",251,155),node("low-r","endpoint",313,155),node("meter","meter",180,61,"","top","Ω")];
 const links=[link("can-h-left","high-l.point","high-tap.point","can-high"),link("can-h-right","high-tap.point","high-r.point","can-high"),link("can-l-left","low-l.point","low-tap.point","can-low"),link("can-l-right","low-tap.point","low-r.point","can-low"),link("ohm-positive","meter.v","high-tap.point","probe-positive",true,[[161,94],[118,94]]),link("ohm-return","meter.com","low-tap.point","probe-return",true,[[199,94],[330,94],[330,167],[251,167]])];
 // Low-side probe approaches from outside the high conductor. It does not touch
 // CAN H. This is an isolated-pair example, not a bus termination diagram.
 return scene("can-resistance","CONFIRMED CAN PAIR","can-resistance","Ohmmeter across isolated de-energized CAN H and CAN L test points","Conceptual connection only. Follow OEM shutdown and isolation instructions; verify absence of voltage before measuring resistance. Confirm segment, pins and termination configuration. Do not measure resistance on an energized circuit.",nodes,links,[],[note(76,101,"CAN H"),note(76,146,"CAN L"),note(180,179,"Ω · isolated, de-energized pair only","focus")],202);
}
// Loaded measurements show the meter in parallel with the measured boundary.
function starterDrop(){
 const nodes=[node("source","battery",42,116,"Battery"),node("starter","starter",318,116,"Starter"),node("p-in","tap",84,116),node("p-out","tap",276,116),node("r-load","tap",276,178),node("r-source","tap",84,178),node("meter-positive","meter",180,65,"","top","V DC"),node("meter-return","meterUp",180,224,"","top","V DC")];
 const links=[
  link("positive-in","source.positive","p-in.point","power"),link("positive-segment","p-in.point","p-out.point","power",true),link("positive-out","p-out.point","starter.left","power"),
  link("return-in","starter.bottom","r-load.point","return",false,[[318,178]]),link("return-segment","r-load.point","r-source.point","return",true),link("return-out","r-source.point","source.negative","return",false,[[42,178]]),
  link("positive-v","meter-positive.v","p-in.point","probe-positive",true,[[161,98],[84,98]]),link("positive-com","meter-positive.com","p-out.point","probe-return",true,[[199,98],[276,98]]),
  link("return-v","meter-return.v","r-load.point","probe-positive",true,[[199,192],[276,192]]),link("return-com","meter-return.com","r-source.point","probe-return",true,[[161,192],[84,192]])];
 return scene("starter-drop","STARTER VOLTAGE DROP","starter-loaded-drop","Two separate loaded voltage drop measurements: positive feed and return path","Two separate tests, not simultaneous meter connections. Confirm battery-bank configuration, starter feed and documented return points. Secure the vehicle and meter leads before the approved loaded test; compare each reading with its applicable criterion. Never bridge starter terminals.",nodes,links,[],[note(180,137,"1 · Positive path","focus"),note(180,166,"2 · Return path","focus"),note(180,262,"Separate tests · same approved load")],278);
}
function segmentDrop(mode){
 const ret=mode==="return-drop"||mode==="ecu-return-drop",disc=mode==="disconnect-drop",ecu=mode==="ecu-positive-drop"||mode==="ecu-return-drop";
 const nodes=[node("left","endpoint",35,118),node("a","tap",82,118),...(disc?[node("switch","closedSwitch",180,118)]:[]),node("b","tap",278,118),node("right","endpoint",325,118),node("meter","meter",180,64,"","top","V DC")];
 const links=[link("upstream","left.point","a.point",ret?"return":"power"),...(disc?[link("input-segment","a.point","switch.left","power",true),link("output-segment","switch.right","b.point","power",true)]:[link("segment","a.point","b.point",ret?"return":"power",true)]),link("downstream","b.point","right.point",ret?"return":"power"),
  link("v-probe","meter.v","a.point","probe-positive",true,[[161,97],[82,97]]),link("com-probe","meter.com","b.point","probe-return",true,[[199,97],[278,97]])];
 const caption=disc?"Conceptual closed disconnect only. Compare A input and B output separately to the same documented reference during the event. The meter shown is a different test: loaded voltage drop across the closed switch and terminations. Never bridge the switch.":ret?"Conceptual return-side voltage-drop check. Red toward the load return, COM toward the documented source return. Confirm actual return architecture and current direction.":"Measure across one documented cable or connection segment while current flows. Choose endpoints in the direction of actual current flow; repeat separately on positive and return paths.";
 return scene(mode,ecu?(ret?"ECU RETURN-PATH DROP":"ECU POSITIVE-PATH DROP"):ret?"LOADED RETURN PATH":disc?"CLOSED DISCONNECT TEST":"LOADED SEGMENT DROP",ret?"loaded-return":disc?"disconnect-loaded-drop":"loaded-segment-drop",ecu?(ret?"Loaded ECU return-side voltage drop":"Loaded ECU positive-side voltage drop"):"DC voltmeter in parallel across "+(disc?"a closed disconnect":ret?"a documented return segment":"one documented cable segment"),(ecu?"ECU-specific test boundary example, not a vehicle-specific schematic. "+(ret?"Use the actual ECU return and battery-negative points. ":"Use the documented source positive and reporting ECU feed points. "):"")+caption+" Secure leads before applying the specified load; compare with the applicable limit.",nodes,links,[point("a","upstream",82,118,"A"),point("b","downstream",278,118,"B")],[note(82,157,ecu?(ret?"ECU return":"Source positive"):ret?"Load side":disc?"Input":"Upstream"),note(278,157,ecu?(ret?"Battery negative":"ECU feed"):ret?"Source return":disc?"Output":"Downstream"),note(180,183,disc?"Loaded drop · switch closed":"V DC · one loaded segment","focus")],202);
}
function canVoltage(){
 const nodes=[node("high-l","endpoint",34,110),node("high-tap","tap",118,110),node("high-r","endpoint",313,110),node("low-l","endpoint",34,148),node("low-r","endpoint",313,148),node("reference","endpoint",330,178,"Verified reference","left"),node("meter","meter",180,61,"","top","V DC")];
 const links=[link("can-h-left","high-l.point","high-tap.point","can-high"),link("can-h-right","high-tap.point","high-r.point","can-high"),link("can-l","low-l.point","low-r.point","can-low"),link("v-probe","meter.v","high-tap.point","probe-positive",true,[[161,94],[118,94]]),link("com-probe","meter.com","reference.point","probe-return",true,[[199,94],[330,94]])];
 return scene("can-voltage","CAN LEG VOLTAGE","can-leg-voltage","DC voltmeter connected from one confirmed CAN leg to verified reference; the other leg is not measured","CAN example only after link identity is established and if the applicable procedure calls for this powered measurement. Measure each leg separately to the same documented reference only if specified. A DMM average does not establish waveform integrity.",nodes,links,[],[note(65,101,"CAN H"),note(65,139,"CAN L"),note(180,203,"One leg at a time · not H to L","focus")],222);
}
function controllerSupply(){
 const nodes=[node("source","battery",42,87,"Source"),node("protection","fuse",132,87,"Protection"),node("load","module",318,87,"Affected ECU")];
 const links=[link("source-feed","source.positive","protection.left","power"),link("supply","protection.right","load.left","power",true),link("return","load.bottom","source.negative","return",true,[[318,145],[42,145]])];
 return scene("controller-supply","CONTROLLER SUPPLY / RETURN","controller-supply-return","Conceptual controller supply and return boundaries, with separate wake-up verification","Check each affected controller individually at its documented supply and return points under the fault condition. Supply voltage and loaded return drop are separate tests. Confirm wake-up feeds and enable conditions independently where fitted. No shared feed or connector assignment is implied.",nodes,links,[point("a","supply",250,87,"A"),point("r","return",318,130,"R","left")],[note(180,137,"Documented return"),note(180,169,"Supply / loaded return · separately","focus"),note(180,186,"Confirm wake-up where applicable")],208);
}
function isolatedBoundary(){
 const nodes=[node("a","module",52,100,"Segment A"),node("split","junction",180,100,"Approved split"),node("b","module",308,100,"Segment B")];
 const links=[link("side-a","a.right","split.left","command",true),link("side-b","split.right","b.left","command",true)];
 return scene("isolated-boundary","DOCUMENTED ISOLATION BOUNDARY","network-isolation","Functional division of a documented network boundary, not a physical bus or pinout","Conceptual functional path only; not wire count, bus topology or termination. Locate the approved separation point using the actual vehicle information. De-energize and verify absence of voltage before isolation or resistance tests. Document what remains connected on each side; repeat the applicable test and do not infer component failure.",nodes,links,[],[note(180,143,"Identify connected devices on each side"),note(180,172,"Isolate only as approved","focus")],194);
}
// Functional boundary illustrations remain architecture-neutral: a dashed
// relationship is not an individual conductor or a driver configuration.
function actuatorBoundary(mode){
 const doser=mode==="def-doser-boundary",related=mode==="def-doser-related";
 const left=related?"DEF tank sensor":"Documented ECU",middle=related?"Sensor harness":"Harness / terminals",right=related?"ACM / pump":doser?"DEF dosing valve":"Actuator";
 const nodes=[node("source","module",53,94,left),node("harness","junction",180,94,middle),node("load","module",307,94,right)];
 const links=[link("source-boundary","source.right","harness.left","command",true),link("load-boundary","harness.right","load.left","command",true)];
 const caption=related?"Check the related DEF tank sensor circuit, connectors and harness when the scan and applicable procedure support that branch. Confirm actual controller communication and pump availability before isolating the dosing valve. These are functional relationships, not a series circuit or a claim that one fault caused another.":(doser?"Isolate the documented DEF dosing valve circuit from the controller output, harness and valve boundary. An electrical command does not prove actual DEF delivery. ":"Isolate only the external supply, return, control or interface boundary supported by the recorded test. Direct and integrated driver architectures are different. ")+"Confirm the actual driver, approved test points and conditions. De-energize and verify absence of voltage before any authorized resistance test. Never jumper a driver or apply external power.";
 return scene(mode,related?"RELATED DEF SENSOR CIRCUIT":doser?"DEF DOSING VALVE CIRCUIT":"ACTUATOR EXTERNAL BOUNDARY",mode,related?"DEF tank sensor circuit, harness and ACM or pump availability relationship":doser?"DEF dosing valve documented output, harness and valve test boundaries":"Architecture-neutral external actuator isolation boundaries",caption,nodes,links,[],[note(180,142,related?"Check related faults & communication":"Confirm actual supply / return / control","focus"),note(180,161,"Dashed path ≠ conductor or pin count"),note(180,183,related?"Confirm actual pump availability":"Use approved isolated / loaded tests")],202);
}
function pressureFeedback(){
 const nodes=[node("reference","pressureGauge",54,100,"Approved reference"),node("sensor","module",180,100,"Installed sensing"),node("scan","module",306,100,"Reported pressure")];
 const links=[link("compare","reference.right","sensor.left","command",true),link("feedback","sensor.right","scan.left","command",true)];
 return scene("def-pressure-feedback","DEF PRESSURE FEEDBACK","def-pressure-feedback","Compare an approved physical pressure reference to the reported DEF pressure under equivalent conditions","Use only the approved reference method and documented access. Compare the reported DEF pressure and reference under equivalent conditions. If they disagree, test the actual sensor, signal, supply and return architecture where specified. The connection is a functional comparison, not a fluid connection, wiring topology or a claim of a separate sensor. Follow approved pressure isolation; do not open a hot or pressurized system.",nodes,links,[],[note(180,145,"Compare at the same test condition","focus"),note(180,165,"No assumed sensor type or plumbing"),note(180,184,"Identify feedback circuit before electrical tests")],204);
}
function dpfSensor(){
 const nodes=[node("controller","interface",54,100,"Controller"),node("sensor","interface",306,100,"DPF sensor A")];
 const links=[link("supply","controller.right1","sensor.left1","power",true),link("signal","controller.right2","sensor.left2","signal",true),link("return","controller.right3","sensor.left3","return",true)];
 return scene("dpf-pressure-circuit","DPF PRESSURE SENSOR CIRCUIT","dpf-pressure-circuit","Reference / return and signal checks for a confirmed powered analog DPF pressure sensor example","Powered analog architecture example only. Confirm the installed sensor design, actual reference/supply, return, signal and applicable limits before testing. Compare pressure feedback against the prescribed reference condition; distinguish blocked or damaged pressure tubing from an electrical defect. The example points S, A and R are not pins. Do not apply external power or jumper a reference circuit.",nodes,links,[point("s","supply",231,64,"S"),point("a","signal",231,100,"A"),point("r","return",231,136,"R")],[note(170,56,"Reference / supply"),note(170,92,"Signal"),note(170,128,"Documented return"),note(180,169,"Only if powered analog is confirmed","focus"),note(180,186,"Pressure plumbing / electrical tests differ")],208);
}
function egtSensor(){
 const nodes=[node("sensor","temperatureProbe",54,100,"EGT sensor"),node("harness","junction",180,100,"Harness / terminals"),node("input","module",306,100,"Controller input")];
 const links=[link("sensor-path","sensor.right","harness.left","command",true),link("input-path","harness.right","input.left","command",true)];
 return scene("egt-sensor-circuit","EGT SENSOR CIRCUIT","egt-sensor-circuit","EGT sensor, harness and receiving controller functional signal boundary","Identify the actual EGT sensing technology, circuit and documented test conditions before electrical measurement. Compare the reported temperature to an approved temperature reference. A temperature deviation alone does not prove an electrical defect. Isolate and verify absence of voltage before resistance testing only if the applicable procedure specifies it; no guessed terminals or external power. Cool the exhaust before access.",nodes,links,[],[note(180,146,"Temperature reference + electrical test","focus"),note(180,166,"Actual sensor technology determines method"),note(180,186,"No assumed conductor count")],204);
}
function directActuator(){
 const nodes=[node("controller","module",53,78,"Controller"),node("harness","junction",180,78,"Documented wiring"),node("actuator","module",307,78,"Actuator"),node("coil","passiveCoil",180,210),node("left","tap",93,210),node("right","tap",267,210),node("meter","meter",180,156,"","top","Ω")];
 const links=[link("control","controller.right","harness.left","command",true),link("actuator-path","harness.right","actuator.left","command",true),link("left-terminal","left.point","coil.left","signal"),link("right-terminal","coil.right","right.point","signal"),link("ohm-v","meter.v","left.point","probe-positive",true,[[161,189],[93,189]]),link("ohm-com","meter.com","right.point","probe-return",true,[[199,189],[267,189]])];
 return scene("direct-actuator-test","DIRECT ACTUATOR / PASSIVE COIL","direct-actuator-test","Documented direct-control boundary with a separate, isolated passive coil resistance example","The upper functional path is not a driver wiring diagram. Establish actual supply and driver type; perform the specified loaded voltage or waveform test. The lower example applies only to a confirmed passive coil when the authorized isolated resistance check is specified: disconnect, safely de-energize and verify absence of voltage, then measure the documented isolated component terminals. Never bridge a driver, apply battery voltage or measure energized resistance.",nodes,links,[],[note(180,110,"Loaded / waveform test per procedure"),note(180,129,"Separate isolated test · only passive coil","focus"),note(180,249,"Disconnected · de-energized · verify no voltage","focus")],266);
}
function eventBoundary(){
 const nodes=[node("source","module",49,91,"Verified upstream"),node("boundary","junction",180,91,"Selected connection"),node("load","module",311,91,"Affected circuit")];
 const links=[link("input","source.right","boundary.left","power",true),link("output","boundary.right","load.left","power",true)];
 return scene("event-boundary","INTERMITTENT EVENT BOUNDARY","event-voltage","Compare documented upstream and downstream readings during the same event","Conceptual selected conductor or connection only. Record A and B to the same documented reference under the same load and fault condition. Use simultaneous monitoring when required to capture the same dropout; readings from different events are not necessarily comparable. A loaded voltage drop directly across A and B is a separate test. Confirm actual nodes and safe access before testing; do not disturb energized high-current connections.",nodes,links,[point("a","input",112,91,"A"),point("b","output",248,91,"B")],[note(180,143,"Same reference · same event","focus"),note(180,162,"Loaded drop across A/B is separate"),note(180,180,"Example boundary, not physical layout")],202);
}
// Two independent functional conductor paths. This is an original test map,
// not an assertion that a particular controller provides the supply or a
// particular vehicle uses a passive two-wire valve.
function defCoolantValve(){
 const nodes=[node("origin","interface",55,112,"Documented origin"),node("control-connector","junction",180,76),node("feed-connector","junction",180,148),node("valve","valveBoundary",305,112,"DEF heating valve")];
 const links=[link("control-upstream","origin.right1","control-connector.left","command"),link("control-downstream","control-connector.right","valve.left1","command"),link("feed-upstream","origin.right3","feed-connector.left","power"),link("feed-downstream","feed-connector.right","valve.left3","power")];
 const points=[point("a","control-upstream",114,76,"A","top"),point("b","control-downstream",246,76,"B","top"),point("c","feed-upstream",114,148,"C","bottom"),point("d","feed-downstream",246,148,"D","bottom")];
 return scene("def-coolant-valve","DEF COOLANT VALVE · CIRCUIT TRACE","valve-paths","Original conceptual coolant valve control and feed paths across a connector; selectable test boundaries","Use the authorized installed wiring reference for actual pin assignments and test limits. No polarity, wire colors or driver type are inferred. Resistance: use only the approved isolated, de-energized setup and verify absence of voltage.",nodes,links,points,[note(180,53,"Control path","focus"),note(180,104,"Connector"),note(180,120,"boundary"),note(180,179,"Feed / supply path","focus"),note(180,203,"A–D = example test points, not terminals"),note(180,220,"Select a segment to record actual endpoints")],236);
}
const factory={
 distribution:()=>feed("distribution"),controller:()=>feed("controller"),protection:()=>feed("protection"),switched,
 "loaded-circuit":()=>loaded(false),"lighting-load":()=>loaded(true),
 "analog-supply":()=>analog(false),"analog-signal":()=>analog(true),
 "smart-sensor":()=>integrated(false),"integrated-actuator":()=>integrated(true),
 "starter-command":starterCommand,"battery-voltage":battery,"can-resistance":canResistance,"ecu-terminal-voltage":ecuTerminalVoltage,"ecu-positive-drop":()=>segmentDrop("ecu-positive-drop"),"ecu-return-drop":()=>segmentDrop("ecu-return-drop"),
 "starter-drop":starterDrop,"loaded-drop":()=>segmentDrop("loaded-drop"),"return-drop":()=>segmentDrop("return-drop"),"disconnect-drop":()=>segmentDrop("disconnect-drop"),"can-voltage":canVoltage,"controller-supply":controllerSupply,"isolated-boundary":isolatedBoundary,
 "def-doser-boundary":()=>actuatorBoundary("def-doser-boundary"),"def-doser-related":()=>actuatorBoundary("def-doser-related"),
 "actuator-external-boundary":()=>actuatorBoundary("actuator-external-boundary"),"direct-actuator-test":directActuator,
 "def-coolant-valve":defCoolantValve,"def-pressure-feedback":pressureFeedback,"dpf-pressure-circuit":dpfSensor,"egt-sensor-circuit":egtSensor,"event-boundary":eventBoundary,
 ...Object.fromEntries(Object.keys(externalPresets).map(id=>[id,()=>integrated(false,id)]))
};
export const conceptualCircuitIds=Object.freeze(Object.keys(factory));
export function getConceptualCircuit(id){
 return Object.hasOwn(factory,id)?factory[id]():null;
}
// Evidence mapping is intentionally narrower than the scene catalog. A visual
// example may be useful without being precise enough to locate a recorded reading.
const pt=id=>({kind:"point",id}),wire=id=>({kind:"wire",id}),component=id=>({kind:"component",id});
// Selection is bound to the exact named reading (not a fault code or an
// inferred pin). Measurements spanning multiple endpoints mark the complete
// example test boundary rather than one alleged bad component.
const supplyTargets={feed:[pt("a")],return:[pt("r")]};
const supplyMetrics={supply:"feed",return:"return"};
const inputOutputTargets={input:[pt("a")],output:[pt("b")]};
const inputOutputMetrics={input:"input",output:"output"};
const pairTargets={segment:[pt("a"),pt("b")]};
const evidenceBindings={
 protection:{steps:["light_inop:protection","general_electrical:protection"],targets:{source:[pt("a")],protection:[pt("b")]},metrics:{input:"source",output:"protection"}},
 switched:{steps:["power_loss:ignition_feed"],targets:inputOutputTargets,metrics:inputOutputMetrics},
 "loaded-circuit":{steps:["general_electrical:load"],targets:supplyTargets,metrics:supplyMetrics},
 "lighting-load":{steps:["light_inop:load"],targets:supplyTargets,metrics:supplyMetrics},
 "analog-supply":{steps:["sensor_circuit:sensor_supply","sensor_circuit:sensor_supply_isolate"],targets:supplyTargets,metrics:supplyMetrics},
 "analog-signal":{steps:["sensor_circuit:sensor_signal","sensor_circuit:sensor_signal_isolate"],targets:{signal:[pt("a")],controller:[pt("c")]},metrics:{signal:"signal",controller:"controller"}},
 "smart-sensor":{steps:["smart_sensor:smart_supply","smart_sensor:smart_supply_isolate"],targets:supplyTargets,metrics:supplyMetrics},
 "integrated-actuator":{steps:["electronic_actuator:actuator_integrated"],targets:supplyTargets,metrics:supplyMetrics},
 "controller-supply":{steps:["j1939_network:network_supply"],targets:supplyTargets,metrics:supplyMetrics},
 "battery-voltage":{steps:["starting_system:start_battery","starting_system:start_battery_isolate","power_loss:battery_baseline"],targets:{source:[component("bank")]},metrics:{battery:"source",rest:"source",event:"source"}},
 "starter-command":{steps:["starting_system:start_control"],targets:{control:[pt("a")]},metrics:{control:"control"}},
 "starter-drop":{steps:["starting_system:start_drop"],targets:{feed:[wire("positive-segment")],return:[wire("return-segment")]},metrics:{positive:"feed",negative:"return"}},
 "return-drop":{steps:["power_loss:grounds","voltage_drop:ground"],targets:{return:[pt("a"),pt("b")]},metrics:{segment:"return",negative:"return"}},
 "disconnect-drop":{steps:["power_loss:main_disconnect"],targets:{...inputOutputTargets,...pairTargets},metrics:{...inputOutputMetrics,segment:"segment"}},
 "loaded-drop":{steps:["voltage_drop:positive","open_circuit:segment","power_loss:battery_connections","light_inop:drop","general_electrical:drop","intermittent:isolate"],targets:{segment:[pt("a"),pt("b")]},metrics:{positive:"segment",segment:"segment"}},
 "can-resistance":{steps:["j1939_network:resistance"],targets:{pair:[component("meter"),wire("ohm-positive"),wire("ohm-return")]},metrics:{resistance:"pair"}},
 "direct-actuator-test":{steps:["electronic_actuator:actuator_direct"],targets:{coil:[component("meter"),wire("ohm-v"),wire("ohm-com")]},metrics:{coilResistance:"coil"}},
 "event-boundary":{steps:["intermittent:manipulate","power_loss:intermittent_localization"],targets:{...inputOutputTargets,...pairTargets},metrics:{...inputOutputMetrics,segment:"segment"}}
};
function exactBinding(id,workflow,stepId){
 const b=Object.hasOwn(evidenceBindings,id)?evidenceBindings[id]:null;
 return b?.steps.includes(workflow+":"+stepId)?b:null;
}
export function getCircuitEvidenceBinding(id,workflow,stepId){
 return exactBinding(id,workflow,stepId)?.targets||null;
}
export function getCircuitMeasurementTarget(id,workflow,stepId,metric){
 const b=exactBinding(id,workflow,stepId);
 if(!b||!Object.hasOwn(b.metrics,metric))return null;
 const focus=b.metrics[metric];
 return {focus,targets:b.targets[focus]};
}
// The DCC voltage workflow uses exact existing reading labels. A reported
// scan value is deliberately not a meter point, and retest drop fields only
// trace if the matching measurement setup is actually shown.
const ecuVisualIds=Object.freeze({ecu_battery_voltage:"battery-voltage",ecu_module_voltage:"ecu-terminal-voltage",ecu_positive_drop:"ecu-positive-drop",ecu_return_drop:"ecu-return-drop"});
export function ecuCircuitIllustrationId(visualType){return Object.hasOwn(ecuVisualIds,visualType)?ecuVisualIds[visualType]:null;}
const dccVoltageBindings={
 "battery-voltage":{steps:["functional_ecu_battery"],options:[{id:"Battery-post voltage (V)",label:"Battery-post voltage",targets:[component("bank")]}]},
 "ecu-terminal-voltage":{steps:["functional_ecu_module","functional_ecu_retest"],options:[{id:"Battery-post voltage (V)",label:"Battery-post voltage",targets:[component("battery-meter"),wire("battery-positive"),wire("battery-com")]},{id:"Effective ECU voltage (V)",label:"Effective ECU terminal voltage",targets:[component("ecu-meter"),wire("ecu-positive"),wire("ecu-com")]}]},
 "ecu-positive-drop":{steps:["functional_ecu_supply_drop"],options:[{id:"Loaded positive-side voltage drop (V)",label:"Positive-path voltage drop",targets:[pt("a"),pt("b")]}]},
 "ecu-return-drop":{steps:["functional_ecu_return_drop"],options:[{id:"Loaded return-side voltage drop (V)",label:"Return-path voltage drop",targets:[pt("a"),pt("b")]}]}
};
export function getDccVoltageTraceOptions(circuitId,stepId){
 const binding=Object.hasOwn(dccVoltageBindings,circuitId)?dccVoltageBindings[circuitId]:null;
 return binding?.steps.includes(stepId)?binding.options:[];
}
function resolvePort(ref,nodes){
 const [id,port]=ref.split("."),n=nodes.get(id),p=n&&shapes[n.type]?.ports[port];
 if(!p)throw new Error("Unknown conceptual circuit endpoint: "+ref);
 return [n.x+p[0],n.y+p[1]];
}
function pathPoints(wire,nodes){return [resolvePort(wire.from,nodes),...wire.via,resolvePort(wire.to,nodes)];}
function onSegment(p,a,b){return (a[0]===b[0]&&p[0]===a[0]&&p[1]>=Math.min(a[1],b[1])&&p[1]<=Math.max(a[1],b[1]))||(a[1]===b[1]&&p[1]===a[1]&&p[0]>=Math.min(a[0],b[0])&&p[0]<=Math.max(a[0],b[0]));}
export function validateConceptualCircuit(model){
 if(!model||model.provenance!=="original-conceptual")throw new Error("Only original conceptual circuits may use this renderer");
 const nodes=new Map(model.nodes.map(n=>[n.id,n])),wires=new Map(model.links.map(w=>[w.id,w]));
 if(nodes.size!==model.nodes.length||wires.size!==model.links.length||new Set(model.points.map(p=>p.id)).size!==model.points.length)throw new Error("Duplicate circuit identity");
 for(const n of nodes.values())if(!Object.hasOwn(shapes,n.type))throw new Error("Unknown circuit symbol");
 const inBounds=([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&x>=4&&x<=W-4&&y>=4&&y<=model.height-4;
 for(const n of nodes.values())if(!inBounds([n.x,n.y]))throw new Error("Circuit node outside drawing");
 for(const w of wires.values()){
  const path=pathPoints(w,nodes);
  if(!path.every(inBounds)||path.some((p,i)=>i&&!(p[0]===path[i-1][0]||p[1]===path[i-1][1])))throw new Error("Unrouted circuit wire: "+w.id);
 }
 for(const p of model.points){
  const wire=wires.get(p.on);
  if(!inBounds([p.x,p.y]))throw new Error("Test point outside circuit: "+p.id);
  if(!wire)throw new Error("Test point without a wire: "+p.id);
  const route=pathPoints(wire,nodes);
  if(!route.some((a,i)=>i<route.length-1&&onSegment([p.x,p.y],a,route[i+1])))throw new Error("Test point not on circuit: "+p.id);
 }
 return true;
}
const wireColors={power:colors.muted,return:colors.return,signal:colors.signal,command:colors.signal,"can-high":colors.canHigh,"can-low":colors.canLow,"probe-positive":"#ed805c","probe-return":colors.return};
function svgText(x,y,value,{size=11,tone=colors.text,anchor="middle",weight=500}={}){
 return '<text x="'+x+'" y="'+y+'" fill="'+tone+'" font-size="'+size+'" font-weight="'+weight+'" text-anchor="'+anchor+'" stroke="none">'+esc(value)+'</text>';
}
function renderNode(n,focused){
 const shape=shapes[n.type],edge=focused?colors.focus:colors.muted;
 const labelY=n.labelSide==="bottom"?n.y+(n.type==="bank"?40:32):["interface","valveBoundary"].includes(n.type)?n.y-53:n.y-30;
 const label=n.label?(n.labelSide==="left"?svgText(n.x-11,n.y+4,n.label,{anchor:"end",size:10.5}):svgText(n.x,labelY,n.label,{size:10.5})):("");
 return '<g data-component="'+esc(n.id)+'" data-symbol="'+esc(n.type)+'" data-highlight="'+focused+'" transform="translate('+n.x+' '+n.y+')" color="'+edge+'" stroke="'+edge+'" stroke-width="'+(focused?2:1.3)+'" fill="'+colors.panel+'">'+shape.draw(n)+'</g>'+label;
}
function renderWire(w,nodes){
 const d=pathPoints(w,nodes).map((p,i)=>(i?"L":"M")+p.join(" ")).join(" ");
 const stroke=w.focus&&!w.role.startsWith("probe")?colors.focus:wireColors[w.role]||colors.muted;
 return '<path data-wire="'+esc(w.id)+'" data-from="'+esc(w.from)+'" data-to="'+esc(w.to)+'" data-role="'+esc(w.role)+'" data-highlight="'+w.focus+'" d="'+d+'" stroke="'+stroke+'" stroke-width="'+(w.focus?3.2:2)+'" fill="none" stroke-linejoin="round" stroke-linecap="round"'+(w.role==="command"?' stroke-dasharray="5 4"':'')+'/>';
}
function renderPoint(p){
 const left=p.side==="left",bottom=p.side==="bottom";
 return '<g data-test-point="'+esc(p.id)+'" data-on-wire="'+esc(p.on)+'"><circle cx="'+p.x+'" cy="'+p.y+'" r="5" fill="'+colors.background+'" stroke="'+colors.focus+'" stroke-width="2"/>'+svgText(left?p.x-11:p.x,bottom?p.y+19:left?p.y+4:p.y-12,p.label,{tone:colors.focus,size:12,weight:750,anchor:left?"end":"middle"})+'</g>';
}
export function renderCircuitIllustration(id){
 const model=getConceptualCircuit(id);if(!model)return "";
 validateConceptualCircuit(model);
 const nodes=new Map(model.nodes.map(n=>[n.id,n])),focusNodes=new Set(model.links.filter(w=>w.focus).flatMap(w=>[w.from.split(".")[0],w.to.split(".")[0]]));
 const h=model.height;
 return '<figure class="ik-test-visual ik-circuit-illustration" data-illustration="original-circuit" data-circuit-id="'+esc(model.id)+'" data-circuit-focus="'+esc(model.focus)+'" data-provenance="original-conceptual"><svg role="img" aria-label="'+esc(model.aria)+'"'+(model.measurementFocus?' data-measurement-focus="'+esc(model.measurementFocus)+'"':'')+' viewBox="0 0 '+W+' '+h+'" style="width:100%;max-width:560px;display:block;margin:auto" xmlns="http://www.w3.org/2000/svg">'+
 '<rect x=".5" y=".5" width="359" height="'+(h-1)+'" rx="10" fill="'+colors.background+'" stroke="#405365"/><path d="M14 35H346" stroke="#405365"/>'+
 svgText(14,17,model.title,{tone:colors.text,anchor:"start",weight:750,size:12})+
 svgText(346,30,"CONCEPTUAL · NOT OEM WIRING",{tone:colors.muted,anchor:"end",size:9.3,weight:650})+
 model.links.map(w=>renderWire(w,nodes)).join("")+model.nodes.map(n=>renderNode(n,focusNodes.has(n.id))).join("")+
 model.points.map(renderPoint).join("")+model.notes.map(n=>svgText(n.x,n.y,n.text,{tone:n.tone==="focus"?colors.focus:colors.text,size:10.7,weight:n.tone==="focus"?700:500})).join("")+
 '</svg><figcaption class="small"><strong>Original IronKnuckle illustration · conceptual.</strong> Highlight = test boundary, not a proven defect. '+esc(model.caption)+'</figcaption></figure>';
}
