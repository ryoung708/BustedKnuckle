// Shared display of recorded identity, not a VIN decoder or an OEM scope verdict.
export function recordedVehicleMarkup(vehicle={}){
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const engine=vehicle.engine||vehicle.engineModel||"",emissions=vehicle.emissions||vehicle.emissionsFamily||"",vin=vehicle.vinLast6||"";
 const known=[engine&&"Engine: "+engine,emissions&&"Emissions: "+emissions,vin&&"VIN ending: "+vin].filter(Boolean);
 const missing=[!engine&&"engine",!emissions&&"emissions",!vin&&"VIN ending"].filter(Boolean);
 return '<details class="ik-recorded-vehicle"><summary>Vehicle context · '+esc(emissions||"emissions not recorded")+'</summary><span>'+esc(known.join(" · ")||"Engine / emissions / VIN ending not recorded")+'</span>'+(missing.length?'<span>Missing: '+esc(missing.join(", "))+'</span>':"")+'<small>Recorded identity; exact build and OEM applicability still require confirmation.</small></details>';
}
