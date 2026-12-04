/* Reuse Skill Passport and electrical quick checks; no new progress storage. */
(function(root){
 if(root.document.body.dataset.academyView!=="home")return;
 const ids=["basic","ohms-law","parallel","protection","relay","voltage","resistance","drop","isolate","battery","starting","charging","sensors","actuators","schematics","current","pwm","electrical-case"];
 const titles=["Basic circuits","Ohm's law","Series and parallel","Circuit protection","Relays","Voltage measurement","Resistance and continuity","Voltage drop","Short isolation","Batteries","Starting systems","Charging systems","Sensors","Actuators","Schematics","Current measurement","PWM signals","Electrical diagnosis"];
 let storage;try{storage=root.localStorage}catch{}
 const api=root.IronKnuckleAcademyProgress,progress=api.createProgress(storage,ids),d=root.document;
 const resume=progress.last||progress.nextIncomplete||ids[0],index=ids.indexOf(resume);
 d.getElementById("academyHomeCourseProgress").textContent=progress.count+" of "+progress.total+" quick checks passed · browser-local";
 d.getElementById("academyHomeCourseBar").value=progress.count;
 d.getElementById("academyHomePercent").textContent=Math.round(progress.count/progress.total*100)+"%";
 d.getElementById("academyHomeLessonPosition").textContent="Lesson "+(index+1)+" of "+ids.length+" · "+titles[index];
 const link=d.getElementById("academyHomeResume");
 link.href="./learning.html?lesson="+encodeURIComponent(resume);
 link.textContent=progress.count===progress.total?"Review lessons →":progress.last?"Resume lesson →":"Start lesson →";
 const groups=api.passport(storage).groups;
 for(const tile of d.querySelectorAll("[data-course-group]")){
  const g=groups.find(g=>g.id===tile.dataset.courseGroup);if(!g)continue;
  tile.querySelector("[data-course-score]").textContent=g.count+" / "+g.total+" lesson checks recorded";
  const bar=tile.querySelector("progress");bar.max=g.total;bar.value=g.count;
 }
})(window);
