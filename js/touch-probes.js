/* Mobile access to existing electrical test points; no independent meter state. */
window.IronKnuckleTouchProbes=function({container,names,read,place}){
 const root=document.getElementById(container);
 if(!root)throw Error("Missing touch probe container: "+container);
 const fields={};
 for(const lead of ["red","black"]){
  const label=document.createElement("label");label.textContent=lead==="red"?"Red probe":"Black probe";label.className="ik-touch-"+lead;
  const select=document.createElement("select");select.setAttribute("aria-label",lead==="red"?"Red probe test point":"Black probe test point");
  for(const [key,name] of Object.entries(names)){const option=document.createElement("option");option.value=key;option.textContent=name;select.append(option)}
  select.addEventListener("change",()=>place(lead,select.value));label.append(select);root.append(label);fields[lead]=select;
 }
 return {sync(){const state=read();for(const lead of ["red","black"])fields[lead].value=state[lead]}};
};
