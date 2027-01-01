import {ahiMake,ahiPressureSensorCode,ahiSensorServiceDirection,matchesAhiCircuitStep,matchesAhiFunctionalStep,MACK_AHI_REFERENCE,VOLVO_AHI_REFERENCE,matchesDpfFunctionalStep,DPF_ONE_BOX_REFERENCE,FUEL_LEAK_PREREQUISITE_REFERENCE,FUEL_FILTER_WARNING_REFERENCE,fuelReliefReference,fuelSystemControllerScope,FUEL_MECHANICAL_CODES,FUEL_SMALL_LEAK_REFERENCE,FUEL_CAM_REFERENCE,FUEL_SOFTWARE_REFERENCE,fuelSoftwareCandidate,MACK_COMMON_RAIL_REFERENCE} from "./fault-guidance-routing.js";
import {mackProcedureController} from "./oem-fault-guidance.js";
import {escapeHtml as esc} from "./html-escape.js";
import {matchCatalogBulletins,catalogBulletinSourceUrl} from "./shared-bulletin-research.js";
// Curated published sources only. Applicability is a technician check, not a
// VIN decode or a claim that a campaign is open.

const SCR="https://static.nhtsa.gov/odi/tsbs/2023/MC-10238786-0001.pdf";

// CBR-2606-1 (23 Nov 2026; Volvo filing 11040297) lists the three exact
// low-delivery DTCs. Only promote the existing fault-level catalog lead
// at the initial test of an owning Volvo P016F/P008A plan with recorded
// US17+ and compatible engine/EMS context; no new test or repair decision.
// For incomplete/conflicting context the separate catalog remains advisory.
function volvoPrimerStepReference(fault,vehicle){
 const gen=String(vehicle?.emissions||vehicle?.emissionsFamily||"").toUpperCase().replace(/\s/g,"").match(/^US(\d{2})(?:\+OBD(?:20)?\d{2})?$/);
 const engine=String(vehicle?.engineModel||vehicle?.engine||"").trim();
 const engineMake=String(vehicle?.engineManufacturer||vehicle?.engineMake||"").trim();
 if(ahiMake(vehicle?.make)!=="volvo"||!gen||Number(gen[1])<17||!/^(?:D11|D13|11L|13L)$/i.test(engine)||(engineMake&&!/^volvo(?: trucks)?$/i.test(engineMake))||fuelSystemControllerScope(fault,"volvo").status!=="candidate-match")return null;
 const ref=matchCatalogBulletins(vehicle,fault.code).find(item=>item.number==="CBR-2606-1");
 if(!ref)return null;
 return {id:ref.number,title:ref.title,scope:ref.date+" · "+ref.scope+". Confirm actual VIN/build, installed primer and current Volvo service direction.",action:ref.summary+" Review the preliminary inspection under the applicable authorized procedure; no automatic correction or test credit.",url:catalogBulletinSourceUrl(ref,vehicle)};
}
export function stepBulletins(fault,vehicle,step,flow={}){
 // Symptom-based AHI guidance does not require a synthetic fault code.
 const make=ahiMake(vehicle?.make);
 if(flow.commonRailMake&&flow.commonRailMake!==make)return [];
 if(!fault&&make&&step?.regen43Evidence&&flow.steps?.[0]?.id==="complaint"&&flow.steps?.some(s=>s.id===step.id&&s.regen43Evidence)){
  return [{id:"K48942471",title:"Mack / Volvo service regeneration fails or stops with PTT Error 43 (November 2021)",scope:"Historical US10+OBD13 and newer, commonly model year 2014 onward; confirm actual build, emissions and current OEM procedure.",action:step.id==="after_regen43_review"?"Review the six published prerequisite categories and any related recurring faults. Evaluate actual findings under current OEM criteria; do not assume a universal coolant threshold.":"Confirm supported prerequisites and correction, then repeat only the authorized service routine and review the original result and fresh scan.",url:"https://static.nhtsa.gov/odi/tsbs/2021/MC-10203960-0001.pdf"}];
 }
 const symptomActions={
  after_ahi_scope:"Confirm the regeneration complaint, installed AHI, complete scan and current procedure.",
  after_ahi_factor:"Review the published adaptive-factor comparison; confirm current applicability before interpreting a measured result. Equality is not resolved by these copies.",
  after_ahi_service:"Review nozzle applicability and current support requirements before an authorized correction or learning reset.",
  after_ahi_retest:"Review the applicable temperature-response criteria and authorized regeneration verification."
 };
 if(!fault&&make&&step?.ahiSymptomEvidence&&flow.steps?.[0]?.id==="complaint"&&flow.steps?.some(s=>s.id===step.id&&s.ahiSymptomEvidence)&&symptomActions[step.id]){
  const reference=make==="mack"?MACK_AHI_REFERENCE:VOLVO_AHI_REFERENCE;
  return [{id:make==="mack"?"CBR-2157":"Volvo AHI guide",title:reference.sourceTitle,scope:reference.applicability,action:symptomActions[step.id],url:reference.sourceUrl+"#page="+(step.id==="after_ahi_scope"?"6":step.id==="after_ahi_retest"&&make==="mack"?"8":"7")}];
 }
 if(!fault||!step)return [];
 const key=String(fault.code||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
 const rows=[];
 // The existing Mack DEF plans already own these two historical references.
 // Show an inline reading aid only on the actual relevant stage, with current
 // recorded vehicle and controller scope; leave other leads at fault level.
 if(["P202D00","P20E892"].includes(key)&&flow.subsystem==="def_pressure"&&(flow.routingVersion===4&&flow.steps?.[0]?.id==="def_pressure_confirm"||key==="P202D00"&&flow.steps?.[0]?.defLeakStepwise&&(flow.routingVersion===5&&flow.steps[0].id==="def_pressure_confirm"||flow.routingVersion===6&&flow.steps[0].id==="def_pressure_fluid"))&&flow.steps?.find(s=>s.id==="def_pressure_test")?.defDeliveryFocus===key){
  if((make!=="mack"&&!(make==="volvo"&&key==="P20E892"&&step.defDeliveryMake===make&&step.defDeliveryFocus===key&&flow.steps?.[0]?.defDeliveryMake===make))||String(fault.controller||"").trim().toUpperCase()!=="ACM"||!flow.steps.some(s=>s.id===step.id))return rows;
  const number=key==="P20E892"?(make==="volvo"?"RD21-038":"GDC21-010"):"CBR-2303";
  const ref=matchCatalogBulletins(vehicle,fault.code).find(r=>r.number===number);
  if(!ref||flow.sourceUrl!==ref.url)return rows;
  const emissions=String(vehicle.emissions||vehicle.emissionsFamily||"").toUpperCase().replace(/\s/g,"").match(/^US(\d{2})(?:\+OBD(?:20)?(\d{2}))?$/);
  const gen=emissions?Number(emissions[1]):null;
  if(gen===null||(key==="P202D00"&&(gen<10||gen===10&&(!emissions[2]||Number(emissions[2])<13))))return rows;
  const actions=key==="P20E892"?{
   def_pressure_confirm:"Check fluid availability, restriction, leakage and heating evidence. Review documented line routing after recent service; verify the current installation before running tests.",
   def_pressure_test:"Compare the actual pressure-build and retention behavior with applicable criteria. Review the preliminary checks first; the code does not identify a failed pump.",
   def_pressure_supply:"Review the documented inlet screen, tank filter and vent, line routing and fluid condition to localize restrictions or air entry. Use current approved access and test direction."
  }:{
   def_pressure_dosing:"Use the applicable approved dosing test and record measured delivery against current criteria. The historical publication requires demonstrated reduced delivery before considering valve replacement; do not infer a defect or authorize replacement from the fault code."
  };
  if(actions[step.id])rows.push({id:ref.number,title:ref.title,scope:ref.date+" · "+ref.scope+". Confirm current VIN/build and authorized procedure.",action:actions[step.id],url:ref.url});
  return rows;
 }
 if(step.fuelMechanicalFocus){
  if(!make||step.fuelMechanicalMake!==make||key!==step.fuelMechanicalFocus||!Object.hasOwn(FUEL_MECHANICAL_CODES,key)||fuelSystemControllerScope(fault,make).status==="conflict"||flow.steps?.[0]?.fuelMechanicalFocus!==key||flow.steps?.[0]?.fuelMechanicalMake!==make||!flow.steps.some(s=>s.id===step.id))return rows;
  const phase=step.id.split("_").at(-1),kind=FUEL_MECHANICAL_CODES[key].kind,ref=kind==="crank"?MACK_COMMON_RAIL_REFERENCE:kind==="leak"?FUEL_SMALL_LEAK_REFERENCE:FUEL_CAM_REFERENCE;
  if(flow.sourceUrl!==ref.url)return rows;
  const add=(id,r,action)=>{if(r)rows.push({id,title:r.title,scope:r.scope,action:action||r.note,url:r.url});};
  if(["confirm","compare","first","second"].includes(phase))add(kind==="crank"?"K40914241":kind==="leak"?"K90358413":"K88992892",ref,ref.note||"Use the current applicable PTT guided diagnostics; preserve actual readings and test conditions.");
  const related=url=>flow.relatedSources?.find(s=>s.url===url);
  if(kind!=="meter"&&fuelSoftwareCandidate(vehicle)&&["confirm","compare","second","verify"].includes(phase))add("October 2022 EMS",related(FUEL_SOFTWARE_REFERENCE.url));
  if(["compare","second","retest"].includes(phase))add("K12213022",related(FUEL_LEAK_PREREQUISITE_REFERENCE.url));
  if(kind==="leak"&&phase==="first")add("K01029637",flow.relatedSources?.find(s=>s.title.startsWith("K01029637")));
  return rows;
 }
 if(step.fuelCircuitFocus){
  if(!make||step.fuelCircuitMake!==make||key!==step.fuelCircuitFocus||fuelSystemControllerScope(fault,make).status==="conflict"||flow.steps?.[0]?.fuelCircuitFocus!==key||flow.steps?.[0]?.fuelCircuitMake!==make||!flow.steps.some(s=>s.id===step.id))return rows;
  const phase=step.id.split("_").at(-1),relief=key==="P009B13",ref=relief?fuelReliefReference(make):FUEL_LEAK_PREREQUISITE_REFERENCE;
  if(!ref||flow.sourceUrl!==ref.url)return rows;
  if(["confirm","compare","first","second"].includes(phase))rows.push({id:relief?"FSB 237-021 rev 2":"K12213022",title:ref.title,scope:ref.scope,action:ref.note,url:ref.url});
  if(relief&&phase==="compare"){const r=FUEL_LEAK_PREREQUISITE_REFERENCE;rows.push({id:"K12213022",title:r.title,scope:r.scope,action:r.note,url:r.url});}
  return rows;
 }
 if(step.referenceFocus){
  const pages={P064200:178,P064300:179,P065200:179,P222613:54,P222900:54},url="https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf#page="+pages[key];
  if(make!=="mack"||step.referenceMake!==make||key!==step.referenceFocus||!pages[key]||mackProcedureController(fault).status==="conflict"||flow.steps?.[0]?.referenceFocus!==key||flow.steps?.[0]?.referenceMake!==make||!flow.steps.some(s=>s.id===step.id)||flow.sourceUrl!==url)return rows;
  if(["confirm","compare","first","second"].includes(step.id.split("_").at(-1)))rows.push({id:"KC-859 "+key,title:flow.sourceTitle,scope:flow.applicability,action:step.referencePrefix==="referenceSupply"?"Confirm actual reference group, diagram, operating condition and current criteria; no universal pin or voltage.":"Historical BARO is internal to ECU; confirm installed architecture and current procedure. Never probe internal circuits.",url});
  return rows;
 }
 if(step.turboFocus){
  if(!make||step.turboMake!==make||key!==step.turboFocus||mackProcedureController(fault).status==="conflict"||flow.steps?.[0]?.turboFocus!==key||flow.steps?.[0]?.turboMake!==make||!flow.steps.some(s=>s.id===step.id))return rows;
  const phase=step.id.split("_").at(-1),actuator=["P004607","P226C00"].includes(key);
  const primary={P004607:["K21293000","https://static.nhtsa.gov/odi/tsbs/2021/MC-10203969-0001.pdf"],P226C00:make==="mack"?["K86094641","https://static.nhtsa.gov/odi/tsbs/2022/MC-10210074-0001.pdf"]:["K27690302","https://static.nhtsa.gov/odi/tsbs/2022/MC-10209846-0001.pdf"],U010C00:["Group 28 U010C-00","https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf#page=111"],P006964:["Group 28 P0069-64","https://static.nhtsa.gov/odi/tsbs/2022/MC-10225625-0001.pdf#page=156"]}[key];
  if(!primary||flow.sourceUrl!==primary[1]||(!actuator&&make!=="mack"))return rows;
  if((key==="P004607"?["confirm","first"]:["confirm","compare","first","second"]).includes(phase))rows.push({id:primary[0],title:flow.sourceTitle,scope:flow.applicability,action:key==="P004607"?"On applicable cooled assemblies, inspect coolant residue, connector contamination and fuse concerns; confirm current repair direction.":key==="P226C00"?"Confirm applicable historical calibration scope and current software; slow response alone is not actuator failure.":key==="U010C00"?"Confirm current actual engine subnet and VGTM availability before localizing supply or data path.":"Compare current actual pressure references and applicable correlated sensor conditions; do not transfer historical thresholds.",url:flow.sourceUrl});
  for(const source of flow.relatedSources||[]){
   if(source.url.endsWith("MC-10207633-0001.pdf")&&["compare","first","retest"].includes(phase))rows.push({id:"K04950238",title:source.title,scope:source.scope,action:source.note,url:source.url});
   if(source.url.endsWith("MC-10203969-0001.pdf")&&["confirm","first"].includes(phase))rows.push({id:"K21293000",title:source.title,scope:source.scope,action:source.note,url:source.url});
  }
  return rows;
 }
 if(step.boostFocus){
  const primary=key==="P029900"?"https://static.nhtsa.gov/odi/tsbs/2021/MC-10206241-0001.pdf":key==="P023400"?"https://static.nhtsa.gov/odi/tsbs/2023/MC-10248105-0001.pdf":"";
  if(!primary||!make||step.boostMake!==make||key!==step.boostFocus||mackProcedureController(fault).status==="conflict"||flow.steps?.[0]?.boostFocus!==key||flow.steps?.[0]?.boostMake!==make||!flow.steps.some(s=>s.id===step.id)||flow.sourceUrl!==primary)return rows;
  const phase=step.id.split("_").at(-1);
  if(["confirm","compare","second"].includes(phase))rows.push({id:key==="P029900"?"K95928350":"MY2024 EMS software",title:flow.sourceTitle,scope:flow.applicability,action:key==="P029900"?"Low gauge reading alone does not establish underboost. Compare credible pressures using the current OEM procedure.":"Review current VIN-specific calibration; the historical improvement does not establish a software defect.",url:primary});
  if(key==="P029900"){
   const em=String(vehicle?.emissions||vehicle?.emissionsFamily||"").replace(/\s/g,"").toUpperCase();
   const engine=String(vehicle?.engine||vehicle?.engineFamily||"");
   const software=flow.relatedSources?.find(x=>x.url.endsWith("MC-10225680-0001.pdf"));
   if(software&&["confirm","second"].includes(phase)&&((em==="US21+OBD22"&&/13l|mp8|d13/i.test(engine))||(em==="US17+OBD22"&&/11l|mp7|d11/i.test(engine))))rows.push({id:"October 2022 EMS",title:software.title,scope:software.scope,action:software.note,url:software.url});
   const cac=flow.relatedSources?.find(x=>x.url.endsWith(make==="mack"?"MC-10222608-0001.pdf":"MC-10208503-0001.pdf"));
   if(cac&&phase==="first")rows.push({id:make==="mack"?"M-265-002":"K50129260",title:cac.title,scope:cac.scope,action:cac.note,url:cac.url});
   const dpf=flow.relatedSources?.find(x=>x.url.endsWith("MC-10230951-0001.pdf"));
   if(dpf&&["retest","verify"].includes(phase))rows.push({id:"Upstream DPF assessment",title:dpf.title,scope:dpf.scope,action:dpf.note,url:dpf.url});
  }
  return rows;
 }
 if(step.egrFocus){
  if(!make||step.egrMake!==make||key!==step.egrFocus||mackProcedureController(fault).status==="conflict"||flow.steps?.[0]?.egrFocus!==key||flow.steps?.[0]?.egrMake!==make||!flow.steps.some(s=>s.id===step.id)||flow.sourceUrl!=="https://static.nhtsa.gov/odi/tsbs/2019/MC-10160169-9999.pdf")return rows;
  const actions={functional_egr_confirm:"Confirm historical VGT scope and current VIN-specific procedure.",functional_egr_compare:"Compare actual closed and activated valve/flow response under matching conditions; do not transfer historical limits to another architecture.",functional_egr_first:"Distinguish valve response/sealing from cooler or air-path concerns using actual test evidence.",functional_egr_second:"When flow response is credible, evaluate pressure and temperature feedback and sensing paths."};
  if(actions[step.id])rows.push({id:"K52535491",title:flow.sourceTitle,scope:flow.applicability,action:actions[step.id],url:flow.sourceUrl});
  const match=String(vehicle?.emissions||vehicle?.emissionsFamily||"").toUpperCase().match(/\bUS(\d{2})\b/),us=match?Number(match[1]):null;
  const applicable=source=>us!==null&&((source.title.startsWith("K86900043")&&us>=10&&us<=17&&["functional_egr_confirm","functional_egr_second"].includes(step.id))||(source.title.startsWith("June 2023")&&us===21&&["functional_egr_confirm","functional_egr_compare"].includes(step.id))||(source.title.startsWith("Mack GDC20-058")&&make==="mack"&&key==="P040200"&&us>=13&&us<=20&&["functional_egr_second","functional_egr_isolate"].includes(step.id)));
  for(const source of (flow.relatedSources||[]).filter(applicable))rows.push({id:source.title.split(" · ")[0],title:source.title,scope:source.scope,action:source.note,url:source.url});
  return rows;
 }
 if(flow.steps?.[0]?.id==="functional_soot_confirm"&&step?.dpfFunctionalMake){
  if(!matchesDpfFunctionalStep(fault,vehicle,step)||!flow.title?.startsWith("Diagnose "+key+" ·")||flow.sourceUrl!==DPF_ONE_BOX_REFERENCE.sourceUrl||!flow.steps.some(s=>s.id===step.id&&s.dpfFunctionalMake===make))return rows;
  const action={functional_soot_confirm:"Confirm actual one-box layout, build/emissions and current OEM procedure.",functional_soot_compare:"A guided No Fault Found is not the end of pressure-path evaluation. On matching chassis record cooled fitting leakage, damage/thread condition and specified tightness checks.",functional_soot_second:"Use current authorized sensing-path tests and document fitting integrity even when the sensor/circuit evaluation passes."}[step.id];
  if(action)rows.push({id:"K18013154",title:flow.sourceTitle,scope:flow.applicability,action,url:flow.sourceUrl});
  if(make==="mack"&&key==="P246300"&&["functional_soot_confirm","functional_soot_first"].includes(step.id)){
   const emissions=String(vehicle?.emissions||vehicle?.emissionsFamily||"").toUpperCase(),match=emissions.match(/\bUS(\d{2})\b/),year=match?Number(match[1]):null;
   const source=flow.relatedSources?.find(s=>year!==null&&((year>=13&&year<=20&&s.title.startsWith("Mack GDC17-016"))||(year>=24&&s.title.startsWith("Mack GDC25-001"))));
   if(source)rows.push({id:source.title.includes("GDC25-001")?"GDC25-001":"GDC17-016",title:source.title,scope:source.scope,action:source.note,url:source.url});
  }
  return rows;
 }

 if(/^mack(?: trucks)?$/i.test(String(vehicle?.make||"").trim())&&key==="P204713"&&step.defDoserFocus===key&&flow.steps?.[0]?.defDoserFocus===key&&flow.steps.some(s=>s.id===step.id)){
  if(["circuit_confirm","circuit_inspect","circuit_test","circuit_isolate"].includes(step.id)&&flow.sourceUrl==="https://static.nhtsa.gov/odi/tsbs/2020/MC-10173153-0001.pdf")
   rows.push({id:"GDC17-014",title:flow.sourceTitle,scope:"Historical Mack US13–US20; verify current vehicle and procedure.",action:"Review connector, harness and valve candidates. Use current electrical diagnosis to establish the failed boundary; the historical repair instructions do not prove a faulty valve.",url:flow.sourceUrl});
  if(["circuit_confirm","circuit_related"].includes(step.id)){
   const related=flow.relatedSources?.find(r=>r.url==="https://static.nhtsa.gov/odi/tsbs/2021/MC-10200965-0001.pdf");
   if(related)rows.push({id:"K25735323",title:related.title,scope:"Related fault pattern; verify current circuit and application.",action:"If pump or temperature communication is also abnormal, inspect the related DEF sensor circuit and verify ACM availability before condemning the valve.",url:related.url});
  }
  return rows;
 }
 // Exact thermal candidates: keep these leads at the decision they inform.
 if(/^mack(?: trucks)?$/i.test(String(vehicle?.make||"").trim())&&["P24FF00","P20BA00"].includes(key)&&step.thermalCode===key&&flow.steps?.[0]?.thermalCode===key&&flow.steps.some(s=>s.id===step.id)){
  const hot=key==="P24FF00",phase=step.id.split("_").at(-1);
  if(["confirm","compare","first",...(hot?[]:["second"])].includes(phase)&&flow.sourceTitle&&/^https:\/\//i.test(flow.sourceUrl||"")){
   rows.push({id:hot?"K21901510":"K44837354",title:flow.sourceTitle,scope:flow.applicability,action:hot?"Confirm actual fluid temperature and valve operation before reviewing hose routing and directional installation. Do not reverse components without a verified mismatch and current repair direction.":"On applicable builds, evaluate pressure build and fluid temperature; inadequate heat or a delivery defect can produce this monitor. Do not replace a heater from the DTC label.",url:flow.sourceUrl});
  }
  if(hot&&phase==="second"){
   const related=flow.relatedSources?.find(r=>r.url==="https://static.nhtsa.gov/odi/tsbs/2022/MC-10208602-0001.pdf");
   if(related)rows.push({id:"UQLS diagnostic reference",title:related.title,scope:flow.applicability,action:"This historical article excludes P24FF00 from its listed UQLS sensor replacement diagnostic steps. Verify the installed sensor and applicable feedback procedure.",url:related.url});
  }
  return rows;
 }

 if(/\bmack\b/i.test(vehicle?.make||"")&&key==="P20EE00"){
  if(["functional_scrEfficiency_confirm","functional_scrEfficiency_compare"].includes(step.id)){
   const year=String(vehicle?.year??"").trim();
   const outsideYear=/^\d{4}$/.test(year)&&Number(year)>1900&&(Number(year)<2018||Number(year)>2019);
   rows.push({id:"K65527708",title:outsideYear?"Historical campaign reference · recorded year outside listed range":"Check campaign eligibility first",scope:"MY 2018–2019, US17+OBD16/18, listed configurations.",action:outsideYear?"Recorded model year "+year+" is outside the listed range. Confirm build identity and current VIN-specific OEM direction; do not treat this historical campaign as a prerequisite.":"Check current VIN campaign status for EC0020a, EC0022a/b/c. If applicable, follow current recall direction before continuing SCR diagnosis.",url:"https://static.nhtsa.gov/odi/tsbs/2020/MC-10174647-0001.pdf#page=1"});
   rows.push({id:"M-258-041A",title:"One-box DEF crystallization",scope:"Mack build Nov 2018–Dec 2020, one-box SCR, substantial deposits; active or inactive P20EE.",action:"Inspect the relevant dosing area under approved safe conditions; if matching, review current cleaning and installation procedure before catalyst diagnosis.",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10215321-0001.pdf#page=3"});
  }
  if(["functional_scrEfficiency_compare","functional_scrEfficiency_first","functional_scrEfficiency_second"].includes(step.id))rows.push({id:"SCR troubleshooting guide",title:"DEF, NOx and SCR test order",scope:"Published US10+OBD13 and newer guide; confirm emissions and turbo architecture.",action:"Address upstream concerns first. DEF quality and dosing quantity: PTT 2589-08-03-05, subsections 1–3 if applicable. Then evaluate NOx condition and select the applicable SCR assessment from the guide.",url:SCR+"#page=2"});
  if(step.id==="functional_scrEfficiency_first")rows.push({id:"M-258-041A",title:"Check crystallization bulletin",scope:"Mack one-box builds Nov 2018–Dec 2020 with substantial deposits.",action:"Use current applicable OEM service direction; do not extrapolate to another layout.",url:"https://static.nhtsa.gov/odi/tsbs/2022/MC-10215321-0001.pdf#page=3"});
  return rows;
 }
 if(/^mack(?: trucks)?$/i.test(String(vehicle?.make||"").trim())&&key==="P103C00"&&flow.steps?.[0]?.id==="functional_scrInducement_confirm"&&flow.title?.startsWith("Diagnose P103C00 ·")&&flow.steps.some(s=>s.id===step.id)){
  const source=flow.relatedSources?.find(s=>s.title?.startsWith("Mack SCR troubleshooting guide · P103C-00"));
  if(source&&["functional_scrInducement_confirm","functional_scrInducement_compare","functional_scrInducement_first"].includes(step.id)&&/^https:\/\//i.test(source.url||""))rows.push({id:"SCR troubleshooting guide",title:source.title,scope:source.scope,action:source.note,url:source.url});
  return rows;
 }
 // PM sensor regeneration and DPF service regeneration are different.
 if(flow.steps?.[0]?.id==="functional_pmRegen_confirm"&&flow.subsystem==="pm_sensor_regeneration"){
  if(!/\bmack\b/i.test(vehicle?.make||"")||key!=="P24D100"||!flow.title?.startsWith("Diagnose P24D100 ·")||!flow.steps.some(s=>s.id===step.id))return rows;
  if(["functional_pmRegen_confirm","functional_pmRegen_compare","functional_pmRegen_first","functional_pmRegen_second"].includes(step.id)&&flow.sourceTitle&&/^https:\/\//i.test(flow.sourceUrl||""))
   rows.push({id:"PM sensor troubleshooting guide",title:flow.sourceTitle,scope:flow.applicability,action:"Verify the applicable PM sensor diagnostic category, current fault status and external circuit evidence. Do not infer a required DPF service regeneration.",url:flow.sourceUrl});
  const source=flow.relatedSources?.find(s=>s.title?.startsWith("Mack M-284-069 ·"));
  if(["functional_pmRegen_compare","functional_pmRegen_contamination"].includes(step.id)&&source&&/^https:\/\//i.test(source.url||""))
   rows.push({id:"M-284-069",title:source.title,scope:source.scope,action:source.note,url:source.url});
  return rows;
 }
 // Park-brake comparison owns its exact dual-input source.
 if(flow.steps?.[0]?.id==="functional_parkBrakeDual_confirm"&&flow.subsystem==="park_brake_dual_input"){
  if(!/\bmack\b/i.test(vehicle?.make||"")||key!=="P05E662"||!flow.title?.startsWith("Diagnose P05E662 ·")||!flow.steps.some(s=>s.id===step.id))return rows;
  const action={functional_parkBrakeDual_confirm:"Confirm the installed dual-input architecture and current VIN-specific procedure.",functional_parkBrakeDual_compare:"Compare both VECU inputs and the EMS report; the service-brake pedal is a separate input.",functional_parkBrakeDual_first:"Check the documented isolated switch and diode path.",functional_parkBrakeDual_second:"Compare the documented pressure-sensor supply, return and signal with actual air pressure."}[step.id];
  if(action&&flow.sourceTitle&&/^https:\/\//i.test(flow.sourceUrl||""))rows.push({id:"CBR-2140",title:flow.sourceTitle,scope:flow.applicability,action,url:flow.sourceUrl});
  return rows;
 }
 // Exact outlet NOx paths: preserve the source category at the relevant test.
 if(flow.steps?.[0]?.id==="functional_outletNox_confirm"&&flow.subsystem==="outlet_nox_sensor"){
  const supported=["P22FE00","P229E13","P220F93","P22A600","P22A313","P225E00"];
  if(!/\bmack\b/i.test(vehicle?.make||"")||!supported.includes(key)||!flow.title?.startsWith("Diagnose "+key+" ·")||!flow.steps.some(s=>s.id===step.id))return rows;
  if(["functional_outletNox_confirm","functional_outletNox_compare","functional_outletNox_isolate"].includes(step.id)&&flow.sourceTitle&&/^https:\/\//i.test(flow.sourceUrl||"")){
   rows.push({id:"KC-2116",title:flow.sourceTitle,scope:flow.applicability,action:key==="P225E00"?"Potential sensor failure: verify the applicable outlet evaluation and current service direction; an inlet-only failure does not justify replacing the outlet.":"Internal-failure category: confirm current OEM applicability and active or Confirmed status; historical inactive codes alone do not justify replacement.",url:flow.sourceUrl});
  }
  return rows;
 }
 // The network stage IDs are shared. Bind these references to their owning
 // exact plan identity, not merely a matching network test name.
 const qualityFlow=flow.steps?.[0]?.id==="functional_network_confirm"&&flow.subsystem==="source_message_integrity"&&flow.sourceTitle==="Mack GDC21-008 · reductant quality module communication";
 if(qualityFlow){
  if(!/\bmack\b/i.test(vehicle?.make||"")||key!=="U02A200"||!flow.steps.some(s=>s.id===step.id))return rows;
  if(["functional_network_confirm","functional_network_second"].includes(step.id)&&/^https:\/\//i.test(flow.sourceUrl||""))rows.push({id:"GDC21-008",title:flow.sourceTitle,scope:flow.applicability,action:"Inspect the applicable harness and connectors; use current guided diagnostics if the cause remains unresolved.",url:flow.sourceUrl});
  const source=flow.relatedSources?.find(s=>s.title?.startsWith("Mack GDC21-001 ·"));
  if(step.id==="functional_network_first"&&source&&/^https:\/\//i.test(source.url||""))rows.push({id:"GDC21-001",title:source.title,scope:source.scope,action:source.note,url:source.url});
  return rows;
 }
 if(/\bmack\b/i.test(vehicle?.make||"")&&["U114600","U010000"].includes(key)&&flow.title?.startsWith("Diagnose "+key+" ·")&&step.id==="functional_network_shared_first"&&flow.steps?.some(s=>s.id===step.id)){
  const source=flow.relatedSources?.find(s=>s.title?.startsWith("Mack K43056254 ·"));
  if(source&&/^https:\/\//i.test(source.url||""))rows.push({id:"K43056254",title:source.title,scope:source.scope,action:source.note,url:source.url});
  return rows;
 }
 // Distinct engine-protection and performance paths own their source scope.
 const enginePaths={P021700:["functional_overtemp_confirm","coolant_overtemperature","GDC18-058","Confirm actual overheating before selecting a repair."],P02D100:["functional_offset3_confirm","injector_offset","K05491041","Historical non-common-rail scope only; verify current software and cylinder-balance evidence."]};
 const engineOwner=Object.entries(enginePaths).find(([code,[id,subsystem]])=>flow.steps?.[0]?.id===id&&flow.subsystem===subsystem&&flow.title?.startsWith("Diagnose "+code+" ·"));
 if(engineOwner){
  const [code,[, ,id,action]]=engineOwner;
  if(!/\bmack\b/i.test(vehicle?.make||"")||key!==code||!flow.steps.some(s=>s.id===step.id))return rows;
  if(/_(confirm|compare|first)$/.test(step.id)&&flow.sourceTitle&&/^https:\/\//i.test(flow.sourceUrl||""))rows.push({id,title:flow.sourceTitle,scope:flow.applicability,action,url:flow.sourceUrl});
  return rows;
 }
 // Exact turbo and DPF workflows claim their own reference scope before
 // generic initial-step fallback, including when the provided identity differs.
 if(flow.steps?.[0]?.id==="functional_turbo_confirm"&&flow.subsystem==="turbo_actuator_control")return rows;
 if(flow.steps?.[0]?.id==="circuit_confirm"&&flow.subsystem==="dpf_pressure_sensor_circuit"){
  if(!/\bmack\b/i.test(vehicle?.make||"")||key!=="P245213"||!flow.steps.some(s=>s.id===step.id))return rows;
  const source=flow.relatedSources?.find(s=>s.title?.startsWith("Mack Group 28 · P2452-13"));
  if(["circuit_confirm","circuit_test"].includes(step.id)&&source&&/^https:\/\//i.test(source.url||""))
   rows.push({id:"Group 28 monitor reference",title:source.title,scope:source.scope,action:source.note,url:source.url});
  return rows;
 }
 // Fuel references are advisory and tied to the owning existing test.
 // Claim the owning fuel workflow before generic fallback can expose its
 // source metadata to a different code or manufacturer.
 if(flow.steps?.[0]?.id==="functional_fuel_confirm"&&["low_side_pressure","rail_pressure"].includes(flow.subsystem)){
  const expectedCode=flow.subsystem==="low_side_pressure"?"P008A00":"P008700";
  if(!make||flow.commonRailMake!==make||key!==expectedCode||mackProcedureController(fault).status==="conflict"||!flow.steps.some(s=>s.id===step.id))return rows;
  const addRelated=(id,action)=>{
   const source=flow.relatedSources?.find(s=>s.title?.startsWith(id+" ·"));
   if(source&&/^https:\/\//i.test(source.url||""))rows.push({id,title:source.title,scope:source.scope,action:action||source.note,url:source.url});
  };
  if(step.id==="functional_fuel_confirm"){
   if(key==="P008A00"){
    if(make==="volvo"){const primer=volvoPrimerStepReference(fault,vehicle);if(primer)rows.push(primer);}
    else addRelated("CBR-2606-1");
   }
   if(flow.sourceTitle&&/^https:\/\//i.test(flow.sourceUrl||""))rows.push({id:key==="P008A00"&&make==="mack"?"GDC18-059":"K40914241",title:flow.sourceTitle,scope:flow.applicability,action:key==="P008A00"?"Review the applicable fuel delivery and pressure feedback causes; prove the defect before replacing a component.":"Use current applicable PTT guided diagnosis for the confirmed common-rail configuration.",url:flow.sourceUrl});
  }
  if(step.id==="functional_fuel_compare"){
   if(key==="P008A00")addRelated("K40914241","Use the current applicable OEM low-pressure diagnostic procedure.");
   addRelated("Mack GDC25-002");
  }
  if(key==="P008A00"&&step.id==="functional_fuel_first")addRelated("KC-2055");
  if(key==="P008700"&&step.id==="functional_fuel_second")addRelated("K12213022");
  return rows;
 }
 // Reuse the existing procedure's source metadata, not another copy of the
 // bulletin registry. A step association is a reading prompt, not proof of
 // scope or current campaign eligibility.
 if(make&&flow.commonRailMake===make&&key==="P016F00"&&mackProcedureController(fault).status!=="conflict"&&flow.steps?.[0]?.id==="p016f_confirm"&&flow.steps.some(s=>s.id===step.id)){
  const related=(id,scope,action)=>{
   const source=flow.relatedSources?.find(s=>String(s.title||"").startsWith(id+" ·"));
   if(source&&/^https:\/\//i.test(source.url||""))rows.push({id,title:source.title,scope,action,url:source.url});
  };
  if(["p016f_confirm","p016f_low_side","p016f_high_side"].includes(step.id))related("K40914241","Historical common-rail fault-family reference; verify current VIN, engine and emissions applicability.","Review current PTT guided diagnostics and applicable test information before interpreting pressure evidence.");
  if(step.id==="p016f_high_side")related("K12213022",FUEL_LEAK_PREREQUISITE_REFERENCE.scope,FUEL_LEAK_PREREQUISITE_REFERENCE.note);
  if(step.id==="p016f_confirm"){
   if(make==="volvo"){const primer=volvoPrimerStepReference(fault,vehicle);if(primer)rows.push(primer);}
   else{
    const primer=flow.relatedSources?.find(s=>s.title?.startsWith("CBR-2606-1 ·"));
    if(primer&&/^https:\/\//i.test(primer.url||""))rows.push({id:"CBR-2606-1",title:primer.title,scope:primer.scope,action:primer.note,url:primer.url});
   }
  }
  if(step.id==="p016f_cbr_filter")related("K01029637","Applicable listed code combination and vehicle configuration must be confirmed.","Consult the original inspection and documentation requirements. This reference does not establish that the filter or seal is defective.");
  if(["p016f_eprv_scope","p016f_eprv_alternate"].includes(step.id))related("K94743326","Historical P009B-13 reference; confirm actual installed hardware and separate applicability.","Review the current circuit procedure. Do not extrapolate historical pinouts or infer conversion eligibility.");
  if(["p016f_eprv_scope","p016f_eprv_repair"].includes(step.id))related(make==="volvo"?"Volvo FSB 237-021 rev 2":"Mack FSB 237-021 rev 2","Technical repair reference; verify current VIN-specific procedure and hardware.","Review the authorized procedure and hardware/software requirements before repair.");
  if(step.id==="p016f_eprv_scope")related("Mack S7567","Historical campaign document; public copy notes 2024 expiration.","Check current VIN-specific campaign status with the OEM. Do not infer an open campaign or coverage from this document.");
  return rows;
 }
 if(/\bmack\b/i.test(vehicle?.make||"")&&flow.steps?.[0]?.id==="p205b_applicability"&&flow.relatedFaultCodes?.includes(key)&&flow.steps.some(s=>s.id===step.id)){
  const action={
   p205b_applicability:"Confirm exact VIN/build, exclusions, emissions and applicable reporting-controller fault evidence.",
   p205b_cycle:"Review the original repeat-test conditions and recording requirements before running the applicable sequence.",
   p205b_result:"Compare the actual repeat-test results with the original bulletin decision criteria. Do not infer a failed sensor from the initial code.",
   p205b_postrepair:"Consult current authorized OEM post-repair verification; the bulletin is not proof of a completed repair."
  }[step.id];
  if(action&&flow.sourceTitle&&/^https:\/\//i.test(flow.sourceUrl||""))rows.push({id:"CBR 2107-22",title:flow.sourceTitle,scope:flow.applicability||"Confirm current vehicle-specific applicability.",action,url:flow.sourceUrl});
  return rows;
 }
 // Volvo functional references must match the exact brand, code and owning plan.
 if(matchesAhiFunctionalStep(fault,vehicle,step)&&step.ahiFunctionalMake==="volvo"&&matchesAhiFunctionalStep(fault,vehicle,flow.steps?.[0])&&flow.steps.some(s=>s.id===step.id)&&flow.sourceUrl===VOLVO_AHI_REFERENCE.sourceUrl){
  const phase=step.id.split("_").at(-1),purge=["P24F600","P24F700"].includes(key);
  if(["confirm","compare","first","second"].includes(phase))rows.push({id:"Volvo AHI troubleshooting guide",title:VOLVO_AHI_REFERENCE.sourceTitle,scope:VOLVO_AHI_REFERENCE.applicability,action:key==="P20DE00"?"Review pressure sensor, air supply and nozzle/line candidates. Compare approved actual pressure reference and feedback.":key==="P24F600"||key==="P20D000"?"Review module and actual valve response, and confirm current Volvo nozzle/line service direction.":purge?"Review air supply, contamination and module/line boundaries.":"Review fuel supply and module boundaries; check air/fuel contamination before module correction.",url:VOLVO_AHI_REFERENCE.sourceUrl});
  return rows;
 }
 // Exact AHI fuel and purge-air faults use the same historical guide at
 // their own boundaries. The supplemental article is purge-air only.
 if(matchesAhiFunctionalStep(fault,vehicle,step)&&matchesAhiFunctionalStep(fault,vehicle,flow.steps?.[0])&&/^mack(?: trucks)?$/i.test(String(vehicle?.make||"").trim())&&["P20DC00","P24F700","P24F600","P20CF7A","P20D000"].includes(key)&&step.ahiFocus===key&&flow.steps?.[0]?.ahiFocus===key&&flow.steps.some(s=>s.id===step.id)){
  const phase=step.id.split("_").at(-1),purge=["P24F600","P24F700"].includes(key);
  if(["confirm","compare","first","second"].includes(phase)&&flow.sourceUrl==="https://static.nhtsa.gov/odi/tsbs/2025/MC-11013431-0001.pdf")rows.push({id:"AHI troubleshooting guide",title:flow.sourceTitle,scope:flow.applicability,action:key==="P24F600"?"Review air supply, module and actual purge shutoff; CBR-2157 identifies nozzle replacement and line cleaning. Confirm current applicability.":key==="P20D000"?"Review module and actual delivery; CBR-2157 identifies nozzle replacement and line cleaning. Confirm current applicable service direction.":key==="P20CF7A"?"Review fuel supply and module; establish actual shutoff failure safely.":purge?"Review the air supply and AHI module boundaries; check contamination before replacement.":"Review fuel supply and AHI module boundaries; inspect fuel condition and evaluate air/fuel contamination before module replacement.",url:flow.sourceUrl});
  const supplemental=flow.relatedSources?.find(s=>s.url==="https://static.nhtsa.gov/odi/tsbs/2022/MC-10225682-0001.pdf");
  if(purge&&supplemental&&flow.sourceUrl&&["compare","first"].includes(phase))rows.push({id:"K17696792",title:supplemental.title,scope:supplemental.scope,action:supplemental.note,url:supplemental.url});
  return rows;
 }
 // Scope the newer exact pressure/circuit directions to their own steps.
 if(matchesAhiFunctionalStep(fault,vehicle,step)&&matchesAhiFunctionalStep(fault,vehicle,flow.steps?.[0])&&/^mack(?: trucks)?$/i.test(String(vehicle?.make||"").trim())&&flow.sourceUrl==="https://static.nhtsa.gov/odi/tsbs/2025/MC-11013431-0001.pdf"&&flow.steps.some(s=>s.id===step.id)&&key==="P20DE00"&&step.ahiPressureFocus===key&&flow.steps[0]?.ahiPressureFocus===key){
  const phase=step.id.split("_").at(-1);
  if(["confirm","compare","first","second","inspect","test"].includes(phase))rows.push({id:"CBR-2157",title:flow.sourceTitle,scope:flow.applicability,action:"Review pressure sensor, air supply and nozzle/line causes. Compare actual reference and feedback using the current PTT procedure.",url:flow.sourceUrl});
  return rows;
 }
 // Exact brand-scoped common AHI circuits: never display Mack direction in a Volvo flow.
 if(matchesAhiCircuitStep(fault,vehicle,step)&&matchesAhiCircuitStep(fault,vehicle,flow.steps?.[0])&&flow.steps.some(s=>s.id===step.id)){
  const reference=step.ahiCircuitMake==="mack"?MACK_AHI_REFERENCE:VOLVO_AHI_REFERENCE;
  if(flow.sourceUrl===reference.sourceUrl&&["circuit_confirm","circuit_inspect","circuit_test"].includes(step.id))rows.push({id:step.ahiCircuitMake==="mack"?"CBR-2157":"Volvo AHI troubleshooting guide",title:reference.sourceTitle,scope:reference.applicability,action:ahiPressureSensorCode(key)?(ahiSensorServiceDirection(key,step.ahiCircuitMake)&&step.ahiCircuitServiceDirection?"Review applicable Mack harness/connector checks and sensor direction on page 5; document actual external checks and current exact fault definition.":"Review the make-specific sensor connector and harness direction; use current pinpoint testing. No direct replacement instruction for this exact code."):"Inspect the AHI module connector/harness; use the current exact component and circuit test. Evaluate upstream contamination before supported module correction.",url:reference.sourceUrl});
  return rows;
 }
 // Exact EGT references stay with their relevant decisions. The older
 // software article is not interchangeable with the sensor 3 circuit TSB.
 if(/^mack(?: trucks)?$/i.test(String(vehicle?.make||"").trim())&&key==="P208064"&&step.egtFocus===key&&flow.steps?.[0]?.egtFocus===key&&flow.steps.some(s=>s.id===step.id)){
  if(["functional_egt_confirm","functional_egt_compare","functional_egt_second"].includes(step.id)&&flow.sourceUrl==="https://static.nhtsa.gov/odi/tsbs/2021/MC-10206166-0001.pdf")rows.push({id:"GDC21-011",title:flow.sourceTitle,scope:flow.applicability,action:"Review applicable sensor location, leakage, connector, harness and calibration guidance. Confirm current test direction; this source does not establish a failed sensor.",url:flow.sourceUrl});
  const software=flow.relatedSources?.find(s=>s.url==="https://static.nhtsa.gov/odi/tsbs/2018/MC-10143853-9999.pdf");
  if(software&&flow.sourceUrl&&["functional_egt_compare","functional_egt_first","functional_egt_condition"].includes(step.id))rows.push({id:"K10136130",title:software.title,scope:software.scope,action:software.note,url:software.url});
  return rows;
 }
 if(/^mack(?: trucks)?$/i.test(String(vehicle?.make||"").trim())&&key==="P242A15"&&step.egtCircuitFocus&&flow.steps?.[0]?.egtCircuitFocus&&flow.steps.some(s=>s.id===step.id)){
  if(["circuit_confirm","circuit_inspect","circuit_test"].includes(step.id)&&flow.sourceUrl==="https://static.nhtsa.gov/odi/tsbs/2020/MC-10173157-0001.pdf")rows.push({id:"GDC17-016",title:flow.sourceTitle,scope:flow.applicability,action:"Review the open/short-to-supply candidates for sensor 3. Localize the actual electrical defect using the current procedure before replacing a component.",url:flow.sourceUrl});
  return rows;
 }
 // Extend already-curated procedure references to the relevant test, not
 // every stage. The exact code, manufacturer and owning plan must all match.
 // Do not convert a historical source into a required repair or a new test.
 if(make&&flow.commonRailMake===make&&key==="P228F00"&&mackProcedureController(fault).status!=="conflict"&&flow.steps?.[0]?.id==="functional_regulator_confirm"&&step.id==="functional_regulator_second"&&flow.steps.some(s=>s.id===step.id)){const r=flow.relatedSources?.find(s=>s.url===FUEL_LEAK_PREREQUISITE_REFERENCE.url);return r?[{id:"K12213022",title:r.title,scope:r.scope,action:r.note,url:r.url}]:[];}
 const scopedStages={
  P040100:{first:"functional_egr_confirm",stages:{functional_egr_compare:"Review the applicable EGR analysis, engine architecture and software reference before interpreting commanded/actual flow."}},
  P228F00:{first:"functional_regulator_confirm",stages:{functional_regulator_compare:"Check current common-rail procedure and applicable code combination before using historical filter/vent guidance or interpreting pressure and learning data."}},
  P24A400:{first:"functional_soot_confirm",stages:{functional_soot_compare:"Review the current soot-load procedure and documented historical software scope before interpreting restriction. This source does not authorize regeneration.",functional_soot_second:"Check applicable software and pressure/temperature input guidance; do not apply a historical software fix to another configuration."}},
  P103100:{first:"functional_pmTip_confirm",stages:{functional_pmTip_compare:"Review the existing PM sensor/software reference for the confirmed emissions and SCR architecture before judging sensor condition.",functional_pmTip_second:"Review the applicable smart-sensor and water-ingress guidance only where the current OEM procedure supports it."}}
 };
 const mapping=Object.hasOwn(scopedStages,key)?scopedStages[key]:null;
 if((make==="mack"||make==="volvo"&&flow.commonRailMake===make&&key==="P228F00")&&mapping&&flow.steps?.[0]?.id===mapping.first&&flow.steps.some(s=>s.id===step.id)&&Object.hasOwn(mapping.stages,step.id)&&flow.sourceTitle&&/^https:\/\//i.test(flow.sourceUrl||"")){
  rows.push({id:"Linked OEM reference",title:flow.sourceTitle,scope:flow.applicability||"Verify current vehicle-specific applicability.",action:mapping.stages[step.id],url:flow.sourceUrl});
  if(make==="volvo"&&key==="P228F00"){const ref=flow.relatedSources?.find(s=>s.title?.startsWith("K01029637 ·"));if(ref)rows.push({id:"K01029637",title:ref.title,scope:ref.scope,action:"Verify the code combination and current applicability before inspecting vent and filter seal.",url:ref.url});}
  return rows;
 }
 // Other already curated fault-specific references are surfaced on the initial
 // step only. Search-engine leads remain in the existing source search panel.
 if(step.id===flow.steps?.[0]?.id&&flow.sourceTitle&&/^https:\/\//i.test(flow.sourceUrl||""))rows.push({id:"Linked OEM reference",title:flow.sourceTitle,scope:flow.applicability||"Verify current vehicle-specific applicability.",action:"Review this reference and its applicability before the relevant test.",url:flow.sourceUrl});
 return rows;
}
export function renderStepBulletins(fault,vehicle,step,flow,rows=stepBulletins(fault,vehicle,step,flow)){
 if(!rows.length)return "";
 return '<details class="ik-step-bulletins" open><summary>Service bulletin guidance · '+rows.length+' reference'+(rows.length===1?"":"s")+'</summary><p class="small">Relevant published guidance — applicability not confirmed. No campaign or repair authorization inferred.</p>'+rows.map(r=>'<article><strong>'+esc(r.id)+' · '+esc(r.title)+'</strong><p>'+esc(r.action)+'</p><details><summary class="small">Applicability &amp; original source</summary><p class="small">'+esc(r.scope)+'</p><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">Open original source ↗</a></details></article>').join("")+'</details>';
}

