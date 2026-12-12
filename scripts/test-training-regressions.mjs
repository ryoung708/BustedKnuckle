import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";
import "../circuit-engine.js";
import "../js/engine-cycle.js";

const { createCircuit, solveEquivalentResistance } = globalThis.IronKnuckleCircuitEngine;
assert.equal(typeof createCircuit, "function");

const { getValveState } = globalThis.IronKnuckleEngineCycle;
for (const [angle, phase, intakeOpen, exhaustOpen] of [
  [0, "power", false, false],
  [179.999, "power", false, false],
  [180, "exhaust", false, true],
  [359.999, "exhaust", false, true],
  [360, "intake", true, false],
  [539.999, "intake", true, false],
  [540, "compression", false, false],
  [719.999, "compression", false, false],
  [720, "power", false, false],
  [-360, "intake", true, false]
]) {
  const state = getValveState(angle);
  assert.equal(state.phase, phase, `Unexpected phase at ${angle}°`);
  assert.equal(state.intakeOpen, intakeOpen, `Unexpected intake valve state at ${angle}°`);
  assert.equal(state.exhaustOpen, exhaustOpen, `Unexpected exhaust valve state at ${angle}°`);
}
assert.throws(() => getValveState(Number.NaN), /finite number/);

// Meter safety: resistance mode must not return a reading while power is present.
const powered = createCircuit({ tail: true, powerIsolated: false });
assert.ok(Number.isNaN(powered.resistanceBetween("battery", "negative")));

// A healthy powered-off branch has a finite equivalent resistance.
const isolated = createCircuit({ tail: true, powerIsolated: true });
assert.ok(Number.isFinite(isolated.resistanceBetween("tailSwitchIn", "tailSwitchOut")));

// A genuinely open switch and each failed fuse must read OL across their terminals.
const openSwitch = createCircuit({ tail: false, powerIsolated: true });
assert.equal(openSwitch.resistanceBetween("tailSwitchIn", "tailSwitchOut"), Infinity);

for (const [input, output, state] of [
  ["mainFuseIn", "mainFuseOut", { mainFuseGood: false }],
  ["tailFuseIn", "tailFuseOut", { tailFuseGood: false }],
  ["brakeFuseIn", "brakeFuseOut", { brakeFuseGood: false }]
]) {
  const circuit = createCircuit({ ...state, powerIsolated: true });
  assert.equal(circuit.resistanceBetween(input, output), Infinity, `Expected OL across ${input}/${output}`);
}

// A burnt lamp opens its own element, but the intact opposite lamp remains a
// legitimate parallel path in the installed circuit. Do not force OL in-circuit.
const burntLampWithParallelPath = createCircuit({
  fault: "lampOpen", tail: true, brake: false, powerIsolated: true
});
assert.ok(Number.isFinite(burntLampWithParallelPath.resistanceBetween("leftTailIn", "leftGround")));

// When the failed lamp is isolated from alternate wiring, its open element reads OL.
const isolatedBurntLamp = [
  ["lampFeed", "lampIn", 0.05],
  // The missing lampIn-to-lampOut edge represents the burnt filament.
  ["lampOut", "lampGround", 0.05]
];
assert.equal(solveEquivalentResistance(isolatedBurntLamp, "lampIn", "lampOut"), Infinity);

// The shared solver must calculate true parallel equivalent resistance: 6Ω || 3Ω = 2Ω.
assert.ok(Math.abs(solveEquivalentResistance([
  ["source", "return", 6],
  ["source", "return", 3]
], "source", "return") - 2) < 1e-9);

// A disconnected network must remain open, not return a guessed resistance.
assert.equal(solveEquivalentResistance([], "source", "return"), Infinity);
assert.equal(solveEquivalentResistance([], "source", "source"), 0);

// Verify the Chassis Lab's remaining physical/schematic controls and all
// literal DOM lookups. The challenge and J1939 experiences live on their
// dedicated pages; their obsolete hidden panels/tabs must not return.
const chassis = await readFile(new URL("../chassis-lab.html", import.meta.url), "utf8");
const chassisIds = new Set([...chassis.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]));
const chassisRefs = new Set([...chassis.matchAll(/\$\(["']([^"']+)["']\)/g)].map(match => match[1]));
const missingChassis = [...chassisRefs].filter(id => !chassisIds.has(id));
assert.deepEqual(missingChassis, [], "Chassis Lab references missing element IDs: " + missingChassis.join(", "));
for (const id of ["physicalTab", "schematicTab", "physicalSvg", "schematicStage", "resetBtn"]) {
  assert.ok(chassisIds.has(id), "Expected Chassis Lab control #" + id);
}
assert.doesNotMatch(chassis, /href=["']\.\/diagnostic-challenge\.html["']/,"Challenge belongs in the Prove catalog, not in the chassis simulator");
assert.doesNotMatch(chassis, /href=["']\.\/j1939-trainer\.html["']/,"Network trainer belongs in the Workshop catalog");
assert.match(chassis, /href=["']\.\/virtual-workshop\.html["']/);
const workshopCatalog=await readFile(new URL("../virtual-workshop.html",import.meta.url),"utf8");
const challengeCatalog=await readFile(new URL("../academy-challenges.html",import.meta.url),"utf8");
assert.match(workshopCatalog,/href=["']\.\/j1939-trainer\.html["']/);
assert.match(challengeCatalog,/href=["']\.\/diagnostic-challenge\.html["']/);
assert.doesNotMatch(chassis, /challengeTab|j1939Tab|challengePanel|j1939Panel/);

// Verify Build-a-Fault's actual power-off guard, OL formatting and DOM references.
const challenge = await readFile(new URL("../diagnostic-challenge.html", import.meta.url), "utf8");
assert.match(challenge, /if\(!\$\("powerOff"\)\.checked\)/);
assert.match(challenge, /Number\.isFinite\(value\).*:"OL"/);
const challengeIds = new Set([...challenge.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]));
const challengeRefs = new Set([...challenge.matchAll(/\$\(["']([^"']+)["']\)/g)].map(match => match[1]));
const missingChallenge = [...challengeRefs].filter(id => !challengeIds.has(id));
assert.deepEqual(missingChallenge, [], "Build-a-Fault references missing element IDs: " + missingChallenge.join(", "));

// The Learning Center must load and use the exact tested four-stroke helper.
const academyHtml = await readFile(new URL("../learning.html", import.meta.url), "utf8");
const academyElectrical = await readFile(new URL("../js/academy-electrical.js", import.meta.url), "utf8");
const academyExplorer = await readFile(new URL("../js/academy-system-explorer.js", import.meta.url), "utf8");
const academyDifferential = await readFile(new URL("../js/academy-differential-3d.js", import.meta.url), "utf8");
const learningPage = [academyHtml, academyElectrical, academyExplorer, academyDifferential].join("\n");
const academyScriptOrder = ["./circuit-engine.js","./js/academy-progress.js","./js/academy-course-home.js","./js/academy-activities.js","./js/academy-component-visuals.js","./js/academy-electrical.js","./js/engine-cycle.js","./js/academy-system-explorer.js","./js/academy-paths.js","./js/academy-differential-3d.js","./js/expanded-training-view.js"];
let priorScript = -1;
for (const src of academyScriptOrder) {
 const marker = 'src="'+src+'"';
 assert.equal(academyHtml.split(marker).length,2,"Missing or duplicate Academy script: "+src);
 const at=academyHtml.indexOf(marker);
 assert.ok(at>priorScript,"Incorrect Academy script order: "+src);
 priorScript=at;
}
assert.match(academyHtml, /<script type="module" src="\.\/js\/academy-differential-3d\.js"><\/script>/);
for (const src of ["academy-electrical","academy-system-explorer"]) assert.ok(academyHtml.includes('<script src="./js/'+src+'.js"></script>'),"Classic script execution must be preserved: "+src);
assert.doesNotThrow(()=>new Script(academyElectrical));
assert.doesNotThrow(()=>new Script(academyExplorer));
assert.match(learningPage, /<script src=["']\.\/js\/engine-cycle\.js["']><\/script>/);
assert.match(learningPage, /window\.IronKnuckleEngineCycle\.getValveState\(cycleDegrees\)/);

// J1939 trainer: both terminators must be independently isolatable and
// resistance must be solved from the actual connected network, not presets.
const j1939 = await readFile(new URL("../j1939-trainer.html", import.meta.url), "utf8");
const j1939Script = j1939.split("<script>")[1]?.split("</script>")[0];
assert.ok(j1939Script, "J1939 trainer script is present");
assert.doesNotThrow(() => new Script(j1939Script), "J1939 trainer script parses");
assert.ok(j1939.includes('term.addEventListener("click",toggleTerm)'), "End terminator is clickable");
assert.ok(j1939.includes("add(1,6,120)"), "Engine ECM contains its 120Ω termination");
assert.ok(j1939.includes("add(4,9,120)"), "Far-end terminator participates in the circuit");
assert.ok(j1939.includes("function solveResistance(start,end)"), "Resistance uses a network solver");
assert.ok(j1939.includes("if(!reachable.has(start))return Infinity"), "Open sections read OL when probes are disconnected");
assert.ok(j1939.includes('if(s.key){n=NaN;unit=" Ω"}'), "Ohms mode is inhibited with key power on");
assert.ok(j1939.includes("s.endTermConnected=!s.endTermConnected"), "End termination state toggles");
assert.ok(j1939.includes("moduleInputOhms=10000000"), "Connected modules contribute a 10 MΩ training input path");
assert.ok(j1939.includes("modules.forEach((_,i)=>{if(!s.off.includes(i))"), "Every connected module contributes to resistance");
assert.ok(j1939.includes("data-i"), "Module identity is available to isolation-state renderer");

// The 3D inline-six engine lab must retain its mechanical cycle and fault-training controls.
const engine3d = await readFile(new URL("../engine-3d.html", import.meta.url), "utf8");
assert.ok(engine3d.includes("three.module.js"));
assert.ok(engine3d.includes("const firingOrder=[1,5,3,6,2,4]"));
assert.ok(engine3d.includes("tdc=[0,120,240,240,120,0]"));
for (const fault of ["injector", "compression", "intake", "exhaust"]) {
  assert.ok(engine3d.includes('data-fault="' + fault + '"'), "Missing 3D engine fault scenario: " + fault);
}
assert.ok(engine3d.includes("crankGroup.rotation.x=rad"));
assert.ok(engine3d.includes("camGroup.rotation.x=camRad"));
assert.ok(engine3d.includes("function renderContribution()"), "Cylinder contribution view is present");
assert.ok(engine3d.includes("fault==='intake'"), "A closed intake valve suppresses normal combustion");
const engineScript = engine3d.split('<script type="module">')[1]?.split("</script>")[0];
assert.ok(engineScript, "3D engine module script is present");
const parseableEngineScript = engineScript.replace(/^import .*?;\s*/gm, "");
assert.doesNotThrow(() => new Script(parseableEngineScript), "3D engine module script parses after its import is removed");
const homepage = await readFile(new URL("../index.html", import.meta.url), "utf8");
assert.ok(!homepage.includes('href="./engine-3d.html"'), "The 3D engine stays inside the Learning Center, not as a separate homepage card");
assert.ok((await readFile(new URL("../virtual-workshop.html",import.meta.url),"utf8")).includes('href="./engine-3d.html"'), "Engine trainer has one Workshop catalog entry");

console.log("IronKnuckle circuit and training regression tests passed.");

// Interim proportional model; not a full loaded network solution.
{const normal=createCircuit({tail:true,brake:true});const half=createCircuit({tail:true,brake:true,nominalVoltage:6.3});for(const point of ["battery","tailSwitchOut","leftTailIn","rightBrakeIn","ground"])assert.ok(Math.abs(half.voltageAt(point)-normal.voltageAt(point)/2)<1e-9);half.setState({powerIsolated:true});assert.ok(Number.isNaN(half.voltageAt("battery")));assert.equal(half.lampIsOn("tail"),false);assert.equal(half.lampIsOn("brake"),false);}

{const c=createCircuit({tail:true});const good=c.voltageAt("leftTailIn")-c.voltageAt("leftGround");// Two identical 2.5 Ω lamps, each with 0.005 Ω feed and return; shared feed 0.026 Ω and shared return 0.005 Ω.
const expectedCurrent=12.6/(0.026+0.005+(2.5+0.005+0.005)/2);
const expectedLoad=expectedCurrent/2*2.5;
assert.ok(Math.abs(good-expectedLoad)<1e-5, `Healthy load: ${good}, expected ${expectedLoad}`);
assert.ok(Math.abs(c.voltageAt("ground")-expectedCurrent*0.005)<1e-5);c.setState({fault:"poorGround"});assert.ok(c.voltageAt("leftGround")>1);assert.ok(c.voltageAt("leftTailIn")-c.voltageAt("leftGround")<good);c.setState({fault:"openTail"});assert.ok(Math.abs(c.voltageAt("leftTailIn"))<1e-6);c.setState({fault:"none",tail:false});assert.ok(Math.abs(c.voltageAt("ground"))<1e-6);}

{const c=createCircuit({tail:true});const healthy=c.lampPowerFraction("tail","right");assert.ok(healthy>0.9);c.setState({fault:"lampOpen"});assert.equal(c.lampIsOn("tail","left"),false);assert.equal(c.lampIsOn("tail","right"),true);c.setState({fault:"poorGround"});assert.ok(c.lampPowerFraction("tail","right")>0&&c.lampPowerFraction("tail","right")<healthy);c.setState({powerIsolated:true});assert.equal(c.lampPowerFraction("tail","right"),0);}

assert.ok(chassis.includes('circuit.lampPowerFraction(kind,side)'));assert.ok(chassis.includes('lamp.style.setProperty("--lamp-power",String(power))'));assert.ok(chassis.includes("!state.powerIsolated&&state.tail&&state.mainFuseGood"));assert.ok(chassis.includes("!state.powerIsolated&&state.brake&&state.mainFuseGood"));

// Execute the actual slider-crank and phase functions extracted from the trainer.
{
 const phaseSource=engineScript.match(/function cycleState\(c,crank\)\{[^\n]+\}/)?.[0];
 assert.ok(phaseSource);
 const phase=new Function("fireOffsets","phases",phaseSource+";return cycleState")({1:0,5:120,3:240,6:360,2:480,4:600},["Power","Exhaust","Intake","Compression"]);
 for(const [i,c] of [1,5,3,6,2,4].entries()){
  for(const [offset,name] of [[0,"Power"],[180,"Exhaust"],[360,"Intake"],[540,"Compression"],[720,"Power"]])assert.equal(phase({index:c},i*120+offset).phase,name);
 }
 const motion=engineScript.match(/const radius=\.48,rodLength=1\.1;\s*const lateral=[^;]+;\s*const stroke=[^;]+;/)?.[0];
 assert.ok(motion);
 const solve=new Function("theta",motion+"return {radius,rodLength,lateral,stroke};");
 for(let deg=0;deg<=720;deg++){
  const theta=deg*Math.PI/180;const {radius,rodLength,lateral,stroke}=solve(theta);
  assert.ok(Math.abs(Math.hypot(stroke+rodLength-radius*Math.cos(theta),lateral)-rodLength)<1e-9);
  assert.ok(Math.abs(stroke)<=radius+1e-9);
 }
 // Check the actual model's crown and valve-face envelope at every crank degree.
 const dimensions=engineScript.match(/const chamberRoof=[^;]+;/)?.[0];
 const crownSource=engineScript.match(/const crown=c\.pistonGroup\.position\.y\+[^;]+;/)?.[0];
 const pistonOffset=Number(engineScript.match(/c\.pistonGroup\.position\.y=([.\d]+)\+stroke;/)?.[1]);
 const liftSource=engineScript.match(/const lift=open\?[^;]+;/)?.[0];
 assert.ok(dimensions&&crownSource&&liftSource&&Number.isFinite(pistonOffset));
 const clearance=new Function("c","p","open",dimensions+crownSource+liftSource+"return {roof:roof-crown,valve:closedValveFace-.04-lift-crown};");
 for(const [i,index] of [1,5,3,6,2,4].entries()){
  for(let deg=0;deg<=720;deg++){
   const p=phase({index},deg),stroke=solve((deg-i*120)*Math.PI/180).stroke;
   const c={pistonGroup:{position:{y:pistonOffset+stroke}}};
   for(const open of [p.phase==="Intake",p.phase==="Exhaust"]){
    const gap=clearance(c,p,open);
    assert.ok(gap.roof>0&&gap.valve>0,`Cylinder ${index} at ${deg}°: ${JSON.stringify(gap)}`);
   }
  }
 }
 assert.ok(Math.abs(solve(0).stroke-.48)<1e-9);
 assert.ok(Math.abs(solve(Math.PI).stroke+.48)<1e-9);
 for(const id of ["engineStart","engineStop","engineState","playbackRate","focusCylinder","soundToggle","engineVolume"])assert.ok(engine3d.includes('id="'+id+'"'),"Missing engine control "+id);
}


// Touch layout must preserve all nine electrical nodes and use the same probe
// placement handler as the desktop schematic. Do not reintroduce a fixed-width SVG.
{
 const svgPoints=[...learningPage.matchAll(/class="probe-point" data-point="([^"]+)"/g)].map(m=>m[1]);
 const touchPoints=[...learningPage.matchAll(/data-bench-point="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(svgPoints.length,9);
 assert.deepEqual(touchPoints,svgPoints);
 assert.equal(new Set(touchPoints).size,9);
 assert.doesNotMatch(learningPage,/\.circuit-board svg\{min-width:620px\}/);
 assert.match(learningPage,/\.circuit-board \.board-layout>svg\{width:100%;min-width:0;max-width:100%/);
 assert.match(learningPage,/\.mobile-probe-points button\{[^}]*min-height:44px/);
 assert.match(await readFile(new URL("../virtual-workshop.html",import.meta.url),"utf8"),/#learningBench/);
 assert.match(learningPage,/id="learningBench"/);
 assert.ok(learningPage.indexOf('id="selectRed"')<learningPage.indexOf('class="circuit-board"'));
 assert.match(learningPage,/placeBenchProbe\(point\.dataset\.point\)/);
 assert.match(learningPage,/placeBenchProbe\(button\.dataset\.benchPoint\)/);
 const handler=learningPage.match(/function placeBenchProbe\(point\)\{[^}]+\}/)?.[0];
 assert.ok(handler);
 const exercise=new Function(handler+';let activeProbe="red",probeRed="battery",probeBlack="negative",updates=0;function benchModel(){updates++}placeBenchProbe("load");activeProbe="black";placeBenchProbe("ground");return {probeRed,probeBlack,updates}');
 assert.deepEqual(exercise(),{probeRed:"load",probeBlack:"ground",updates:2});
}


// Shared mobile layer and in-place expansion: one surface/one model, with
// the same stylesheet across diagnostic and training workspaces.
{
 const mobilePages=["learning.html","engine-3d.html","manual-10-speed.html","amt-transmission.html","diagnostics.html","wiringhound.html","chassis-lab.html","diagnostic-challenge.html","j1939-trainer.html","case-vault.html","technical-library.html","oem-specification-assistant.html","diesel-engine-arena.html"];
 for(const filename of mobilePages){
  const html=await readFile(new URL("../"+filename,import.meta.url),"utf8");
  assert.equal((html.match(/href="\.\/css\/mobile-workspace\.css"/g)||[]).length,1,"Missing or duplicate shared mobile layer: "+filename);
  const expand=[...html.matchAll(/data-ik-expand="([^"]+)"/g)].map(m=>m[1]);
  for(const id of expand)assert.ok(html.includes('id="'+id+'"'),"Missing expansion target: "+filename+" "+id);
  if(expand.length)assert.ok(html.includes('src="./js/expanded-training-view.js"'),"Missing expansion controller: "+filename);
 }
 const expansion=await readFile(new URL("../js/expanded-training-view.js",import.meta.url),"utf8");
 assert.doesNotThrow(()=>new Script(expansion));
 assert.doesNotMatch(expansion,/\.cloneNode\(|\.requestFullscreen\(/,"Expanded view must retain the actual live model and support mobile Safari");
 assert.match(expansion,/event\.key==="Escape"/);
 assert.match(expansion,/target\.setAttribute\("aria-modal","true"\)/);
 assert.match(learningPage,/class="ik-learning-details"/);
 assert.match(learningPage,/id="benchSafetyHint"/);
}


// The touch controls use the original model's node identities and do not
// maintain a second meter state. Exercise the actual helper with a tiny DOM stub.
{
 const source=await readFile(new URL("../js/touch-probes.js",import.meta.url),"utf8");
 const make=tag=>({tag,children:[],attrs:{},value:"",append(...nodes){this.children.push(...nodes)},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this[k]=fn}});
 const root=make("div"),win={},doc={getElementById:id=>id==="touchProbePoints"?root:null,createElement:make};
 new Function("window","document",source)(win,doc);
 const state={red:"battery",black:"negative"},calls=[];
 const control=win.IronKnuckleTouchProbes({container:"touchProbePoints",names:{battery:"Battery positive",negative:"Battery negative",load:"Load"},read:()=>state,place:(lead,point)=>{calls.push([lead,point]);state[lead]=point}});
 const red=root.children[0].children[0],black=root.children[1].children[0];
 assert.equal(red.children.length,3);assert.equal(black.children.length,3);
 control.sync();assert.equal(red.value,"battery");assert.equal(black.value,"negative");
 red.value="load";red.change();assert.deepEqual(calls,[["red","load"]]);
 state.black="battery";control.sync();assert.equal(black.value,"battery");
 for(const file of ["chassis-lab.html","diagnostic-challenge.html","j1939-trainer.html"]){
  const html=await readFile(new URL("../"+file,import.meta.url),"utf8");
  assert.match(html,/id="touchProbePoints"/);
  assert.match(html,/IronKnuckleTouchProbes\(/);
  assert.match(html,/touchProbes\.sync\(\)/);
 }
}


// J1939 reference is 0 V, not 1 V. Check actual solver numerics against
// independent closed-form bounds and disconnected-path behavior.
{
 const src=j1939Script.slice(j1939Script.indexOf("function solveResistance("),j1939Script.indexOf("function measuredResistance("));
 const makeSolver=new Function("s","modules","moduleNodes","moduleInputOhms",src+";return solveResistance");
 const solve=(patch,a,b)=>makeSolver({off:[],fault:"healthy",ecmTermConnected:true,endTermConnected:true,...patch},[0,1,2,3,4,5],[0,1,2,3,4,4],1e7)(a,b);
 // Center to center: 120.1 Ω and 120.2 Ω in parallel, plus high-impedance inputs.
 const expected=1/(1/120.1+1/120.2);
 assert.ok(Math.abs(solve({},2,7)-expected)<0.01);
 assert.ok(Math.abs(solve({},2,7)-solve({},7,2))<1e-8);
 assert.ok(Math.abs(solve({endTermConnected:false},2,7)-120.1)<0.02);
 assert.ok(Math.abs(solve({fault:"shortGround"},2,10)-0.4)<1e-8);
 assert.equal(solve({off:[0,1,2,3,4,5],ecmTermConnected:false,endTermConnected:false},2,7),Infinity);
 assert.ok(Math.abs(solve({fault:"openH",off:[0,1,2,3,4,5],ecmTermConnected:false,endTermConnected:false},0,2)-0.1)<1e-8);
}


// All active interior pages share the homepage-derived identity and artwork.
// The retired mDrive redirect intentionally remains outside the design system.
{
 const families={"diagnostics.html":"diagnostics","wiringhound.html":"diagnostics","learning.html":"learning","case-vault.html":"learning","technical-library.html":"technical","chassis-lab.html":"learning","engine-3d.html":"learning","amt-transmission.html":"learning","manual-10-speed.html":"learning","transmission.html":"learning","diagnostic-challenge.html":"learning","j1939-trainer.html":"learning","diesel-engine-arena.html":"learning","oem-specification-assistant.html":"technical","fault-studio.html":"technical"};
 for(const [filename,family] of Object.entries(families)){
  const html=await readFile(new URL("../"+filename,import.meta.url),"utf8");
  assert.ok(html.includes('data-ik-workspace="'+family+'"'),"Incorrect workspace family: "+filename);
  assert.equal((html.match(/href="\.\/css\/forged-workspace\.css"/g)||[]).length,1,"Missing or duplicate identity stylesheet: "+filename);
  const header=html.match(/<header\b[\s\S]*?<\/header>/)?.[0]||"";
  assert.match(header,/ik-forged-header/);
  assert.match(header,/ik-flagship-emblem/);
  if(filename==="wiringhound.html"){
   assert.match(header,/<span class="ik-flagship-emblem ik-hound-emblem" aria-hidden="true"><img src="\.\/hound\.png" alt=""/,"WiringHound must use the cropped brand PNG");
   const artwork=await readFile(new URL("../hound.png",import.meta.url));
   assert.equal(artwork.subarray(0,8).toString("hex"),"89504e470d0a1a0a","WiringHound emblem must be a valid PNG");
  }else{
   const artwork=header.match(/src="(\.\/assets\/[^"]+-emblem\.svg)"/)?.[1];
   assert.ok(artwork,"Missing emblem: "+filename);
   assert.ok((await readFile(new URL("../"+artwork.slice(2),import.meta.url),"utf8")).includes("<svg"));
  }
 }
 const css=await readFile(new URL("../css/forged-workspace.css",import.meta.url),"utf8");
 assert.match(css,/--ik-brand-accent:#ffb34d/);
 assert.match(css,/--ik-brand-accent:#91d8b1/);
 assert.match(css,/--ik-brand-accent:#ffbd69/);
 assert.doesNotMatch(homepage,/data-ik-workspace=/,"Do not opt the approved homepage into interior styling");
}


// Academy progress is an honest count of distinct correct quick checks.
{
 const source=await readFile(new URL("../js/academy-progress.js",import.meta.url),"utf8");
 const win={};new Function("window",source)(win);
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const create=win.IronKnuckleAcademyProgress.createProgress;
 const p=create(storage,["basic","voltage","drop"]);
 assert.equal(p.count,0);assert.equal(p.last,null);
 assert.equal(p.answer("basic",false),false);assert.equal(p.count,0);
 assert.equal(p.answer("unknown",true),false);
 p.visit("voltage");assert.equal(p.count,0);
 p.answer("voltage",true);p.answer("voltage",true);assert.equal(p.count,1);
 const resumed=create(storage,["basic","voltage","drop"]);
 assert.equal(resumed.last,"voltage");assert.equal(resumed.count,1);
 assert.equal(resumed.has("voltage"),true);
 assert.equal(create(storage,["basic"]).count,0);
 const beforeRefresh=create(storage,["basic","voltage","drop"]);const anotherTab=create(storage,["basic","voltage","drop"]);anotherTab.answer("basic",true);assert.equal(beforeRefresh.count,1);const rawBefore=map.get("ironknuckle.academy.quickchecks.v1");beforeRefresh.refresh();assert.equal(beforeRefresh.count,2);assert.equal(beforeRefresh.has("basic"),true);assert.equal(beforeRefresh.nextIncomplete,"drop");assert.equal(map.get("ironknuckle.academy.quickchecks.v1"),rawBefore);beforeRefresh.refresh();assert.equal(beforeRefresh.count,2);
 const unavailable=create(undefined,["basic"]);
 assert.equal(unavailable.visit("basic"),false);assert.equal(unavailable.answer("basic",true),false);assert.equal(unavailable.count,1);unavailable.refresh();assert.equal(unavailable.count,1);
 assert.match(learningPage,/Practice only — not certification/);
 assert.match(learningPage,/id="academyResume"/);
}


// Academy navigation preserves deep links while separating learning, practice and cases.
{
 const nav=await readFile(new URL("../js/academy-navigation.js",import.meta.url),"utf8");
 const win={};new Function("window",nav)(win);const resolve=win.IronKnuckleAcademyNavigation.resolve;
 const preview=await readFile(new URL("../scripts/build-hosting-preview.mjs",import.meta.url),"utf8");
 assert.ok(preview.includes('"js/academy-navigation.js"'),"Academy navigation must be explicitly included in the controlled preview");
 assert.ok(preview.includes('"js/academy-activities.js"'),"Academy activities must be explicitly included in the controlled preview");
 for(const [query,hash,view,system] of [["","","home","electrical"],["?view=subjects","","home","electrical"],["?view=paths&track=network&level=intermediate","","paths","electrical"],["?view=progress","","progress","electrical"],["?lesson=drop","","lesson","electrical"],["?system=electrical","","curriculum","electrical"],["?system=electrical","#learningBench","meter","electrical"],["","#learningBench","meter","electrical"],["?system=aftertreatment","#moduleExplorer","system","aftertreatment"],["?view=practice&system=differential","#moduleExplorer","practice","differential"],["?system=differential","#moduleExplorer","practice","differential"],["?system=differential","","system","differential"],["?system=transmission","","system","transmission"]])assert.deepEqual(resolve(query,hash),{view,system});
 const workshop=await readFile(new URL("../virtual-workshop.html",import.meta.url),"utf8");
 const challenges=await readFile(new URL("../academy-challenges.html",import.meta.url),"utf8");
 const destinations=html=>[...html.matchAll(/class="ik-workshop-bay" href="([^"]+)"/g)].map(m=>m[1]);
 const practice=destinations(workshop),cases=destinations(challenges);
 assert.equal(practice.length,9);assert.equal(cases.length,3);
 assert.equal(new Set([...practice,...cases]).size,12);
 assert.doesNotMatch(workshop,/system=aftertreatment/,"Do not duplicate a system lesson as a workshop bay");
 for(const href of [...practice,...cases])assert.ok((await readFile(new URL(href,new URL("../virtual-workshop.html",import.meta.url)),"utf8")).includes("<html"),"Missing destination: "+href);
 for(const page of ["engine-3d.html","manual-10-speed.html","amt-transmission.html","chassis-lab.html","j1939-trainer.html","aftertreatment-trainer.html"]){
  const html=await readFile(new URL("../"+page,import.meta.url),"utf8");
  assert.match(html,/<a class="back" href="\.\/learning\.html">ACADEMY<\/a><a class="back" href="\.\/virtual-workshop\.html">WORKSHOP<\/a>/);
 }
 for(const page of ["diesel-engine-arena.html","diagnostic-challenge.html","academy-multi-fault.html"]){
  assert.match(await readFile(new URL("../"+page,import.meta.url),"utf8"),/<a class="back" href="\.\/academy-challenges\.html">CHALLENGES<\/a>/);
 }
 assert.ok(!academyHtml.includes('>Browse subjects</a>'));
 assert.ok(academyHtml.includes('href="./virtual-workshop.html"'));
 assert.ok(academyHtml.includes('href="./academy-challenges.html"'));
 assert.doesNotMatch(homepage,/href="\.\/chassis-lab\.html"/);
 assert.doesNotMatch(homepage,/virtual-workshop\.html/);
 assert.match(workshop,/simulated faults only/i);
}


// The Academy requests pinned 3D dependencies only on differential entry.
{
 const module=academyDifferential;
 assert.doesNotThrow(()=>new Script(module));
 assert.doesNotMatch(module,/^\s*import\s+(?:\*|\{)/m);
 assert.match(module,/import\("https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.161\.0\/build\/three\.module\.js"\)/);
 assert.match(module,/async function initDifferential3D\(\)/);
 assert.match(module,/if\(!stage\.isConnected\)return;/);
 assert.match(module,/controls\.dispose\(\)/);
 assert.match(module,/geometries\.forEach\(g=>g\.dispose\(\)\)/);
 assert.match(module,/document\.hidden\|\|!stage\.getClientRects\(\)\.length/);
}


// Procedural diesel audio: crank timing, selected-cylinder strength and transient shape.
{
 const {dieselFireInterval,dieselCylinderStrength,synthesizeDieselPulse,dieselTurboTone}=await import("../js/diesel-combustion-audio.js");
 assert.equal(dieselTurboTone(900,0).gain,0);
 assert.equal(dieselTurboTone(900,.8,true,true).gain,0);
 assert.equal(dieselTurboTone(900,.8,false,false).gain,0);
 assert.ok(dieselTurboTone(1800,1).frequency>dieselTurboTone(600,.25).frequency);
 assert.ok(dieselTurboTone(1800,1).gain>dieselTurboTone(600,.25).gain);
 assert.equal(dieselFireInterval(600),1/30);
 assert.equal(dieselFireInterval(1200),1/60);
 assert.equal(dieselFireInterval(180),1/9);
 assert.equal(dieselCylinderStrength("injector",3,3),0);
 assert.equal(dieselCylinderStrength("injector",1,3),1);
 assert.equal(dieselCylinderStrength("compression",3,3),.35);
 const rms=a=>Math.sqrt(a.reduce((sum,x)=>sum+x*x,0)/a.length);
 for(const rate of [44100,48000]){
  const idle=synthesizeDieselPulse(rate,0),loaded=synthesizeDieselPulse(rate,1),starter=synthesizeDieselPulse(rate,0,true);
  assert.equal(idle.length,Math.round(rate*.095));
  assert.ok(idle.every(Number.isFinite));
  assert.equal(Math.abs(idle[0]),0);assert.equal(Math.abs(idle.at(-1)),0);
  assert.ok(Math.max(...loaded.map(Math.abs))<1);
  assert.ok(rms(loaded)>rms(idle));
  assert.ok(rms(starter)<rms(idle));
  assert.ok(rms(idle.slice(0,Math.round(rate*.012)))>rms(idle.slice(-Math.round(rate*.012)))*3,"Transient must decay rather than behave as continuous oscillator");
 }
 assert.match(engine3d,/createDieselAudio\(new Audio\(\),firingOrder\)/);
 assert.match(engine3d,/rpm,fault,selected,volume,load/);
 assert.doesNotMatch(engine3d,/pulse\.type='sawtooth'/);
}

// Shared activity progress does not count visits, wrong answers or duplicate completions.
{
 const win={};new Function("window",await readFile(new URL("../js/academy-progress.js",import.meta.url),"utf8"))(win);
 new Function("window",await readFile(new URL("../js/academy-activities.js",import.meta.url),"utf8"))(win);
 const api=win.IronKnuckleAcademyProgress,model=win.IronKnuckleAcademyActivities,map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 assert.deepEqual(api.overview(storage),{electrical:0,network:0,aftertreatment:0,lighting:0,diesel:0});
 assert.equal(api.recordActivity(storage,"j1939-termination",false),false);
 assert.equal(api.recordActivity(storage,"unknown",true),false);
 assert.equal(api.recordActivity(storage,"j1939-termination",true),true);
 api.recordActivity(storage,"j1939-termination",true);api.recordActivity(storage,"aftertreatment-sensor",true);api.recordActivity(storage,"diesel-supply-case",true);
 map.set("ironknuckle.challenge.practice.v1",JSON.stringify(["openTail","openTail","invalid"]));
 api.createProgress(storage,["basic","parallel","voltage","resistance","drop","isolate"]).answer("basic",true);
 assert.deepEqual(api.overview(storage),{electrical:1,network:1,aftertreatment:1,lighting:1,diesel:1});
 assert.equal(api.recordActivity(undefined,"diesel-supply-case",true),false);
 assert.equal(model.idealTermination(true,true),60);assert.equal(model.idealTermination(true,false),120);assert.equal(model.idealTermination(false,true),120);assert.equal(model.idealTermination(false,false),Infinity);
 assert.equal(api.createProgress(storage,["basic","parallel","voltage","resistance","drop","isolate"]).nextIncomplete,"parallel");
 assert.deepEqual(model.idealLoads("parallel",true),{current:4,a:12,b:12});assert.deepEqual(model.idealLoads("parallel",false),{current:2,a:12,b:0});assert.deepEqual(model.idealLoads("series",true),{current:1,a:6,b:6});assert.deepEqual(model.idealLoads("series",false),{current:0,a:0,b:0});assert.equal(model.idealVoltageDrop(0,true).drop,0);assert.equal(model.idealVoltageDrop(3,true).drop,4);assert.equal(model.idealVoltageDrop(3,false).drop,0);
 for(const [system,ids] of Object.entries({"engine":["air","turbo","charge-air-cooler","intake","injector","piston","crank","camshaft","rocker","intake-valve","exhaust-valve","cooling","oil","exhaust"],"aftertreatment":["engineout","egt1","egt-dpf-in","egt-dpf-out","egt-scr-out","doc","dpf","def","scr","nox","egt2","outlet"],"transmission":["bell","input","counter","main","collar","output","oil"],"differential":["housing","hog","driveshaft","pinion","ring","carrier","spider","axles","bearings"]}))for(const id of ids){const check=model.componentCheck(system,id);assert.ok(check&&check.question&&check.answers[check.correct]===check.explanation,system+"/"+id);}
 assert.equal(model.componentCheck("engine","unknown"),null);
 for(const id of ["basic","parallel","voltage","resistance","drop","isolate","engine","aftertreatment","transmission","differential","axlePractice"]){const steps=model.visualGuide(id);assert.equal(steps.length,3,id);for(const step of steps)assert.ok(step.length<=65,id+" instruction too long");}
 assert.match(model.visualGuide("resistance").join(" "),/verify de-energized/);assert.match(model.visualGuide("isolate").join(" "),/Power down/);
 assert.deepEqual(model.visualGuide("unknown"),[]);
 assert.equal(model.network.length,3);assert.equal(Object.keys(model.scenarios).length,3);for(const item of model.network){assert.equal(item.answers.length,3);assert.equal(new Set(item.answers).size,3);}
 assert.deepEqual(Object.keys(model.networkInstruction),model.network.map(item=>item.id));assert.deepEqual(Object.keys(model.networkApplicationChecks),model.network.map(item=>item.id));assert.deepEqual(Object.keys(model.afterApplicationChecks).sort(),Object.keys(model.scenarios).sort());for(const bank of [model.networkApplicationChecks,model.afterApplicationChecks])for(const [question,options,correct,feedback] of Object.values(bank)){assert.ok(question&&options.length===3&&new Set(options).size===3&&options[correct]&&feedback.length===3&&feedback.every(Boolean));}assert.deepEqual(Object.keys(model.networkTeachingModels),model.network.map(item=>item.id));const expectedNetworkCases={"j1939-termination":["both","one","none","extra"],"j1939-isolation":["single","shared","missing"],"j1939-interpretation":["static","pgn","dtc"]};for(const [key,modelData] of Object.entries(model.networkTeachingModels)){assert.deepEqual(modelData.cases.map(item=>item.id),expectedNetworkCases[key],key);for(const item of modelData.cases)assert.ok(item.readings.length>=3&&item.choices[item.correct]&&item.reason);}const extraTermination=model.networkTeachingModels["j1939-termination"].cases.find(item=>item.id==="extra");assert.equal(extraTermination.readings[1][1],"40 Ω");assert.match(extraTermination.choices[extraTermination.correct],/installed topology/);assert.match(extraTermination.reason,/not a confirmed fault/);
 assert.deepEqual(Object.keys(model.networkLessonDetail),model.network.map(item=>item.id));for(const detail of Object.values(model.networkLessonDetail))assert.ok(detail.prompt&&detail.reason&&detail.visual);
 for(const lesson of Object.values(model.networkInstruction)){for(const key of ["title","objective","example","verify"])assert.ok(typeof lesson[key]==="string"&&lesson[key].trim().length>0);assert.equal(lesson.steps.length,3);assert.ok(lesson.steps.every(step=>step.length===2&&step.every(x=>typeof x==="string"&&x.trim().length>0)))}
 const networkLessonPage=await readFile(new URL("../academy-j1939.html",import.meta.url),"utf8");for(const id of ["networkLessonTitle","networkObjective","networkComponentIntro","networkLessonSteps","networkWorkedExample","networkVerification"])assert.equal(networkLessonPage.split('id="'+id+'"').length,2);assert.match(networkLessonPage,/href="\.\/j1939-trainer\.html"/);
 assert.deepEqual(Object.keys(model.afterInstruction).sort(),Object.keys(model.scenarios).sort());
 assert.deepEqual(Object.keys(model.afterLessonDetail).sort(),Object.keys(model.scenarios).sort());assert.deepEqual(Object.keys(model.afterTeachingModels).sort(),Object.keys(model.scenarios).sort());const expectedAfterCases={restriction:["low","high","loaded","recurring"],sensor:["baseline","offset","operating"],dosing:["conversion","delivery","invalid"]};for(const [key,teaching] of Object.entries(model.afterTeachingModels)){assert.deepEqual(teaching.cases.map(item=>item.key),expectedAfterCases[key],key);for(const item of teaching.cases){assert.ok(item.readings.length>=3&&item.choices[item.correct]&&item.reason);}}const recurring=model.afterTeachingModels.restriction.cases.find(item=>item.key==="recurring");assert.deepEqual(recurring.readings.slice(1).map(row=>row[1]),["14 kPa","3 kPa","13 kPa"]);assert.match(recurring.choices[recurring.correct],/engine-out soot production/);assert.match(recurring.reason,/recurrence shows the concern is not resolved/);for(const detail of Object.values(model.afterLessonDetail))for(const field of ["objective","concept","example","focus"])assert.ok(detail[field]);
 for(const lesson of Object.values(model.afterInstruction))for(const field of ["title","principle","observe","why","retry","verify"])assert.ok(typeof lesson[field]==="string"&&lesson[field].trim().length>(field==="title"?0:20),field+" instruction missing");
 const afterLab=await readFile(new URL("../aftertreatment-trainer.html",import.meta.url),"utf8");for(const id of ["afterLessonTitle","afterComponentIntro","afterOptionalReference","afterConcept","afterLessonObserve","afterSafety"])assert.equal(afterLab.split('id="'+id+'"').length,2);assert.match(afterLab,/href="\.\/learning\.html\?system=aftertreatment"/);
 
 for(const item of [...model.network,...Object.values(model.scenarios)])assert.ok(item.answers[item.correct]);
 for(const p of ["academy-j1939.html","aftertreatment-trainer.html"])assert.match(await readFile(new URL("../"+p,import.meta.url),"utf8"),/academy-activities\.js/);
}

// Paths reference real destinations, never invent unavailable levels or count page visits as skills.
{
 const pathWindow={};new Function("window",await readFile(new URL("../js/academy-paths.js",import.meta.url),"utf8"))(pathWindow);
 const model=pathWindow.IronKnuckleAcademyPaths;
 assert.equal(model.tracks.length,6);assert.match(model.tracks.find(t=>t.id==="engine").levels.foundation[0][1],/^Eight ordered lessons/);assert.deepEqual(Object.fromEntries(Object.entries(model.outlines).map(([k,v])=>[k,v.length])),{engine:8,aftertreatment:3,transmission:6,differential:5,network:3});for(const [track,units] of Object.entries(model.outlines)){const seen=new Set();for(const [id,title,desc] of units){assert.ok(id&&title&&desc&&!seen.has(id));seen.add(id);const url=model.unitHref(track,id);assert.ok((await readFile(new URL("../"+url.split(/[?#]/)[0].replace(/^\.\//,""),import.meta.url),"utf8")).length>100);}}
 assert.equal(model.resolve("?track=invalid&level=invalid").track.id,"electrical");
 assert.equal(model.resolve("?track=engine&level=advanced").level,"foundation");
 assert.equal(model.resolve("?track=electrical&level=advanced").level,"advanced");
 const destinations=new Set();
 for(const track of model.tracks){assert.ok(track.levels.foundation.length);assert.ok(track.levels.intermediate.length);for(const activities of Object.values(track.levels))for(const [title,desc,url] of activities){assert.ok(title&&desc);assert.ok(!destinations.has(url),"Duplicate path destination "+url);destinations.add(url);assert.ok((await readFile(new URL("../"+url.split(/[?#]/)[0].replace(/^\.\//,""),import.meta.url),"utf8")).length>100);}}
 assert.ok((await readFile(new URL("../scripts/build-hosting-preview.mjs",import.meta.url),"utf8")).includes('"js/academy-paths.js"'));
}

// Component cutaways have distinct state visuals and explicit conceptual scope.
{
 const w={};new Function("window",await readFile(new URL("../js/academy-component-visuals.js",import.meta.url),"utf8"))(w);const model=w.IronKnuckleComponentVisuals;
 assert.equal(model.models.length,6);assert.equal(model.get("engine","unknown"),null);
 for(const item of model.models){assert.equal(model.get(item.system,item.id),item);assert.equal(item.states.length,2);assert.equal(item.parts.length,3);const a=model.diagram(item,0),b=model.diagram(item,1);assert.match(a,/role="img"/);assert.notEqual(a,b);assert.ok(item.states.every(s=>s.action&&s.result));assert.throws(()=>model.diagram(item,2),RangeError)}
 assert.ok((await readFile(new URL("../scripts/build-hosting-preview.mjs",import.meta.url),"utf8")).includes('"js/academy-component-visuals.js"'));
}

// Identical symptoms have distinct independent evidence; verification requires collection and correct interpretation.
{
 const win={};new Function("window",await readFile(new URL("../js/academy-live-data.js",import.meta.url),"utf8"))(win);const lab=win.IronKnuckleLiveData;
 assert.equal(lab.families.length,4);assert.equal(lab.get("unknown",0),null);
 for(const id of ["fuel","boost","dpf","sensor"])assert.equal(lab.initialFamily("?system="+id),id);
 assert.equal(lab.initialFamily("?system=unknown"),"fuel");assert.equal(lab.initialFamily(""),"fuel");
 for(const family of lab.families){assert.equal(family.cases.length,2);assert.deepEqual(family.cases[0].actual,family.cases[1].actual);assert.notEqual(family.cases[0].correct,family.cases[1].correct);
 for(let i=0;i<2;i++){const run=lab.session(family.id,i);assert.equal(run.verify(),false);assert.equal(run.observe(0),false);assert.equal(run.answer(run.scenario.correct),false);while(!run.captured)run.step();assert.equal(run.ready,false);assert.equal(run.observe(0),true);assert.equal(run.observe(0),true);assert.equal(run.ready,false);assert.equal(run.observe(1),true);assert.equal(run.ready,true);assert.equal(run.answer((run.scenario.correct+1)%3),false);assert.equal(run.verify(),false);assert.equal(run.answer(run.scenario.correct),true);assert.equal(run.verify(),true);assert.equal(run.verify(),false);assert.equal(run.verified,true);}}
}

// Multiple symptoms do not establish the number of failures. Recheck both functions after every correction.
{
 const win={};new Function("window",await readFile(new URL("../js/academy-multi-fault.js",import.meta.url),"utf8"))(win);const lab=win.IronKnuckleMultiFault;
 assert.equal(lab.cases.length,3);assert.throws(()=>lab.session(3),RangeError);
 const gather=s=>{for(let i=0;i<3;i++)assert.ok(s.observe(i));assert.equal(s.ready,true)};
 const repair=(s,id)=>{assert.equal(s.repair(id).ok,true);assert.equal(s.evidence.length,0);assert.equal(s.repair(id).ok,false);assert.equal(s.observe(0),null);return s.retest()};
 for(let i=0;i<3;i++){const s=lab.session(i);assert.deepEqual(s.symptoms(),{tail:false,brake:false});assert.equal(s.retest(),null);assert.equal(s.repair("feed").ok,false);gather(s);
 if(i===0){assert.equal(s.repair("tail").ok,false);assert.deepEqual(repair(s,"feed"),{tail:true,brake:true})}
 if(i===1){assert.equal(s.repair("feed").ok,false);assert.deepEqual(repair(s,"tail"),{tail:true,brake:false});assert.equal(s.verified,false);gather(s);assert.deepEqual(repair(s,"brake"),{tail:true,brake:true})}
 if(i===2){assert.equal(s.repair("tail").ok,false);assert.deepEqual(repair(s,"feed"),{tail:false,brake:true});assert.equal(s.verified,false);assert.equal(s.repair("tail").ok,false);gather(s);assert.deepEqual(repair(s,"tail"),{tail:true,brake:true})}
 assert.equal(s.verified,true);assert.equal(s.retest(),null);assert.equal(s.repaired,i===0?1:2);}
}

// Skill Passport retains previous records, counts distinct assessments only and ignores unknown/corrupt values.
{
 const w={};for(const name of ["academy-progress","academy-activities","academy-live-data","academy-multi-fault"])new Function("window",await readFile(new URL("../js/"+name+".js",import.meta.url),"utf8"))(w);
 const api=w.IronKnuckleAcademyProgress,map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 assert.equal(api.lastLesson(storage),null);assert.equal(api.rememberLesson(storage,"engine","invalid"),false);assert.equal(api.rememberLesson(storage,"engine","airflow"),true);assert.equal(api.lastLesson(storage).track,"engine");assert.equal(api.lastLesson(storage).id,"airflow");assert.equal(api.lessonPassed(storage,"engine","airflow"),false);const visit=api.createProgress(storage,api.electricalIds);visit.visit("basic");assert.equal(api.lastLesson(storage).id,"airflow");assert.equal(api.rememberLesson(storage,"electrical","basic"),true);assert.equal(api.lastLesson(storage).id,"basic");map.delete("ironknuckle.academy.quickchecks.v1");
 const initial=api.passport(storage);assert.deepEqual(initial.knowledge,{count:0,total:83});assert.deepEqual(initial.practice,{count:0,total:23});assert.equal(initial.groups.length,14);assert.deepEqual(initial.sections.map(({id,count,total})=>[id,count,total]),[["lessons",0,44],["simulations",0,20],["reference",0,42]]);assert.equal(initial.nextLearning.id,"electrical");assert.deepEqual(initial.sections.find(s=>s.id==="lessons").groups.map(g=>g.id),["electrical","engine-lessons","aftertreatment","transmission-lessons","differential-lessons","network"]);const sequenceMap=new Map(),sequenceStorage={getItem:k=>sequenceMap.get(k),setItem:(k,v)=>sequenceMap.set(k,v)};const foundation=api.createProgress(sequenceStorage,api.electricalIds);for(const id of api.electricalIds)foundation.answer(id,true);assert.equal(api.passport(sequenceStorage).nextLearning.id,"engine-lessons");for(const id of ["four-strokes","valve-timing","valve-train","airflow","fuel-delivery","boost","cooling-lubrication","no-start"])api.recordAssessment(sequenceStorage,"lesson:engine:"+id,true);assert.equal(api.passport(sequenceStorage).nextLearning.id,"aftertreatment");
 assert.equal(api.recordAssessment(storage,"component:engine:turbo",false),false);assert.equal(api.recordAssessment(storage,"lesson:engine:four-strokes",false),false);assert.equal(api.assessed(storage,"lesson:engine:four-strokes"),false);assert.equal(api.recordAssessment(storage,"lesson:engine:unknown",true),false);assert.equal(api.recordAssessment(storage,"component:engine:unknown",true),false);
 assert.equal(api.recordAssessment(undefined,"component:engine:turbo",true),false);
 api.createProgress(storage,["basic","parallel","voltage","resistance","drop","isolate"]).answer("basic",true);api.recordActivity(storage,"j1939-termination",true);api.recordActivity(storage,"aftertreatment-sensor",true);
 assert.equal(api.recordAssessment(storage,"component:engine:turbo",true),true);assert.equal(api.recordAssessment(storage,"component:engine:turbo",true),true);assert.equal(api.assessed(storage,"component:engine:turbo"),true);
 for(const family of w.IronKnuckleLiveData.families)for(const scenario of family.cases)assert.equal(api.recordAssessment(storage,"live:"+scenario.id,true),true);
 for(const scenario of w.IronKnuckleMultiFault.cases)assert.equal(api.recordAssessment(storage,"multi:"+scenario.id,true),true);
 assert.deepEqual(api.passport(storage).knowledge,{count:3,total:83});assert.deepEqual(api.passport(storage).practice,{count:12,total:23});assert.deepEqual(api.passport(storage).sections.map(({id,count,total})=>[id,count,total]),[["lessons",3,44],["simulations",11,20],["reference",1,42]]);
 const groups={"engine":["air","turbo","charge-air-cooler","intake","injector","piston","crank","camshaft","rocker","intake-valve","exhaust-valve","cooling","oil","exhaust"],"aftertreatment":["engineout","egt1","egt-dpf-in","egt-dpf-out","egt-scr-out","doc","dpf","def","scr","nox","egt2","outlet"],"transmission":["bell","input","counter","main","collar","output","oil"],"differential":["housing","hog","driveshaft","pinion","ring","carrier","spider","axles","bearings"]};for(const [system,ids] of Object.entries(groups))for(const id of ids){assert.ok(w.IronKnuckleAcademyActivities.componentCheck(system,id));assert.equal(api.recordAssessment(storage,"component:"+system+":"+id,true),true)}
 assert.equal(api.passport(storage).knowledge.count,44);assert.equal(api.passport(storage).sections.find(s=>s.id==="lessons").count,3);assert.equal(api.passport(storage).sections.find(s=>s.id==="reference").count,42);const expanded=api.createProgress(storage,["basic","ohms-law","electrical-power","parallel","protection","relay","voltage","resistance","drop","isolate","battery","starting","charging","sensors","actuators","schematics","current","pwm","electrical-case"]);assert.equal(expanded.count,1);assert.equal(expanded.has("electrical-power"),false);assert.equal(expanded.total,19);assert.equal(expanded.answer("pwm",false),false);assert.equal(expanded.answer("pwm",true),true);assert.equal(api.passport(storage).knowledge.count,45);map.set("ironknuckle.academy.passport.v1","not json");assert.equal(api.passport(storage).knowledge.count,3);assert.equal(api.passport(storage).practice.count,1);
}

// Academy landing: retain route contracts and use actual passport assessments.
const dashboardHome=await readFile(new URL("../js/academy-course-home.js",import.meta.url),"utf8");
const dashboardCSS=await readFile(new URL("../css/academy-dashboard.css",import.meta.url),"utf8");
assert.doesNotThrow(()=>new Script(dashboardHome));
assert.equal((academyHtml.match(/data-course-group=/g)||[]).length,6);
for(const id of ["electrical","engine","aftertreatment","transmission","differential","network"]){const art=await readFile(new URL("../assets/academy-"+id+".svg",import.meta.url),"utf8");assert.match(art,/<svg[^>]*viewBox=/);assert.ok(academyHtml.includes("./assets/academy-"+id+".svg"))}
assert.match(dashboardHome,/api\.passport\(storage\)/);assert.match(dashboardCSS,/prefers|@media\(max-width:560px\)/);assert.match(academyHtml,/id="academyCourseBrief"/);

const academyPreviewManifest=await readFile(new URL('../scripts/build-hosting-preview.mjs',import.meta.url),'utf8');
for(const file of ["assets/academy-electrical.svg","assets/academy-engine.svg","assets/academy-aftertreatment.svg","assets/academy-transmission.svg","assets/academy-differential.svg","assets/academy-network.svg","assets/academy-truck.svg","css/academy-dashboard.css"])assert.ok(academyPreviewManifest.includes(JSON.stringify(file)), 'Missing Academy preview asset: '+file);
assert.match(academyHtml, /class="ik-workshop-launch" href="\.\/virtual-workshop\.html"/);

// Diesel lesson entry reuses the system explorer rather than a second course page.
const dieselUnitPath=await readFile(new URL("../js/academy-paths.js",import.meta.url),"utf8");
assert.match(dieselUnitPath,/system=engine&unit=four-strokes/);
assert.match(academyExplorer,/dieselUnitIds=\["four-strokes","valve-timing","valve-train","airflow","fuel-delivery","boost","cooling-lubrication","no-start"\]/);
assert.match(academyExplorer,/Diesel lesson navigation/);
assert.match(academyExplorer,/dieselLessonReference/);

// Transmission units use the existing explorer, one renderer and existing labs.
const transmissionData=JSON.parse(academyExplorer.match(/const transmissionLessons=(\[[^\n]+\]);/)[1]);
assert.deepEqual(transmissionData.map(l=>l.id),["torque-flow","gear-ratios","gear-engagement","range-splitter","amt-control","diagnostic-reasoning"]);
for(const l of transmissionData){assert.ok(l.title&&l.objective&&l.steps.length>=3&&l.parts.length&&l.exercise.length===2);assert.ok(["./manual-10-speed.html","./amt-transmission.html"].includes(l.lab[0]));}
assert.match(dieselUnitPath,/system=transmission&unit=torque-flow/);

// Drivetrain adds lesson metadata to the existing curriculum, not a second lesson array.
const drivelineData=JSON.parse(academyExplorer.match(/const drivelineLessons=(\[[^\n]+\]);/)[1]);
assert.deepEqual(drivelineData.map(l=>l.id),["final-drive","differential-action","vibration","gear-noise","lubrication"]);
for(const l of drivelineData)assert.ok(l.title&&l.objective&&l.steps.length>=3&&l.parts.length&&l.exercise.length===2);
assert.match(dieselUnitPath,/system=differential&unit=final-drive/);

// Diesel teaching visuals share the original valve-state model; no parallel timing implementation.
assert.match(academyExplorer,/IronKnuckleEngineCycle\.getValveState\(angle\)/);assert.match(academyExplorer,/state\.angle\/2/);assert.match(academyExplorer,/mountDieselAirPath\(section\.querySelector/);

// Diesel evidence cases are formative and reuse the existing unit renderer.
const dieselEvidenceData=JSON.parse(academyExplorer.match(/const dieselEvidenceModels=(\{[^\n]+\});/)[1]);assert.deepEqual(Object.keys(dieselEvidenceData),["fuel-delivery","boost","cooling-lubrication","no-start"]);for(const model of Object.values(dieselEvidenceData)){assert.ok(model.title&&model.intro&&model.cases.length>=3);for(const item of model.cases){assert.equal(item.nodes.length,item.values.length);assert.ok(item.highlight>=0&&item.highlight<item.nodes.length);assert.ok(item.choices[item.correct]&&item.reason&&item.question)}}

const transmissionEvidenceData=JSON.parse(academyExplorer.match(/const transmissionEvidenceModels=(\{[^\n]+\});/)[1]);assert.deepEqual(Object.keys(transmissionEvidenceData),["gear-engagement","range-splitter","amt-control","diagnostic-reasoning"]);for(const model of Object.values(transmissionEvidenceData)){assert.equal(model.cases.length,3);for(const item of model.cases){assert.equal(item.nodes.length,item.values.length);assert.ok(item.highlight>=0&&item.highlight<item.nodes.length&&item.choices[item.correct]&&item.reason)}}

const drivelineEvidenceData=JSON.parse(academyExplorer.match(/const drivelineEvidenceModels=(\{[^\n]+\});/)[1]);assert.deepEqual(Object.keys(drivelineEvidenceData),["vibration","gear-noise","lubrication"]);for(const model of Object.values(drivelineEvidenceData)){assert.equal(model.cases.length,3);for(const item of model.cases){assert.equal(item.nodes.length,item.values.length);assert.ok(item.highlight>=0&&item.highlight<item.nodes.length&&item.choices[item.correct]&&item.reason)}}

const dieselCheckData=JSON.parse(academyExplorer.match(/const dieselLessonChecks=(\{[^\n]+\});/)[1]);assert.deepEqual(Object.keys(dieselCheckData),["four-strokes","valve-timing","valve-train","airflow","fuel-delivery","boost","cooling-lubrication","no-start"]);for(const items of Object.values(dieselCheckData)){assert.equal(items.length,2);for(const [question,options,correct,feedback] of items){assert.ok(question&&options.length===3&&new Set(options).size===3&&options[correct]&&feedback.length===3&&feedback.every(Boolean))}}

for(const [dataName,ids] of [["transmissionLessonChecks",["torque-flow","gear-ratios","gear-engagement","range-splitter","amt-control","diagnostic-reasoning"]],["drivelineLessonChecks",["final-drive","differential-action","vibration","gear-noise","lubrication"]]]){const data=JSON.parse(academyExplorer.match(new RegExp("const "+dataName+"=(\\{[^\\n]+\\});"))[1]);assert.deepEqual(Object.keys(data),ids);for(const items of Object.values(data)){assert.equal(items.length,2);for(const [question,options,correct,feedback] of items)assert.ok(question&&options.length===3&&new Set(options).size===3&&options[correct]&&feedback.length===3&&feedback.every(Boolean))}}

const electricalApplicationData=JSON.parse(academyElectrical.match(/const electricalApplicationChecks=(\{[^\n]+\});/)[1]);assert.deepEqual(Object.keys(electricalApplicationData),["basic","ohms-law","electrical-power","parallel","protection","relay","voltage","resistance","drop","isolate","battery","starting","charging","sensors","actuators","schematics","current","pwm","electrical-case"]);for(const [question,options,correct,feedback] of Object.values(electricalApplicationData)){assert.ok(question&&options.length===3&&new Set(options).size===3&&options[correct]&&feedback.length===3&&feedback.every(Boolean));}assert.match(academyElectrical,/if\(!principleCorrect\|\|!applicationCorrect\)/);


// Exercise every curriculum identifier through the actual progress API, without
// treating visits, rejected answers, repeated answers or component checks as new lessons.
{
 const w={};
 for(const file of ["academy-progress.js","academy-paths.js"])new Function("window",await readFile(new URL("../js/"+file,import.meta.url),"utf8"))(w);
 const api=w.IronKnuckleAcademyProgress,paths=w.IronKnuckleAcademyPaths;
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const key="ironknuckle.academy.quickchecks.v1";
 // A subset progress writer with no local last lesson must not erase the legacy resume.
 const legacy=api.createProgress(storage,api.electricalIds);
 legacy.visit("voltage");
 api.createProgress(storage,["basic"]).answer("basic",true);
 assert.equal(api.lastLesson(storage).id,"voltage");
 values.delete(key);
 const order=["electrical","engine","aftertreatment","transmission","differential","network"];
 const groupIds=["electrical","engine-lessons","aftertreatment","transmission-lessons","differential-lessons","network"];
 const lessonTotal=()=>api.passport(storage).sections.find(s=>s.id==="lessons").count;
 const electrical=api.createProgress(storage,api.electricalIds);
 let count=0;
 assert.equal(api.recordAssessment(storage,"component:engine:turbo",true),true);
 assert.equal(lessonTotal(),0);
 for(const [index,track] of order.entries()){
  assert.equal(api.passport(storage).nextLearning.id,groupIds[index]);
  const ids=track==="electrical"?api.electricalIds:paths.outlines[track].map(unit=>unit[0]);
  for(const id of ids){
   const record=passed=>track==="electrical"?electrical.answer(id,passed):track==="network"?api.recordActivity(storage,id,passed):track==="aftertreatment"?api.recordActivity(storage,"aftertreatment-"+id,passed):api.recordAssessment(storage,"lesson:"+track+":"+id,passed);
   assert.equal(api.rememberLesson(storage,track,id),true);
   assert.equal(api.lastLesson(storage).track,track);
   assert.equal(api.lastLesson(storage).id,id);
   assert.equal(api.lessonPassed(storage,track,id),false);
   assert.equal(record(false),false);
   assert.equal(lessonTotal(),count);
   assert.equal(record(true),true);
   assert.equal(api.lessonPassed(storage,track,id),true);
   assert.equal(lessonTotal(),++count);
   assert.equal(record(true),true);
   assert.equal(lessonTotal(),count);
  }
 }
 assert.equal(count,44);
 assert.equal(api.passport(storage).sections.find(s=>s.id==="lessons").total,44);
 assert.notEqual(api.passport(storage).nextLearning.id,"network");
 assert.equal(api.rememberLesson(storage,"engine","unknown"),false);
 assert.equal(api.lastLesson(storage).track,"network");
 // A fresh progress instance must recover all electrical answers.
 assert.equal(api.createProgress(storage,api.electricalIds).count,19);
 // Reload the API against the same persisted data.
 const reloaded={};new Function("window",await readFile(new URL("../js/academy-progress.js",import.meta.url),"utf8"))(reloaded);
 assert.equal(reloaded.IronKnuckleAcademyProgress.passport(storage).sections.find(s=>s.id==="lessons").count,44);
 assert.equal(reloaded.IronKnuckleAcademyProgress.lastLesson(storage).id,paths.outlines.network.at(-1)[0]);
}

{
 const w={};new Function("window",await readFile(new URL("../js/academy-progress.js",import.meta.url),"utf8"))(w);
 const api=w.IronKnuckleAcademyProgress,data=new Map();
 const storage={getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)};
 for(const [track,id] of [["network","aftertreatment-sensor"],["aftertreatment","j1939-termination"],["engine","turbo-fake"],["electrical","unknown"],["unknown","basic"]]){
  assert.equal(api.rememberLesson(storage,track,id),false);
  assert.equal(api.lessonPassed(storage,track,id),false);
 }
 assert.equal(api.recordActivity(storage,"j1939-termination","true"),false);
 assert.equal(api.recordAssessment(storage,"lesson:engine:four-strokes",1),false);
 assert.equal(data.size,0);
 assert.equal(api.recordActivity(storage,"j1939-termination",true),true);
 assert.equal(api.recordActivity(storage,"j1939-termination",true),true);
 assert.equal(api.recordAssessment(storage,"lesson:engine:four-strokes",true),true);
 assert.equal(api.lessonPassed(storage,"network","j1939-termination"),true);
 assert.equal(api.lessonPassed(storage,"engine","four-strokes"),true);
 assert.equal(api.lessonPassed(storage,"engine","j1939-termination"),false);
 assert.deepEqual(JSON.parse(data.get("ironknuckle.academy.activities.v1")),["j1939-termination"]);
 assert.equal(api.recordActivity({getItem(){return null},setItem(){throw Error("quota")}},"j1939-isolation",true),false);
}

{
 const w={};
 new Function("window",await readFile(new URL("../js/academy-progress.js",import.meta.url),"utf8"))(w);
 const boundary=academyElectrical.indexOf("const requestedLesson=");
 assert.ok(boundary>0);
 new Function("window",academyElectrical.slice(0,boundary))(w);
 const catalog=w.IronKnuckleElectricalCurriculum;
 assert.ok(Object.isFrozen(catalog));
 assert.deepEqual(Object.keys(catalog).sort(),[...w.IronKnuckleAcademyProgress.electricalIds].sort());
 assert.equal(catalog.basic,"How a basic circuit works");
 assert.match(dashboardHome,/root\.IronKnuckleElectricalCurriculum\[id\]/);
 assert.doesNotMatch(dashboardHome,/const electricalTitles=/);
}
