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
   has:id=>answered.has(id),
   visit(id){if(!allowed.has(id))return false;last=id;return save()},
   answer(id,correct){if(!allowed.has(id)||correct!==true)return false;answered.add(id);return save()}
  };
 }
 root.IronKnuckleAcademyProgress=Object.freeze({createProgress});
})(window);
