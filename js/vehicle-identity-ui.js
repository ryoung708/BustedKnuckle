import {platformRegistry,engineFamilies,resolveVehiclePlatform} from "./vehicle-platform-registry.js";

const makeOptions=[...new Set(platformRegistry.flatMap(platform=>platform.makes))].sort();
const engineMakes=[...new Set(engineFamilies.map(family=>family.manufacturer))].concat(["Mack","Volvo"]).filter((value,index,all)=>all.indexOf(value)===index).sort();
const transmissionMakes=["Allison","Eaton","Mack","PACCAR","Detroit","Volvo","ZF","Meritor"];
const normalize=value=>String(value??"").toLowerCase().replace(/[^a-z0-9]+/g,"");
const engineManufacturerAliases={
  "detroit":["detroit","detroitdiesel"],
  "detroitdiesel":["detroit","detroitdiesel"],
  "paccar":["paccar"],
  "navistar":["international","navistar"],
  "international":["international","navistar"]
};

function setOptions(id,values){
  const list=document.getElementById(id);
  if(!list)return;
  list.replaceChildren(...values.map(value=>{const option=document.createElement("option");option.value=value;return option}));
}

function modelsForManufacturer(value){
  const selected=normalize(value);
  if(!selected)return [];
  const aliases=engineManufacturerAliases[selected]||[selected];
  return [...new Set(engineFamilies
    .filter(family=>aliases.includes(normalize(family.manufacturer)))
    .flatMap(family=>family.models))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
}

export function bindVehicleIdentity(){
  mountPrivateVinYear();
  setOptions("truckMakes",makeOptions);
  setOptions("engineMakes",engineMakes);
  setOptions("transmissionMakes",transmissionMakes);
  const engineMakeField=document.getElementById("engineMake");
  const engineField=document.getElementById("engine");
  const refreshEngineModels=({clearInvalid=false}={})=>{
    const models=modelsForManufacturer(engineMakeField?.value);
    setOptions("engineModels",models);
    if(engineField){
      engineField.placeholder=engineMakeField?.value
        ? (models.length?"Select or enter engine model":"No mapped models yet — enter engine model")
        : "Select engine manufacturer first";
      if(clearInvalid&&engineField.value&&!models.some(model=>normalize(model)===normalize(engineField.value))){
        engineField.value="";
      }
    }
  };
  refreshEngineModels();
  engineMakeField?.addEventListener("change",()=>refreshEngineModels({clearInvalid:true}));
  engineMakeField?.addEventListener("input",()=>refreshEngineModels());
  const ids=["year","make","model","engineMake","engine","transmissionMake","transmissionModel","emissions","vin"];
  const fields=ids.map(id=>document.getElementById(id)).filter(Boolean);
  const status=document.getElementById("vehicleIdentityStatus");
  if(!status)return;
  const refresh=()=>{
    const result=resolveVehiclePlatform({
      year:document.getElementById("year")?.value,
      make:document.getElementById("make")?.value,
      model:document.getElementById("model")?.value,
      engineMake:engineMakeField?.value,
      engineModel:engineField?.value,
      transmissionMake:document.getElementById("transmissionMake")?.value,
      transmissionModel:document.getElementById("transmissionModel")?.value,
      emissionsFamily:document.getElementById("emissions")?.value,
      vin:document.getElementById("vin")?.value
    });
    const hasVehicle=Boolean(result.normalizedMake&&result.model&&result.modelYear);
    const hasEngine=Boolean(result.engine.manufacturer&&result.engine.model);
    if(!hasVehicle&&!hasEngine){
      status.textContent="Vehicle identity is optional at intake. Add the truck and engine details you know.";
      status.dataset.state="pending";
      return;
    }
    const engineText=hasEngine?(result.engine.familyId||"engine family not mapped"):"engine identity incomplete";
    status.textContent=result.platformName+" · "+result.modelYear+" "+result.model+" · "+engineText+
      (result.warnings.length?" — "+result.warnings[0]:"");
    status.dataset.state=result.warnings.length?"review":"resolved";
  };
  // Advisory only: model year is not proof of engine certification or build date.
  const emissions=document.getElementById("emissions"),yearField=document.getElementById("year");
  if(emissions&&yearField){
    const hint=document.createElement("p");hint.className="small";hint.setAttribute("aria-live","polite");
    yearField.closest(".field").append(hint);
    const updateHint=()=>{
      const year=Number(yearField.value),make=normalize(document.getElementById("make")?.value),engineMake=normalize(engineMakeField?.value);
      hint.textContent="";
      if(!/^\\d{4}$/.test(yearField.value)||year<1980||year>new Date().getFullYear()+1||!["mack","volvo"].includes(make)||!["mack","volvo"].includes(engineMake)||!engineField?.value.trim())return;
      if(emissions.value.trim()){hint.textContent="Emissions entered: confirm against engine label and build information.";return;}
      const era=year>=2017?"2017 or later":year>=2010?"2010–2016":year>=2007?"2007–2009":"pre-2007";
      hint.textContent="Model-year emissions reference: "+era+". Confirm actual engine certification and calibration; no emissions value has been assigned.";
    };
    fields.forEach(field=>{field.addEventListener("input",updateHint);field.addEventListener("change",updateHint);});
    updateHint();
  }
  fields.forEach(field=>field.addEventListener("input",refresh));
  refresh();
}

 // Decode only the model-year character locally. Full VIN is never assigned to a case field.
export function vinYearCandidates(raw,currentYear=new Date().getFullYear()){
 const vin=String(raw??"").trim().toUpperCase();
 if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin))return [];
 const codes="ABCDEFGHJKLMNPRSTVWXY123456789";
 const index=codes.indexOf(vin[9]);if(index<0)return [];
 const years=[];for(let year=1980+index;year<=currentYear+1;year+=30)years.push(year);
 return years.reverse();
}
function mountPrivateVinYear(){
 const vin=document.getElementById("vin"),year=document.getElementById("year");
 if(!vin||!year)return;
 const box=document.createElement("details");box.className="ik-private-vin";box.innerHTML='<summary>Identify model year from VIN (local only)</summary><div class="field"><label for="ikVinYearInput">17-character VIN</label><input id="ikVinYearInput" maxlength="17" autocomplete="off" spellcheck="false" placeholder="Enter VIN temporarily"></div><button type="button" class="btn" id="ikVinDecode">Find model year</button><div class="field"><label for="ikVinYearChoice">Confirm model year</label><select id="ikVinYearChoice" disabled></select></div><button type="button" class="btn" id="ikVinApply" disabled>Use selected year</button><p class="small" id="ikVinMessage" aria-live="polite">Only the year character is decoded. No full VIN is saved or transmitted by this tool. Engine and emissions configuration still require confirmation.</p>';
 vin.closest(".field").before(box);
 const input=box.querySelector("#ikVinYearInput"),choice=box.querySelector("#ikVinYearChoice"),apply=box.querySelector("#ikVinApply"),message=box.querySelector("#ikVinMessage");
 const reset=()=>{choice.replaceChildren();choice.disabled=true;apply.disabled=true;};
 input.addEventListener("input",reset);
 box.querySelector("#ikVinDecode").onclick=()=>{const candidates=vinYearCandidates(input.value);input.value="";reset();if(!candidates.length){message.textContent="VIN format or year character not recognized. Enter model year manually.";return;}const placeholder=new Option("Select actual model year","");choice.add(placeholder);for(const candidate of candidates)choice.add(new Option(String(candidate),String(candidate)));choice.disabled=false;message.textContent="Confirm the actual model year. VIN year codes repeat every 30 years; this is not a complete VIN validation.";};
 choice.onchange=()=>{apply.disabled=!choice.value;};
 apply.onclick=()=>{if(!choice.value)return;year.value=choice.value;year.dispatchEvent(new Event("input",{bubbles:true}));year.dispatchEvent(new Event("change",{bubbles:true}));reset();box.open=false;message.textContent="Model year applied. Confirm engine and emissions configuration separately.";};
 box.addEventListener("toggle",()=>{if(!box.open){input.value="";reset();}});
}
