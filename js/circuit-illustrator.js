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
 module:{ports:{left:[-28,0],right:[28,0],bottom:[0,22],top:[0,-22]},draw:()=>'<rect x="-28" y="-22" width="56" height="44" rx="6"/><path d="M-16 -8H16M-16 0H16M-16 8H4" stroke="currentColor" stroke-width="2" fill="none"/>'},
 switchBoundary:{ports:{left:[-27,0],right:[27,0],bottom:[0,22]},draw:()=>'<rect x="-27" y="-22" width="54" height="44" rx="6"/><path d="M-27 0H-12M12 0H27M-12 0H12M0 22V11M-7 -10H7M-7 10H7" fill="none" stroke="currentColor" stroke-width="2"/>'},
 command:{ports:{top:[0,-16]},draw:()=>'<rect x="-45" y="-16" width="90" height="32" rx="5"/><path d="M-31 -1H-22L-18 -6L-12 6L-6 -1H31" stroke="currentColor" fill="none" stroke-width="2"/>'},
 // Visual positions are example functional paths, not terminal assignments.
 interface:{ports:{left1:[-39,-36],left2:[-39,0],left3:[-39,36],right1:[39,-36],right2:[39,0],right3:[39,36]},draw:()=>'<rect x="-39" y="-50" width="78" height="100" rx="7"/><rect x="-23" y="-21" width="46" height="42" rx="4" fill="#111c26"/><path d="M-16 -11H16M-16 -3H16M-16 5H16M-16 13H5" fill="none" stroke="currentColor" stroke-width="1.6"/>'},
 meter:{ports:{v:[-19,22],com:[19,22]},draw:n=>'<rect x="-43" y="-22" width="86" height="44" rx="6"/><rect x="-33" y="-14" width="66" height="22" rx="3" fill="#cee1da" stroke="none"/><text x="0" y="2" text-anchor="middle" font-size="13" font-weight="700" fill="#253e3b" stroke="none">'+esc(n.display)+'</text><circle cx="-19" cy="15" r="3" fill="#ed805c"/><circle cx="19" cy="15" r="3" fill="#b8c9d6"/>'},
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
 return scene(signal?"analog-signal":"analog-supply",wire.toUpperCase()+" / SENSOR RETURN","analog-"+selected,"Conceptual powered analog sensor "+selected+" voltage measured to documented sensor return","Illustrative powered analog sensor only. Confirm architecture, terminals and OEM test conditions. Measure "+selected+" to the documented return (sensor return) where specified; never jumper or apply battery voltage to a reference circuit. Example points A and R do not identify pins.",nodes,links,[point("a",selected,231,signal?100:64,"A"),point("r","return",231,136,"R")],[note(170,56,"Supply"),note(170,92,"Signal"),note(170,128,"Return"),note(180,169,"V DC · A to R, where specified","focus"),note(180,186,"Supply / signal & return roles are illustrative")],208,selected);
}
function integrated(actuator){
 const component=actuator?"Integrated actuator":"Smart sensor";
 const nodes=[node("vehicle","interface",54,100,"Vehicle circuits"),node("component","interface",306,100,actuator?"Actuator":"Sensor module")];
 const links=[link("supply","vehicle.right1","component.left1","power",true),link("return","vehicle.right2","component.left2","return",true),link("interface","vehicle.right3","component.left3","command")];
 return scene(actuator?"integrated-actuator":"smart-sensor","EXTERNAL SUPPLY / RETURN","integrated-component","External power, return and interface checks for "+component,"Identify the actual architecture and OEM test method. Check external supply and return at approved points; interface shown only as a functional path, not a protocol or wire count. Do not apply external power or probe internal elements. No internal resistance tests.",nodes,links,[point("a","supply",231,64,"A"),point("r","return",231,100,"R")],[note(170,56,"External supply"),note(170,92,"Documented return"),note(170,128,"Actual interface"),note(180,169,"V DC · approved external points","focus"),note(180,186,"Dashed path ≠ wire count or protocol")],208);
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
function canResistance(){
 const nodes=[node("high-l","endpoint",47,110),node("high-tap","tap",118,110),node("high-r","endpoint",313,110),node("low-l","endpoint",47,155),node("low-tap","tap",251,155),node("low-r","endpoint",313,155),node("meter","meter",180,61,"","top","Ω")];
 const links=[link("can-h-left","high-l.point","high-tap.point","can-high"),link("can-h-right","high-tap.point","high-r.point","can-high"),link("can-l-left","low-l.point","low-tap.point","can-low"),link("can-l-right","low-tap.point","low-r.point","can-low"),link("ohm-positive","meter.v","high-tap.point","probe-positive",true,[[161,94],[118,94]]),link("ohm-return","meter.com","low-tap.point","probe-return",true,[[199,94],[330,94],[330,167],[251,167]])];
 // Low-side probe approaches from outside the high conductor. It does not touch
 // CAN H. This is an isolated-pair example, not a bus termination diagram.
 return scene("can-resistance","CONFIRMED CAN PAIR","can-resistance","Ohmmeter across isolated de-energized CAN H and CAN L test points","Conceptual connection only. Follow OEM shutdown and isolation instructions; verify absence of voltage before measuring resistance. Confirm segment, pins and termination configuration. Do not measure resistance on an energized circuit.",nodes,links,[],[note(76,101,"CAN H"),note(76,146,"CAN L"),note(180,179,"Ω · isolated, de-energized pair only","focus")],202);
}
const factory={
 distribution:()=>feed("distribution"),controller:()=>feed("controller"),protection:()=>feed("protection"),switched,
 "loaded-circuit":()=>loaded(false),"lighting-load":()=>loaded(true),
 "analog-supply":()=>analog(false),"analog-signal":()=>analog(true),
 "smart-sensor":()=>integrated(false),"integrated-actuator":()=>integrated(true),
 "starter-command":starterCommand,"battery-voltage":battery,"can-resistance":canResistance
};
export const conceptualCircuitIds=Object.freeze(Object.keys(factory));
export function getConceptualCircuit(id){
 return Object.hasOwn(factory,id)?factory[id]():null;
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
 const labelY=n.labelSide==="bottom"?n.y+(n.type==="bank"?40:32):n.type==="interface"?n.y-53:n.y-30;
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
