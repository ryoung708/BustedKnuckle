/* Course resume uses a validated bookmark in the existing progress record. */
(function(root){
 if(root.document.body.dataset.academyView!=="home")return;
 function renderHome(){
 const api=root.IronKnuckleAcademyProgress,paths=root.IronKnuckleAcademyPaths,d=root.document;let storage;try{storage=root.localStorage}catch{}
 const electricalTitles=["Basic circuits","Ohm's law","Electrical power","Series and parallel","Voltage measurement","Circuit protection","Relays","Resistance and continuity","Voltage drop","Short isolation","Batteries","Starting systems","Charging systems","Sensors","Actuators","Schematics","Current measurement","PWM signals","Electrical diagnosis"];
 const titles={electrical:"Electrical Fundamentals",engine:"Diesel Engines & Fuel",aftertreatment:"Aftertreatment",transmission:"Transmissions",differential:"Drivetrain",network:"Vehicle Networks"};
 const bookmark=api.lastLesson(storage);
 const track=bookmark?.track||"electrical";
 const units=track==="electrical"?api.electricalIds.map((id,i)=>[id,electricalTitles[i]]):paths.outlines[track];
 const passed=units.map(([id])=>api.lessonPassed(storage,track,id));
 const count=passed.filter(Boolean).length;
 const firstOpen=passed.indexOf(false);
 const last=units.findIndex(([id])=>id===bookmark?.id);
 let index=last>=0?last:Math.max(0,firstOpen);
 let action=bookmark?"Resume lesson":"Start lesson";
 if(last>=0 && passed[last]){
  const following=passed.indexOf(false,last+1);
  if(firstOpen>=0){
   index=following>=0?following:firstOpen;
   action="Continue learning";
  }else{
   action="Review last lesson";
  }
 }
 const id=units[index][0];
 d.getElementById("academyHomeCourseName").textContent=titles[track];d.getElementById("academyHomeCourseArt").src="./assets/academy-"+track+".svg";
 const bar=d.getElementById("academyHomeCourseBar");bar.max=units.length;bar.value=count;bar.setAttribute("aria-label",titles[track]+" lesson checks recorded");
 d.getElementById("academyHomeCourseProgress").textContent=count+" of "+units.length+" lesson checks recorded · browser-local";
 d.getElementById("academyHomePercent").textContent=Math.round(count/units.length*100)+"%";
 d.getElementById("academyHomeLessonPosition").textContent="Lesson "+(index+1)+" of "+units.length+" · "+units[index][1];
 const link=d.getElementById("academyHomeResume");link.href=paths.unitHref(track,id);link.textContent=action+" →";
 const groups=api.passport(storage).groups;
 for(const tile of d.querySelectorAll("[data-course-group]")){const g=groups.find(g=>g.id===tile.dataset.courseGroup);if(!g)continue;tile.querySelector("[data-course-score]").textContent=g.count+" / "+g.total+" lesson checks recorded";const meter=tile.querySelector("progress");meter.max=g.total;meter.value=g.count;}
 }
 if(root.document.readyState==="loading")root.document.addEventListener("DOMContentLoaded",renderHome,{once:true});else renderHome();
 root.addEventListener("pageshow",renderHome);
})(window);
