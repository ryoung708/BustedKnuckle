// Explicit, conservative training routes. Training never supplies case evidence,
// advances a workflow, or substitutes simulated values for OEM specifications.
const resources=Object.freeze({
 voltage:{title:"DC voltage and meter placement",href:"./learning.html?lesson=voltage"},
 drop:{title:"Loaded voltage-drop testing",href:"./learning.html?lesson=drop"},
 resistance:{title:"Safe resistance and continuity testing",href:"./learning.html?lesson=resistance"},
 isolate:{title:"Circuit isolation and short finding",href:"./learning.html?lesson=isolate"},
 network:{title:"J1939 network and termination practice",href:"./j1939-trainer.html"},
 chassis:{title:"Lighting circuit and probe practice",href:"./chassis-lab.html"},
 fuel:{title:"Common-rail no-start training scenario",href:"./diesel-engine-arena.html"},
 engine:{title:"Engine mechanical and air-path training",href:"./engine-3d.html"},
 exhaust:{title:"Aftertreatment system map",href:"./learning.html?system=aftertreatment#moduleExplorer"}
});
const routes={
 j1939_dropout:{voltage:"network",resistance:"network",isolate_addon:"network",module_isolation:"network",segment:"network"},
 j1939_network:{baseline:"network",resistance:"network",addon:"network",module_isolation:"network",all_isolated:"network",segment:"network"},
 voltage_drop:{positive:"drop",ground:"drop"},
 starting_system:{start_battery:"voltage",start_drop:"drop",start_control:"voltage"},
 power_loss:{battery_baseline:"voltage",battery_connections:"drop",grounds:"drop"},
 light_inop:{protection:"chassis",command:"chassis",control:"chassis",load:"chassis",drop:"drop"},
 general_electrical:{drop:"drop"},
 short_ground:{powerdown:"resistance",loads:"isolate",segment:"isolate"},
 short_power:{isolate:"resistance",branches:"isolate"},
 open_circuit:{supply:"voltage",segment:"isolate"},
 crank_no_start:{fuel:"fuel",fuel_isolation:"fuel",fuel_retest:"fuel",air_exhaust:"engine"},
 engine_power_loss:{airfuel:"engine"},
 aftertreatment_fault:{data:"exhaust"}
};
export function trainingForStep(workflow,step){
 if(typeof workflow!=="string"||typeof step?.id!=="string"||!Object.hasOwn(routes,workflow))return null;
 const map=routes[workflow];
 if(!Object.hasOwn(map,step.id))return null;
 return {...resources[map[step.id]]};
}
export function renderOptionalTraining(workflow,step){
 const resource=trainingForStep(workflow,step);
 if(!resource)return "";
 return '<details class="ik-test-training"><summary>Practice this test · optional training</summary><p class="small">Simulated training only. Keep this case open; return to record actual vehicle evidence. Use the applicable OEM test procedure and limits.</p><a href="'+resource.href+'" target="_blank" rel="noopener noreferrer">Open '+resource.title+' (new tab)</a></details>';
}
