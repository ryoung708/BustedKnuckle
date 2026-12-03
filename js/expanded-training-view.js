/* In-place expanded view: never clone or reparent a live canvas, SVG, or meter. */
(()=>{"use strict";
let active=null;
function close(){
 if(!active)return;
 const {target,trigger,button,inerted,previousRole,previousModal,previousLabel}=active;
 active=null;target.classList.remove("ik-expanded");document.body.classList.remove("ik-expanded-open");
 for(const [name,value] of [["role",previousRole],["aria-modal",previousModal],["aria-label",previousLabel]]){if(value===null)target.removeAttribute(name);else target.setAttribute(name,value)}
 for(const el of inerted)el.inert=false;
 button.remove();trigger.setAttribute("aria-expanded","false");if(trigger.isConnected)trigger.focus({preventScroll:true});
}
function open(trigger){
 const target=document.getElementById(trigger.dataset.ikExpand);
 if(!target||target.hidden||!target.getClientRects().length)return;
 close();
 const button=document.createElement("button");button.type="button";button.className="ik-expand-close";button.textContent="← Close expanded view";
 const inerted=[];
 for(let el=target;el&&el!==document.body;el=el.parentElement){for(const sibling of el.parentElement.children){if(sibling!==el&&!sibling.inert){sibling.inert=true;inerted.push(sibling)}}}
 active={target,trigger,button,inerted,previousRole:target.getAttribute("role"),previousModal:target.getAttribute("aria-modal"),previousLabel:target.getAttribute("aria-label")};
 target.prepend(button);target.classList.add("ik-expanded");document.body.classList.add("ik-expanded-open");target.setAttribute("role","dialog");target.setAttribute("aria-modal","true");target.setAttribute("aria-label",trigger.dataset.ikExpandLabel||"Expanded training view");trigger.setAttribute("aria-expanded","true");button.addEventListener("click",close);button.focus();
}
document.addEventListener("click",event=>{const trigger=event.target.closest("[data-ik-expand]");if(trigger)open(trigger)});
document.addEventListener("keydown",event=>{
 if(!active)return;
 if(event.key==="Escape"){event.preventDefault();close();return}
 if(event.key!=="Tab")return;
 const items=[...active.target.querySelectorAll('button:not([disabled]),a[href],select:not([disabled]),input:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])')].filter(el=>el.getClientRects().length);
 if(!items.length){event.preventDefault();return}
 const first=items[0],last=items[items.length-1];
 if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
 else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
});
})();
