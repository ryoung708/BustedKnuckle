export const types=[
 ["","All documents","Complete collection","▦"],["service_manual","Service manuals","OEM publications","▤"],["technical_bulletin","Service bulletins","Service updates","▣"],["wiring_diagram","Wiring diagrams","Circuits and connectors","⌁"],["troubleshooting_guide","Diagnostic procedures","Fault and symptom tests","✓"],["repair_procedure","Repair procedures","Removal and installation","⚙"],["system_description","System descriptions","Operation and components","◇"],["specification","Specification source documents","Original evidence for OEM Specs","≡"],["technical_reference","Technical references","Technical publications","▧"],["training_reference","Training documents","Learning references","▥"],["other","Other / uncategorized","Awaiting classification","…"]
];
const prefix="ik-document-type:", extra=["repair_procedure","system_description","technical_reference"];
export const visibleTags=(tags=[])=>tags.filter(t=>!t.startsWith(prefix));
export function typeOf(row){
 if(row.category==="technical_bulletin"||row.source_type==="oem_bulletin"||row.tags?.includes("public-source-link"))return "technical_bulletin";
 if(row.category==="other"){const matches=extra.filter(id=>row.tags?.includes(prefix+id));if(matches.length===1)return matches[0];}
 return types.some(([id])=>id&&id===row.category)&&!extra.includes(row.category)?row.category:"other";
}
export function payloadFor(id,tags=[]){
 if(!id||!types.some(t=>t[0]===id))throw Error("Invalid document type");
 const clean=visibleTags(tags);return {category:extra.includes(id)?"other":id,tags:extra.includes(id)?[...clean,prefix+id]:clean};
}
export const typeLabel=row=>types.find(t=>t[0]===typeOf(row))[1];
export const matchesMetadata=(row,filters)=>Object.entries(filters).every(([k,v])=>!v.trim()||String(row[k]??"").toLowerCase().includes(v.trim().toLowerCase()));
