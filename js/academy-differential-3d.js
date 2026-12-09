
(()=>{
const $=id=>document.getElementById(id);
let libraries;
function loadLibraries(){
 return libraries??=(Promise.all([
  import("https://cdn.jsdelivr.net/npm/three@0.161.0/build/three.module.js"),
  import("https://cdn.jsdelivr.net/npm/three@0.161.0/examples/jsm/controls/OrbitControls.js")
 ]).catch(error=>{libraries=null;throw error}));
}
async function initDifferential3D(){
 const stage=$("diff3dStage");if(!stage||stage.dataset.ready)return;stage.dataset.ready="loading";
 let renderer,scene,camera,controls,mode="straight",root,ring,carrier,pinion,wheels=[],axles=[],spiders=[],sideGears=[];
 let THREE,OrbitControls;
 try{[THREE,{OrbitControls}]=await loadLibraries();}
 catch(error){if(stage.isConnected){stage.dataset.ready="failed";stage.textContent="3D model unavailable. Select another track and return to retry.";const status=$("diffStatus");if(status)status.textContent="3D library could not load.";}return;}
 if(!stage.isConnected)return;
 try{
 stage.dataset.ready="1";
 const w=Math.max(stage.clientWidth,320),h=Math.max(stage.clientHeight,260);
 scene=new THREE.Scene();scene.background=new THREE.Color(0x101c26);
 camera=new THREE.PerspectiveCamera(38,w/h,.1,100);camera.position.set(-4.8,5.0,-7.0);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(w,h);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;stage.innerHTML="";stage.appendChild(renderer.domElement);
 controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.target.set(0,0,0);controls.minDistance=4;controls.maxDistance=32;
 const viewButton=$("diffCamera");
 let view="gearset";
 function frameView(next){
  view=next;
  const internal=view==="spiders";
  root.children.forEach(part=>{part.visible=!internal||part===ring;});
  ring.children.forEach(part=>{part.visible=!internal||part===carrier;});
  carrier.children.forEach(part=>{part.visible=!internal||part===cross||sideGears.includes(part)||spiders.includes(part);});
  floor.visible=grid.visible=paths.visible=!internal;
  root.rotation.x=internal?-ring.rotation.x:0;
  controls.target.set(0,0,0);
  controls.minDistance=internal?1.2:4;
  if(internal){
   camera.position.set(.12,1.45,1.8).normalize().multiplyScalar(Math.max(2.35,2.5/camera.aspect));
  }else if(view==="axle"){
   camera.position.set(0,1.2,1).normalize().multiplyScalar(Math.max(13,21/camera.aspect));
  }else camera.position.set(-4.8,5,-7);
  controls.update();
  stage.dataset.view=view;
  viewButton.textContent=view==="axle"?"Inspect gearset":"View whole axle";
  spiderButton.setAttribute("aria-pressed",String(internal));
  spiderNote.hidden=!internal;
 }
 const spiderButton=$("diffSpiderView");
 viewButton.addEventListener("click",()=>frameView(view==="axle"?"gearset":"axle"));
 spiderButton.addEventListener("click",()=>frameView(view==="spiders"?"gearset":"spiders"));
 scene.add(new THREE.HemisphereLight(0xdceeff,0x26313b,2.1));
 const key=new THREE.DirectionalLight(0xffffff,3.1);key.position.set(5,10,8);key.castShadow=true;scene.add(key);
 const rim=new THREE.DirectionalLight(0x6eb7dc,2.2);rim.position.set(-7,3,-6);scene.add(rim);
 const mat=(color,metalness=.65,roughness=.32)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
 const steel=mat(0x9aabb5,.82,.26),dark=mat(0x263945,.72,.38),gearMat=mat(0xc0cbd0,.88,.24),gold=mat(0xd6a65e,.78,.28),rubber=mat(0x171d22,.05,.82),cut=mat(0x526b78,.7,.38);
 root=new THREE.Group();scene.add(root);
 const cyl=(r1,r2,len,m,axis="x",segments=48)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,len,segments),m);if(axis==="x")o.rotation.z=Math.PI/2;if(axis==="y"){}if(axis==="z")o.rotation.x=Math.PI/2;o.castShadow=true;o.receiveShadow=true;return o};
 // Axle tubes and exposed axle shafts: left and right shafts terminate inside the carrier at their side gears.
 for(const sign of [-1,1]){
  const tube=cyl(.42,.42,3.05,cut);tube.position.x=sign*2.85;root.add(tube);
  const axleSpin=new THREE.Group();axleSpin.position.x=sign*2.35;root.add(axleSpin);
  const shaft=cyl(.105,.105,4.5,steel);shaft.position.x=-sign*.0;axleSpin.add(shaft);axles.push(axleSpin);
  const spline=cyl(.145,.145,.42,gold);spline.position.x=-sign*1.71;axleSpin.add(spline);
  const hub=cyl(.48,.48,.32,steel);hub.position.x=sign*5.05;root.add(hub);
  // Wheel assembly spins as one unit around the axle's X axis.
  const wheelSpin=new THREE.Group();wheelSpin.name=sign<0?"leftWheelSpin":"rightWheelSpin";wheelSpin.position.x=sign*5.38;root.add(wheelSpin);
  // Real wheel silhouette: pneumatic tire, visible tread blocks, deep rim barrel,
  // polished outer lip, dished wheel face, spokes and lug hardware.
  const tire=new THREE.Mesh(new THREE.TorusGeometry(1.90,.52,28,112),rubber);tire.rotation.y=Math.PI/2;tire.castShadow=true;wheelSpin.add(tire);
  const sidewall=new THREE.Mesh(new THREE.TorusGeometry(1.68,.07,12,96),mat(0x30383e,.08,.78));sidewall.rotation.y=Math.PI/2;sidewall.position.x=sign*.17;wheelSpin.add(sidewall);
  const treadMat=mat(0x30383e,.08,.86);
  for(let n=0;n<48;n++){const a=n*Math.PI*2/48;const block=new THREE.Mesh(new THREE.BoxGeometry(.48,.18,.14),treadMat);block.position.set(0,Math.cos(a)*2.40,Math.sin(a)*2.40);block.rotation.x=-a;wheelSpin.add(block);}
  const rimBarrel=new THREE.Mesh(new THREE.CylinderGeometry(.96,.96,.42,64),steel);rimBarrel.rotation.z=Math.PI/2;wheelSpin.add(rimBarrel);
  const rimLip=new THREE.Mesh(new THREE.TorusGeometry(.94,.06,12,96),gearMat);rimLip.rotation.y=Math.PI/2;rimLip.position.x=sign*.23;wheelSpin.add(rimLip);
  const dish=new THREE.Mesh(new THREE.CylinderGeometry(.72,.72,.10,48),dark);dish.rotation.z=Math.PI/2;dish.position.x=sign*.25;wheelSpin.add(dish);
  const hubFace=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.13,32),gold);hubFace.rotation.z=Math.PI/2;hubFace.position.x=sign*.32;wheelSpin.add(hubFace);
  const spokeMat=mat(0xb8c5cc,.86,.24);
  for(let n=0;n<10;n++){const a=n*Math.PI*2/10;const spoke=new THREE.Mesh(new THREE.BoxGeometry(.11,.56,.09),spokeMat);spoke.position.set(sign*.31,Math.cos(a)*.46,Math.sin(a)*.46);spoke.rotation.x=-a;wheelSpin.add(spoke);
    const lug=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.07,12),gold);lug.rotation.z=Math.PI/2;lug.position.set(sign*.34,Math.cos(a)*.62,Math.sin(a)*.62);wheelSpin.add(lug);}
  // A single tread stripe makes angular travel visible on a symmetric tire.
  const paint=new THREE.MeshBasicMaterial({color:sign<0?0x80d6ff:0xffba65});
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(.68,.045,.25),paint);
  stripe.position.y=2.49;
  wheelSpin.add(stripe);
  wheels.push(wheelSpin);
 }
 // Rebuilt differential cutaway: a broad lower bowl supports the carrier
 // while the upper and camera-facing portions remain open for inspection.
 // The shell sits behind the ring gear; its lower arc gives the housing a
 // recognizable pumpkin shape without covering the ring-gear tooth face.
 const lowerCase=new THREE.Mesh(
  // Keep only the bottom half of the previous bowl's angular coverage. This
  // lowers the housing lip and clears the pinion nose while retaining a
  // substantial rounded cradle beneath the carrier.
  new THREE.SphereGeometry(2.08,64,48,0,Math.PI*2,Math.PI*.67,Math.PI*.33),
  dark
 );
 lowerCase.scale.set(.78,1.08,1.06);
 lowerCase.position.set(.40,0,-.12);
 lowerCase.castShadow=true;
 lowerCase.receiveShadow=true;
 root.add(lowerCase);
 // Passenger-side pumpkin housing with a real hollow interior. The profile
 // travels along the outside of the casting, rounds over the far end, then
 // returns along the inside wall. The open annular mouth faces the ring gear;
 // the gear sits just inside that opening instead of against a solid dome.
 // The driver-side camera view and exposed ring-gear face remain unobstructed.
 const housingProfile=[
  new THREE.Vector2(1.96,0),
  new THREE.Vector2(2.02,.10),
  new THREE.Vector2(2.06,.32),
  new THREE.Vector2(2.02,.58),
  new THREE.Vector2(1.90,.88),
  new THREE.Vector2(1.68,1.18),
  new THREE.Vector2(1.36,1.42),
  new THREE.Vector2(.94,1.60),
  new THREE.Vector2(.46,1.72),
  new THREE.Vector2(0,1.76),
  new THREE.Vector2(0,1.56),
  new THREE.Vector2(.48,1.50),
  new THREE.Vector2(.92,1.36),
  new THREE.Vector2(1.28,1.14),
  new THREE.Vector2(1.54,.86),
  new THREE.Vector2(1.70,.54),
  new THREE.Vector2(1.78,.22),
  new THREE.Vector2(1.78,.08)
 ];
 const rearHousing=new THREE.Mesh(new THREE.LatheGeometry(housingProfile,96),dark);
 rearHousing.rotation.z=-Math.PI/2;
 rearHousing.position.set(.64,0,0);
 rearHousing.castShadow=true;
 rearHousing.receiveShadow=true;
 root.add(rearHousing);
 for(let i=0;i<16;i++){
  const angle=i*Math.PI/8;
  const fastener=cyl(.072,.072,.12,steel,"x",6);
  fastener.position.set(.64,1.98*Math.cos(angle),1.98*Math.sin(angle));
  root.add(fastener);
 }
 // Ring gear stands in the YZ plane, rotating around the axle's X axis. Teeth are solid blocks around its rim.
 ring=new THREE.Group();ring.position.x=.40;root.add(ring);
 // Bevel-style ring gear: the body is a tapered annular casting rather than a flat torus.
 // The larger cone face is toward the exposed driver-side camera; the back face
 // tapers inward so the gear reads as a hypoid/bevel ring gear, not a spur gear.
 const bevelProfile=[
  new THREE.Vector2(1.27,-.18),
  new THREE.Vector2(1.62,-.18),
  new THREE.Vector2(1.48,.18),
  new THREE.Vector2(1.27,.18)
 ];
 const bevelBody=new THREE.Mesh(new THREE.LatheGeometry(bevelProfile,96),gearMat);
 bevelBody.rotation.z=Math.PI/2;
 ring.add(bevelBody);
 // Approximate spiral bevel flanks with a curved, tapered tooth band.
 // Coordinates run along the local X axis of each gear.
 function spiralTeeth(count,outer,inner,start,end,height,twist){
  const vertices=[],indices=[];
  for(let tooth=0;tooth<count;tooth++){
   const base=vertices.length/3;
   for(let step=0;step<=6;step++){
    const t=step/6, radius=outer+(inner-outer)*t;
    const center=tooth*2*Math.PI/count+twist*(t*.65+t*t*.35);
    for(const [width,lift] of [[-.40,0],[-.20,1],[.20,1],[.40,0]]){
     const a=center+width*2*Math.PI/count,r=radius+lift*height;
     vertices.push(start+(end-start)*t,r*Math.cos(a),r*Math.sin(a));
    }
    if(step===6)continue;
    for(let face=0;face<3;face++){
     const j=base+4*step+face;
     indices.push(j,j+4,j+1,j+1,j+4,j+5);
    }
   }
   indices.push(base,base+1,base+2,base,base+2,base+3);
   const tip=base+24;
   indices.push(tip,tip+2,tip+1,tip,tip+3,tip+2);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const flank=mat(0xb9c2c5,.56,.30);
  flank.side=THREE.DoubleSide;
  const band=new THREE.Mesh(geometry,flank);
  band.castShadow=true;band.receiveShadow=true;
  return band;
 }
 ring.add(spiralTeeth(60,1.62,1.48,.18,-.18,.105,.11));
 // Carrier and cross-pin rotate with ring gear; side gears are aligned to each axle shaft.
 carrier=new THREE.Group();carrier.position.x=-.40;ring.add(carrier);
 // Open windows in the carrier reveal the cross-pin and differential gears.
 for(const angle of [0,Math.PI]){
  const bridge=new THREE.Mesh(new THREE.CylinderGeometry(.83,.83,1.18,24,1,true,angle,.86),steel);
  bridge.rotation.z=Math.PI/2;carrier.add(bridge);
 }
 function annulus(parent,x,inside,outside,width,material){
  const profile=[[inside,-width/2],[outside,-width/2],[outside,width/2],[inside,width/2],[inside,-width/2]];
  const mesh=new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),60),material);
  mesh.rotation.z=-Math.PI/2;mesh.position.x=x;parent.add(mesh);
 }
 annulus(carrier,.49,.59,1.35,.13,steel);
 annulus(carrier,-.60,.32,.86,.12,steel);
 for(const sign of [-1,1]){
  const x=sign*.83;
  annulus(carrier,x,.22,.36,.32,gearMat);
  for(let i=0;i<18;i++){
   const a=i*Math.PI/9;
   const roller=cyl(.049,.058,.24,steel,"x",10);
   roller.position.set(x,.375*Math.cos(a),.375*Math.sin(a));
   carrier.add(roller);
  }
  annulus(carrier,x-.13,.32,.42,.035,steel);
  annulus(carrier,x+.13,.32,.42,.035,steel);
 }
 for(let i=0;i<12;i++){
  const a=2*Math.PI*i/12,bolt=cyl(.067,.067,.10,dark,"x",6);
  bolt.position.set(.38,1.13*Math.cos(a),1.13*Math.sin(a));carrier.add(bolt);
 }
 // Both bevel pairs share a cone apex at the axle center. The pitch radii
 // of the side gear and spider pinion follow their 20:12 tooth-count ratio.
 for(const sign of [-1,1]){
  const sideGear=new THREE.Group();
  sideGear.position.x=sign*.252;carrier.add(sideGear);
  const bevel=cyl(.50,.34,.096,steel,"y");
  bevel.rotation.z=-sign*Math.PI/2;sideGear.add(bevel);
  sideGear.add(spiralTeeth(20,.50,.34,sign*.048,-sign*.048,.035,0));
  const hub=cyl(.16,.16,.36,steel);hub.position.x=sign*.22;sideGear.add(hub);
  sideGears.push(sideGear);
 }
 const cross=cyl(.062,.062,1.28,steel,"z");carrier.add(cross);
 const witness=new THREE.MeshBasicMaterial({color:0xffb04f});
 for(const sign of [-1,1]){
  const gear=new THREE.Group();
  gear.position.z=sign*.42;carrier.add(gear);
  const body=cyl(.30,.204,.16,gearMat,"y");
  body.rotation.x=sign*Math.PI/2;gear.add(body);
  const teeth=spiralTeeth(12,.30,.204,sign*.08,-sign*.08,.028,0);
  teeth.rotation.y=-Math.PI/2;gear.add(teeth);
  // One asymmetric paint mark belongs to the rotating pinion, not the cross-pin.
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(.23,.045,.012),witness);
  stripe.name=sign>0?"frontSpiderMark":"rearSpiderMark";
  stripe.position.set(.177,0,sign*.086);gear.add(stripe);
  spiders.push(gear);
 }
 // Pinion nose housing: keep only the forward lower half of the tube.
 // The old 270-degree sleeve extended across the ring-gear plane, obscuring
 // the tooth face and intruding into the pinion/ring-gear mesh. This shorter
 // 180-degree cutaway ends ahead of the mesh, leaving the pinion teeth exposed.
 // CylinderGeometry's local Y axis is rotated onto world Z; this angular span
 // retains the lower half (world -Y) and removes the top for inspection.
 const noseCutStart=Math.PI*.1,noseCutArc=Math.PI*.85;
 const noseLength=1.0,noseCenterZ=-1.65;
 // Relocate the remaining pinion-nose shell to the far (negative-X) side
 // of the ring gear. The pinion/driveshaft stays on its true axis at X=0;
 // this is a cutaway housing remnant, not a shaft support, so it must not
 // cross the visible YZ ring-gear face or intersect the bevel-gear mesh.
 const nose=new THREE.Mesh(new THREE.CylinderGeometry(.78,.86,noseLength,64,1,true,noseCutStart,noseCutArc),dark);
 nose.rotation.x=Math.PI/2;nose.position.set(0,0,noseCenterZ);nose.castShadow=true;root.add(nose);
 // Flared pinion support neck: shifted forward with the nose shell so it
 // anchors the elongated nose ahead of the ring-gear mesh. Its open bore
 // clears the pinion shaft and bevel gear.
 const pinionBoss=new THREE.Mesh(
  new THREE.CylinderGeometry(1.08,.84,.92,64,1,true,noseCutStart,noseCutArc),
  dark
 );
 pinionBoss.rotation.x=Math.PI/2;
 pinionBoss.position.set(0,0,-2.39);
 pinionBoss.castShadow=true;
 pinionBoss.receiveShadow=true;
 root.add(pinionBoss);
 // Move the nose shell and its support boss forward toward the driveshaft input, away from the ring-gear mesh.
 const noseFrontZ=noseCenterZ-noseLength/2;
 const noseFrontRim=new THREE.Mesh(new THREE.TorusGeometry(.78,.045,10,80,noseCutArc),steel);
 noseFrontRim.rotation.z=noseCutStart;noseFrontRim.position.set(0,0,noseFrontZ);root.add(noseFrontRim);
 // One rotating driveline group ties the yoke, U-joint and driveshaft to the pinion.
 const driveshaftSpin=new THREE.Group();driveshaftSpin.position.set(0,0,0);root.add(driveshaftSpin);
 const input=cyl(.14,.14,2.85,steel,"z");input.position.set(0,0,-2.25);driveshaftSpin.add(input);
 // Front pinion yoke: horizontal and centered on the extended nose.
 const yokeGroup=new THREE.Group();yokeGroup.position.set(0,0,-3.18);yokeGroup.rotation.x=Math.PI/2;driveshaftSpin.add(yokeGroup);
 const yokeHub=cyl(.23,.23,.42,gold,"y");yokeHub.position.y=.08;yokeGroup.add(yokeHub);
 const earMat=mat(0xd6a65e,.82,.24);
 for(const x of [-.34,.34]){
  const ear=new THREE.Mesh(new THREE.BoxGeometry(.16,.78,.22),earMat);
  ear.position.set(x,-.22,0);ear.castShadow=true;yokeGroup.add(ear);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.105,.105,.20,24),gearMat);
  cap.rotation.z=Math.PI/2;cap.position.set(x,-.48,0);yokeGroup.add(cap);
 }
 const crossBar=cyl(.095,.095,.78,steel,"x");crossBar.position.set(0,-.48,0);yokeGroup.add(crossBar);
 const jointBody=new THREE.Mesh(new THREE.SphereGeometry(.14,20,16),gold);jointBody.position.set(0,-.48,0);yokeGroup.add(jointBody);
 const driveStub=cyl(.16,.16,1.05,steel,"y");driveStub.position.set(0,-1.02,0);yokeGroup.add(driveStub);
 const driveFlange=cyl(.25,.25,.16,dark,"y");driveFlange.position.set(0,-.57,0);yokeGroup.add(driveFlange);
 // Pinion local Y maps to world +Z: the driveshaft/input is at negative Z
 // and the ring gear is at positive Z. The large base therefore faces the
 // input, while the small end tapers toward the ring gear.
 const pinionDrive=new THREE.Group();pinionDrive.position.set(0,0,-1.78);root.add(pinionDrive);
 pinion=new THREE.Group();pinion.rotation.x=Math.PI/2;pinionDrive.add(pinion);
 // Frustum replaces the reversed cone: wide at local -Y (input side), narrow
 // at local +Y (ring-gear mesh side). Do not flip this mesh 180 degrees.
 const cone=new THREE.Mesh(new THREE.CylinderGeometry(.12,.52,.9,48,1,false),steel);
 cone.position.y=.12;pinion.add(cone);
 const pTip=new THREE.Mesh(new THREE.CylinderGeometry(.12,.28,.35,32),gearMat);pTip.position.y=.55;pinion.add(pTip);
 const pinionTeeth=spiralTeeth(12,.52,.12,-.33,.57,.075,-.38);
 pinionTeeth.rotation.z=Math.PI/2;pinion.add(pinionTeeth);
 // Offset the complete input assembly below the axle centerline.
 for(const part of [nose,pinionBoss,noseFrontRim,driveshaftSpin,pinionDrive])part.position.y-=.25;
 // Ground plane and labels.
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(30,22),mat(0x101a22,.1,.9));floor.rotation.x=-Math.PI/2;floor.position.y=-3.7;floor.receiveShadow=true;scene.add(floor);
 const grid=new THREE.GridHelper(18,36,0x38505d,0x243641);grid.position.y=-3.68;scene.add(grid);
 const paths=new THREE.Group();
 scene.add(paths);
 const halfTrack=Math.abs(wheels[0].position.x);
 const speedSplit=.45;
 function drawPaths(direction){
  while(paths.children.length){
   const path=paths.children[0];
   paths.remove(path);path.geometry.dispose();path.material.dispose();
  }
  for(const side of [-1,1]){
   const points=[];
   for(let step=0;step<=48;step++){
    const distance=step/48*13;
    let x=side*halfTrack,z=-distance;
    if(direction){
     const center=direction*halfTrack/speedSplit;
     const radius=side*halfTrack-center;
     const angle=direction*distance/(halfTrack/speedSplit);
     x=center+radius*Math.cos(angle);
     z=radius*Math.sin(angle);
    }
    points.push(new THREE.Vector3(x,-2.49,z));
   }
   const curve=new THREE.CatmullRomCurve3(points);
   const material=new THREE.MeshBasicMaterial({color:side<0?0x80d6ff:0xffba65});
   paths.add(new THREE.Mesh(new THREE.TubeGeometry(curve,32,.055,5,false),material));
  }
 }
 const hud=document.createElement("div");
 hud.className="diff-wheel-readouts";
 const gauges=["Left","Right"].map(side=>{
  const cell=document.createElement("span"),dial=document.createElement("i"),label=document.createElement("b");
  dial.setAttribute("aria-hidden","true");cell.append(dial,label);hud.append(cell);
  return {side,dial,label};
 });
 stage.append(hud);
 const spiderNote=document.createElement("span");
 spiderNote.className="diff-spider-note";
 spiderNote.textContent="Carrier view · watch the orange tooth mark";
 spiderNote.hidden=true;stage.append(spiderNote);
 const status=$("diffStatus");
 const buttons=[...$("diffControls").querySelectorAll("[data-diff-mode]")];
 const ratios=[1,1];
 const speeds={straight:"Both wheels turn together. The marked spider gear stays still on its pin.",left:"The left wheel slows. The marked spider gear rolls between the two side gears.",right:"The right wheel slows. The marked spider gear spins the opposite way.",pause:"Rotation stopped."};
 function selectMode(next){
  mode=next;
  if(mode!=="pause"){
   const direction=mode==="left"?-1:mode==="right"?1:0;
   ratios[0]=1+direction*speedSplit;
   ratios[1]=1-direction*speedSplit;
   drawPaths(direction);
   if(direction && view==="gearset")frameView("spiders");
  }
  buttons.forEach(button=>{
   const selected=button.dataset.diffMode===mode;
   button.classList.toggle("active",selected);button.setAttribute("aria-pressed",String(selected));
  });
  gauges.forEach(({side,label},i)=>{
   const rate=mode==="pause"?"stopped":ratios[i]===1?"equal speed":ratios[i]<1?"inside · slower":"outside · faster";
   label.textContent=side+" · "+rate;
  });
  status.textContent=(mode==="left"||mode==="right"?mode.toUpperCase()+" TURN · ":"")+speeds[mode];
 }
 buttons.forEach(button=>button.addEventListener("click",()=>selectMode(button.dataset.diffMode)));
 selectMode("straight");
 const resize=new ResizeObserver(()=>{
  const W=stage.clientWidth,H=stage.clientHeight;
  if(!stage.isConnected||!W||!H)return;
  camera.aspect=W/H;camera.updateProjectionMatrix();renderer.setSize(W,H);
  if(view!=="gearset")frameView(view);
 });
 resize.observe(stage);
 let previousTime;
 function animate(time){
  if(!stage.isConnected){
   resize.disconnect();controls.dispose();
   const geometries=new Set(),materials=new Set();
   scene.traverse(obj=>{
    if(obj.geometry)geometries.add(obj.geometry);
    if(obj.material)for(const material of [].concat(obj.material))materials.add(material);
   });
   geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();return;
  }
  const seconds=Math.min((time-(previousTime??time))/1000,.1);
  previousTime=time;
  if(document.hidden||!stage.getClientRects().length){requestAnimationFrame(animate);return;}
  if(mode!=="pause"){
   const carrierStep=-1.8*seconds;
   driveshaftSpin.rotation.z-=carrierStep*5;pinionDrive.rotation.z-=carrierStep*5;
   ring.rotation.x+=carrierStep;
   wheels.forEach((wheel,i)=>{
    const step=carrierStep*ratios[i];
    wheel.rotation.x+=step;axles[i].rotation.x+=step;
    sideGears[i].rotation.x+=step-carrierStep;
   });
   const relativeLeft=carrierStep*(ratios[0]-1);
   for(const gear of spiders)gear.rotation.z+=Math.sign(gear.position.z)*relativeLeft*20/12;
  }
  if(view==="spiders")root.rotation.x=-ring.rotation.x;
  gauges.forEach(({dial},i)=>{dial.style.transform="rotate("+wheels[i].rotation.x+"rad)";});
  controls.update();renderer.render(scene,camera);
  requestAnimationFrame(animate);
 }
 requestAnimationFrame(animate);
 }catch(error){controls?.dispose();renderer?.dispose();if(stage.isConnected){stage.dataset.ready="failed";stage.textContent="3D model unavailable on this device. Select another track and return to retry.";const status=$("diffStatus");if(status)status.textContent="3D rendering could not start.";}}
}
window.initIronKnuckleDifferential3D=initDifferential3D;
const observer=new MutationObserver(()=>{if($("diff3dStage")&&!$("diff3dStage").dataset.ready)initDifferential3D();});observer.observe(document.body,{childList:true,subtree:true});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{if($("diff3dStage"))initDifferential3D();});else if($("diff3dStage"))initDifferential3D();
})();
