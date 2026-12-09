/* Academy practice progress is local, not certification or repair evidence. */
(function(root){
 const key="ironknuckle.academy.quickchecks.v1";
 const electricalIds=Object.freeze(["basic","ohms-law","electrical-power","parallel","voltage","protection","relay","resistance","drop","isolate","battery","starting","charging","sensors","actuators","schematics","current","pwm","electrical-case"]);
 function quickState(storage){try{const data=JSON.parse(storage.getItem(key)||"{}");return data&&typeof data==="object"&&!Array.isArray(data)?data:{}}catch{return {}}}
 function createProgress(storage,lessonIds){
  const allowed=new Set(lessonIds);let answered=new Set(),last=null;
  try{const data=JSON.parse(storage.getItem(key)||"{}");if(Array.isArray(data?.answered))answered=new Set(data.answered.filter(id=>allowed.has(id)));if(allowed.has(data?.last))last=data.last}catch{}
  function save(){try{const current=quickState(storage);const persisted=Array.isArray(current.answered)?current.answered.filter(id=>electricalIds.includes(id)||allowed.has(id)):[];const merged=new Set([...persisted,...answered]);storage.setItem(key,JSON.stringify({...current,answered:[...merged],last:last??current.last??null}));answered=new Set([...merged].filter(id=>allowed.has(id)));return true}catch{return false}}
  return {
   refresh(){const current=quickState(storage);if(Array.isArray(current.answered))for(const id of current.answered)if(allowed.has(id))answered.add(id);},
   get last(){return last},
   get count(){return answered.size},
   get total(){return allowed.size},
   get nextIncomplete(){return [...allowed].find(id=>!answered.has(id))||null},
   has:id=>answered.has(id),
   visit(id){if(!allowed.has(id))return false;last=id;return save()},
   answer(id,correct){if(!allowed.has(id)||correct!==true)return false;answered.add(id);return save()}
  };
 }
 const activityKey="ironknuckle.academy.activities.v1";
 const activityIds=Object.freeze(["j1939-termination","j1939-isolation","j1939-interpretation","aftertreatment-restriction","aftertreatment-sensor","aftertreatment-dosing","diesel-supply-case"]);
 const lightingIds=Object.freeze(["openTail","openBrake","poorGround","openGround","mainFuse","tailFuse","brakeFuse","lampOpen"]);
 function readArray(storage,key,allowed){try{const data=JSON.parse(storage.getItem(key)||"[]");return new Set(Array.isArray(data)?data.filter(id=>allowed.includes(id)):[])}catch{return new Set()}}
 function recordActivity(storage,id,verified){if(verified!==true||!activityIds.includes(id))return false;const done=readArray(storage,activityKey,activityIds);done.add(id);try{storage.setItem(activityKey,JSON.stringify([...done]));return true}catch{return false}}
 function overview(storage){const done=readArray(storage,activityKey,activityIds),lighting=readArray(storage,"ironknuckle.challenge.practice.v1",lightingIds),electrical=createProgress(storage,electricalIds);return {electrical:electrical.count,network:activityIds.slice(0,3).filter(id=>done.has(id)).length,aftertreatment:activityIds.slice(3,6).filter(id=>done.has(id)).length,lighting:lighting.size,diesel:done.has("diesel-supply-case")?1:0}}
 // Keep legacy keys and the legacy overview contract. New assessed work uses a separate versioned key.
 const passportKey="ironknuckle.academy.passport.v1";
 const componentGroups={"engine":["air","turbo","charge-air-cooler","intake","injector","piston","crank","camshaft","rocker","intake-valve","exhaust-valve","cooling","oil","exhaust"],"aftertreatment":["engineout","egt1","egt-dpf-in","egt-dpf-out","egt-scr-out","doc","dpf","def","scr","nox","egt2","outlet"],"transmission":["bell","input","counter","main","collar","output","oil"],"differential":["housing","hog","driveshaft","pinion","ring","carrier","spider","axles","bearings"]};
 const extraGroups=[
  {id:"transmission-lessons",kind:"knowledge",ids:["lesson:transmission:torque-flow","lesson:transmission:gear-ratios","lesson:transmission:gear-engagement","lesson:transmission:range-splitter","lesson:transmission:amt-control","lesson:transmission:diagnostic-reasoning"],href:"./learning.html?view=paths&track=transmission"},
  {id:"differential-lessons",kind:"knowledge",ids:["lesson:differential:final-drive","lesson:differential:differential-action","lesson:differential:vibration","lesson:differential:gear-noise","lesson:differential:lubrication"],href:"./learning.html?view=paths&track=differential"},
  {id:"engine-lessons",kind:"knowledge",ids:["lesson:engine:four-strokes","lesson:engine:valve-timing","lesson:engine:valve-train","lesson:engine:airflow","lesson:engine:fuel-delivery","lesson:engine:boost","lesson:engine:cooling-lubrication","lesson:engine:no-start"],href:"./learning.html?view=paths&track=engine"},
  ...Object.entries(componentGroups).map(([system,ids])=>({id:system+"-components",kind:"knowledge",ids:ids.map(id=>"component:"+system+":"+id),href:"./learning.html?system="+system})),
  {id:"live-data",kind:"practice",ids:["fuel-a","fuel-b","boost-a","boost-b","dpf-a","dpf-b","sensor-a","sensor-b"].map(id=>"live:"+id),href:"./live-data-lab.html"},
  {id:"multi-fault",kind:"practice",ids:["case-a","case-b","case-c"].map(id=>"multi:"+id),href:"./academy-multi-fault.html"}
 ];
 const extraIds=extraGroups.flatMap(group=>group.ids);
 function assessed(storage,id){return extraIds.includes(id)&&readArray(storage,passportKey,extraIds).has(id)}
 function recordAssessment(storage,id,passed){if(passed!==true||!extraIds.includes(id))return false;const done=readArray(storage,passportKey,extraIds);done.add(id);try{storage.setItem(passportKey,JSON.stringify([...done]));return true}catch{return false}}
 function passport(storage){const old=overview(storage),done=readArray(storage,passportKey,extraIds);
 const groups=[
 {id:"electrical",kind:"knowledge",count:old.electrical,total:electricalIds.length,href:"./learning.html?system=electrical"},
 {id:"network",kind:"knowledge",count:old.network,total:3,href:"./academy-j1939.html"},
 ...extraGroups.filter(g=>g.kind==="knowledge").map(g=>({id:g.id,kind:g.kind,count:g.ids.filter(id=>done.has(id)).length,total:g.ids.length,href:g.href})),
 {id:"aftertreatment",kind:"practice",count:old.aftertreatment,total:3,href:"./aftertreatment-trainer.html"},
 {id:"lighting",kind:"practice",count:old.lighting,total:8,href:"./diagnostic-challenge.html"},
 {id:"diesel",kind:"practice",count:old.diesel,total:1,href:"./diesel-engine-arena.html"},
 ...extraGroups.filter(g=>g.kind==="practice").map(g=>({id:g.id,kind:g.kind,count:g.ids.filter(id=>done.has(id)).length,total:g.ids.length,href:g.href}))
 ];const summary=kind=>groups.filter(g=>g.kind===kind).reduce((out,g)=>({count:out.count+g.count,total:out.total+g.total}),{count:0,total:0});
 const sectionFor=g=>g.id.endsWith("-components")?"reference":g.kind==="knowledge"||g.id==="aftertreatment"?"lessons":"simulations";const sections=["lessons","simulations","reference"].map(id=>{const lessonOrder=["electrical","engine-lessons","aftertreatment","transmission-lessons","differential-lessons","network"];const entries=groups.filter(g=>sectionFor(g)===id);if(id==="lessons")entries.sort((a,b)=>lessonOrder.indexOf(a.id)-lessonOrder.indexOf(b.id));return {id,groups:entries,count:entries.reduce((n,g)=>n+g.count,0),total:entries.reduce((n,g)=>n+g.total,0)}});return {groups,knowledge:summary("knowledge"),practice:summary("practice"),sections,next:groups.find(g=>g.count<g.total)||null,nextLearning:sections.flatMap(s=>s.groups).find(g=>g.count<g.total)||null}}
 function lessonPassed(storage,track,id){if(track==="electrical")return createProgress(storage,electricalIds).has(id);if(track==="network")return activityIds.slice(0,3).includes(id)&&readArray(storage,activityKey,activityIds).has(id);if(track==="aftertreatment")return ["restriction","sensor","dosing"].includes(id)&&readArray(storage,activityKey,activityIds).has("aftertreatment-"+id);if(["engine","transmission","differential"].includes(track))return assessed(storage,"lesson:"+track+":"+id);return false}
 function validLesson(track,id){if(typeof id!=="string")return false;if(track==="electrical")return electricalIds.includes(id);if(track==="network")return activityIds.slice(0,3).includes(id);if(track==="aftertreatment")return ["restriction","sensor","dosing"].includes(id);return ["engine","transmission","differential"].includes(track)&&extraIds.includes("lesson:"+track+":"+id)}
 function rememberLesson(storage,track,id){if(!validLesson(track,id))return false;try{const data=quickState(storage);storage.setItem(key,JSON.stringify({...data,resume:{track,id}}));return true}catch{return false}}
 function lastLesson(storage){const data=quickState(storage),r=data.resume;if(r&&validLesson(r.track,r.id))return {track:r.track,id:r.id};return electricalIds.includes(data.last)?{track:"electrical",id:data.last}:null}
 root.IronKnuckleAcademyProgress=Object.freeze({createProgress,recordActivity,overview,recordAssessment,assessed,lessonPassed,rememberLesson,lastLesson,electricalIds,passport});
})(window);
