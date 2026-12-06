/* Academy navigation: one activity per view, shared underlying lesson/simulator state. */
(function(root){
 const systems=["electrical","engine","aftertreatment","transmission","differential","summary"];
 function resolve(search,hash){
  const q=new URLSearchParams(search),system=q.get("system"),view=q.get("view"),lesson=q.get("lesson");
  if(hash==="#learningBench"||view==="meter")return {view:"meter",system:"electrical"};
  if(lesson)return {view:"lesson",system:"electrical"};
  if(view==="subjects")return {view:"home",system:"electrical"};
  if(view==="progress"||view==="paths")return {view,system:"electrical"};
  if(systems.includes(system)){
   if(system==="electrical")return {view:"curriculum",system};
   return {view:system==="differential"&&(view==="practice"||hash==="#moduleExplorer")?"practice":"system",system};
  }
  return {view:"home",system:"electrical"};
 }
 root.IronKnuckleAcademyNavigation=Object.freeze({resolve});
 if(root.document){const route=resolve(root.location.search,root.location.hash);root.document.body.dataset.academyView=route.view;}
})(window);
