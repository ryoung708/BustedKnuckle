/* Presentation-only navigation. Existing controls and their event handlers stay mounted. */
export function mountDccIntake(){
 const vehicle=document.getElementById("dccVehicle"),faults=document.getElementById("dccFaults");
 const stages=document.querySelector(".dcc-stages"),tools=document.querySelector(".ik-case-tools");
 if(!vehicle||!faults||!stages||!tools)return ()=>{};
 const vehicleLink=stages.querySelector('a[href="#dccVehicle"]'),faultLink=stages.querySelector('a[href="#dccFaults"]');
 const recap=document.getElementById("dccVehicleRecap"),vinGroup=document.getElementById("dccVinGroup");
 const full=document.getElementById("ikVinLookup"),local=vinGroup?.querySelector(".ik-private-vin");
 if(full&&vinGroup){vinGroup.prepend(full);vinGroup.prepend(vinGroup.querySelector(".dcc-vin-title"));full.querySelector("label").textContent="Full VIN lookup";}
 if(local&&vinGroup){const alternatives=document.getElementById("dccVinAlternatives");(alternatives||vinGroup).append(local);}
 const alternativeLabel=document.getElementById("dccVinAlternativeLabel"),lastSix=document.getElementById("vin");
 function updateVinLabel(){if(alternativeLabel)alternativeLabel.textContent=lastSix?.value.trim()?"Other VIN options · "+lastSix.value.trim():"Other VIN options";}
 lastSix?.addEventListener("input",updateVinLabel);document.addEventListener("ironknuckle:vehicle-prefilled",updateVinLabel);updateVinLabel();
 function updateRecap(){
  const description=["year","make","model","engine"].map(id=>document.getElementById(id)?.value.trim()).filter(Boolean).join(" ");
  recap.textContent=description||"No vehicle details entered — you can still diagnose.";
 }
 function select(stage,{focus=false,updateHash=false}={}){
  const isFaults=stage==="faults";
  vehicle.hidden=isFaults;faults.hidden=!isFaults;
  vehicleLink.removeAttribute("aria-current");faultLink.removeAttribute("aria-current");
  (isFaults?faultLink:vehicleLink).setAttribute("aria-current","step");
  if(isFaults){
   updateRecap();
   if(local){local.open=false;const input=local.querySelector("#ikVinYearInput");if(input)input.value="";}
   const alternatives=document.getElementById("dccVinAlternatives");if(alternatives)alternatives.open=false;
   const fullInput=document.getElementById("ikFullVin");if(fullInput)fullInput.value="";
  }
  if(updateHash){const url=new URL(location.href);url.hash=isFaults?"dccFaults":"dccVehicle";history.replaceState(history.state,"",url);}
  if(focus){tools.open=true;const target=isFaults?faults:vehicle;target.focus({preventScroll:true});target.scrollIntoView({block:"start",behavior:"instant"});}
 }
 document.addEventListener("click",event=>{
  const link=event.target.closest?.('a[href="#dccVehicle"],a[href="#dccFaults"]');
  if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();select(link.hash==="#dccFaults"?"faults":"vehicle",{focus:true,updateHash:true});
 });
 document.addEventListener("ironknuckle:vehicle-prefilled",updateRecap);
 window.addEventListener("hashchange",()=>{if(location.hash==="#dccFaults"||location.hash==="#dccVehicle")select(location.hash==="#dccFaults"?"faults":"vehicle",{focus:true});});
 // A pending handoff is rendered alongside the complaint, so keep its consent controls accessible.
 select(document.querySelector('[aria-label="Incoming diagnostic handoff"]')||location.hash==="#dccFaults"?"faults":"vehicle");
 return ()=>{select("vehicle");if(location.hash==="#dccFaults"||location.hash==="#dccVehicle"){const url=new URL(location.href);url.hash="";history.replaceState(history.state,"",url);}};
}
