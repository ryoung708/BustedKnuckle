/* Academy practice progress is local, not certification or repair evidence. */
(function(root){
 const key="ironknuckle.academy.quickchecks.v1";
 function createProgress(storage,lessonIds){
  const allowed=new Set(lessonIds);let answered=new Set(),last=null;
  try{const data=JSON.parse(storage.getItem(key)||"{}");if(Array.isArray(data?.answered))answered=new Set(data.answered.filter(id=>allowed.has(id)));if(allowed.has(data?.last))last=data.last}catch{}
  function save(){try{storage.setItem(key,JSON.stringify({answered:[...answered],last}));return true}catch{return false}}
  return {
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
 function overview(storage){const done=readArray(storage,activityKey,activityIds),lighting=readArray(storage,"ironknuckle.challenge.practice.v1",lightingIds),electrical=createProgress(storage,["basic","parallel","voltage","resistance","drop","isolate"]);return {electrical:electrical.count,network:activityIds.slice(0,3).filter(id=>done.has(id)).length,aftertreatment:activityIds.slice(3,6).filter(id=>done.has(id)).length,lighting:lighting.size,diesel:done.has("diesel-supply-case")?1:0}}
 root.IronKnuckleAcademyProgress=Object.freeze({createProgress,recordActivity,overview});
})(window);
