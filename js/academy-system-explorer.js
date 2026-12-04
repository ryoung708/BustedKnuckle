
(function(){
const modules={
engine:{eyebrow:"ENGINE BASICS / INTERACTIVE CUTAWAY",title:"Follow the four-stroke diesel engine",intro:"Select a component to see what it does, what it depends on and what a technician can observe. This is a simplified teaching layout, not a model-specific engine drawing.",caption:"Conceptual flow: filtered air enters the engine, fuel is injected into compressed air, combustion drives the piston and crankshaft, and exhaust leaves the cylinder.",parts:[
{id:"air",name:"Air intake",role:"Supplies clean, measured air to the engine.",works:"Filtered air enters the turbocharger compressor, is pressurized, passes through the charge-air cooler and then reaches the intake manifold.",look:"Check restriction indicators, duct integrity, clamps and evidence of unmetered air entry.",test:"Compare intake restriction and manifold pressure with the applicable OEM procedure."},
{id:"turbo",name:"Turbocharger",role:"Uses exhaust energy to compress intake air.",works:"Exhaust from the manifold expands through the turbine wheel. The turbine and compressor wheels share a shaft, so turbine energy spins the compressor and raises intake-air pressure.",look:"Inspect charge-air plumbing, oil leakage, wheel condition and actuator/linkage operation where fitted.",test:"Compare commanded and actual boost; pressure-test the charge-air cooler and piping when indicated."},
{id:"charge-air-cooler",name:"Charge-air cooler",role:"Removes heat from compressed intake air before it enters the manifold.",works:"The compressor heats incoming air as it raises pressure. The charge-air cooler transfers heat to ambient air or coolant, increasing charge density and helping protect the engine.",look:"Inspect end tanks, boots, clamps, cores and nearby plumbing for leaks, oil residue, damage or restriction.",test:"Use the OEM pressure/leak test and compare intake manifold temperature and boost data under specified conditions."},
{id:"intake",name:"Intake manifold",role:"Distributes air to the cylinders.",works:"The manifold receives cooled, compressed air from the charge-air cooler and distributes it through individual runners to the cylinders.",look:"Check for leaks, restriction, loose connections and sensor-port contamination.",test:"Compare manifold pressure and temperature readings with known-good conditions and OEM data."},
{id:"injector",name:"Fuel injector",role:"Meters and atomizes fuel into the cylinder.",works:"The injector delivers a precisely timed fuel quantity at high pressure near the end of compression.",look:"Look for fuel leakage, connector damage, harness rub and cylinder contribution imbalance.",test:"Use approved cylinder cutout, balance and fuel-system tests; never loosen a high-pressure line on a running engine."},
{id:"piston",name:"Piston & cylinder",role:"Seal the combustion space and transfer force.",works:"The piston compresses air, receives combustion force and transfers motion through the connecting rod.",look:"Consider compression, blow-by, oil consumption, noise and cylinder-to-cylinder differences.",test:"Use the OEM compression, relative-compression or leak-down procedure appropriate to the engine."},
{id:"crank",name:"Crankshaft",role:"Converts reciprocating piston motion into rotation.",works:"Connecting rods transfer piston force to the crankshaft, which delivers torque to the drivetrain.",look:"Listen for abnormal lower-end noise and evaluate oil pressure, vibration and bearing evidence.",test:"Use approved oil-pressure, end-play and mechanical inspection procedures."},
{id:"camshaft",name:"Camshaft & lobes",role:"Times the opening and closing of the intake and exhaust valves.",works:"The camshaft rotates in synchronization with the crankshaft. Its lobes convert rotation into controlled movement of the valve train. Many heavy-duty engines use an overhead or in-block camshaft with pushrods; layouts vary.",look:"Check for abnormal valve-train noise, lubrication concerns, damaged lobes, excessive wear and timing-related symptoms.",test:"Use the engine-specific procedure to inspect valve lift, timing, lash and camshaft condition. Do not assume every engine uses the same layout."},{id:"rocker",name:"Rocker arms & valve bridge",role:"Transfer cam or pushrod motion to the valves.",works:"Rocker arms pivot to press the valve stem or bridge. Some engines use a valve bridge to operate paired valves from one rocker.",look:"Inspect rocker contact surfaces, pivots, shafts, bridges, fasteners and oil supply for wear or damage.",test:"Measure valve lash and inspect rocker movement using the OEM sequence and specifications."},{id:"intake-valve",name:"Intake valve",role:"Opens the intake port so fresh air can enter the cylinder.",works:"The intake valve opens during the intake event and seals the chamber during compression and combustion.",look:"Look for abnormal lash, sticking, seat leakage, damaged springs and signs of poor sealing.",test:"Follow the specified lash, valve-motion and sealing checks; use compression or leak-down testing when indicated."},{id:"exhaust-valve",name:"Exhaust valve",role:"Opens to release combustion gases into the exhaust port.",works:"The exhaust valve opens near the end of the power stroke and remains open through the exhaust event before closing for the next cycle.",look:"Check for heat damage, recession, sticking, spring concerns, abnormal lash and exhaust leakage.",test:"Use the OEM valve-lash and cylinder sealing procedures; investigate overheating or poor combustion before condemning a valve."},{id:"cooling",name:"Cooling system",role:"Controls engine operating temperature.",works:"Coolant carries heat from the engine to the radiator and returns cooled fluid to the engine.",look:"Check coolant level, leaks, fan operation, belts, hoses and signs of combustion gas in coolant.",test:"Pressure-test and evaluate temperature control using the OEM procedure."},
{id:"oil",name:"Lubrication",role:"Maintains an oil film between moving parts.",works:"The oil pump circulates filtered oil through galleries to bearings, valvetrain and other lubricated components.",look:"Check oil level, condition, leaks, filter condition and pressure warnings.",test:"Verify oil pressure with the specified method and compare hot/cold readings to OEM limits."},
{id:"exhaust",name:"Exhaust manifold",role:"Collects cylinder exhaust and directs it to the turbo and aftertreatment.",works:"The exhaust manifold collects hot gas from the cylinders and directs it into the turbocharger turbine housing. After giving up energy to the turbine, exhaust flows onward to aftertreatment.",look:"Inspect for soot trails, cracks, loose joints and abnormal exhaust noise.",test:"Check exhaust leaks and pressure/temperature data using approved test conditions."}
],svg:`<div class="cutaway-shell"><svg viewBox="0 0 1200 760" role="img" aria-label="Integrated heavy-duty diesel engine cutaway showing overhead camshaft and valve train, four pistons and connecting rods driving a crankshaft, and an exhaust-driven turbocharger feeding cooled compressed air to the intake">
<defs>
 <linearGradient id="engine-metalGrad" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c6d0d6"/><stop offset=".35" stop-color="#71818c"/><stop offset=".72" stop-color="#34434e"/><stop offset="1" stop-color="#aab6be"/></linearGradient>
 <linearGradient id="engine-blockGrad" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#52636f"/><stop offset=".5" stop-color="#25333d"/><stop offset="1" stop-color="#657681"/></linearGradient>
 <marker id="engine-airArrow" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0 0L7 3L0 6Z" fill="#69b7e8"/></marker>
 <marker id="engine-exhaustArrow" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0 0L7 3L0 6Z" fill="#ff9f1c"/></marker>
</defs>
<!-- Intake air: filter to compressor, cooler, then intake runners -->
<g class="click-part" data-part="air">
 <rect x="24" y="180" width="112" height="86" rx="10" class="dark-metal"/>
 <path d="M42 195L117 251M42 216L100 261M64 187L126 235" stroke="#c6d1d8" stroke-width="5"/>
 <text x="80" y="287" class="part-label">AIR FILTER</text>
 <path d="M136 223H190V345H244" stroke="#24465d" stroke-width="22" fill="none" stroke-linejoin="round"/>
 <path d="M136 223H190V345H244" class="air-path flow-dash" marker-end="url(#engine-airArrow)"/>
</g>
<!-- One continuous cast turbocharger housing encloses compressor and turbine -->
<g class="click-part" data-part="turbo">
 <path d="M214 345C214 296 248 270 291 270C328 270 354 291 370 318C386 291 412 270 449 270C493 270 526 300 526 346C526 392 493 422 449 422C412 422 386 401 370 374C354 401 328 422 291 422C248 422 214 394 214 345Z" fill="#263b49" stroke="#d0dbe1" stroke-width="8"/>
 <path d="M370 286V406" stroke="#9eabb4" stroke-width="5" opacity=".8"/>
 <path d="M225 345H246" stroke="#c4d0d8" stroke-width="22" stroke-linecap="round"/>
 <circle cx="291" cy="346" r="51" fill="#10202a" stroke="#8fb8d1" stroke-width="4"/>
 <circle cx="291" cy="346" r="38" fill="#29485b" stroke="#9cc9df" stroke-width="2"/>
 <g class="turbo-spin"><path d="M291 313Q314 317 302 341Q326 345 310 365Q293 384 287 355Q270 379 256 360Q245 339 276 337Q261 318 291 313Z" fill="#a9c3d2" stroke="#e5edf2" stroke-width="2"/></g>
 <circle cx="291" cy="346" r="7" fill="#edf3f6"/>
 <path d="M358 346H382" stroke="#c4d0d8" stroke-width="15" stroke-linecap="round"/>
 <path d="M358 346H382" stroke="#586b78" stroke-width="5" stroke-linecap="round"/>
 <circle cx="448" cy="346" r="51" fill="#10202a" stroke="#d0a16d" stroke-width="4"/>
 <circle cx="448" cy="346" r="38" fill="#493323" stroke="#dca66c" stroke-width="2"/>
 <g class="turbo-spin"><path d="M448 313Q471 317 459 341Q483 345 467 365Q450 384 444 355Q427 379 413 360Q402 339 433 337Q418 318 448 313Z" fill="#d49a5d" stroke="#ffe0b5" stroke-width="2"/></g>
 <circle cx="448" cy="346" r="7" fill="#edf3f6"/>
 <text x="291" y="270" class="part-label">COMPRESSOR</text>
 <text x="448" y="270" class="part-label">TURBINE</text>
 <text x="370" y="438" class="micro-label">COMMON SHAFT</text>
 <path d="M370 422V356" class="leader"/>
 <text x="370" y="458" class="micro-label">ONE CAST HOUSING • SEPARATE AIR / EXHAUST SIDES</text>
</g>
<!-- Compressor discharge rises to the charge-air cooler -->
<g class="click-part" data-part="turbo">
 <path d="M291 295V142H390" stroke="#24465d" stroke-width="24" fill="none" stroke-linejoin="round"/>
 <path d="M291 295V142H390" class="air-path flow-dash" marker-end="url(#engine-airArrow)"/>
 <text x="290" y="126" class="micro-label">COMPRESSED AIR</text>
</g>
<g class="click-part" data-part="charge-air-cooler">
 <rect x="390" y="88" width="290" height="108" rx="12" fill="url(#engine-metalGrad)" stroke="#d2dce2" stroke-width="3"/>
 <rect x="414" y="106" width="242" height="72" rx="5" fill="#173346" stroke="#8ab5d1" stroke-width="2"/>
 <g stroke="#9cc9df" stroke-width="3"><path d="M430 108V176M448 108V176M466 108V176M484 108V176M502 108V176M520 108V176M538 108V176M556 108V176M574 108V176M592 108V176M610 108V176M628 108V176M646 108V176"/></g>
 <text x="535" y="70" class="part-label">CHARGE-AIR COOLER</text>
 <text x="535" y="216" class="micro-label">COOLS COMPRESSED AIR BEFORE THE INTAKE</text>
 <path d="M680 142H760V230H930" stroke="#24465d" stroke-width="24" fill="none" stroke-linejoin="round"/>
 <path d="M680 142H760V230H930" class="air-path flow-dash" marker-end="url(#engine-airArrow)"/>
</g>
<!-- Cylinder head: intake plenum and runners are above the intake ports -->
<g class="click-part" data-part="intake">
 <path d="M860 210H1088V258H860Z" fill="#24465d" stroke="#8ab5d1" stroke-width="3"/>
 <path d="M880 234H1070" class="air-path flow-dash" marker-end="url(#engine-airArrow)"/>
 <path d="M900 258V300M958 258V300M1016 258V300M1074 258V300" stroke="#79b5d6" stroke-width="15" fill="none"/>
 <text x="974" y="198" class="part-label">INTAKE MANIFOLD</text>
</g>
<!-- Main block and four cylinder bores -->
<path d="M790 300H1110V612H790L765 585V326Z" fill="url(#engine-blockGrad)" stroke="#c0cbd2" stroke-width="4"/>
<path d="M810 322H1090V568H810Z" fill="#101a22" stroke="#9cabb5" stroke-width="3"/>
<path d="M790 300H1110V326H790Z" fill="#8796a0" stroke="#d0d9df" stroke-width="2"/>
<g class="click-part" data-part="piston">
 <g fill="#15232c" stroke="#b8c5ce" stroke-width="3">
  <rect x="824" y="330" width="54" height="224" rx="7"/><rect x="890" y="330" width="54" height="224" rx="7"/>
  <rect x="956" y="330" width="54" height="224" rx="7"/><rect x="1022" y="330" width="54" height="224" rx="7"/>
 </g>
 <g fill="none" stroke="#d4dde2" stroke-width="3"><path d="M828 342H874M894 342H940M960 342H1006M1026 342H1072"/></g>
 <g fill="#bdc8cf" stroke="#f1f4f6" stroke-width="2">
  <g class="engine-piston p1"><rect x="829" y="438" width="44" height="22" rx="4"/></g>
  <g class="engine-piston p2"><rect x="895" y="438" width="44" height="22" rx="4"/></g>
  <g class="engine-piston p3"><rect x="961" y="438" width="44" height="22" rx="4"/></g>
  <g class="engine-piston p4"><rect x="1027" y="438" width="44" height="22" rx="4"/></g>
 </g>
 <text x="950" y="585" class="part-label">FOUR CYLINDERS / PISTONS</text>
</g>
<!-- Redesigned overhead valve train: paired cam lobes, paired rocker fingers, a split bridge around the centered injector, and separate intake/exhaust valves. All parts stay inside the head envelope. -->
<g class="click-part" data-part="camshaft">
 <path d="M830 285H1080" stroke="#d0dbe1" stroke-width="11" stroke-linecap="round"/>
 <g class="cam-lobe" transform="translate(836 285)"><g class="cam-lobe-spin"><path d="M0 -7C9 -15 17 -7 15 5C13 16 1 18 -7 10C-14 3 -9 -5 0 -7Z" fill="#d0dbe1" stroke="#fff" stroke-width="2"/><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="4.8s" repeatCount="indefinite"/></g></g>
 <g class="cam-lobe" transform="translate(864 285)"><g class="cam-lobe-spin"><path d="M0 -7C9 -15 17 -7 15 5C13 16 1 18 -7 10C-14 3 -9 -5 0 -7Z" fill="#d0dbe1" stroke="#fff" stroke-width="2"/><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="4.8s" repeatCount="indefinite"/></g></g>
 <g class="cam-lobe" transform="translate(902 285)"><g class="cam-lobe-spin"><path d="M0 -7C9 -15 17 -7 15 5C13 16 1 18 -7 10C-14 3 -9 -5 0 -7Z" fill="#d0dbe1" stroke="#fff" stroke-width="2"/><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="4.8s" repeatCount="indefinite"/></g></g>
 <g class="cam-lobe" transform="translate(930 285)"><g class="cam-lobe-spin"><path d="M0 -7C9 -15 17 -7 15 5C13 16 1 18 -7 10C-14 3 -9 -5 0 -7Z" fill="#d0dbe1" stroke="#fff" stroke-width="2"/><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="4.8s" repeatCount="indefinite"/></g></g>
 <g class="cam-lobe" transform="translate(968 285)"><g class="cam-lobe-spin"><path d="M0 -7C9 -15 17 -7 15 5C13 16 1 18 -7 10C-14 3 -9 -5 0 -7Z" fill="#d0dbe1" stroke="#fff" stroke-width="2"/><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="4.8s" repeatCount="indefinite"/></g></g>
 <g class="cam-lobe" transform="translate(996 285)"><g class="cam-lobe-spin"><path d="M0 -7C9 -15 17 -7 15 5C13 16 1 18 -7 10C-14 3 -9 -5 0 -7Z" fill="#d0dbe1" stroke="#fff" stroke-width="2"/><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="4.8s" repeatCount="indefinite"/></g></g>
 <g class="cam-lobe" transform="translate(1034 285)"><g class="cam-lobe-spin"><path d="M0 -7C9 -15 17 -7 15 5C13 16 1 18 -7 10C-14 3 -9 -5 0 -7Z" fill="#d0dbe1" stroke="#fff" stroke-width="2"/><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="4.8s" repeatCount="indefinite"/></g></g>
 <g class="cam-lobe" transform="translate(1062 285)"><g class="cam-lobe-spin"><path d="M0 -7C9 -15 17 -7 15 5C13 16 1 18 -7 10C-14 3 -9 -5 0 -7Z" fill="#d0dbe1" stroke="#fff" stroke-width="2"/><animateTransform attributeName="transform" type="rotate" from="0 0 0" to="360 0 0" dur="4.8s" repeatCount="indefinite"/></g></g>
 <text x="950" y="270" class="micro-label">OVERHEAD CAMSHAFT • 8 LOBES</text>
</g>
<g class="click-part" data-part="rocker">
 <g class="rocker-motion" data-cylinder="0" data-pivot-x="850"><path d="M836 302L840 319L850 333L860 319L864 302" fill="none" stroke="#d0dbe1" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="850" cy="333" r="5" fill="#d7ae43"/></g>
 <g class="rocker-motion" data-cylinder="1" data-pivot-x="916"><path d="M902 302L906 319L916 333L926 319L930 302" fill="none" stroke="#d0dbe1" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="916" cy="333" r="5" fill="#d7ae43"/></g>
 <g class="rocker-motion" data-cylinder="2" data-pivot-x="982"><path d="M968 302L972 319L982 333L992 319L996 302" fill="none" stroke="#d0dbe1" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="982" cy="333" r="5" fill="#d7ae43"/></g>
 <g class="rocker-motion" data-cylinder="3" data-pivot-x="1048"><path d="M1034 302L1038 319L1048 333L1058 319L1062 302" fill="none" stroke="#d0dbe1" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="1048" cy="333" r="5" fill="#d7ae43"/></g>
 <text x="950" y="348" class="micro-label">ROCKER ARMS</text>
</g>
<!-- Independent intake and exhaust valve bridges; each follows only its own valve. -->
<g class="click-part" data-part="rocker">
 <g class="valve-bridge" data-cylinder="0" data-valve="intake"><path d="M830 357H846" stroke="#d5e0e6" stroke-width="9" stroke-linecap="round"/><circle cx="836" cy="357" r="4" fill="#d7ae43"/></g>
 <g class="valve-bridge" data-cylinder="0" data-valve="exhaust"><path d="M854 357H870" stroke="#d5e0e6" stroke-width="9" stroke-linecap="round"/><circle cx="864" cy="357" r="4" fill="#d7ae43"/></g>
 <g class="valve-bridge" data-cylinder="1" data-valve="intake"><path d="M896 357H912" stroke="#d5e0e6" stroke-width="9" stroke-linecap="round"/><circle cx="902" cy="357" r="4" fill="#d7ae43"/></g>
 <g class="valve-bridge" data-cylinder="1" data-valve="exhaust"><path d="M920 357H936" stroke="#d5e0e6" stroke-width="9" stroke-linecap="round"/><circle cx="930" cy="357" r="4" fill="#d7ae43"/></g>
 <g class="valve-bridge" data-cylinder="2" data-valve="intake"><path d="M962 357H978" stroke="#d5e0e6" stroke-width="9" stroke-linecap="round"/><circle cx="968" cy="357" r="4" fill="#d7ae43"/></g>
 <g class="valve-bridge" data-cylinder="2" data-valve="exhaust"><path d="M986 357H1002" stroke="#d5e0e6" stroke-width="9" stroke-linecap="round"/><circle cx="996" cy="357" r="4" fill="#d7ae43"/></g>
 <g class="valve-bridge" data-cylinder="3" data-valve="intake"><path d="M1028 357H1044" stroke="#d5e0e6" stroke-width="9" stroke-linecap="round"/><circle cx="1034" cy="357" r="4" fill="#d7ae43"/></g>
 <g class="valve-bridge" data-cylinder="3" data-valve="exhaust"><path d="M1052 357H1068" stroke="#d5e0e6" stroke-width="9" stroke-linecap="round"/><circle cx="1062" cy="357" r="4" fill="#d7ae43"/></g>
</g>
<g class="click-part" data-part="intake-valve">
 <g class="valve-motion intake-valve" data-cylinder="0"><path d="M836 361V414" stroke="#c5d0d7" stroke-width="5"/><path d="M829 415H843" stroke="#e5edf2" stroke-width="5" stroke-linecap="round"/></g>
 <g class="valve-motion intake-valve" data-cylinder="1"><path d="M902 361V414" stroke="#c5d0d7" stroke-width="5"/><path d="M895 415H909" stroke="#e5edf2" stroke-width="5" stroke-linecap="round"/></g>
 <g class="valve-motion intake-valve" data-cylinder="2"><path d="M968 361V414" stroke="#c5d0d7" stroke-width="5"/><path d="M961 415H975" stroke="#e5edf2" stroke-width="5" stroke-linecap="round"/></g>
 <g class="valve-motion intake-valve" data-cylinder="3"><path d="M1034 361V414" stroke="#c5d0d7" stroke-width="5"/><path d="M1027 415H1041" stroke="#e5edf2" stroke-width="5" stroke-linecap="round"/></g>
 <text x="940" y="435" class="micro-label">INTAKE VALVES • ONE PER CYLINDER PAIR</text>
</g>
<g class="click-part" data-part="exhaust-valve">
 <g class="valve-motion exhaust-valve" data-cylinder="0"><path d="M864 361V414" stroke="#c5d0d7" stroke-width="5"/><path d="M857 415H871" stroke="#e5edf2" stroke-width="5" stroke-linecap="round"/></g>
 <g class="valve-motion exhaust-valve" data-cylinder="1"><path d="M930 361V414" stroke="#c5d0d7" stroke-width="5"/><path d="M923 415H937" stroke="#e5edf2" stroke-width="5" stroke-linecap="round"/></g>
 <g class="valve-motion exhaust-valve" data-cylinder="2"><path d="M996 361V414" stroke="#c5d0d7" stroke-width="5"/><path d="M989 415H1003" stroke="#e5edf2" stroke-width="5" stroke-linecap="round"/></g>
 <g class="valve-motion exhaust-valve" data-cylinder="3"><path d="M1062 361V414" stroke="#c5d0d7" stroke-width="5"/><path d="M1055 415H1069" stroke="#e5edf2" stroke-width="5" stroke-linecap="round"/></g>
 <text x="940" y="452" class="micro-label">EXHAUST VALVES</text>
</g>
<!-- Fuel rail and four injectors; spray and combustion stay inside each cylinder -->
<g class="click-part" data-part="injector">
 <path d="M822 240H1080" stroke="#d7ae43" stroke-width="8"/>
 <g fill="#e0bd68" stroke="#fff0ba" stroke-width="2">
  <path d="M846 240H854V386L850 396L846 386Z"/><path d="M912 240H920V386L916 396L912 386Z"/>
  <path d="M978 240H986V386L982 396L978 386Z"/><path d="M1044 240H1052V386L1048 396L1044 386Z"/>
 </g>
 <text x="950" y="228" class="micro-label">HIGH-PRESSURE FUEL RAIL / CENTER-MOUNTED INJECTORS</text>
 <g class="fuel-event"><path d="M850 361L844 391M850 361V395M850 361L856 391" stroke="#ffe28a" stroke-width="3" stroke-linecap="round" fill="none"/></g>
 <g class="fuel-event f2"><path d="M916 361L910 391M916 361V395M916 361L922 391" stroke="#ffe28a" stroke-width="3" stroke-linecap="round" fill="none"/></g>
 <g class="fuel-event f3"><path d="M982 361L976 391M982 361V395M982 361L988 391" stroke="#ffe28a" stroke-width="3" stroke-linecap="round" fill="none"/></g>
 <g class="fuel-event f4"><path d="M1048 361L1042 391M1048 361V395M1048 361L1054 391" stroke="#ffe28a" stroke-width="3" stroke-linecap="round" fill="none"/></g>
</g>
<g class="click-part" data-part="piston">
 <g class="combustion-flash"><path d="M850 397C832 408 838 425 850 430C862 425 868 408 850 397Z" fill="#ffb52e" stroke="#fff0a8" stroke-width="2"/></g>
 <g class="combustion-flash f2"><path d="M916 397C898 408 904 425 916 430C928 425 934 408 916 397Z" fill="#ffb52e" stroke="#fff0a8" stroke-width="2"/></g>
 <g class="combustion-flash f3"><path d="M982 397C964 408 970 425 982 430C994 425 1000 408 982 397Z" fill="#ffb52e" stroke="#fff0a8" stroke-width="2"/></g>
 <g class="combustion-flash f4"><path d="M1048 397C1030 408 1036 425 1048 430C1060 425 1066 408 1048 397Z" fill="#ffb52e" stroke="#fff0a8" stroke-width="2"/></g>
</g>
<!-- Exhaust ports on the opposite side of the head feed one collector and the turbine -->
<g class="click-part" data-part="exhaust">
 <path d="M1108 390H1150V475H1110M1108 430H1150M1108 470H1150" stroke="#713e23" stroke-width="20" fill="none" stroke-linejoin="round"/>
 <path d="M1150 475H1165V510H520V390H448" stroke="#713e23" stroke-width="24" fill="none" stroke-linejoin="round"/>
 <path d="M1150 475H1165V510H520V390H448" class="hot-path exhaust-flow" marker-end="url(#engine-exhaustArrow)"/>
 <path d="M1108 390H1150V475M1108 430H1150M1108 470H1150" class="hot-path exhaust-flow"/>
 <text x="700" y="536" class="part-label">EXHAUST MANIFOLD / COLLECTOR</text>
 <text x="700" y="552" class="micro-label">SPENT GAS FLOWS TO TURBO TURBINE</text>
</g>
<!-- Turbine discharge continues to the aftertreatment system -->
<g class="click-part" data-part="exhaust">
 <path d="M448 397V600H360" stroke="#713e23" stroke-width="22" fill="none" stroke-linejoin="round"/>
 <path d="M448 397V600H360" class="hot-path exhaust-flow" marker-end="url(#engine-exhaustArrow)"/>
 <rect x="170" y="565" width="190" height="68" rx="10" fill="#25313b" stroke="#c0cbd2" stroke-width="3"/>
 <text x="265" y="591" class="part-label">AFTERTREATMENT</text>
 <text x="265" y="610" class="micro-label">DOC → DPF → SCR</text>
 <text x="430" y="635" class="micro-label">TURBINE OUTLET</text>
</g>
<!-- Kinematic slider-crank assembly: each piston, rod and crank throw move as one mechanism -->
<g class="click-part" data-part="crank"> <path d="M815 635H1100" stroke="#c2cdd4" stroke-width="18" stroke-linecap="round"/>
 <g fill="#52636e" stroke="#d2dce2" stroke-width="4">
  <circle cx="850" cy="635" r="19"/><circle cx="916" cy="635" r="19"/><circle cx="982" cy="635" r="19"/><circle cx="1048" cy="635" r="19"/>
 </g> <g class="crank-web" data-crank-index="0"><path d="M850 635L850 607" stroke="#d6e0e6" stroke-width="13" stroke-linecap="round"/><circle cx="850" cy="607" r="12" fill="#8b9ba5" stroke="#f0f4f6" stroke-width="3"/></g>
 <g class="crank-web" data-crank-index="1"><path d="M916 635L916 607" stroke="#d6e0e6" stroke-width="13" stroke-linecap="round"/><circle cx="916" cy="607" r="12" fill="#8b9ba5" stroke="#f0f4f6" stroke-width="3"/></g>
 <g class="crank-web" data-crank-index="2"><path d="M982 635L982 607" stroke="#d6e0e6" stroke-width="13" stroke-linecap="round"/><circle cx="982" cy="607" r="12" fill="#8b9ba5" stroke="#f0f4f6" stroke-width="3"/></g>
 <g class="crank-web" data-crank-index="3"><path d="M1048 635L1048 607" stroke="#d6e0e6" stroke-width="13" stroke-linecap="round"/><circle cx="1048" cy="607" r="12" fill="#8b9ba5" stroke="#f0f4f6" stroke-width="3"/></g>
 <g fill="none" stroke="#b9c5ce" stroke-width="15" stroke-linecap="round" stroke-linejoin="round">
  <path id="connecting-rod-0" d="M850 460L850 607"/><path id="connecting-rod-1" d="M916 460L916 607"/>
  <path id="connecting-rod-2" d="M982 460L982 607"/><path id="connecting-rod-3" d="M1048 460L1048 607"/>
 </g>
 <g fill="none" stroke="#eef3f6" stroke-width="3" stroke-linecap="round">
  <path id="rod-highlight-0" d="M850 460L850 607"/><path id="rod-highlight-1" d="M916 460L916 607"/>
  <path id="rod-highlight-2" d="M982 460L982 607"/><path id="rod-highlight-3" d="M1048 460L1048 607"/>
 </g>
 <g fill="#8b9ba5" stroke="#e1e8ec" stroke-width="3">
  <circle id="rod-small-end-0" cx="850" cy="460" r="8"/><circle id="rod-small-end-1" cx="916" cy="460" r="8"/>
  <circle id="rod-small-end-2" cx="982" cy="460" r="8"/><circle id="rod-small-end-3" cx="1048" cy="460" r="8"/>
 </g>
 <g fill="#8b9ba5" stroke="#f0f4f6" stroke-width="3">
  <circle id="rod-big-end-0" cx="850" cy="607" r="10"/><circle id="rod-big-end-1" cx="916" cy="607" r="10"/>
  <circle id="rod-big-end-2" cx="982" cy="607" r="10"/><circle id="rod-big-end-3" cx="1048" cy="607" r="10"/>
 </g>
 <!-- End-on flywheel remains synchronized with the crankshaft cycle -->
 <path d="M1066 635H1112" stroke="#c2cdd4" stroke-width="18" stroke-linecap="round"/>
 <g class="crank-flywheel">
  <circle cx="1150" cy="635" r="34" fill="#263640" stroke="#d4dee4" stroke-width="5"/>
  <circle cx="1150" cy="635" r="9" fill="#9eacb5" stroke="#edf2f5" stroke-width="3"/>
  <path d="M1150 606V626M1150 644V664M1121 635H1141M1159 635H1179M1129 614L1143 628M1157 642L1171 656M1171 614L1157 628M1143 642L1129 656" stroke="#b9c7cf" stroke-width="7" stroke-linecap="round"/>
 </g>
 <text x="950" y="682" class="part-label">PISTONS ↔ CONNECTING RODS ↔ CRANKSHAFT</text>
 <text x="1150" y="690" class="micro-label">ROTATING FLYWHEEL</text>
</g>
<!-- Coolant jacket and oil gallery are shown as separate system overlays -->
<g class="click-part" data-part="cooling">
 <path d="M780 340H795V570H780M1110 340H1125V570H1110" stroke="#4aa5d8" stroke-width="8" fill="none"/>
 <path d="M780 340H795V570H780M1110 340H1125V570H1110" stroke="#a1ddfb" stroke-width="2" stroke-dasharray="6 10" fill="none" class="flow-dash"/>
 <text x="755" y="475" class="micro-label">COOLANT JACKET</text>
</g>
<g class="click-part" data-part="oil">
 <path d="M805 700H1100M825 700V650M1080 700V650" class="oil-path"/>
 <text x="950" y="720" class="micro-label">OIL GALLERY / LUBRICATION</text>
</g>
<!-- Color key -->
<g transform="translate(22 742)">
 <text x="0" y="0" class="micro-label" text-anchor="start">BLUE = INTAKE AIR</text>
 <text x="190" y="0" class="micro-label" text-anchor="start">AMBER = EXHAUST</text>
 <text x="380" y="0" class="micro-label" text-anchor="start">GOLD = FUEL / OIL</text>
 <text x="1150" y="0" class="micro-label" text-anchor="end">SIMPLIFIED TEACHING CUTAWAY • NOT TO SCALE</text>
</g>
</svg></div>`},
aftertreatment:{eyebrow:"AFTERTREATMENT / EXHAUST FLOW MAP",title:"Follow exhaust through aftertreatment",intro:"Select each stage to understand what it does, what it needs to operate and which evidence helps distinguish a sensor issue from a dosing, restriction or catalyst concern.",caption:"Simplified flow: engine exhaust → DOC → DPF → DEF dosing/mixing → SCR → outlet. Sensor positions and component packaging vary by vehicle and emissions generation.",parts:[
{id:"engineout",name:"Engine-out exhaust",role:"Provides the exhaust stream entering aftertreatment.",works:"Engine combustion produces exhaust containing heat, oxygen, water vapor, CO, hydrocarbons and particulate matter.",look:"Look for upstream exhaust leaks, abnormal smoke, engine faults and conditions that affect exhaust temperature.",test:"Confirm engine operation and upstream faults before assuming an aftertreatment component failed."},
{id:"egt1",name:"Inlet temperature sensor",role:"Reports exhaust temperature entering the system.",works:"The control module uses temperature feedback to determine operating state and protect components.",look:"Inspect sensor wiring, connector condition, routing and signs of heat damage.",test:"Compare scan data with ambient/other temperature sensors when cold, then monitor response as temperature changes."},
{id:"egt-dpf-in",name:"DPF inlet EGT sensor",role:"Measures exhaust temperature after the DOC and immediately before the DPF.",works:"The ECM uses this reading to evaluate heat entering the particulate filter and manage regeneration strategy.",look:"Inspect the probe, threaded bung, harness routing, connector and heat-related damage near the DOC-to-DPF pipe.",test:"After a cold soak, compare the reading with other EGT sensors; monitor warm-up and regeneration behavior using OEM limits."},
{id:"egt-dpf-out",name:"DPF outlet EGT sensor",role:"Measures exhaust temperature leaving the DPF.",works:"The outlet reading helps the ECM evaluate temperature change across the filter during normal operation and regeneration.",look:"Check for a damaged probe, loose connection, harness chafing and exhaust leaks around the outlet section.",test:"Compare DPF inlet and outlet temperature response under the specified operating conditions; use OEM plausibility and regeneration tests."},
{id:"egt-scr-out",name:"SCR outlet EGT sensor",role:"Measures exhaust temperature after the SCR catalyst.",works:"The ECM uses downstream temperature feedback for emissions-system monitoring and protection, depending on vehicle configuration.",look:"Inspect the sensor and harness near the tailpipe-side SCR outlet for heat exposure, corrosion and connector damage.",test:"Check cold-soak plausibility and compare temperature response with upstream sensors under the correct enable conditions and OEM specifications."},
{id:"doc",name:"DOC — oxidation catalyst",role:"Oxidizes hydrocarbons and carbon monoxide and helps generate heat.",works:"The diesel oxidation catalyst promotes chemical reactions in the exhaust stream; it can support active DPF regeneration by producing heat.",look:"Check upstream leaks, temperature behavior and evidence of fuel/combustion problems affecting catalyst performance.",test:"Use OEM temperature and system-performance checks; do not condemn the DOC from one code alone."},
{id:"dpf",name:"DPF — particulate filter",role:"Traps soot and stores ash over its service life.",works:"Soot is oxidized during passive or active regeneration. Non-combustible ash accumulates and eventually requires service.",look:"Evaluate soot/ash estimates, differential pressure, regeneration history and sensor/line condition.",test:"Check pressure tubes for plugging, cracking, melting or reversed routing; compare differential pressure at specified conditions."},
{id:"def",name:"DEF dosing & mixing",role:"Meters DEF into the exhaust upstream of the SCR catalyst.",works:"A pump supplies DEF to a doser; exhaust heat and mixing help convert urea into ammonia for SCR chemistry.",look:"Inspect DEF quality, contamination, crystallization, line leaks, doser condition and electrical connections.",test:"Follow OEM pressure, quantity/volume and dosing tests. Use the specified fluid handling and safety procedure."},
{id:"scr",name:"SCR catalyst",role:"Uses ammonia to reduce NOx emissions.",works:"The catalyst promotes a reaction between ammonia and NOx, converting them primarily into nitrogen and water.",look:"Consider upstream/downstream NOx data, exhaust leaks, DEF delivery and temperature operating window.",test:"Verify sensor plausibility and dosing performance before concluding catalyst efficiency is poor."},
{id:"nox",name:"NOx sensors",role:"Measure NOx concentration before and/or after SCR.",works:"The control module compares sensor feedback to assess emissions performance and system operation.",look:"Check sensor power, ground, harness routing, connector condition, warm-up and communication faults.",test:"Evaluate sensor data only under the required temperature and enable conditions; compare upstream and downstream behavior."},
{id:"egt2",name:"DPF differential pressure",role:"Reports pressure difference across the particulate filter.",works:"The module uses pressure difference and operating conditions to estimate restriction and soot loading.",look:"Inspect pressure tubes for blockage, damage, water, leaks or incorrect routing.",test:"Compare pressure readings at specified engine speeds and loads using OEM limits."},
{id:"outlet",name:"Tailpipe outlet",role:"Discharges treated exhaust from the system.",works:"After treatment, exhaust leaves the vehicle through the outlet and associated piping.",look:"Inspect for leaks, damage, restrictions and evidence of abnormal soot or fluid carryover.",test:"Confirm no exhaust leaks or downstream restrictions are affecting readings."}
],svg:`<div class="cutaway-shell"><svg viewBox="0 0 1100 560" role="img" aria-label="Animated cutaway diesel exhaust aftertreatment system with DOC, DPF, DEF dosing, SCR and sensors">
<defs><linearGradient id="metalGrad" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c4cdd3"/><stop offset=".3" stop-color="#6c7b86"/><stop offset=".7" stop-color="#35434e"/><stop offset="1" stop-color="#9caab4"/></linearGradient><marker id="flowArrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6" fill="#ff9f1c"/></marker></defs>
<path d="M30 270H1060" stroke="#75828c" stroke-width="42" fill="none" stroke-linecap="round"/><path d="M30 270H1060" class="hot-path exhaust-flow" stroke-width="8"/><g class="click-part" data-part="engineout"><rect x="18" y="232" width="76" height="76" rx="10" class="dark-metal"/><path d="M31 250H81M31 265H81M31 280H81" stroke="#ff9f1c" stroke-width="3"/><text x="56" y="337" class="part-label">ENGINE OUT</text></g>
<g class="click-part" data-part="egt1"><path d="M130 232V145H163V232" class="metal"/><path d="M146 145V105" stroke="#d7ae43" stroke-width="7"/><rect x="133" y="83" width="26" height="24" rx="4" class="dark-metal"/><circle cx="146" cy="78" r="6" fill="#ff9f1c" class="sensor-light"/><text x="146" y="58" class="part-label">EGT INLET</text></g>
<g class="click-part" data-part="egt-dpf-in"><path d="M405 232V158" stroke="#d7ae43" stroke-width="7"/><rect x="392" y="133" width="26" height="25" rx="4" class="dark-metal"/><path d="M405 133V113" stroke="#d7ae43" stroke-width="5"/><circle cx="405" cy="108" r="6" fill="#ff9f1c" class="sensor-light"/><text x="405" y="88" class="part-label">DPF INLET EGT</text><text x="405" y="101" class="micro-label">AFTER DOC</text></g>
<g class="click-part" data-part="egt-dpf-out"><path d="M655 232V158" stroke="#d7ae43" stroke-width="7"/><rect x="642" y="133" width="26" height="25" rx="4" class="dark-metal"/><path d="M655 133V113" stroke="#d7ae43" stroke-width="5"/><circle cx="655" cy="108" r="6" fill="#ff9f1c" class="sensor-light"/><text x="655" y="88" class="part-label">DPF OUTLET EGT</text><text x="655" y="101" class="micro-label">BEFORE DEF DOSING</text></g>
<g class="click-part" data-part="egt-scr-out"><path d="M1035 232V158" stroke="#d7ae43" stroke-width="7"/><rect x="1022" y="133" width="26" height="25" rx="4" class="dark-metal"/><path d="M1035 133V113" stroke="#d7ae43" stroke-width="5"/><circle cx="1035" cy="108" r="6" fill="#ff9f1c" class="sensor-light"/><text x="1035" y="88" class="part-label">SCR OUTLET EGT</text><text x="1035" y="101" class="micro-label">POST SCR</text></g>
<g class="click-part" data-part="doc"><rect x="195" y="195" width="190" height="150" rx="30" fill="url(#metalGrad)" stroke="#d1d9df" stroke-width="4"/><rect x="229" y="216" width="122" height="108" rx="8" fill="#b98743" stroke="#f2d29b" stroke-width="3"/><g stroke="#f8dfae" stroke-width="2"><path d="M240 218V322M252 218V322M264 218V322M276 218V322M288 218V322M300 218V322M312 218V322M324 218V322M336 218V322M348 218V322M230 230H350M230 242H350M230 254H350M230 266H350M230 278H350M230 290H350M230 302H350M230 314H350"/></g><text x="290" y="383" class="part-label">DOC</text><text x="290" y="399" class="micro-label">OXIDATION CATALYST</text></g>
<g class="click-part" data-part="dpf"><rect x="425" y="195" width="210" height="150" rx="30" fill="url(#metalGrad)" stroke="#d1d9df" stroke-width="4"/><rect x="470" y="216" width="120" height="108" rx="7" fill="#b9a574" stroke="#eddbb2" stroke-width="3"/><g stroke="#71654b" stroke-width="3"><path d="M480 218V322M492 218V322M504 218V322M516 218V322M528 218V322M540 218V322M552 218V322M564 218V322M576 218V322M588 218V322M472 230H588M472 242H588M472 254H588M472 266H588M472 278H588M472 290H588M472 302H588M472 314H588"/></g><g fill="#30251a"><circle cx="490" cy="244" r="3"/><circle cx="520" cy="280" r="3"/><circle cx="555" cy="300" r="3"/><circle cx="575" cy="245" r="3"/></g><text x="530" y="383" class="part-label">DPF</text><text x="530" y="399" class="micro-label">SOOT FILTER / ASH STORAGE</text></g>
<g class="click-part" data-part="egt2"><path d="M460 195V140H490M600 195V140H630" stroke="#d7ae43" stroke-width="5" fill="none"/><rect x="485" y="110" width="150" height="48" rx="7" class="dark-metal"/><text x="560" y="130" class="part-label">DPF ΔP SENSOR</text><text x="560" y="145" class="micro-label">PRESSURE FEEDBACK</text><circle cx="632" cy="108" r="5" fill="#70c69a" class="sensor-light"/></g>
<g class="click-part" data-part="def"><rect x="700" y="48" width="100" height="65" rx="9" class="dark-metal"/><path d="M715 68H785M715 83H785" stroke="#70c69a" stroke-width="4"/><text x="750" y="35" class="part-label">DEF SUPPLY</text><path d="M750 113V165L790 214V235" stroke="#70c69a" stroke-width="5" fill="none"/><path d="M790 235V258" stroke="#d4dce1" stroke-width="9"/><g class="def-spray" fill="none" stroke="#8de0b5" stroke-width="2.4" stroke-linecap="round"><path d="M790 257L782 269M790 257V270M790 257L798 269"/><circle cx="785" cy="266" r="1.5" fill="#b7f1d1" stroke="none"/><circle cx="795" cy="266" r="1.5" fill="#b7f1d1" stroke="none"/></g><text x="830" y="218" class="part-label">DEF DOSER</text><path d="M820 224L798 245" class="leader"/></g>
<g class="click-part" data-part="scr"><rect x="840" y="195" width="180" height="150" rx="30" fill="url(#metalGrad)" stroke="#d1d9df" stroke-width="4"/><rect x="882" y="216" width="96" height="108" rx="7" fill="#729785" stroke="#c6e4d3" stroke-width="3"/><g stroke="#c9e5d5" stroke-width="2"><path d="M891 218V322M903 218V322M915 218V322M927 218V322M939 218V322M951 218V322M963 218V322M975 218V322M884 230H976M884 242H976M884 254H976M884 266H976M884 278H976M884 290H976M884 302H976M884 314H976"/></g><text x="930" y="383" class="part-label">SCR CATALYST</text><text x="930" y="399" class="micro-label">NOx REDUCTION</text></g>
<g class="click-part" data-part="nox"><path d="M830 270V450H870M1020 270V450H985" stroke="#8b9ba7" stroke-width="5" fill="none"/><rect x="840" y="432" width="70" height="42" rx="6" class="dark-metal"/><rect x="945" y="432" width="70" height="42" rx="6" class="dark-metal"/><circle cx="875" cy="432" r="5" fill="#70c69a" class="sensor-light"/><circle cx="980" cy="432" r="5" fill="#70c69a" class="sensor-light"/><text x="875" y="458" class="micro-label">UPSTREAM</text><text x="980" y="458" class="micro-label">DOWNSTREAM</text><text x="928" y="500" class="part-label">NOx SENSOR FEEDBACK</text></g>
<g class="click-part" data-part="outlet"><path d="M1020 270H1080" stroke="#75828c" stroke-width="42"/><path d="M1020 270H1080" class="hot-path exhaust-flow" stroke-width="8"/><text x="1050" y="337" class="part-label">OUTLET</text></g>
<g transform="translate(22 515)"><rect width="1056" height="34" rx="7" fill="#101820" stroke="#536575"/><text x="18" y="22" class="micro-label" text-anchor="start">AMBER = EXHAUST FLOW</text><text x="230" y="22" class="micro-label" text-anchor="start">GREEN = DEF DOSING</text><text x="435" y="22" class="micro-label" text-anchor="start">GOLD = PRESSURE / TEMPERATURE</text><text x="1035" y="22" class="micro-label" text-anchor="end">CUTAWAY CONCEPT • CONFIGURATION VARIES BY VEHICLE</text></g>
</svg></div>`},

transmission:{eyebrow:"HEAVY-DUTY AMT / TRANSMISSION CUTAWAY",title:"See the AMT gears transfer torque",intro:"A conceptual single-countershaft automated manual transmission. Select a range to engage a gear pair and watch the input, countershaft, mainshaft and output respond. Actual AMT layouts vary by manufacturer.",caption:"Bell housing and clutch at the engine end; the input gear drives the countershaft. Selected countershaft gears mesh with free-running mainshaft gears, and a synchronizer / engagement collar locks the selected gear to the mainshaft. Simplified teaching model, not an OEM assembly drawing.",parts:[
{id:"bell",name:"Bell housing & clutch",role:"Connects the engine flywheel and clutch to the transmission input.",works:"The bell housing encloses and aligns the clutch assembly. When engaged, the clutch disc transfers engine torque from the flywheel to the transmission input shaft.",look:"Inspect for oil contamination, clutch debris, damaged mounts, alignment concerns and abnormal release-bearing noise.",test:"Use the vehicle-specific clutch, release travel and bell-housing inspection procedures."},
{id:"input",name:"Input shaft & drive gear",role:"Carries clutch torque into the gear train.",works:"The input shaft receives torque from the clutch. Its drive gear meshes with the countershaft drive gear, turning the countershaft whenever the clutch is engaged.",look:"Check spline wear, bearing noise, seal leakage and gear tooth damage.",test:"Inspect shaft end play, bearing condition and gear contact per OEM procedure."},
{id:"counter",name:"Countershaft / layshaft",role:"Carries the fixed gear cluster that drives the selected ratio.",works:"The input gear drives the countershaft. Multiple gears fixed to the countershaft remain in mesh with corresponding free-running gears on the mainshaft.",look:"Look for chipped teeth, pitting, metal in lubricant, bearing wear and abnormal gear whine.",test:"Inspect gear teeth, shaft runout and bearing clearances using model-specific limits."},
{id:"main",name:"Mainshaft & driven gears",role:"Carries selected torque toward the output shaft.",works:"Mainshaft gears rotate freely until an engagement collar locks the selected gear to the shaft. The selected gear ratio determines output speed and torque multiplication.",look:"Inspect gear teeth, splines, thrust surfaces and evidence of overheating or poor lubrication.",test:"Verify gear engagement, end play and internal clearances using the OEM procedure."},
{id:"collar",name:"Engagement collar",role:"Locks the selected gear to the mainshaft.",works:"The AMT actuator moves a shift fork and collar to engage the chosen gear. The collar couples that free-running gear to the mainshaft; the control system coordinates clutch and shift events.",look:"Check actuator travel, fork wear, collar teeth and shift-position feedback.",test:"Use OEM clutch calibration, shift actuator and position-sensor diagnostics."},
{id:"output",name:"Output shaft",role:"Delivers selected transmission torque to the driveline.",works:"The output shaft turns with the mainshaft when a gear is engaged. It sends torque to the driveshaft and axle.",look:"Inspect yoke splines, seal, bearing noise, runout and driveline vibration.",test:"Check output end play, runout and driveline angles using vehicle specifications."},
{id:"oil",name:"Lubrication system",role:"Supplies oil to gears and bearings.",works:"Splash or directed lubrication carries oil to gear meshes and bearings. The actual system depends on transmission design.",look:"Check oil level, correct lubricant, leaks, discoloration, burnt odor and metal debris.",test:"Follow OEM oil level, sampling and service interval requirements."}
],svg:`<div class="driveline-controls" id="amtControls">
<div class="drive-control-copy"><b>AMT gearset / through-shaft trainer</b><span>Engine flywheel drives the clutch and input shaft. The input gear drives the countershaft; the selected gear pair drives the through-shaft and output yoke.</span></div>
<div class="drive-control-actions"><button type="button" class="drive-mode active" data-amt-gear="1">1st</button><button type="button" class="drive-mode" data-amt-gear="2">2nd</button><button type="button" class="drive-mode" data-amt-gear="3">3rd</button><button type="button" class="drive-mode" data-amt-gear="4">4th</button><button type="button" class="drive-mode" data-amt-gear="R">Reverse</button><button type="button" class="drive-mode" data-amt-gear="N">Neutral</button></div>
<div class="drive-status" id="amtStatus" aria-live="polite">1st gear selected: input gear drives the countershaft, then the selected gear pair drives the through-shaft and output yoke.</div></div>
<div class="cutaway-shell"><svg id="amtDiagram" viewBox="0 0 1450 700" role="img" aria-label="Heavy-duty automated manual transmission cutaway showing engine flywheel, clutch, input shaft, meshing countershaft gearsets, through-shaft, output shaft and rotating output yoke">
<defs>
<linearGradient id="amtSteel" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#edf3f6"/><stop offset=".42" stop-color="#9aabb5"/><stop offset="1" stop-color="#43535e"/></linearGradient>
<linearGradient id="amtCase" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#81939e" stop-opacity=".52"/><stop offset="1" stop-color="#172630" stop-opacity=".9"/></linearGradient>
<linearGradient id="amtGearFace" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#dce5ea"/><stop offset=".48" stop-color="#687d89"/><stop offset="1" stop-color="#263944"/></linearGradient>
<marker id="amtArrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0L8 3L0 6Z" fill="#ff9f1c"/></marker>
</defs>
<!-- engine flywheel and clutch at the engine end -->
<g class="click-part amt-flywheel-spin" data-part="bell">
<circle cx="105" cy="330" r="116" fill="#182630" stroke="#c6d2d9" stroke-width="13"/>
<circle cx="105" cy="330" r="92" fill="none" stroke="#778b97" stroke-width="8" stroke-dasharray="7 5"/>
<circle cx="105" cy="330" r="65" fill="#253640" stroke="#ffbd63" stroke-width="8"/>
<path d="M105 265V395M40 330H170M59 284L151 376M151 284L59 376" stroke="#cbd6dc" stroke-width="7"/>
<text x="105" y="170" class="part-label">ENGINE FLYWHEEL</text><path d="M105 184V212" class="leader"/>
<text x="105" y="480" class="micro-label">ROTATES WITH CRANKSHAFT</text>
</g>
<g class="click-part" data-part="bell">
<path d="M220 215Q260 180 315 190L340 225V435L315 470Q260 480 220 445Z" fill="url(#amtCase)" stroke="#c0ccd3" stroke-width="5"/>
<circle cx="270" cy="330" r="83" fill="#111b22" stroke="#aebdc7" stroke-width="5"/>
<circle cx="270" cy="330" r="58" fill="#344955" stroke="#ffbd63" stroke-width="7"/>
<circle cx="270" cy="330" r="28" fill="#18252e" stroke="#dce5ea" stroke-width="5"/>
<text x="270" y="125" class="part-label">CLUTCH / BELL HOUSING</text><path d="M270 138V218" class="leader"/>
<text x="270" y="520" class="micro-label">CLUTCH DISC COUPLES FLYWHEEL TO INPUT</text>
</g>
<!-- transmission case, opened to expose gear train -->
<path d="M335 145Q365 115 415 125H1270Q1325 130 1340 180V500Q1320 545 1270 550H415Q365 550 335 515Z" fill="url(#amtCase)" stroke="#b7c5ce" stroke-width="5"/>
<path d="M360 178H1310V495H360Z" fill="#091219" fill-opacity=".83" stroke="#687d89" stroke-width="2"/>
<text x="720" y="95" class="part-label">TRANSMISSION CASE — CUTAWAY</text>
<!-- input shaft and through-shaft are coaxial -->
<g class="click-part" data-part="input">
<path d="M310 330H1270" stroke="url(#amtSteel)" stroke-width="26" stroke-linecap="round"/>
<path d="M310 330H1270" stroke="#344955" stroke-width="8"/>
<path d="M305 330H420" class="amt-flow amt-input-flow" stroke="#ff9f1c" stroke-width="7" stroke-dasharray="13 11"/>
<text x="385" y="275" class="micro-label">INPUT SHAFT</text>
<text x="720" y="365" class="micro-label">MAIN / THROUGH-SHAFT</text>
</g>
<!-- input drive gear and fixed countershaft drive gear -->
<g class="click-part" data-part="counter">
<path d="M300 480H1270" stroke="url(#amtSteel)" stroke-width="22" stroke-linecap="round"/>
<text x="720" y="525" class="micro-label">COUNTERSHAFT — FIXED GEAR CLUSTER</text>
<g transform="translate(330 330)"><g class="amt-gear amt-input-gear">
<circle r="48" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/>
<circle r="48" fill="none" stroke="#dce5ea" stroke-width="10" stroke-dasharray="5 5"/>
<circle r="29" fill="none" stroke="#394e59" stroke-width="7"/><circle r="10" fill="#1a2b35" stroke="#e1e9ed" stroke-width="4"/>
<path d="M0 -38V-12M0 12V38M-38 0H-12M12 0H38M-27 -27L-9 -9M9 9L27 27M27 -27L9 -9M-9 9L-27 27" stroke="#e1e9ed" stroke-width="7"/>
</g></g>
<g transform="translate(330 480)"><g class="amt-gear amt-counter-drive">
<circle r="102" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/>
<circle r="102" fill="none" stroke="#dce5ea" stroke-width="12" stroke-dasharray="6 5"/>
<circle r="72" fill="none" stroke="#394e59" stroke-width="8"/><circle r="20" fill="#1a2b35" stroke="#e1e9ed" stroke-width="5"/>
<path d="M0 -84V-24M0 24V84M-84 0H-24M24 0H84M-59 -59L-17 -17M17 17L59 59M59 -59L17 -17M-17 17L-59 59" stroke="#e1e9ed" stroke-width="12"/>
</g></g>
<text x="330" y="205" class="micro-label">INPUT DRIVE GEAR</text><text x="330" y="615" class="micro-label">COUNTERSHAFT DRIVE GEAR</text>
</g>
<!-- Four forward gear pairs: each pair shares a 150-unit shaft center distance -->
<g class="click-part" data-part="main">
<g transform="translate(520 330)"><g class="amt-gear amt-main-gear" data-main-gear="1">
<circle r="58" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/><circle r="58" fill="none" stroke="#eaf0f4" stroke-width="11" stroke-dasharray="5 5"/><circle r="38" fill="none" stroke="#3a505c" stroke-width="8"/><circle r="12" fill="#182832" stroke="#e4edf1" stroke-width="4"/><path d="M0 -46V-15M0 15V46M-46 0H-15M15 0H46M-32 -32L-11 -11M11 11L32 32M32 -32L11 -11M-11 11L-32 32" stroke="#e4edf1" stroke-width="8"/>
</g></g>
<g transform="translate(715 330)"><g class="amt-gear amt-main-gear" data-main-gear="2">
<circle r="70" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/><circle r="70" fill="none" stroke="#eaf0f4" stroke-width="11" stroke-dasharray="5 5"/><circle r="47" fill="none" stroke="#3a505c" stroke-width="8"/><circle r="12" fill="#182832" stroke="#e4edf1" stroke-width="4"/><path d="M0 -56V-16M0 16V56M-56 0H-16M16 0H56M-40 -40L-12 -12M12 12L40 40M40 -40L12 -12M-12 12L-40 40" stroke="#e4edf1" stroke-width="9"/>
</g></g>
<g transform="translate(910 330)"><g class="amt-gear amt-main-gear" data-main-gear="3">
<circle r="82" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/><circle r="82" fill="none" stroke="#eaf0f4" stroke-width="12" stroke-dasharray="5 5"/><circle r="55" fill="none" stroke="#3a505c" stroke-width="8"/><circle r="12" fill="#182832" stroke="#e4edf1" stroke-width="4"/><path d="M0 -68V-16M0 16V68M-68 0H-16M16 0H68M-48 -48L-12 -12M12 12L48 48M48 -48L12 -12M-12 12L-48 48" stroke="#e4edf1" stroke-width="10"/>
</g></g>
<g class="click-part" data-part="main"><g transform="translate(1105 330)"><g class="amt-gear amt-main-gear" data-main-gear="4"><circle r="60" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/><circle r="60" fill="none" stroke="#eaf0f4" stroke-width="11" stroke-dasharray="5 5"/><circle r="40" fill="none" stroke="#3a505c" stroke-width="8"/><circle r="12" fill="#182832" stroke="#e4edf1" stroke-width="4"/><path d="M0 -48V-15M0 15V48M-48 0H-15M15 0H48M-34 -34L-11 -11M11 11L34 34M34 -34L11 -11M-11 11L-34 34" stroke="#e4edf1" stroke-width="8"/></g></g>
</g>
<g class="click-part" data-part="counter">
<g transform="translate(520 480)"><g class="amt-gear amt-counter-gear" data-counter-gear="1">
<circle r="92" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/><circle r="92" fill="none" stroke="#eaf0f4" stroke-width="12" stroke-dasharray="6 5"/><circle r="65" fill="none" stroke="#3a505c" stroke-width="8"/><circle r="15" fill="#182832" stroke="#e4edf1" stroke-width="4"/><path d="M0 -77V-20M0 20V77M-77 0H-20M20 0H77M-54 -54L-14 -14M14 14L54 54M54 -54L14 -14M-14 14L-54 54" stroke="#e4edf1" stroke-width="10"/>
</g></g>
<g transform="translate(715 480)"><g class="amt-gear amt-counter-gear" data-counter-gear="2">
<circle r="80" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/><circle r="80" fill="none" stroke="#eaf0f4" stroke-width="12" stroke-dasharray="6 5"/><circle r="57" fill="none" stroke="#3a505c" stroke-width="8"/><circle r="15" fill="#182832" stroke="#e4edf1" stroke-width="4"/><path d="M0 -65V-20M0 20V65M-65 0H-20M20 0H65M-46 -46L-14 -14M14 14L46 46M46 -46L14 -14M-14 14L-46 46" stroke="#e4edf1" stroke-width="10"/>
</g></g>
<g transform="translate(910 480)"><g class="amt-gear amt-counter-gear" data-counter-gear="3">
<circle r="68" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/><circle r="68" fill="none" stroke="#eaf0f4" stroke-width="11" stroke-dasharray="5 5"/><circle r="46" fill="none" stroke="#3a505c" stroke-width="8"/><circle r="15" fill="#182832" stroke="#e4edf1" stroke-width="4"/><path d="M0 -54V-18M0 18V54M-54 0H-18M18 0H54M-38 -38L-13 -13M13 13L38 38M38 -38L13 -13M-13 13L-38 38" stroke="#e4edf1" stroke-width="9"/>
</g></g>
</g>
<g class="click-part" data-part="counter"><g transform="translate(1105 480)"><g class="amt-gear amt-counter-gear" data-counter-gear="4"><circle r="90" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/><circle r="90" fill="none" stroke="#eaf0f4" stroke-width="12" stroke-dasharray="6 5"/><circle r="63" fill="none" stroke="#3a505c" stroke-width="8"/><circle r="15" fill="#182832" stroke="#e4edf1" stroke-width="4"/><path d="M0 -75V-20M0 20V75M-75 0H-20M20 0H75M-53 -53L-14 -14M14 14L53 53M53 -53L14 -14M-14 14L-53 53" stroke="#e4edf1" stroke-width="10"/></g></g></g>
<g class="click-part" data-part="counter"><g transform="translate(1260 480)"><g class="amt-gear amt-reverse-counter"><circle r="38" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/><circle r="38" fill="none" stroke="#eaf0f4" stroke-width="9" stroke-dasharray="5 4"/><circle r="12" fill="#182832" stroke="#e4edf1" stroke-width="4"/><path d="M0 -29V-12M0 12V29M-29 0H-12M12 0H29" stroke="#e4edf1" stroke-width="7"/></g></g></g><g class="click-part" data-part="main"><g transform="translate(1260 330)"><g class="amt-gear amt-reverse-main" data-main-gear="R"><circle r="38" fill="url(#amtGearFace)" stroke="#e4edf1" stroke-width="4"/><circle r="38" fill="none" stroke="#eaf0f4" stroke-width="9" stroke-dasharray="5 4"/><circle r="12" fill="#182832" stroke="#e4edf1" stroke-width="4"/><path d="M0 -29V-12M0 12V29M-29 0H-12M12 0H29" stroke="#e4edf1" stroke-width="7"/></g></g></g><g class="click-part" data-part="counter"><g id="amtReverseIdler" transform="translate(1260 405)"><g class="amt-gear amt-reverse-idler"><circle r="37" fill="url(#amtGearFace)" stroke="#ffbd63" stroke-width="4"/><circle r="37" fill="none" stroke="#eaf0f4" stroke-width="9" stroke-dasharray="5 4"/><circle r="11" fill="#182832" stroke="#e4edf1" stroke-width="4"/><path d="M0 -28V-11M0 11V28M-28 0H-11M11 0H28M-20 -20L-8 -8M8 8L20 20M20 -20L8 -8M-8 8L-20 20" stroke="#e4edf1" stroke-width="6"/></g></g><text x="1310" y="415" class="micro-label">REVERSE IDLER</text></g>
</g>
<!-- shift collars on the through-shaft couple one selected free-running gear to the shaft -->
<g class="click-part" data-part="collar">
<rect x="445" y="307" width="35" height="46" rx="7" fill="#d6e0e6" stroke="#ffbd63" stroke-width="4"/><path d="M452 307V353M463 307V353" stroke="#344955" stroke-width="5"/>
<rect x="625" y="307" width="35" height="46" rx="7" fill="#d6e0e6" stroke="#ffbd63" stroke-width="4"/><path d="M632 307V353M643 307V353" stroke="#344955" stroke-width="5"/>
<rect x="820" y="307" width="35" height="46" rx="7" fill="#d6e0e6" stroke="#ffbd63" stroke-width="4"/><path d="M827 307V353M838 307V353" stroke="#344955" stroke-width="5"/><rect x="1015" y="307" width="35" height="46" rx="7" fill="#d6e0e6" stroke="#ffbd63" stroke-width="4"/><path d="M1022 307V353M1033 307V353" stroke="#344955" stroke-width="5"/>
<text x="650" y="240" class="micro-label">SHIFT COLLARS / SYNCHRONIZER ELEMENTS</text>
</g>
<!-- selected torque path through the through-shaft to output yoke -->
<g class="click-part" data-part="output">
<path d="M960 330H1355" stroke="url(#amtSteel)" stroke-width="27" stroke-linecap="round"/>
<path d="M960 330H1355" class="amt-flow amt-output-flow" stroke="#ff9f1c" stroke-width="8" stroke-dasharray="14 10" marker-end="url(#amtArrow)"/>
<g transform="translate(1370 330)"><g class="amt-output-spin">
<circle r="29" fill="#253640" stroke="#e2eaf0" stroke-width="6"/><path d="M0 -28V28M-28 0H28" stroke="#dce5ea" stroke-width="6"/>
<path d="M-10 -28V-48H10V-28M-10 28V48H10V28" stroke="#e2eaf0" stroke-width="8" fill="none"/>
<path d="M-48 -8H-28M28 8H48" stroke="#ffbd63" stroke-width="8"/>
</g></g>
<text x="1370" y="240" class="part-label">OUTPUT YOKE</text><path d="M1370 252V285" class="leader"/>
<text x="1230" y="400" class="micro-label">YOKE ROTATES WITH OUTPUT SHAFT</text>
</g>
<g class="click-part" data-part="oil"><path d="M390 565H1280" stroke="#d7ae43" stroke-width="4" stroke-dasharray="7 8"/><path d="M440 565V510M800 565V510" stroke="#d7ae43" stroke-width="4"/><text x="700" y="595" class="micro-label">SPLASH / DIRECTED LUBRICATION TO GEAR MESHES AND BEARINGS</text></g>
<path d="M420 620H1320" class="amt-flow amt-output-flow" stroke="#ff9f1c" stroke-width="5" stroke-dasharray="13 11" marker-end="url(#amtArrow)"/>
<text x="720" y="660" class="micro-label">TORQUE PATH: FLYWHEEL → CLUTCH → INPUT → COUNTERSHAFT → SELECTED GEAR → THROUGH-SHAFT → OUTPUT YOKE</text>
<text x="720" y="35" class="micro-label">CONCEPTUAL COUNTERSHAFT AMT — ACTUAL RATIOS / SHAFT LAYOUTS VARY BY MODEL</text>
</svg></div>`},
differential:{eyebrow:"HEAVY-DUTY DRIVE AXLE / HOGS-HEAD CUTAWAY",title:"See inside a drive axle differential",intro:"The complete axle housing runs from wheel end to wheel end. The center hogs-head / carrier assembly contains the ring gear, pinion and differential gears. Select a component or switch between straight travel and a turn.",caption:"Driveshaft torque enters the front-mounted pinion in the hogs-head, turns the ring gear and differential carrier, then passes through the side gears into the axle shafts. The open differential allows the two shafts to turn at different speeds in a turn.",parts:[{id:"housing",name:"Axle housing",role:"Supports the differential and encloses the axle shafts.",works:"The axle housing spans the vehicle and supports the wheel ends. The axle shafts run inside the tubes from the differential side gears toward each wheel.",look:"Inspect housing damage, leaks, loose brackets, tube alignment and signs of lubricant contamination.",test:"Check housing alignment, end play and leakage using the axle manufacturer's procedure."},
{id:"hog",name:"Hogs-head / carrier housing",role:"Encloses the differential gearset and supports the pinion and carrier bearings.",works:"The removable center carrier or third-member assembly mounts into the axle housing. It supports the drive pinion, ring gear, differential carrier and their bearings.",look:"Check for cracks, leaks, loose fasteners, damaged mounting surfaces and bearing noise.",test:"Use the correct carrier removal, setup and bearing-preload procedure for the axle family."},
{id:"driveshaft",name:"Driveshaft & pinion yoke",role:"Brings torque from the transmission into the axle.",works:"The driveshaft turns the pinion through the yoke and pinion shaft. The pinion and ring-gear axes are offset and oriented at right angles in a conventional hypoid axle.",look:"Inspect U-joints, slip joint, yoke, balance weights, operating angles and vibration.",test:"Check driveline angles, runout and U-joint condition using OEM limits."},
{id:"pinion",name:"Drive pinion",role:"Drives the ring gear at a right angle.",works:"The pinion gear meshes with the ring gear. The gear pair changes direction and provides the final-drive ratio.",look:"Inspect tooth contact, pitting, chipped teeth, bearing condition, preload history and drive/coast noise.",test:"Measure pinion bearing preload, backlash and tooth contact with the specified setup procedure."},
{id:"ring",name:"Ring gear",role:"Turns the differential carrier.",works:"The ring gear is bolted to the differential case/carrier. Pinion rotation turns the ring gear and carrier assembly.",look:"Look for pitting, scoring, chipped teeth, uneven contact pattern and loose fasteners.",test:"Measure backlash and inspect contact pattern with the axle-specific method."},{id:"carrier",name:"Differential case / carrier",role:"Rotates with the ring gear and carries the internal differential gears.",works:"The carrier rotates as one assembly with the ring gear. It supports the cross-shaft and spider pinions, while the side gears are splined to the axle shafts.",look:"Inspect cracks, cross-shaft bores, bearing journals, thrust surfaces and gear movement.",test:"Inspect internal clearances and components using the axle manufacturer's service procedure."},
{id:"spider",name:"Spider & side gears",role:"Allow the left and right axle shafts to turn at different speeds.",works:"The spider pinions mesh with the two side gears. When both axle shafts rotate at the same speed they do not spin relative to the cross-pin; in a turn they rotate on it so the outside axle shaft can turn faster than the inside shaft.",look:"Inspect tooth wear, cross-pin scoring, thrust washers, chipped teeth and metal in lubricant.",test:"Confirm tire sizes and rolling circumference, then inspect gear condition and clearances per OEM procedure."},
{id:"axles",name:"Axle shafts",role:"Carry torque from the side gears to the wheel ends.",works:"Each axle shaft splines into a side gear and runs through the axle tube to its wheel end. Both receive torque while being free to rotate at different speeds in an open differential.",look:"Inspect splines, shaft condition, wheel-end seals, bearing play and abnormal end play.",test:"Follow axle-specific shaft end-play, seal and wheel-end inspection procedures."},
{id:"bearings",name:"Carrier bearings",role:"Support the rotating differential carrier and maintain gear alignment.",works:"Carrier bearings support the differential case on each side of the ring gear. Pinion bearings support the pinion shaft.",look:"Check roughness, pitting, heat discoloration, lubricant contamination and noise that changes between drive and coast.",test:"Measure preload and adjust only to the axle manufacturer's specified procedure."}
],svg:`<div class="driveline-controls" id="diffControls">
<div class="drive-control-copy"><b>Heavy-duty hypoid drive axle • open differential cutaway</b><span>Follow one connected mechanical path: driveshaft → pinion → ring gear → carrier → spider and side gears → axle shafts → wheel hubs. The ring gear stands vertically in the carrier; the pinion approaches from the driveshaft side and meshes at the lower edge.</span></div>
<div class="drive-control-actions"><button type="button" class="drive-mode active" data-diff-mode="straight">Straight line</button><button type="button" class="drive-mode" data-diff-mode="turn">Turning</button></div>
<div class="drive-status" id="diffStatus" aria-live="polite">Straight line: the pinion drives the ring gear and carrier. Both side gears, axle shafts and wheels turn at the same speed.</div></div>
<div class="cutaway-shell diff-rebuilt-shell"><svg id="diffDiagram" viewBox="0 0 1200 760" role="img" aria-label="Cutaway of a heavy-duty hypoid drive axle. The driveshaft connects to a tapered pinion that meshes with an upright ring gear. The ring gear turns the differential carrier, side gears and spider gears, with axle shafts connecting to both upright wheels.">
<defs>
 <linearGradient id="dfSteel" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#edf3f6"/><stop offset=".28" stop-color="#9cabb4"/><stop offset=".62" stop-color="#536975"/><stop offset="1" stop-color="#172b35"/></linearGradient>
 <linearGradient id="dfHousing" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#9aabb4"/><stop offset=".25" stop-color="#526a76"/><stop offset=".7" stop-color="#263d49"/><stop offset="1" stop-color="#101b23"/></linearGradient>
 <linearGradient id="dfGear" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f4f7f8"/><stop offset=".25" stop-color="#b2c0c8"/><stop offset=".65" stop-color="#627985"/><stop offset="1" stop-color="#203843"/></linearGradient>
 <linearGradient id="dfTire" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#05090c"/><stop offset=".35" stop-color="#39464e"/><stop offset=".65" stop-color="#11191f"/><stop offset="1" stop-color="#05090c"/></linearGradient>
 <radialGradient id="dfCavity"><stop stop-color="#29434f"/><stop offset=".75" stop-color="#101d25"/><stop offset="1" stop-color="#060c11"/></radialGradient>
 <linearGradient id="dfPinion" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f7f0d7"/><stop offset=".25" stop-color="#c5b58b"/><stop offset=".7" stop-color="#786747"/><stop offset="1" stop-color="#342d22"/></linearGradient>
 <marker id="dfArrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0L8 3L0 6Z" fill="#ffad3d"/></marker>
 <clipPath id="dfHousingOpening"><ellipse cx="600" cy="350" rx="245" ry="220"/></clipPath>
</defs>
<!-- Axle housing and tubes: continuous structure from wheel end to wheel end. -->
<g class="click-part" data-part="housing">
 <path d="M180 300H420V400H180Z" fill="url(#dfHousing)" stroke="#c4d0d6" stroke-width="8"/>
 <path d="M780 300H1020V400H780Z" fill="url(#dfHousing)" stroke="#c4d0d6" stroke-width="8"/>
 <path d="M190 322H420V378H190Z" fill="#0a151c" stroke="#81939d" stroke-width="4"/>
 <path d="M780 322H1010V378H780Z" fill="#0a151c" stroke="#81939d" stroke-width="4"/>
</g>
<!-- Wheel assemblies sit at the axle ends. Their sidewalls face the viewer; tread blocks mark rotation. -->
<g class="click-part" data-part="axles">
 <g transform="translate(125 350)"><g class="d3-wheel d3-wheel-left">
  <circle r="116" fill="#030609" stroke="#647580" stroke-width="12"/>
  <circle r="103" fill="url(#dfTire)" stroke="#a4b1b8" stroke-width="5"/>
  <circle r="82" fill="none" stroke="#303f48" stroke-width="12" stroke-dasharray="12 9"/>
  <circle r="59" fill="#263b45" stroke="#c2cdd3" stroke-width="7"/>
  <circle r="36" fill="#101c23" stroke="#8497a1" stroke-width="6"/>
  <circle r="15" fill="#dce5e9" stroke="#293e48" stroke-width="5"/>
  <g stroke="#aebbc3" stroke-width="7" stroke-linecap="round"><path d="M-42 -104L-31 -88M0 -126V-106M42 -104L31 -88M-54 -48L-39 -42M54 -48L39 -42M-54 48L-39 42M54 48L39 42M-42 104L-31 88M0 126V106M42 104L31 88"/></g>
 </g></g>
 <g transform="translate(1075 350)"><g class="d3-wheel d3-wheel-right">
  <circle r="116" fill="#030609" stroke="#647580" stroke-width="12"/>
  <circle r="103" fill="url(#dfTire)" stroke="#a4b1b8" stroke-width="5"/>
  <circle r="82" fill="none" stroke="#303f48" stroke-width="12" stroke-dasharray="12 9"/>
  <circle r="59" fill="#263b45" stroke="#c2cdd3" stroke-width="7"/>
  <circle r="36" fill="#101c23" stroke="#8497a1" stroke-width="6"/>
  <circle r="15" fill="#dce5e9" stroke="#293e48" stroke-width="5"/>
  <g stroke="#aebbc3" stroke-width="7" stroke-linecap="round"><path d="M-42 -104L-31 -88M0 -126V-106M42 -104L31 -88M-54 -48L-39 -42M54 -48L39 -42M-54 48L-39 42M54 48L39 42M-42 104L-31 88M0 126V106M42 104L31 88"/></g>
 </g></g>
</g>
<!-- Real, continuous axle shafts: each one starts at a side gear and ends at the wheel hub. -->
<g class="click-part" data-part="axles">
 <path d="M155 350H505" stroke="#050b10" stroke-width="34" stroke-linecap="round"/>
 <path d="M155 350H505" stroke="url(#dfSteel)" stroke-width="18" stroke-linecap="round"/>
 <path d="M695 350H1045" stroke="#050b10" stroke-width="34" stroke-linecap="round"/>
 <path d="M695 350H1045" stroke="url(#dfSteel)" stroke-width="18" stroke-linecap="round"/>
 <path class="d3-left-flow d3-flow" d="M185 350H485" stroke="#ffad3d" stroke-width="7" stroke-dasharray="13 11" marker-end="url(#dfArrow)"/>
 <path class="d3-right-flow d3-flow" d="M1015 350H715" stroke="#ffad3d" stroke-width="7" stroke-dasharray="13 11" marker-end="url(#dfArrow)"/>
 <g stroke="#f4c47c" stroke-width="4" fill="none" stroke-dasharray="5 6"><ellipse cx="300" cy="350" rx="8" ry="23"/><ellipse cx="900" cy="350" rx="8" ry="23"/></g>
</g>
<!-- Hogs-head cast center section; front opening exposes the actual gear train. -->
<g class="click-part" data-part="hog">
 <path d="M420 245Q600 110 780 245L830 350L780 455Q600 590 420 455L370 350Z" fill="url(#dfHousing)" stroke="#d5dfe4" stroke-width="12"/>
 <ellipse cx="600" cy="350" rx="246" ry="220" fill="url(#dfCavity)" stroke="#152630" stroke-width="14"/>
 <path d="M414 235L448 204M752 204L786 235M414 465L448 496M752 496L786 465" stroke="#e0e8ec" stroke-width="9" stroke-linecap="round"/>
 <path d="M405 350H795" stroke="#81949e" stroke-width="3" stroke-dasharray="7 8" opacity=".65"/>
</g>
<!-- Ring gear is a vertical annular gear with a substantial bevelled face and visible depth. -->
<g class="click-part" data-part="ring" clip-path="url(#dfHousingOpening)">
 <g class="d3-ring-assembly">
  <ellipse cx="600" cy="350" rx="190" ry="190" fill="none" stroke="#111b21" stroke-width="42"/>
  <ellipse cx="600" cy="350" rx="190" ry="190" fill="none" stroke="#d8e1e6" stroke-width="34" stroke-dasharray="7 5"/>
  <ellipse cx="600" cy="350" rx="166" ry="166" fill="none" stroke="url(#dfGear)" stroke-width="30"/>
  <ellipse cx="600" cy="350" rx="142" ry="142" fill="none" stroke="#152832" stroke-width="10"/>
  <ellipse cx="600" cy="350" rx="116" ry="116" fill="none" stroke="#81949e" stroke-width="5" stroke-dasharray="3 8"/>
  <g fill="#d9e2e7" stroke="#293f49" stroke-width="3">
   <path d="M600 145l-10 22h20Z"/><path d="M600 555l-10 -22h20Z"/>
   <path d="M395 350l22 -10v20Z"/><path d="M805 350l-22 -10v20Z"/>
   <path d="M455 205l18 17-17 10Z"/><path d="M745 205l-18 17 17 10Z"/>
   <path d="M455 495l18 -17-17 -10Z"/><path d="M745 495l-18 -17 17 -10Z"/>
  </g>
  <ellipse cx="600" cy="350" rx="105" ry="105" fill="#172a34" stroke="#a9b8c1" stroke-width="10"/>
 </g>
</g>
<!-- Carrier is bolted to the ring gear and rotates with it; its open face reveals the bevel gears. -->
<g class="click-part" data-part="carrier">
 <g class="d3-carrier-assembly">
  <ellipse cx="600" cy="350" rx="124" ry="124" fill="#263d48" fill-opacity=".82" stroke="#d0dbe0" stroke-width="9"/>
  <ellipse cx="600" cy="350" rx="104" ry="104" fill="#101c24" stroke="#8497a1" stroke-width="7"/>
  <path d="M496 350H704" stroke="#c6d2d8" stroke-width="14" stroke-linecap="round"/>
  <circle cx="496" cy="350" r="17" fill="#c7d2d8" stroke="#263b45" stroke-width="6"/>
  <circle cx="704" cy="350" r="17" fill="#c7d2d8" stroke="#263b45" stroke-width="6"/>
 </g>
</g>
<!-- Side gears face inward and are splined to the axle shafts. -->
<g class="click-part" data-part="spider">
 <g transform="translate(510 350)"><g class="d3-side-gear d3-side-left">
  <path d="M-8 -58L-28 -50L-20 -39L-40 -27L-26 -14L-44 0L-26 14L-40 27L-20 39L-28 50L-8 58L0 43L8 58L28 50L20 39L40 27L26 14L44 0L26 -14L40 -27L20 -39L28 -50L8 -58L0 -43Z" fill="url(#dfGear)" stroke="#edf2f4" stroke-width="5"/>
  <ellipse rx="23" ry="38" fill="#172a34" stroke="#c3d0d6" stroke-width="6"/>
 </g></g>
 <g transform="translate(690 350)"><g class="d3-side-gear d3-side-right">
  <path d="M-8 -58L-28 -50L-20 -39L-40 -27L-26 -14L-44 0L-26 14L-40 27L-20 39L-28 50L-8 58L0 43L8 58L28 50L20 39L40 27L26 14L44 0L26 -14L40 -27L20 -39L28 -50L8 -58L0 -43Z" fill="url(#dfGear)" stroke="#edf2f4" stroke-width="5"/>
  <ellipse rx="23" ry="38" fill="#172a34" stroke="#c3d0d6" stroke-width="6"/>
 </g></g>
</g>
<!-- Spider pinions sit on the cross-pin between the side gears. -->
<g class="click-part" data-part="spider">
 <g transform="translate(600 295)"><g class="d3-spider-pinion"><ellipse rx="25" ry="42" fill="url(#dfGear)" stroke="#f0f4f6" stroke-width="5"/><path d="M-20 -25H20M-23 -10H23M-24 7H24M-18 23H18" stroke="#263e49" stroke-width="5"/></g></g>
 <g transform="translate(600 405)"><g class="d3-spider-pinion"><ellipse rx="25" ry="42" fill="url(#dfGear)" stroke="#f0f4f6" stroke-width="5"/><path d="M-20 -25H20M-23 -10H23M-24 7H24M-18 23H18" stroke="#263e49" stroke-width="5"/></g></g>
 <path d="M600 240V460" stroke="#d9e2e7" stroke-width="13" stroke-linecap="round"/>
 <circle cx="600" cy="240" r="11" fill="#8fa1aa" stroke="#e1e8ec" stroke-width="4"/><circle cx="600" cy="460" r="11" fill="#8fa1aa" stroke="#e1e8ec" stroke-width="4"/>
</g>
<!-- Hypoid pinion: tapered gear head on an offset shaft, visibly meshing at the lower ring-gear quadrant. -->
<g class="click-part" data-part="pinion">
 <g transform="translate(600 535) rotate(-18)">
  <g class="d3-pinion-assembly">
   <path d="M-54 -10L-38 -48Q0 -68 38 -48L54 -10Q0 14 -54 -10Z" fill="url(#dfPinion)" stroke="#f5e7bd" stroke-width="6"/>
   <ellipse cx="0" cy="-30" rx="42" ry="22" fill="#c7b58b" stroke="#fff0c9" stroke-width="5"/>
   <g stroke="#4c422f" stroke-width="6"><path d="M-35 -43L-25 -17M-18 -53L-10 -13M0 -55V-12M18 -53L10 -13M35 -43L25 -17"/></g>
  </g>
  <path d="M0 -2L0 130" stroke="#080f14" stroke-width="34" stroke-linecap="round"/>
  <path d="M0 -2L0 130" stroke="url(#dfSteel)" stroke-width="19" stroke-linecap="round"/>
  <path d="M-20 112L20 112L27 146L-27 146Z" fill="#273e49" stroke="#d1dce1" stroke-width="6"/>
  <path d="M-37 147Q0 169 37 147" fill="none" stroke="#d1dce1" stroke-width="10" stroke-linecap="round"/>
 </g>
 <path d="M600 700V680" stroke="#ffad3d" stroke-width="8" stroke-dasharray="10 8" marker-end="url(#dfArrow)"/>
</g>
<!-- Labels and torque direction make the entire connected path explicit. -->
<g pointer-events="none">
 <path d="M600 685L600 630" stroke="#ffad3d" stroke-width="5" stroke-dasharray="9 8" marker-end="url(#dfArrow)"/>
 <text x="600" y="735" class="part-label">DRIVESHAFT INPUT • PINION SHAFT • HYPOID MESH</text>
 <text x="600" y="95" class="part-label">UPRIGHT RING GEAR / DIFFERENTIAL CARRIER</text>
 <text x="300" y="245" class="micro-label">LEFT AXLE SHAFT → WHEEL HUB</text>
 <text x="900" y="245" class="micro-label">RIGHT AXLE SHAFT → WHEEL HUB</text>
 <text x="600" y="575" class="micro-label">PINION MESHES WITH RING GEAR HERE</text>
</g>
</svg></div>`}

};
modules.transmission.eyebrow = "IRONKNUCKLE ORIGINAL AMT TRAINER";
modules.transmission.title = "Explore the automated manual transmission";
modules.transmission.intro = "Explore our independent, simplified AMT model. Rotate the assembly, inspect the components, and use the guided lessons to understand torque flow, gear engagement, shift control, and diagnostics."; 
modules.transmission.caption = "Original conceptual training model. The embedded trainer replaces the former static transmission cutaway and provides rotatable exterior, cutaway and exploded views with interactive component lessons."; 
modules.transmission.svg = "<div class=\"tip\">Open the AMT 3D trainer card above to explore the complete interactive transmission model and guided component lessons.</div>";
modules.differential.svg = "<div class=\"driveline-controls\" id=\"diffControls\">\n<div class=\"drive-control-copy\"><b>3D heavy-duty drive axle • interactive cutaway</b><span>Ring gear and carrier rotate on the axle axis. The hypoid pinion rotates on its perpendicular driveshaft axis. Both axle shafts enter the side gears inside the carrier.</span></div>\n<div class=\"drive-control-actions\"><button type=\"button\" class=\"drive-mode active\" data-diff-mode=\"straight\">Straight line</button><button type=\"button\" class=\"drive-mode\" data-diff-mode=\"left\">Left turn</button><button type=\"button\" class=\"drive-mode\" data-diff-mode=\"right\">Right turn</button><button type=\"button\" class=\"drive-mode\" data-diff-mode=\"pause\">Pause</button></div>\n<div class=\"drive-status\" id=\"diffStatus\" aria-live=\"polite\">3D model loading…</div></div>\n<div id=\"diff3dStage\" class=\"diff3d-stage\" role=\"img\" aria-label=\"Interactive three-dimensional cutaway of a heavy-duty differential showing ring gear, hypoid pinion, carrier, spider gears, axle shafts and wheels\"><div class=\"diff3d-loading\">Building 3D differential assembly…</div></div>\n<div class=\"diff3d-key\"><span>DRIVESHAFT INPUT ↓</span><span>PINION → RING GEAR → CARRIER → SIDE GEARS → AXLE SHAFTS → WHEELS</span><span>Drag to orbit • scroll to zoom</span></div>";;
const differentialLessonDiagram=String.raw`<svg viewBox="0 0 720 310" role="img" aria-label="Simplified differential torque flow: driveshaft, pinion, ring gear and carrier, then spider and side gears to two axle shafts."><defs><marker id="lessonAxleArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#91d8b1"/></marker></defs><g fill="#18241f" stroke="#70c69a" stroke-width="2"><rect x="20" y="25" width="152" height="55" rx="8" data-part="driveshaft"/><rect x="205" y="25" width="126" height="55" rx="8" data-part="pinion"/><rect x="365" y="25" width="148" height="55" rx="8" data-part="ring"/><rect x="546" y="25" width="150" height="55" rx="8" data-part="carrier"/><rect x="264" y="133" width="192" height="60" rx="8" data-part="spider"/><rect x="33" y="238" width="198" height="54" rx="8" data-part="axles"/><rect x="489" y="238" width="198" height="54" rx="8" data-part="axles"/></g><g stroke="#91d8b1" stroke-width="3" fill="none" marker-end="url(#lessonAxleArrow)"><path d="M172 52H201"/><path d="M331 52H361"/><path d="M513 52H542"/><path d="M621 80V107H360V129"/><path d="M320 193V217H132V234"/><path d="M400 193V217H588V234"/></g><g fill="#f1f4f7" font-size="15" font-weight="700" text-anchor="middle" pointer-events="none"><text x="96" y="57">Driveshaft</text><text x="268" y="57">Pinion</text><text x="439" y="57">Ring gear</text><text x="621" y="57">Carrier</text><text x="360" y="158">Spider &amp; side</text><text x="360" y="177">gears</text><text x="132" y="270">Left axle shaft</text><text x="588" y="270">Right axle shaft</text></g></svg>`;
const tabs=[...document.querySelectorAll("[data-system]")],electricalBits=[document.querySelector(".tabs"),document.querySelector(".layout"),document.querySelector(".bench")],explorer=document.getElementById("moduleExplorer"),summary=document.getElementById("summaryView");
function selectSystem(key){tabs.forEach(t=>{const selected=t.dataset.system===key;t.classList.toggle("active",selected);t.setAttribute("aria-current",selected?"page":"false");t.setAttribute("aria-pressed",String(selected));});const electrical=key==="electrical";const heroTitle=document.getElementById("learningHeroTitle"),heroIntro=document.getElementById("learningHeroIntro");const heroCopy={electrical:["See the circuit.<br>Understand the test.","Build confidence with power, ground, circuit protection and meter testing."],engine:["See how the engine works.","Follow air, fuel, compression and combustion through the major engine components."],aftertreatment:["Follow the exhaust.<br>Understand emissions.","Trace exhaust through the DOC, DPF and SCR, and learn what each sensor reports."],transmission:["Follow torque through the gears.","Explore how the clutch, gearsets, shafts and synchronizers transfer engine torque to the driveline."],differential:["See how the axle turns.","Explore how the ring gear, pinion and differential gears split torque while allowing the wheels to turn at different speeds."],summary:["Understand the system.<br>Then verify it.","Quick reference points for electrical, engine, aftertreatment and driveline systems."]};heroTitle.innerHTML=heroCopy[key][0];heroIntro.textContent=heroCopy[key][1];electricalBits.forEach(el=>{if(el)el.style.display=electrical?"":"none";});explorer.style.display=electrical||key==="summary"?"none":"block";summary.style.display=key==="summary"?"block":"none";if(key==="engine"||key==="aftertreatment"||key==="transmission"||key==="differential")renderModule(key);}
let engineCrankFrame=0;
function animateEngineCrank(){
 if(engineCrankFrame)cancelAnimationFrame(engineCrankFrame);
 const svg=document.querySelector("#systemDiagram .cutaway-shell svg");
 if(!svg)return;
 const centers=[850,916,982,1048],phases=[0,Math.PI,Math.PI,0],radius=28,rodLength=150,crankTurnMs=2400,fourStrokeMs=crankTurnMs*2;
 // Illustrative inline-four firing sequence 1-3-4-2. Actual firing order
 // and crank phasing vary by engine; this is a generic teaching animation.
 const firingOffsets=[0,3.6,1.2,2.4].map(seconds=>seconds*1000);
 const pistons=svg.querySelectorAll(".engine-piston");
 const intakeValves=[...svg.querySelectorAll(".intake-valve")],exhaustValves=[...svg.querySelectorAll(".exhaust-valve")];
 const rockers=[...svg.querySelectorAll(".rocker-motion")],bridges=[...svg.querySelectorAll(".valve-bridge")];
 const rods=centers.map((_,i)=>({
  rod:document.getElementById("connecting-rod-"+i),
  highlight:document.getElementById("rod-highlight-"+i),
  small:document.getElementById("rod-small-end-"+i),
  big:document.getElementById("rod-big-end-"+i),
  web:svg.querySelector('[data-crank-index="'+i+'"]'),
  piston:pistons[i],
  intake:intakeValves.find(v=>Number(v.dataset.cylinder)===i),
  exhaust:exhaustValves.find(v=>Number(v.dataset.cylinder)===i),
  rocker:rockers.find(v=>Number(v.dataset.cylinder)===i),
  intakeBridge:bridges.find(v=>Number(v.dataset.cylinder)===i&&v.dataset.valve==="intake"),
  exhaustBridge:bridges.find(v=>Number(v.dataset.cylinder)===i&&v.dataset.valve==="exhaust"),
  fuel:svg.querySelector(".fuel-event"+(i?".f"+(i+1):"")),
  flash:svg.querySelector(".combustion-flash"+(i?".f"+(i+1):""))
 }));
 const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 const draw=(elapsed)=>{
  const crankAngle=(elapsed/crankTurnMs)*Math.PI*2;
  const cyclePosition=((elapsed%fourStrokeMs)+fourStrokeMs)%fourStrokeMs;
  centers.forEach((cx,i)=>{
   const theta=crankAngle+phases[i],crankX=cx+radius*Math.sin(theta),crankY=635-radius*Math.cos(theta);
   const lateralOffset=Math.max(-radius,Math.min(radius,crankX-cx));
   const topY=crankY-Math.sqrt(Math.max(0,rodLength*rodLength-lateralOffset*lateralOffset)),pistonPinBaseY=449;
   const pistonShift=Math.max(0,Math.min(64,topY-pistonPinBaseY));
   const part=rods[i];
   const line="M"+cx.toFixed(2)+" "+topY.toFixed(2)+"L"+crankX.toFixed(2)+" "+crankY.toFixed(2);
   if(part.rod)part.rod.setAttribute("d",line);if(part.highlight)part.highlight.setAttribute("d",line);
   if(part.small){part.small.setAttribute("cx",cx);part.small.setAttribute("cy",topY.toFixed(2));}
   if(part.big){part.big.setAttribute("cx",crankX.toFixed(2));part.big.setAttribute("cy",crankY.toFixed(2));}
   if(part.web)part.web.setAttribute("transform","rotate("+(theta*180/Math.PI).toFixed(2)+" "+cx+" 635)");
   if(part.piston)part.piston.setAttribute("transform","translate(0 "+pistonShift.toFixed(2)+")");
   // Each cylinder fires once per 720 crank degrees. Combustion begins at
   // TDC; the piston then descends on its power stroke.
   const sinceFire=((cyclePosition-firingOffsets[i])%fourStrokeMs+fourStrokeMs)%fourStrokeMs;
   const untilFire=(fourStrokeMs-sinceFire)%fourStrokeMs;
   // 720-degree cycle after firing TDC: power, exhaust, intake, compression.
   const cycleDegrees=(sinceFire/fourStrokeMs)*720;
   const valveState=window.IronKnuckleEngineCycle.getValveState(cycleDegrees);
   const {intakeOpen,exhaustOpen}=valveState;
   const lift=7;
   const iv=part.intake,ev=part.exhaust;
   if(iv)iv.setAttribute("transform","translate(0 "+(intakeOpen?lift:0)+")");
   if(ev)ev.setAttribute("transform","translate(0 "+(exhaustOpen?lift:0)+")");
   const valveActive=intakeOpen||exhaustOpen;
   const rocker=part.rocker,pivotX=rocker?Number(rocker.dataset.pivotX):centers[i];
   if(rocker&&Number.isFinite(pivotX))rocker.setAttribute("transform","rotate("+(valveActive?3*Math.sin(crankAngle*2):0)+" "+pivotX+" 333)");
   const intakeBridge=part.intakeBridge;
   const exhaustBridge=part.exhaustBridge;   if(intakeBridge)intakeBridge.setAttribute("transform","translate(0 "+(intakeOpen?lift:0)+")");
   if(exhaustBridge)exhaustBridge.setAttribute("transform","translate(0 "+(exhaustOpen?lift:0)+")");
   if(part.flash){
    const progress=sinceFire/260;
    part.flash.style.opacity=sinceFire<260?String(Math.max(0,1-progress)):"0";
    part.flash.style.transform="scale("+(sinceFire<260?1.08-progress*.28:.8)+")";   }
   if(part.fuel){
    const injecting=untilFire<230&&untilFire>35;
    part.fuel.style.opacity=injecting?String(Math.min(1,(230-untilFire)/55,untilFire/35)):"0";
   }
  });
 };
 if(reduced){draw(0);return;}
 const start=performance.now();
 const tick=now=>{
  if(!svg.isConnected||document.getElementById("moduleExplorer").style.display==="none")return;
  draw(now-start);engineCrankFrame=requestAnimationFrame(tick);
 };
 draw(0);engineCrankFrame=requestAnimationFrame(tick);
}
function mountDieselFoundation(key){
 const old=document.getElementById("dieselFoundation");if(old)old.remove();
 if(key!=="engine")return;
 const host=document.getElementById("academySystemGuide"),section=document.createElement("section");section.id="dieselFoundation";section.className="academy-inline-demo";
 section.innerHTML='<h2>Module 1 · Four-stroke fundamentals</h2><p>Objective: connect piston motion, valve position and combustion over two crankshaft revolutions.</p><div role="group" aria-label="Select engine stroke" style="display:flex;flex-wrap:wrap;gap:8px"></div><p id="dieselStrokeEvidence" role="status"></p><p>Idealized timing only. Actual valve overlap and injection timing vary by engine.</p><details><summary>Apply it in the bay</summary><p>Low compression can prevent reliable ignition. Compare relative compression and follow the OEM mechanical test procedure before condemning a cylinder. Secure the vehicle and follow approved cranking and fuel-disable procedures.</p><p>After repair, repeat the original test under comparable conditions and confirm the symptom is resolved.</p></details>';
 const strokes=[["Intake",450,"Piston descends; fresh air enters."],["Compression",630,"Piston rises; trapped air heats."],["Power",90,"Combustion pressure drives the piston down."],["Exhaust",270,"Piston rises; exhaust leaves."]];
 const graphic=document.createElement("div");graphic.innerHTML='<svg viewBox="0 0 340 228" role="img" aria-label="Conceptual cylinder cutaway and four-stroke crank angle timeline" style="display:block;width:100%;max-width:520px;margin:12px auto"><rect x="2" y="2" width="336" height="224" rx="10" fill="#101b23"/><path d="M89 54H130M210 54H251" stroke="#8aa1ae" stroke-width="12"/><path d="M122 54V152H218V54" stroke="#8aa1ae" stroke-width="5" fill="none"/><rect id="dieselCylinderGas" x="128" y="58" width="84" height="45" fill="#69b7e8" opacity=".23"/><path d="M154 37V54M186 37V54" stroke="#a3b7c3" stroke-width="4"/><path id="dieselIntakeValve" d="M143 55H165" stroke="#b6cad5" stroke-width="5"/><path id="dieselExhaustValve" d="M175 55H197" stroke="#b6cad5" stroke-width="5"/><path d="M170 18V48" stroke="#e9a13a" stroke-width="6"/><rect x="128" y="103" width="84" height="29" rx="3" fill="#657f8f" stroke="#c6d7df"/><path d="M130 111H210M130 117H210" stroke="#243742" stroke-width="2"/><path d="M170 132V154" stroke="#b8c9d2" stroke-width="8"/><path id="dieselPistonArrow" d="M240 75V126L231 117M240 126L249 117" stroke="#ffb34d" stroke-width="3" fill="none"/><g fill="#d3e0e8" font-size="10" text-anchor="middle"><text x="68" y="39">INTAKE</text><text x="272" y="39">EXHAUST</text><text x="170" y="13">INJECTOR</text><text x="170" y="174">Illustrative mid-stroke position</text></g><g id="dieselCycleSegments"></g><text x="170" y="219" fill="#d3e0e8" text-anchor="middle" font-size="10">Crank angle measured from firing TDC</text></svg><div class="academy-demo-readings"><div><small>CRANK ANGLE</small><strong id="dieselCrankAngle"></strong></div><div><small>CAM ANGLE*</small><strong id="dieselCamAngle"></strong></div><div><small>VALVE STATE</small><strong id="dieselValveReadout"></strong></div></div><small>*Cam rotation relative to the same reference, not timing marks.</small>';
 section.querySelector('[role="group"]').after(graphic);
 const timeline=graphic.querySelector("#dieselCycleSegments");const ns="http://www.w3.org/2000/svg";
 for(const [i,name] of ["Power","Exhaust","Intake","Compression"].entries()){const rect=document.createElementNS(ns,"rect");rect.setAttribute("x",12+i*79);rect.setAttribute("y",185);rect.setAttribute("width",77);rect.setAttribute("height",18);rect.setAttribute("rx",3);rect.setAttribute("data-phase",name.toLowerCase());rect.setAttribute("fill","#2d414d");timeline.append(rect);const t=document.createElementNS(ns,"text");t.setAttribute("x",50+i*79);t.setAttribute("y",198);t.setAttribute("fill","#f1f5f8");t.setAttribute("font-size","9");t.setAttribute("text-anchor","middle");t.textContent=name;timeline.append(t)}

 const group=section.querySelector('[role="group"]'),out=section.querySelector("#dieselStrokeEvidence");
 strokes.forEach(([name,angle,description])=>{const b=document.createElement("button");b.type="button";b.textContent=name;b.style.minHeight="44px";b.setAttribute("aria-pressed","false");b.addEventListener("click",()=>{const state=window.IronKnuckleEngineCycle.getValveState(angle);group.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));out.textContent=description+" Intake valve: "+(state.intakeOpen?"open":"closed")+". Exhaust valve: "+(state.exhaustOpen?"open":"closed")+". Crank angle: "+state.angle+"° from firing TDC.";const q=id=>graphic.querySelector("#"+id),down=state.phase==="power"||state.phase==="intake";q("dieselCrankAngle").textContent=state.angle+"°";q("dieselCamAngle").textContent=(state.angle/2)+"°";q("dieselValveReadout").textContent=state.intakeOpen?"Intake open":state.exhaustOpen?"Exhaust open":"Both closed";q("dieselIntakeValve").setAttribute("transform",state.intakeOpen?"translate(0 9)":"translate(0 0)");q("dieselExhaustValve").setAttribute("transform",state.exhaustOpen?"translate(0 9)":"translate(0 0)");q("dieselPistonArrow").setAttribute("d",down?"M240 75V126L231 117M240 126L249 117":"M240 126V75L231 84M240 75L249 84");q("dieselCylinderGas").setAttribute("fill",state.phase==="power"?"#ff9f1c":state.phase==="compression"?"#e3b567":state.phase==="exhaust"?"#8d9ba3":"#69b7e8");timeline.querySelectorAll("[data-phase]").forEach(el=>el.setAttribute("fill",el.dataset.phase===state.phase?"#9b6324":"#2d414d"));});group.append(b);});
 host.after(section);group.firstElementChild.click();
}

const dieselLessons=[
 {title:"Four-stroke operation",objective:"Explain how compression ignition produces torque.",steps:[["Intake","The descending piston draws air through the intake valve."],["Compression","Both valves close; the rising piston compresses and heats the air."],["Power","Fuel injected near compression TDC ignites in hot air; expanding gas drives the piston down."],["Exhaust","The rising piston expels combustion gases. Actual valve and injection timing varies by engine."]],parts:["intake-valve","piston","injector","exhaust-valve"]},
 {title:"Mechanical timing and valve train",objective:"Relate crankshaft position to valve events.",steps:[["Timing","Two crankshaft revolutions complete one cycle; the camshaft turns once."],["Failure","Incorrect timing or poor valve sealing can reduce compression."],["Test","Secure against unintended starting and follow OEM timing, lash and compression procedures."],["Verify","Confirm timing and repeat the applicable test after repair."]],parts:["crank","camshaft","rocker","intake-valve","exhaust-valve"]},
 {title:"Air and exhaust flow",objective:"Trace intake air and exhaust energy.",steps:[["Flow","Filter → compressor → charge-air cooler → manifold → cylinder."],["Exhaust","Exhaust drives the turbine before flowing to aftertreatment."],["Failure","Restriction, leakage or control faults can reduce available air."],["Test","Compare commanded and actual values under OEM conditions; confirm leaks or restrictions before replacing parts."]],parts:["air","turbo","charge-air-cooler","intake","exhaust"]},
 {"title":"Fuel delivery and injection","objective":"Distinguish low-pressure delivery from high-pressure injection and identify the fuel architecture before testing.","steps":[["Supply","Fuel moves from tank through the applicable pickup, filtration and supply pump to the injection system; routing and return arrangements vary."],["Injection","Common rail stores pressurized fuel in a shared rail. Unit-injector designs generate injection pressure at individual injectors; do not assume a rail exists."],["Failure","Restricted supply, aeration, leakage or inadequate pump/control performance can reduce available fuel."],["Evidence","If supply delivery fails its specified test, investigate supply first; low injection pressure alone does not prove a high-pressure pump failure."],["Safety and verify","Use approved depressurization and test tooling. Never loosen pressurized fuel lines. Repeat the same specified delivery test after correction."]],"parts":["injector"],"lab":["./diesel-engine-arena.html","Practice the diesel fuel-supply case"]},
 {"title":"Boost control and low-power evidence","objective":"Explain why an underboost report is a symptom, not a turbocharger diagnosis.","steps":[["Control","Where fitted, variable turbine geometry changes turbine flow area to influence boost and exhaust pressure; strategies vary."],["Observe","Compare target and actual boost at a matched engine speed and load; check sensor plausibility and actuator feedback when supported."],["Example","Low actual boost plus confirmed charge-air leakage supports investigating the leak. It does not by itself establish a failed turbo."],["Verify","After the supported repair, repeat the specified leak test and compare boost under comparable conditions."]],"parts":["air","turbo","charge-air-cooler","intake","exhaust"],"lab":["./live-data-lab.html","Practice interpreting boost data"]},
 {"title":"Cooling and lubrication","objective":"Trace heat removal and the oil-film supply that protects engine components.","steps":[["Coolant flow","Pump circulation carries engine heat; thermostat regulation and radiator heat rejection control temperature. Exact routing varies."],["Oil flow","The oil pump supplies filtered oil through galleries to bearings and other lubricated components; regulation and bypass arrangements vary."],["Example","A low oil-pressure warning can be an actual pressure loss or an indication fault. Stop operation when required; verify pressure using the approved procedure before attributing it to a sensor."],["Safety and verify","Never open a hot pressurized cooling system. Check coolant and oil under specified safe conditions and repeat the applicable measurement after repair."]],"parts":["cooling","oil","crank","piston"]},
 {"title":"Crank/no-start and rough-running reasoning","objective":"Choose evidence that separates mechanical, electrical, air and fuel causes.","steps":[["Classify","Distinguish no-crank from crank/no-start. On a crank/no-start, establish cranking speed, controller power and synchronization with approved procedures."],["Compare","Check relevant air, compression and fuel evidence for the identified architecture; avoid assuming every no-start is fuel related."],["Example","A weak cylinder contribution can reflect sealing, injection or control issues. Select a test that separates those hypotheses instead of replacing the injector."],["Verify","Confirm the symptom is corrected under comparable conditions, repeat the failed test and recheck relevant fault evidence."]],"parts":["piston","injector","camshaft","intake-valve"],"lab":["./diesel-engine-arena.html","Apply the guided crank/no-start case"]}
];
const drivelineLessons=[{"title":"Final drive and torque path","objective":"Trace engine torque from the driveshaft to both wheel ends.","steps":[["Follow the power","The driveshaft turns the pinion. The pinion drives the ring gear and carrier; side gears transmit torque into the axle shafts."],["Ratio","A 4:1 illustrative final drive requires four pinion revolutions per carrier revolution. It reduces speed and multiplies ideal torque; actual losses and load matter."],["Observe","Select the pinion and ring gear on the existing map. A hypoid gearset has offset axes; this cutaway is conceptual, not a dimensional setup drawing."]],"parts":["driveshaft","pinion","ring","carrier","axles"],"id":"final-drive","exercise":["A 4:1 final drive receives 1,200 rpm at the pinion and 600 N·m of input torque. What is carrier speed and ideal carrier torque?","300 rpm and 2,400 N·m before losses. These illustrative values describe carrier torque, not torque at each individual wheel."]},{"title":"Open differential during a turn","objective":"Explain why the wheels can rotate at different speeds without disconnecting either axle shaft.","steps":[["Straight","With equal axle speeds, spider pinions travel with the carrier without spinning relative to the cross-pin."],["Turning","For equal-size side gears, carrier speed is the average of the two axle speeds. For example, at 100 rpm carrier speed, 80 and 120 rpm axle speeds satisfy the relationship."],["Torque","An ideal open differential applies approximately equal torque to its side gears, not equal speed or power. Available traction can limit usable torque."],["Practice","Compare straight travel and left/right turns in the existing 3D workshop. The model assumes equal tire rolling radii and illustrates motion, not traction forces."]],"parts":["carrier","spider","axles"],"lab":["./learning.html?view=practice&system=differential#moduleExplorer","Operate the existing differential trainer"],"id":"differential-action","exercise":["The carrier rotates at 100 rpm. The inside axle turns at 80 rpm. Predict the outside axle speed before using the existing 3D trainer.","120 rpm for equal-size side gears: (80 + 120) ÷ 2 = 100 rpm. Equal axle speeds are not required for an open differential to transmit torque."]},{"title":"Driveline vibration and wheel-end evidence","objective":"Distinguish driveline, tire and wheel-end hypotheses before condemning the axle.","steps":[["Classify","Note whether the complaint changes with vehicle speed, engine speed, load or turning. Similar symptoms may come from different components."],["Compare","Inspect tires, U-joints, driveshaft condition, yokes and wheel-end evidence using applicable procedures. Check for leaks and abnormal play."],["Interpret","A speed-related vibration does not by itself prove a driveshaft fault; use approved runout, angle or other checks to distinguish candidates."],["Verify","Use a safe vehicle-specific confirmation test under comparable conditions after the supported repair."]],"parts":["housing","driveshaft","axles","bearings"],"id":"vibration","exercise":["A vibration follows road speed and remains at similar road speeds in different selected gears. Does it prove a driveshaft defect?","No. The pattern supports investigating road-speed-related sources, including tires, wheel ends, driveshaft and axle. Separate them using approved inspection and measurement."]},{"title":"Gear noise, backlash and bearing preload","objective":"Relate gear mesh and bearing support to a drive or coast noise complaint.","steps":[["Mesh","Backlash is clearance between mating gear teeth. Bearing preload controls bearing loading and support; neither should be set from a generic value."],["Evidence","Drive/coast noise can help guide investigation but is not proof of a particular tooth or bearing defect."],["Test","Inspect lubricant and gear condition, then follow the identified axle manufacturer's measurement sequence for backlash, contact pattern and preload."],["Verify","Use model-specific setup limits and approved retest procedures. Do not adjust a gearset merely to silence a noise."]],"parts":["pinion","ring","carrier","bearings"],"id":"gear-noise","exercise":["A drive/coast noise changes when torque reverses. Can you establish the exact failed gear or adjust backlash based on that symptom?","No. It guides investigation of load-sensitive gear and bearing evidence. Identify the axle, inspect and measure using the specified setup sequence; do not change settings based on sound alone."]},{"title":"Lubrication, leakage and safe verification","objective":"Use inspection evidence to distinguish leakage, lubrication and internal wear concerns.","steps":[["Inspect","Check lubricant type, level and condition using the axle-specific procedure. Identify the source of leaks rather than assuming the nearest seal failed."],["Safety","Secure the vehicle against movement, use rated lifting/support equipment when required, and follow stored-energy precautions. Do not work beneath an unsupported vehicle."],["Evidence","Metal debris or heat may support further investigation, but interpretation depends on the condition, service history and OEM limits."],["Verify","Confirm corrected leakage or abnormal condition and repeat the specified inspection or operating check."]],"parts":["housing","hog","axles","bearings"],"id":"lubrication","exercise":["Lubricant appears around a wheel-end area. Does that prove the nearest seal caused the leak?","No. Locate the source, assess lubricant level and condition and check relevant venting or other causes using applicable procedures. Secure and support the vehicle as specified; verify after repair."]}];
const transmissionLessons=[{"id":"torque-flow","title":"Clutch and torque flow","objective":"Trace torque through a constant-mesh manual transmission and distinguish neutral from clutch release.","steps":[["Clutch","When engaged, the clutch connects engine torque to the input shaft. Releasing it disconnects that drive; a moving vehicle can still back-drive parts of the transmission."],["Torque path","The input gear drives the countershaft. When a selected gear is coupled to the mainshaft, torque can reach the output."],["Neutral","Input and countershaft gears may rotate while no forward or reverse gear is selected. The stationary-output teaching model illustrates the absence of engine-driven output, not every real operating state."]],"parts":["bell","input","counter","main","output"],"lab":["./manual-10-speed.html","Observe clutch and torque flow in the existing trainer"],"exercise":["The clutch is engaged, the selector is in neutral and the input shaft rotates. Must engine torque drive the output?","No. Without a selected gear coupled to the mainshaft, the intended engine-to-output torque path is incomplete."]},{"id":"gear-ratios","title":"Gear ratios and torque multiplication","objective":"Calculate ideal output speed and torque for a reduction ratio.","steps":[["Ratio","For an input-to-output speed ratio of 4:1, the input makes four revolutions per output revolution."],["Speed","A reduction gear allows the engine to operate faster than the output shaft; an overdrive ratio can produce output speed higher than input speed."],["Torque","Ignoring losses, torque multiplies in proportion to speed reduction. Actual output depends on losses, load and operating conditions."]],"parts":["counter","main","output"],"lab":["./manual-10-speed.html","Compare relative speed in the existing trainer"],"exercise":["An ideal gearbox receives 1,600 rpm and 500 N·m through a 4:1 reduction. Predict output speed and torque.","400 rpm and 2,000 N·m in the ideal lossless model. These are teaching values, not a vehicle rating or service specification."]},{"id":"gear-engagement","title":"Constant mesh and gear engagement","objective":"Explain how a shift collar couples a free-running gear to the mainshaft.","steps":[["Constant mesh","Mating gear teeth remain meshed while unselected mainshaft gears can rotate relative to their shaft."],["Engagement","A shift fork moves the collar to engage the selected gear's coupling teeth. Not every design uses synchronizers; the architecture must be identified."],["Shift quality","Excessive speed mismatch, incomplete clutch release or worn engagement hardware can interfere with a shift. A grinding symptom does not prove one failed component."]],"parts":["main","collar","bell"],"lab":["./manual-10-speed.html","Observe the existing engagement model"],"exercise":["The driver reports grinding during lever shifts. Would this establish a worn shift collar?","No. Check operating technique, clutch release and applicable shift-system evidence before concluding that internal engagement hardware is damaged."]},{"id":"range-splitter","title":"Range and splitter operation","objective":"Distinguish main-section gear selection from additional ratio stages.","steps":[["Range","A range stage extends the overall ratio spread. Some conventional 10-speed designs use five main-section positions in each of two ranges."],["Splitter","Where fitted, a splitter provides additional ratio choices within a gear group. It is not the same mechanism as a range stage."],["Fault isolation","A concern confined to one range transition can guide investigation of the relevant control and mechanical stages. Exact shift sequences, air requirements and tests depend on the identified model."]],"parts":["counter","main","collar","output"],"lab":["./manual-10-speed.html","Compare low and high range in the existing model"],"exercise":["A conventional range-shift transmission operates normally in low range but will not complete the high-range transition. What is a supported first direction?","Establish the exact model and verify range-control inputs, applicable supply and actuation evidence before assuming internal gear damage."]},{"id":"amt-control","title":"Automated manual shift control","objective":"Relate commanded shifts to clutch, actuator and position feedback.","steps":[["Control","An AMT automates elements of clutch and gear selection while retaining a mechanical geartrain. Pneumatic, electric and other actuation arrangements vary."],["Coordination","During a shift, the controller coordinates torque changes, clutch operation where required, selection and confirmation of engagement."],["Evidence","Requested gear, actual gear, shaft speeds and position feedback help distinguish a command from successful engagement. A missing response may result from supplies, circuits, controls or mechanical resistance."]],"parts":["bell","collar","input","output"],"lab":["./amt-transmission.html","Observe the existing AMT trainer"],"exercise":["A controller requests a gear, but measured position feedback does not reach the expected state. Does the command prove an internal gearbox failure?","No. Follow model-specific supply, wiring, actuator and feedback tests before deciding whether a mechanical obstruction is supported."]},{"id":"diagnostic-reasoning","title":"Transmission fault isolation and verification","objective":"Use the complaint and independent evidence to distinguish clutch, control, lubrication and mechanical concerns.","steps":[["Classify","Separate a no-engagement complaint from slipping, noise, harsh shifting or loss of a specific gear or range."],["Compare","Check applicable supply and control evidence, clutch response, shaft-speed relationships, fluid condition and mechanical evidence. Use the correct service procedure and operating conditions."],["Verify","Secure the vehicle against unintended movement, follow stored-energy and support precautions, and repeat the approved test under comparable conditions after the supported repair."]],"parts":["bell","collar","oil","output"],"lab":["./amt-transmission.html","Apply the existing shift-control demonstration"],"exercise":["Engine speed increases without a proportional increase in road speed while a gear is commanded. Is clutch slip confirmed?","Not yet. Establish actual gear engagement, speed measurements and operating state. Use the specified clutch or driveline test to confirm the supported cause before repair."]}];
function mountDieselAirPath(host){
 const section=document.createElement("section");section.id="dieselAirPath";section.className="academy-inline-demo";
 section.innerHTML='<h3>Trace the air and exhaust paths</h3><p>Follow the two separate gas streams, connected by the turbocharger shaft.</p><svg viewBox="0 0 340 216" role="img" aria-label="Conceptual turbocharged diesel intake and exhaust flow" style="display:block;width:100%;max-width:520px;margin:auto"><rect x="2" y="2" width="336" height="212" rx="9" fill="#101b23"/><g fill="none" stroke-width="3"><path d="M48 48H105M155 48H221M270 48H309V112H270" stroke="#69b7e8"/><path d="M221 112H155M105 112H48V170H95" stroke="#e9a13a"/><path d="M130 73V87" stroke="#b8c9d2" stroke-dasharray="3 2"/></g><g fill="#233744" stroke="#8ba5b4"><rect data-air-stage="filter" x="8" y="30" width="40" height="36" rx="5"/><rect data-air-stage="compressor" x="105" y="23" width="50" height="50" rx="7"/><rect data-air-stage="cooler" x="221" y="30" width="49" height="36" rx="5"/><rect data-air-stage="cylinder" x="221" y="92" width="49" height="40" rx="5"/><rect data-air-stage="turbine" x="105" y="87" width="50" height="50" rx="7"/><rect data-air-stage="outlet" x="95" y="152" width="113" height="36" rx="5"/></g><g fill="#dce6ed" font-size="9" text-anchor="middle"><text x="28" y="51">FILTER</text><text x="130" y="46">COMP.</text><text x="245" y="51">CAC</text><text x="245" y="115">CYLINDER</text><text x="130" y="115">TURBINE</text><text x="151" y="173">AFTERTREATMENT</text><text x="185" y="83">Shaft</text><text x="170" y="204">Blue: intake air · amber: exhaust gas</text></g><g fill="#69b7e8"><path d="M78 43L85 48L78 53Z M184 43L191 48L184 53Z M304 83L309 90L314 83Z"/></g><g fill="#e9a13a"><path d="M193 107L186 112L193 117Z M77 107L70 112L77 117Z M74 165L81 170L74 175Z"/></g></svg><label>Follow a stage<select id="dieselAirStage"></select></label><p id="dieselAirEvidence" role="status"></p>';
 const stages=[["filter","1 · Air filter","The filter removes airborne contaminants. A restriction may limit airflow; confirm restriction with the specified test."],["compressor","2 · Compressor","Exhaust energy drives the turbine, which turns the compressor through a shaft. The compressor raises intake-air pressure and temperature."],["cooler","3 · Charge-air cooler","The cooler rejects heat from the compressed air. Cooler air is denser at the same pressure. A confirmed leak here can reduce air delivered to the engine."],["cylinder","4 · Engine cylinder","The cylinder receives charge air. Fuel is injected near the end of compression and burns in the heated air. The exhaust stroke expels gas."],["turbine","5 · Exhaust turbine","Exhaust gas transfers energy to the turbine wheel, driving the compressor. Exhaust-side conditions and turbo control influence available boost."],["outlet","6 · Aftertreatment","Exhaust leaving the turbine enters the applicable emissions system. Restriction or leakage can affect operation; identify the actual architecture before testing."]];
 const select=section.querySelector("#dieselAirStage");for(const [id,label] of stages){const o=document.createElement("option");o.value=id;o.textContent=label;select.append(o)}function update(){const [id,,copy]=stages.find(s=>s[0]===select.value);section.querySelector("#dieselAirEvidence").textContent=copy;section.querySelectorAll("[data-air-stage]").forEach(el=>{el.setAttribute("stroke",el.dataset.airStage===id?"#ffb34d":"#8ba5b4");el.setAttribute("stroke-width",el.dataset.airStage===id?"3":"1")})}select.onchange=update;update();host.before(section);
}
const dieselEvidenceModels={"fuel-delivery":{"title":"Follow fuel from supply to injection","intro":"Identify the injection architecture first. The simplified diagrams omit returns and auxiliary components; they are not plumbing drawings.","cases":[{"id":"rail","label":"Common rail · supply evidence available","nodes":["Tank / filter","Supply stage","High-pressure pump","Shared rail","Injectors"],"values":["Fuel source","Specified test passes","Pressure generation","Requested / actual","Metered injection"],"highlight":3,"question":"Supply delivery meets the specified test, but rail pressure fails to reach the requested value. What does this establish?","choices":["The high-pressure pump is definitely defective.","Further rail-pressure diagnosis is needed.","The supply stage must be replaced."],"correct":1,"reason":"The low-pressure test passed in this case. Investigate the remaining supported causes, including pressure measurement, control and leakage, with architecture-specific tests. A pressure shortfall does not identify a failed pump."},{"id":"supply","label":"Common rail · supply test fails","nodes":["Tank / filter","Supply stage","High-pressure pump","Shared rail","Injectors"],"values":["Inspect path","Test fails","Not established","Below request","Not established"],"highlight":1,"question":"Which evidence should guide the next diagnostic direction?","choices":["Investigate the failed supply test.","Replace the injectors.","Condemn the rail-pressure sensor."],"correct":0,"reason":"Inadequate delivery to the high-pressure system can prevent rail-pressure buildup. Investigate the failed supply test before condemning downstream parts; retest both supply and injection evidence."},{"id":"unit","label":"Unit-injector architecture","nodes":["Tank / filter","Supply stage","Head gallery","Unit injectors","Cylinder"],"values":["Fuel source","Low-pressure fuel","Fuel distribution","Pressure generated locally","Injection"],"highlight":3,"question":"Does this conceptual unit-injector system have a shared high-pressure fuel rail?","choices":["Yes, every diesel injection system uses one.","No, pressure is generated at individual injectors.","Yes, the low-pressure gallery is the high-pressure rail."],"correct":1,"reason":"Unit injectors generate injection pressure locally; actuation designs vary. The low-pressure distribution gallery is not the common-rail high-pressure reservoir. Identify the specific engine architecture and use its test procedures."}]},"boost":{"title":"Interpret target, actual and independent evidence","intro":"Compare data at matched speed, load and operating conditions. Target and actual refer to the same pressure definition; no generic limits are implied.","cases":[{"id":"leak","label":"Underboost · confirmed charge-air leakage","nodes":["Compressor","Charge-air path","Intake manifold","Boost feedback"],"values":["Not condemned","Leak confirmed","Below target","Plausible"],"highlight":1,"question":"What direction is supported by the independent leak test?","choices":["Investigate and correct the confirmed leak.","Replace the turbo because actual boost is low.","Adjust boost targets to match the reading."],"correct":0,"reason":"A confirmed charge-air leak can reduce delivered air. Correct the supported leak and repeat the specified leak test and comparable boost evaluation. Other causes may remain."},{"id":"control","label":"Underboost · actuator feedback discrepancy","nodes":["Control request","Actuator feedback","Turbine geometry","Boost response"],"values":["Requested movement","Does not follow","Not established","Below target"],"highlight":1,"question":"Does a command/feedback discrepancy prove the turbocharger assembly is defective?","choices":["Yes, replace the assembly.","No, investigate the control and feedback path.","No, ignore the discrepancy."],"correct":1,"reason":"The discrepancy guides testing of supplies, actuator operation, feedback, wiring and mechanical movement as applicable. Use the identified design's procedure; feedback alone cannot establish the failed part."},{"id":"signal","label":"Underboost · pressure signal disagreement","nodes":["Air path","Pressure sensor","Reported actual","Independent test"],"values":["Not established","Signal suspect","Below target","Disagrees"],"highlight":2,"question":"What must be resolved before relying on the reported pressure?","choices":["The reported value must be trusted.","The sensor must be replaced immediately.","The measurement discrepancy must be investigated."],"correct":2,"reason":"A pressure signal disagreement undermines the interpretation of reported boost. Check reference, return, signal, sensing path and test conditions where applicable. Verify plausibility before using the reported value to condemn hardware."}]},"cooling-lubrication":{"title":"Separate thermal control from oil-film protection","intro":"Cooling transfers heat; lubrication reduces friction, carries heat and supplies protected interfaces. Routing and bypasses depend on engine design.","cases":[{"id":"coolant","label":"Cooling circulation · normal temperature control","nodes":["Coolant pump","Engine jackets","Thermostat","Radiator"],"values":["Circulation","Absorbs heat","Regulates routing","Rejects heat"],"highlight":3,"question":"What is the radiator's primary role in this simplified path?","choices":["Generate injection pressure.","Transfer coolant heat to surrounding air.","Create engine oil pressure."],"correct":1,"reason":"The pump circulates coolant through the engine; thermostat routing controls heat rejection. The radiator transfers heat to air. The actual bypass and cooling circuit vary."},{"id":"hot","label":"High temperature · cooling evidence incomplete","nodes":["Temperature","Coolant flow","Heat rejection","Operating load"],"values":["Warning","Not established","Not established","Record conditions"],"highlight":0,"question":"Can the warning alone identify a defective thermostat?","choices":["Yes, replace it.","No, open the hot pressure cap to check flow.","No, follow approved safe checks to establish the cause."],"correct":2,"reason":"Stop or limit operation as required. Never open a hot pressurized cooling system. Verify the indication and investigate coolant condition, circulation, heat rejection and load using the specified procedure."},{"id":"oil","label":"Oil pressure warning · true pressure unverified","nodes":["Sump / pickup","Oil pump","Filter / galleries","Bearings"],"values":["Supply path","Pressure source","Distribution","Oil-film supply"],"highlight":3,"question":"What is the appropriate response to an unverified low-oil-pressure warning?","choices":["Continue running until the sensor fails.","Stop operation as required and verify pressure safely.","Assume the warning proves bearing failure."],"correct":1,"reason":"Loss of oil pressure can damage an engine. Follow the specified shutdown and safe pressure verification procedure before treating the warning as an indication fault. Do not operate merely to reproduce a potentially damaging condition."}]},"no-start":{"title":"Classify the symptom before choosing a test","intro":"A case is a reasoning exercise, not a command to crank a vehicle. Follow starting-system safety, fuel-disable and test procedures for the identified engine.","cases":[{"id":"no-crank","label":"No crank · starter does not rotate engine","nodes":["Start request","Authorization","Starter path","Engine rotation"],"values":["Present","Not established","Not tested","Absent"],"highlight":1,"question":"Which direction matches the evidence?","choices":["Begin with injection pressure.","Establish crank authorization and the starting path.","Replace all injectors."],"correct":1,"reason":"No-crank and crank/no-start are different symptoms. Establish the permitted start request, battery and loaded starter evidence first. Never bypass interlocks."},{"id":"sync","label":"Cranks normally · synchronization not established","nodes":["Engine rotation","Position signals","Synchronization","Injection enable"],"values":["Observed","Needs evaluation","Not established","Not established"],"highlight":2,"question":"What should be established before attributing the no-start to fuel delivery?","choices":["Position signal and synchronization evidence.","A new fuel pump.","A higher commanded rail-pressure value."],"correct":0,"reason":"The controller may require usable speed and position information for injection. Use approved signal and mechanical timing checks for the architecture. Do not assume a missing synchronization status identifies a specific sensor."},{"id":"fuel","label":"Cranks · synchronization established · supply test fails","nodes":["Engine rotation","Synchronization","Fuel supply","Injection evidence"],"values":["Observed","Established","Test fails","Not established"],"highlight":2,"question":"Which supported fault direction should be investigated first?","choices":["Replace the engine controller.","Assume mechanical timing is wrong.","Investigate the failed fuel supply test."],"correct":2,"reason":"An actual failed supply test supports investigating supply delivery. After correcting the supported cause, repeat the failed test and verify starting under comparable conditions. Additional faults may remain."},{"id":"rough","label":"Starts · weak cylinder contribution","nodes":["Cylinder contribution","Sealing","Fuel delivery","Control"],"values":["Weak cylinder","Not established","Not established","Not established"],"highlight":0,"question":"Does weak contribution prove an injector is defective?","choices":["Yes, replace it.","No, choose evidence that separates sealing, fuel and control.","Yes, if no other code is present."],"correct":1,"reason":"A contribution result identifies an imbalance, not the cause. Use approved cylinder, compression and electrical/fuel tests to discriminate hypotheses, then verify the corrected symptom."}]}};
function mountDieselEvidence(unit,host){
 const model=dieselEvidenceModels[unit];if(!model)return;
 const d=document,section=d.createElement("section");section.id="dieselEvidenceModel";section.className="academy-inline-demo";section.setAttribute("aria-label","Interactive diesel reasoning model");
 const h=d.createElement("h3"),intro=d.createElement("p"),label=d.createElement("label"),select=d.createElement("select"),graphic=d.createElement("div"),question=d.createElement("h4"),answers=d.createElement("div"),result=d.createElement("p"),note=d.createElement("small");
 h.textContent=model.title;intro.textContent=model.intro;label.textContent="Choose a teaching case ";select.id="dieselEvidenceCase";for(const item of model.cases){const option=d.createElement("option");option.value=item.id;option.textContent=item.label;select.append(option)}label.append(select);graphic.id="dieselEvidenceGraphic";question.id="dieselEvidenceQuestion";answers.id="dieselEvidenceAnswers";answers.className="academy-choice-grid";result.id="dieselEvidenceResult";result.setAttribute("role","status");note.textContent="Evidence map, not a plumbing or wiring schematic. Formative reasoning only; use the existing knowledge checks and practice trainers for recorded credit.";
 section.append(h,intro,label,graphic,question,answers,result,note);
 const ns="http://www.w3.org/2000/svg";
 function draw(){
 const item=model.cases.find(x=>x.id===select.value);graphic.replaceChildren();answers.replaceChildren();result.textContent="Choose the conclusion supported by the displayed evidence.";question.textContent=item.question;
 const svg=d.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 340 "+(item.nodes.length*67+16));svg.setAttribute("role","img");svg.setAttribute("aria-label",item.nodes.map((name,i)=>name+": "+item.values[i]).join("; "));svg.style.cssText="display:block;width:100%;max-width:460px;margin:10px auto";
 const element=(tag,attrs,text)=>{const el=d.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(text)el.textContent=text;svg.append(el);return el};
 element("rect",{x:2,y:2,width:336,height:item.nodes.length*67+12,rx:9,fill:"#101b23"});
 item.nodes.forEach((name,i)=>{const y=12+i*67,focused=i===item.highlight;if(i>0){element("path",{d:"M170 "+(y-14)+"V"+y+" M165 "+(y-5)+"L170 "+y+"L175 "+(y-5),stroke:"#8099a8","stroke-width":2,fill:"none"});}element("rect",{x:22,y,width:296,height:51,rx:6,fill:focused?"#433526":"#20343f",stroke:focused?"#ffb34d":"#617e8c","stroke-width":focused?2:1,"data-evidence-node":i});element("text",{x:170,y:y+19,fill:"#e8f0f4","font-size":13,"font-weight":"700","text-anchor":"middle"},name);element("text",{x:170,y:y+37,fill:focused?"#ffd99d":"#b8d1df","font-size":12,"text-anchor":"middle"},item.values[i]);});graphic.append(svg);
 item.choices.forEach((copy,i)=>{const button=d.createElement("button");button.type="button";button.textContent=copy;button.setAttribute("aria-pressed","false");button.addEventListener("click",()=>{answers.querySelectorAll("button").forEach(b=>{b.setAttribute("aria-pressed",String(b===button));b.classList.remove("academy-answer-correct","academy-answer-incorrect")});const ok=i===item.correct;button.classList.add(ok?"academy-answer-correct":"academy-answer-incorrect");result.textContent=ok?"Supported. "+item.reason:"That conclusion is not supported by the displayed evidence. Reconsider what was actually established and choose again.";});answers.append(button);});
 }
 select.onchange=draw;draw();host.before(section);
}
function mountSystemInstruction(key){
 for(const id of ["dieselInstruction","drivelineInstruction","transmissionInstruction"]){const previous=document.getElementById(id);if(previous)previous.remove()}
 const diesel=key==="engine",transmission=key==="transmission",driveline=key==="differential"&&document.body.dataset.academyView==="system",requested=new URLSearchParams(location.search).get("unit");if(!diesel&&!driveline&&!(transmission&&requested!==null))return;
 const lessons=diesel?dieselLessons:transmission?transmissionLessons:drivelineLessons;
 const courseName=diesel?"Diesel Engines & Fuel":transmission?"Transmissions":"Drivetrain",instructionId=diesel?"dieselInstruction":transmission?"transmissionInstruction":"drivelineInstruction";
 const dieselUnitIds=["four-strokes","valve-timing","airflow","fuel-delivery","boost","cooling-lubrication","no-start"],dieselExercises=[["During compression, should the intake valve remain open in the idealized cycle? Predict the answer, then use the stroke demonstration.","No. Both valves are closed through ideal compression, allowing pressure and temperature to rise. Actual valve timing varies."],["The crankshaft rotates twice. How many revolutions does the camshaft complete in a conventional four-stroke engine?","One. A 2:1 crank-to-cam speed relationship synchronizes valve events to the 720° cycle. A specific engine's timing marks and procedures must be verified."],["Air is entering the compressor, but a leak is confirmed between the cooler and intake manifold. What happens to the available charge air?","Some compressed air can escape before reaching the cylinders. The leak supports testing the charge-air path rather than immediately condemning the compressor."],["A common-rail engine fails its specified low-pressure delivery test and cannot build requested rail pressure. What is the supported diagnostic direction?","Investigate the low-pressure supply fault first. Rail pressure alone does not establish high-pressure pump or injector failure. Use approved pressure and depressurization procedures."],["Under comparable load, actual boost is low and an approved charge-air leak test confirms a leak. Is a replacement turbo supported?","Not from that evidence. Repair the confirmed leakage as appropriate, repeat the leak test and compare boost under the same conditions before pursuing other hypotheses."],["An engine reports low oil pressure. Should the sensor be replaced before confirming actual pressure?","No. Stop operation as required and follow the specified safe pressure verification procedure. A genuine loss of lubrication pressure may damage the engine."],["A cranking engine has low cylinder contribution after it starts. Does this alone prove an injector failure?","No. Mechanical sealing, fuel delivery and electrical control are possible contributors. Choose evidence that distinguishes these causes, then verify the original symptom after repair."]];
 const unitIds=diesel?dieselUnitIds:lessons.map(l=>l.id),exercises=diesel?dieselExercises:lessons.map(l=>l.exercise),unitMode=(diesel||transmission||driveline)&&requested!==null;
 const unitIndex=Math.max(0,unitIds.indexOf(requested));
 const unitHref=i=>"./learning.html?system="+encodeURIComponent(key)+"&unit="+encodeURIComponent(unitIds[i]);
 const map=document.getElementById("moduleExplorer");let reference=null;
 if(unitMode){map.dataset.lessonUnit=key;reference=document.createElement("details");reference.id=diesel?"dieselLessonReference":transmission?"transmissionLessonReference":"drivelineLessonReference";reference.className="academy-component-details academy-unit-reference";const caption=document.createElement("summary");caption.textContent="Explore the system map and component knowledge checks";reference.append(caption);for(const node of [map.querySelector(".module-heading"),document.getElementById("academySystemGuide"),document.getElementById("componentList"),map.querySelector('[data-ik-expand="learningSystemSurface"]'),map.querySelector(".module-grid")]){if(node)reference.append(node)}map.append(reference);}

 const section=document.createElement("section");section.id=instructionId;section.className="academy-inline-demo";section.setAttribute("aria-label",diesel?"Diesel foundation lessons":transmission?"Transmission foundation lessons":"Drivetrain foundation lessons");
 const heading=document.createElement("h3");heading.textContent=diesel?"Diesel foundation · guided lessons":"Drivetrain foundation · guided lessons";if(unitMode){section.classList.add("academy-unit-lesson");heading.textContent=courseName+" · lesson "+(unitIndex+1)+" of "+lessons.length;}section.append(heading);
 const label=document.createElement("label");label.textContent="Choose lesson ";const select=document.createElement("select");lessons.forEach((l,i)=>{const o=document.createElement("option");o.value=String(i);o.textContent=(i+1)+". "+l.title;select.append(o)});label.append(select);section.append(label);if(unitMode)select.value=String(unitIndex);
 const content=document.createElement("div");section.append(content);
 function draw(){const l=lessons[Number(select.value)];content.replaceChildren();const objective=document.createElement("p");objective.textContent=l.objective;if(unitMode){const title=document.createElement("h2");title.textContent=l.title;content.append(title);objective.className="academy-unit-objective";objective.textContent="Learning objective: "+l.objective;}content.append(objective);const steps=document.createElement("ol");l.steps.forEach(([title,body])=>{const li=document.createElement("li"),b=document.createElement("strong");b.textContent=title+": ";li.append(b,document.createTextNode(body));steps.append(li)});content.append(steps);if(unitMode){const example=exercises[Number(select.value)],task=document.createElement("section");task.className="academy-unit-exercise";const h=document.createElement("h3"),q=document.createElement("p"),answer=document.createElement("details"),summary=document.createElement("summary"),explanation=document.createElement("p");h.textContent="Apply what you learned";q.textContent=example[0];summary.textContent="Reveal the reasoning";explanation.textContent=example[1];answer.append(summary,explanation);task.append(h,q,answer);content.append(task);}const links=document.createElement("div");links.className="component-list";l.parts.forEach(id=>{const p=modules[key].parts.find(x=>x.id===id);if(!p)return;const b=document.createElement("button");b.type="button";b.className="component-chip";b.textContent="Explore "+p.name;b.addEventListener("click",()=>{if(reference)reference.open=true;selectPart(key,id);document.getElementById("componentPanel").scrollIntoView({block:"nearest"});});links.append(b)});content.append(links);if(l.lab){const nav=document.createElement("div");nav.className="academy-lesson-nav";const a=document.createElement("a");a.href=l.lab[0];a.textContent=l.lab[1]+" →";nav.append(a);content.append(nav)}const note=document.createElement("small");note.textContent="Use existing component quick checks to record knowledge. Reading alone does not award credit.";content.append(note);}
 if(unitMode){select.addEventListener("change",()=>location.assign(unitHref(Number(select.value))));draw();map.prepend(section);
 const foundation=document.getElementById("dieselFoundation");if(foundation){foundation.hidden=unitIndex>1;if(unitIndex<=1){foundation.querySelector("h2").textContent=unitIndex===0?"Explore the four strokes":"Explore crankshaft and camshaft timing";section.querySelector(".academy-unit-exercise").before(foundation);}}if(diesel&&unitIndex===2)mountDieselAirPath(section.querySelector(".academy-unit-exercise"));if(diesel&&unitIndex>=3)mountDieselEvidence(unitIds[unitIndex],section.querySelector(".academy-unit-exercise"));
 const nav=document.createElement("nav");nav.className="academy-lesson-nav";nav.setAttribute("aria-label",diesel?"Diesel lesson navigation":transmission?"Transmission lesson navigation":"Drivetrain lesson navigation");const prev=document.createElement("a"),next=document.createElement("a");prev.href=unitIndex>0?unitHref(unitIndex-1):"./learning.html?view=paths&track="+encodeURIComponent(key);prev.textContent=unitIndex>0?"← Previous lesson":"← Course overview";next.href=unitIndex<lessons.length-1?unitHref(unitIndex+1):"./learning.html?view=paths&track="+encodeURIComponent(key)+"&level=intermediate";next.textContent=unitIndex<lessons.length-1?"Next lesson →":"Continue to practice →";nav.append(prev,next);section.append(nav);
 }else{select.addEventListener("change",draw);draw();document.getElementById("academySystemGuide").after(section);}
}
function renderModule(key){const m=modules[key];document.getElementById("moduleEyebrow").textContent=m.eyebrow;document.getElementById("moduleTitle").textContent=m.title;document.getElementById("moduleIntro").textContent=m.intro;window.IronKnuckleAcademyActivities.mountVisualGuide(document.getElementById("academySystemGuide"),key==="differential"&&document.body.dataset.academyView==="practice"?"axlePractice":key);document.getElementById("diagramCaption").textContent=m.caption;const isAxleLesson=key==="differential"&&document.body.dataset.academyView==="system";document.getElementById("systemDiagram").innerHTML=isAxleLesson?differentialLessonDiagram:m.svg;if(isAxleLesson){document.getElementById("moduleEyebrow").textContent="DRIVE AXLE / TORQUE FLOW";document.getElementById("moduleTitle").textContent="How differential torque reaches the wheels";document.getElementById("moduleIntro").textContent="Select a component to learn its role in the power path. In a turn, the outside wheel rotates faster than the inside wheel.";}else wireDrivelineControls(key);const list=document.getElementById("componentList");list.innerHTML="";m.parts.forEach(p=>{const b=document.createElement("button");b.type="button";b.className="component-chip";b.dataset.part=p.id;b.textContent=p.name;b.addEventListener("click",()=>selectPart(key,p.id));list.appendChild(b);});document.querySelectorAll("#systemDiagram [data-part]").forEach(n=>n.addEventListener("click",()=>selectPart(key,n.dataset.part)));selectPart(key,m.parts[0].id);mountDieselFoundation(key);mountSystemInstruction(key);if(key==="engine")animateEngineCrank();}
function wireDrivelineControls(key){
 if(key==="transmission"){
  const root=document.getElementById("amtControls"),svg=document.getElementById("amtDiagram");if(!root||!svg)return;
  if(!svg.querySelector("#amtPowerFlow")){
   svg.insertAdjacentHTML("beforeend",`
    <g id="amtPowerFlow" pointer-events="none">
     <path class="amt-power-path" data-power-gear="1" d="M330 330V480H520V330H1370"/>
     <path class="amt-power-path" data-power-gear="2" d="M330 330V480H715V330H1370"/>
     <path class="amt-power-path" data-power-gear="3" d="M330 330V480H910V330H1370"/>
     <path class="amt-power-path" data-power-gear="4" d="M330 330V480H1105V330H1370"/>
     <path class="amt-power-path reverse" data-power-gear="R" d="M330 330V480H1260V405V330H1370"/>
     <path class="amt-power-path neutral" data-power-gear="N" d="M330 330V480H520"/>
    </g>
    <g id="amtShiftEngagement" pointer-events="none" transform="translate(520 330)">
     <circle r="25" fill="#ff9f1c" fill-opacity=".12" stroke="#ffc36c" stroke-width="7"/>
     <circle r="13" fill="none" stroke="#fff0d5" stroke-width="3" stroke-dasharray="4 4"/>
     <path d="M0 -39V-55H24" stroke="#ffc36c" stroke-width="4" fill="none" stroke-linecap="round"/>
     <text x="30" y="-49" fill="#ffe0ad" font-size="13" font-weight="900">ENGAGED</text>
    </g>
    <text id="amtOutputReadout" x="1235" y="185" fill="#ffcf8b" font-size="18" font-weight="900" text-anchor="middle">OUTPUT SPEED • LOW</text>
   `);
   const bell=[...svg.querySelectorAll('g[data-part="bell"]')][1];
   if(bell&&!bell.querySelector(".amt-clutch-rotor"))bell.insertAdjacentHTML("beforeend",`
    <g class="amt-clutch-rotor">
     <circle r="51" fill="none" stroke="#ffbd63" stroke-width="7" stroke-dasharray="11 5"/>
     <circle r="39" fill="none" stroke="#dce5ea" stroke-width="4"/>
     <path d="M0 -45V-30M0 30V45M-45 0H-30M30 0H45M-32 -32L-22 -22M22 22L32 32M32 -32L22 -22M-22 22L-32 32" stroke="#fff0d5" stroke-width="5" stroke-linecap="round"/>
     <circle r="10" fill="#1b2a34" stroke="#ffbd63" stroke-width="4"/>
    </g>`);
  }
  const positions={"1":520,"2":715,"3":910,"4":1105,"R":1260,"N":715};
  const speedLabels={"1":"OUTPUT SPEED • LOW","2":"OUTPUT SPEED • RISING","3":"OUTPUT SPEED • HIGH","4":"OUTPUT SPEED • HIGHEST","R":"OUTPUT SPEED • REVERSE","N":"OUTPUT SPEED • NO DRIVE"};
  root.querySelectorAll("[data-amt-gear]").forEach(b=>b.addEventListener("click",()=>{
   const gear=b.dataset.amtGear;
   root.querySelectorAll("[data-amt-gear]").forEach(x=>x.classList.toggle("active",x===b));
   svg.dataset.gear=gear;
   const shift=svg.querySelector("#amtShiftEngagement");if(shift)shift.setAttribute("transform","translate("+positions[gear]+" 330)");
   const readout=svg.querySelector("#amtOutputReadout");if(readout)readout.textContent=speedLabels[gear];
   const speed=document.getElementById("amtOutputSpeed");if(speed)speed.textContent=speedLabels[gear];
   const status=document.getElementById("amtStatus");
   const labels={
    1:"1st gear: clutch and input drive the countershaft. The largest reduction in this trainer is selected; the synchronizer collar locks the 1st-gear wheel to the mainshaft. Output speed is lowest.",
    2:"2nd gear: the shift collar moves to the 2nd-gear engagement point and locks that free-running gear to the mainshaft. Output speed rises as reduction decreases.",
    3:"3rd gear: the synchronizer collar engages the 3rd-gear wheel. The dashed path follows that gear pair to the output; yoke speed increases again.",
    4:"4th gear: the collar engages the highest illustrated ratio. The output yoke turns fastest in this conceptual model. Actual direct-drive and overdrive arrangements vary by transmission.",
    R:"Reverse: torque passes through the countershaft and reverse idler before reaching the reverse gear. Output direction reverses.",
    N:"Neutral: the clutch, input and countershaft can rotate, but no synchronizer collar locks a gear to the mainshaft. Power flow stops before the output."
   };
   status.textContent=labels[gear];
  }));
  root.querySelector('[data-amt-gear="1"]').click();
 }
 if(key==="differential"){
  const root=document.getElementById("diffControls"),svg=document.getElementById("diffDiagram");if(!root||!svg)return;
  root.querySelectorAll("[data-diff-mode]").forEach(b=>b.addEventListener("click",()=>{
   const mode=b.dataset.diffMode;
   root.querySelectorAll("[data-diff-mode]").forEach(x=>x.classList.toggle("active",x===b));
   svg.dataset.mode=mode;
   const left=svg.querySelector(".d3-wheel-left"),right=svg.querySelector(".d3-wheel-right");
   const sideLeft=svg.querySelector(".d3-side-left"),sideRight=svg.querySelector(".d3-side-right");
   const leftFlow=svg.querySelector(".d3-left-flow"),rightFlow=svg.querySelector(".d3-right-flow");
   const slow=mode==="turn"?"5.2s":"4.8s",fast=mode==="turn"?"3s":"4.8s";
   if(left)left.style.animationDuration=slow;if(right)right.style.animationDuration=fast;
   if(sideLeft)sideLeft.style.animationDuration=slow;if(sideRight)sideRight.style.animationDuration=fast;
   if(leftFlow)leftFlow.style.animationDuration=slow;if(rightFlow)rightFlow.style.animationDuration=fast;
   const status=document.getElementById("diffStatus");
   status.textContent=mode==="straight"
    ?"Straight line: pinion drives the upright ring gear and carrier. Both side gears, axle shafts and tires turn at the same speed. Spider pinions travel with the carrier without spinning on the cross-pin."
    :"Turning: the carrier still drives both side gears. The spider pinions rotate on the cross-pin, allowing the outside wheel to turn faster than the inside wheel.";
  }));
  root.querySelector('[data-diff-mode="straight"]').click();
 }
}
function selectPart(key,id){const m=modules[key],p=m.parts.find(x=>x.id===id);if(!p)return;document.querySelectorAll("#systemDiagram [data-part]").forEach(n=>n.classList.toggle("selected",n.dataset.part===id));document.querySelectorAll("#componentList [data-part]").forEach(n=>n.classList.toggle("active",n.dataset.part===id));const panel=document.getElementById("componentPanel");panel.innerHTML='<div class="component-kicker">Component overview</div><h3></h3><p class="component-role"></p><section class="academy-component-cutaway" aria-label="Interactive component cutaway" hidden></section><details class="academy-component-details"><summary>Inspection &amp; test instructions</summary><div class="component-facts"><div class="component-fact"><b>How it works</b><span></span></div><div class="component-fact"><b>What to look for</b><span></span></div><div class="component-fact"><b>Testing direction</b><span></span></div></div></details><div class="module-check"><h4 id="checkQuestion"></h4><button type="button" data-answer="0"></button><button type="button" data-answer="1"></button><div class="module-feedback" id="moduleFeedback" role="status">Quick check: choose the best answer.</div></div>';panel.querySelector("h3").textContent=p.name;panel.querySelector(".component-role").textContent=p.role;window.IronKnuckleComponentVisuals.mount(panel.querySelector(".academy-component-cutaway"),key,id);const spans=panel.querySelectorAll(".component-fact span");spans[0].textContent=p.works;spans[1].textContent=p.look;spans[2].textContent=p.test;const check=window.IronKnuckleAcademyActivities.componentCheck(key,id);if(!check){panel.querySelector(".module-check").hidden=true;return;}const assessmentId="component:"+key+":"+id;const passportApi=window.IronKnuckleAcademyProgress;if(passportApi.assessed(academyStorage,assessmentId))panel.querySelector("#moduleFeedback").textContent="Quick check previously recorded. Review or try again.";panel.querySelector("#checkQuestion").textContent=check.question;panel.querySelectorAll("[data-answer]").forEach((b,i)=>{b.textContent=check.answers[i];b.setAttribute("aria-pressed","false");b.addEventListener("click",()=>{const ok=i===check.correct,f=panel.querySelector("#moduleFeedback");const saved=ok&&passportApi.recordAssessment(academyStorage,assessmentId,true);f.textContent=(ok?"Correct. ":"Not quite. ")+check.explanation+(ok?(saved?" · Passport recorded.":" · Storage unavailable; not saved."):"");if(saved)renderSkillPassport();f.style.color=ok?"#70c69a":"#ffb34d";panel.querySelectorAll("[data-answer]").forEach(a=>{a.classList.toggle("academy-answer-correct",a===b&&ok);a.classList.toggle("academy-answer-incorrect",a===b&&!ok);a.setAttribute("aria-pressed",String(a===b))});});});}
const route=window.IronKnuckleAcademyNavigation.resolve(location.search,location.hash);selectSystem(route.system);document.body.dataset.academyReady="true";document.getElementById("academyResume").onclick=()=>location.assign("./learning.html?lesson="+encodeURIComponent(academyProgress.last||academyProgress.nextIncomplete||"basic"));if(requestedLesson&&lessons.some(x=>x.id===requestedLesson))rememberAcademyVisit(active);
})();
