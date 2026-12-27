/* One site-wide navigator. Existing contextual learning controls stay authoritative. */
export const WORKSPACE_GROUPS=[
 {
  "label": "Main workspaces",
  "items": [
   [
    "index.html",
    "Main workspace",
    "Main"
   ],
   ["account.html","My account","Account"],
   [
    "diagnostics.html",
    "Diagnostic Command Center",
    "DCC"
   ],
   [
    "wiringhound.html",
    "WiringHound",
    "WiringHound"
   ],
   [
    "case-vault.html",
    "Case Vault",
    "Case Vault"
   ],
   [
    "learning.html",
    "IronKnuckle Academy",
    "Academy"
   ],
   [
    "technical-library.html",
    "Technical Library",
    "Technical Library"
   ],
   [
    "oem-specification-assistant.html",
    "OEM Specs",
    "OEM Specs"
   ]
  ]
 },
 {
  "label": "Training & practice",
  "items": [
   [
    "virtual-workshop.html",
    "Virtual Workshop",
    "Workshop"
   ],
   [
    "academy-challenges.html",
    "Academy Challenges",
    "Challenges"
   ],
   [
    "academy-j1939.html",
    "J1939 lessons",
    "J1939 lessons"
   ],
   [
    "aftertreatment-trainer.html",
    "Aftertreatment trainer",
    "Aftertreatment"
   ],
   [
    "live-data-lab.html",
    "Live Data Lab",
    "Live Data Lab"
   ],
   [
    "engine-3d.html",
    "Diesel engine 3D",
    "Engine 3D"
   ],
   [
    "manual-10-speed.html",
    "10-speed transmission",
    "10-speed"
   ],
   [
    "amt-transmission.html",
    "Automated transmission",
    "AMT"
   ],
   [
    "transmission.html",
    "18-speed transmission",
    "18-speed"
   ],
   [
    "chassis-lab.html",
    "Chassis Electrical Lab",
    "Chassis Lab"
   ],
   [
    "j1939-trainer.html",
    "J1939 trainer",
    "J1939 trainer"
   ],
   [
    "diesel-engine-arena.html",
    "Diesel Engine Arena",
    "Engine Arena"
   ],
   [
    "diagnostic-challenge.html",
    "Electrical diagnostic challenge",
    "Diagnostic Challenge"
   ],
   [
    "academy-multi-fault.html",
    "Multi-fault challenge",
    "Multi-fault"
   ]
  ]
 },
 {
  "label": "Additional tools",
  "items": [
   [
    "fault-studio.html",
    "Fault Studio",
    "Fault Studio"
   ]
  ]
 }
];
const replaceLegacy=new Set(["account.html","diagnostics.html","wiringhound.html","case-vault.html","technical-library.html","oem-specification-assistant.html"]);
function make(tag,className,text){
 const node=document.createElement(tag);if(className)node.className=className;if(text)node.textContent=text;return node;
}
export function mountWorkspaceNavigator(){
 const header=document.querySelector("header.ik-forged-header");
 if(!header||header.querySelector(".ik-site-nav"))return;
 const current=location.pathname.split("/").pop()||"index.html";
 const currentItem=WORKSPACE_GROUPS.flatMap(group=>group.items).find(item=>item[0]===current);
 const nav=make("nav","ik-site-nav");nav.setAttribute("aria-label","IronKnuckle site navigation");
 const disclosure=make("details","ik-site-switcher"),summary=make("summary","ik-site-trigger");
 const label=make("span","ik-site-label","Navigate IronKnuckle");
 const active=make("span","ik-site-current",currentItem?.[2]||"Workspace");
 const chevron=make("span","ik-site-chevron","⌄");chevron.setAttribute("aria-hidden","true");
 summary.append(label,active,chevron);disclosure.append(summary);
 const panel=make("div","ik-site-panel");
 for(const [index,group] of WORKSPACE_GROUPS.entries()){
  const section=make(index===0?"section":"details",index===0?"ik-site-primary":"ik-site-subgroup");
  section.append(make(index===0?"h2":"summary","ik-site-group-heading",group.label));
  const links=make("div","ik-site-links");
  for(const [route,name] of group.items){
   const link=make("a","ik-site-link",name);link.href="./"+route;
   if(route===current)link.setAttribute("aria-current","page");
   links.append(link);
  }
  section.append(links);panel.append(section);
 }
 disclosure.append(panel);nav.append(disclosure);
 // Keep fallback links available without JS. Replace only redundant global links after mounting.
 header.append(nav);
 header.classList.add("ik-site-ready");
 if(replaceLegacy.has(current))header.querySelector(".ik-direct-nav")?.setAttribute("hidden","");
 // Limit the overlay to the available viewport, never expand the header.
 const fitPanel=()=>{if(disclosure.open){const bottom=summary.getBoundingClientRect().bottom;const room=Math.max(100,Math.floor(window.innerHeight-Math.max(0,bottom)-20));panel.style.setProperty("--ik-site-available",room+"px");}};
 disclosure.addEventListener("toggle",()=>{if(disclosure.open){panel.scrollTop=0;fitPanel();}});
 window.addEventListener("resize",fitPanel);
 window.addEventListener("scroll",fitPanel,{passive:true});
 document.addEventListener("click",event=>{if(disclosure.open&&!nav.contains(event.target))disclosure.open=false;});
 nav.addEventListener("keydown",event=>{if(event.key==="Escape"&&disclosure.open){event.preventDefault();event.stopPropagation();disclosure.open=false;summary.focus();}});
 nav.addEventListener("click",event=>{
  const link=event.target.closest?.(".ik-site-link");
  if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  if(link.getAttribute("aria-current")==="page"&&!location.search){event.preventDefault();disclosure.open=false;summary.focus();return;}
  // Navigation is not a diagnostic handoff. Warn rather than silently discard work.
  if((current==="diagnostics.html"||current==="wiringhound.html")&&
    (document.body.classList.contains("case-active")||["complaint","intakeFaultCodes","ikFullVin"].some(id=>document.getElementById(id)?.value.trim()))){
   if(!window.confirm("Leave this diagnostic workspace? Saved case records remain available, but unsaved inputs may be lost. Use the dedicated diagnostic handoff to transfer findings.")){event.preventDefault();return;}
  }
  disclosure.open=false;
 });
 window.addEventListener("pageshow",event=>{if(event.persisted)disclosure.open=false;});
}
if(typeof document!=="undefined"){
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mountWorkspaceNavigator,{once:true});
 else mountWorkspaceNavigator();
}
