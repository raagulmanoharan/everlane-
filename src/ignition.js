// Seconds from the key turn, aligned to ignition.mp3. The car stays in Park
// through the starter and the initial fast idle. Release at settled RPM.
export const readyAt=1.65
export function startRPM(t,idle){
 if(t<.16)return 0
 if(t<.93)return Math.min(1,(t-.16)/.14)*(220+22*Math.sin(t*59))
 const u=Math.max(0,Math.min(1,(t-.93)/.22))
 const catchRPM=215+(1280-215)*u*u*(3-2*u)
 const v=Math.max(0,Math.min(1,(t-1.15)/.5))
 return catchRPM+(idle-catchRPM)*v*v*(3-2*v)
}

// One start per drive session. Audio is optional and begins only on the
// opening gesture. Never play a late crank over a car already moving.
export function createIgnition(clock=()=>performance.now()/1000,read=globalThis.fetch){
 let origin=null,source=null,waiting=false;
 const timeout=.8;
 function elapsed(){
  if(origin===null)return -1;
  if(waiting){
   if(clock()-origin<timeout)return 0;
   waiting=false;origin+=timeout;
  }
  return Math.max(0,clock()-origin);
 }
 async function begin(context,destination,clockHeld){
  if(origin!==null)return;
  origin=clock();
  if(!context||!destination)return;
  waiting=true;
  try{
   const response=await read('/assets/ignition.mp3');
   if(!response.ok)return;
   const buffer=await context.decodeAudioData(await response.arrayBuffer());
   if(!waiting||clock()-origin>=timeout)return;
   // A deliberate opening hold freezes both clocks. The source can queue
   // at the frozen sample, ready to resume with the key still in mid-turn.
   if(context.state!=='running'&&!(context.state==='suspended'&&clockHeld?.()))return;
   const voice=context.createBufferSource();
   voice.buffer=buffer;voice.connect(destination);
   voice.onended=()=>{voice.disconnect();if(source===voice)source=null};
   voice.start();source=voice;
  }catch{
   // Missing audio must never lock out the controls.
  }finally{
   if(waiting){waiting=false;origin=clock()}
  }
 }
 function finish(){
  if(origin===null||elapsed()>=readyAt+1)return;
  waiting=false;origin=clock()-readyAt-1;
  source?.stop();source=null;
 }
 return {begin,elapsed,finish};
}
