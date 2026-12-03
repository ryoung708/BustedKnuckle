// Original procedural training audio, not a recording or OEM acoustic model.
// A four-stroke inline six fires three times per crankshaft revolution.
export function dieselFireInterval(rpm){return 20/Math.max(120,Math.min(1800,Number(rpm)||600));}
export function dieselCylinderStrength(fault,cylinder,selected){
 if(cylinder!==selected)return 1;
 return ({injector:0,compression:.35,intake:.20,exhaust:.12})[fault]??1;
}
export function synthesizeDieselPulse(sampleRate,load=0.25,cranking=false,seed=1){
 const n=Math.round(sampleRate*.095),out=new Float32Array(n);
 load=Math.max(0,Math.min(1,load));
 let random=seed>>>0,slow=0,fast=0;
 const tau=2*Math.PI;
 for(let i=0;i<n;i++){
  const t=i/sampleRate;
  random=(Math.imul(random,1664525)+1013904223)>>>0;
  const noise=random/4294967296*2-1;
  slow+=.07*(noise-slow);fast+=.29*(noise-fast);
  const crack=(fast-slow)*Math.exp(-t/.0035);
  const attack=Math.min(1,t/.00065),end=Math.min(1,(n-1-i)/(sampleRate*.004));
  const bass=(Math.sin(tau*76*t)*.62+Math.sin(tau*133*t)*.27+Math.sin(tau*205*t)*.15)*Math.exp(-t/.028);
  const pop=(Math.sin(tau*320*t)*.23+Math.sin(tau*535*t)*.21)*Math.exp(-t/.009);
  const knock=(Math.sin(tau*1220*t)*.24+Math.sin(tau*1870*t)*.13+crack*.9)*Math.exp(-t/.008);
  const tail=Math.max(0,t-.009);
  const exhaust=t>.009?Math.sin(tau*105*tail)*Math.exp(-tail/.026)*.16:0;
  const mechanical=(Math.sin(tau*225*t)*.23+Math.sin(tau*940*t)*.11+crack*.24)*Math.exp(-t/.013);
  out[i]=attack*end*(cranking?mechanical*.75:(bass*(.62+.40*load)+pop*(.64+.55*load)+knock*(.73+.75*load)+exhaust+mechanical*.3)*.62);
 }
 return out;
}
// Illustrative turbo tone, not a measured boost or shaft-speed model.
export function dieselTurboTone(rpm,load,active=true,cranking=false){
 const speed=Math.max(120,Math.min(1800,Number(rpm)||600));
 const demand=Math.max(0,Math.min(1,Number(load)||0));
 return {frequency:550+speed*.55+demand*500,gain:active&&!cranking?.035*demand*(speed/1800):0};
}
export function createDieselAudio(ctx,firingOrder){
 const master=ctx.createGain(),compressor=ctx.createDynamicsCompressor();
 master.gain.value=0;compressor.threshold.value=-18;compressor.knee.value=16;compressor.ratio.value=4;compressor.attack.value=.003;compressor.release.value=.11;
 master.connect(compressor);compressor.connect(ctx.destination);
 const buffer=(load,crank,seed)=>{const samples=synthesizeDieselPulse(ctx.sampleRate,load,crank,seed);const b=ctx.createBuffer(1,samples.length,ctx.sampleRate);b.getChannelData(0).set(samples);return b;};
 const pulses=[0,.5,1].map(load=>firingOrder.map(c=>buffer(load,false,137+c*79)));
 const starter=firingOrder.map(c=>buffer(0,true,911+c*31));
 const live=new Set();let state=null,nextTime=0,index=0,timer=null,key="";
 let turbo=null,turboKey="";
 function stopTurbo(){
  if(turbo){const {source,gain}=turbo;turbo=null;try{source.stop();}catch{}source.disconnect();gain.disconnect();}
  turboKey="";
 }
 function updateTurbo(next){
  if(!next.active||next.cranking||ctx.state!=="running"){stopTurbo();return;}
  const tone=dieselTurboTone(next.rpm,next.load,next.active,next.cranking);
  if(!turbo){
   const source=ctx.createOscillator(),gain=ctx.createGain();
   source.type="sine";source.frequency.value=tone.frequency;gain.gain.value=0;
   source.connect(gain);gain.connect(master);source.start();turbo={source,gain};
  }
  const k=[tone.frequency,tone.gain].join("|");
  if(k!==turboKey){turboKey=k;turbo.source.frequency.setTargetAtTime(tone.frequency,ctx.currentTime,.15);turbo.gain.gain.setTargetAtTime(tone.gain,ctx.currentTime,.1);}
 }
 function cancel(){if(timer!==null){clearInterval(timer);timer=null;}for(const source of live){try{source.stop();}catch{}}live.clear();nextTime=0;index=0;}
 function schedule(){
  if(!state?.active||ctx.state!=="running")return;
  const now=ctx.currentTime;
  if(nextTime<now)nextTime=now+.012;
  const crank=state.cranking;
  const interval=dieselFireInterval(crank?180:state.rpm);
  const layer=Math.round(state.load*2);
  // Only schedule a short horizon, so changes in speed/fault are responsive.
  while(nextTime<now+.085){
   const cylinder=firingOrder[index],strength=crank?1:dieselCylinderStrength(state.fault,cylinder,state.selected);
   if(strength>0){
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=crank?starter[index]:pulses[layer][index];
    source.playbackRate.value=1+((cylinder%3)-1)*.018;
    gain.gain.value=(crank?.36:(.65+.30*state.load))*strength;
    source.connect(gain);gain.connect(master);live.add(source);
    source.onended=()=>{live.delete(source);source.disconnect();gain.disconnect();};
    source.start(nextTime);
   }
   index=(index+1)%firingOrder.length;nextTime+=interval;
  }
 }
 function setState(next){
  state=next;
  const nextKey=[next.active,next.cranking,next.volume].join("|");
  if(key!==nextKey){
   const modeChanged=key.split("|").slice(0,2).join("|")!==nextKey.split("|").slice(0,2).join("|");
   key=nextKey;
   if(modeChanged)cancel();
   master.gain.cancelScheduledValues(ctx.currentTime);
   master.gain.setTargetAtTime(next.active?.78*next.volume:0,ctx.currentTime,.012);
  }
  if(next.active&&timer===null){schedule();timer=setInterval(schedule,25);}
  if(!next.active&&timer!==null)cancel();
  updateTurbo(next);
 }
 return {ctx,setState,stop(){setState({active:false,cranking:false,volume:0});}};
}
