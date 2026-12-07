// The atmosphere, tree identities, roads and simulation never change tier.
// Only render resolution, reflection cadence and existing detail levels scale.
export const SCENE_TIERS=Object.freeze([
 {name:'full',mirrorHz:60,shadowSize:2048,reflection:'full',aoScale:.5,volumeScale:1,trees:[110,150,170,210]},
 {name:'balanced',mirrorHz:30,shadowSize:1024,reflection:'reduced',aoScale:.4,volumeScale:.85,trees:[80,115,145,180]},
 {name:'lean',mirrorHz:20,shadowSize:1024,reflection:false,aoScale:.3,volumeScale:.65,trees:[55,85,110,145]},
 {name:'minimum',mirrorHz:12,shadowSize:512,reflection:false,aoScale:.25,volumeScale:.5,trees:[35,60,85,115]},
].map(v=>Object.freeze({...v,trees:Object.freeze(v.trees)})));

export function renderPixelLimits(width,height,dpr=1){
 const area=Math.max(1,width)*Math.max(1,height);
 const baseRatio=Math.min(Math.max(.1,dpr),1.5,Math.sqrt(1920*1080/area));
 // Keep at least a 900p-equivalent image on large displays, and native pixels
 // on smaller ones. Scene cost is reduced before touching this final reserve.
 return {baseRatio,minRatio:Math.min(baseRatio,Math.max(baseRatio*5/6,Math.sqrt(1600*900/area)))};
}

// Keep costly world passes at their existing 1080p cap. Only the final image
// may reach 1440p, with spatial reconstruction instead of CSS magnification.
export function presentationPixelRatio(width,height,dpr=1){
 return Math.min(Math.max(.1,dpr),2,Math.sqrt(2560*1440/(Math.max(1,width)*Math.max(1,height))));
}

/** Active-frame feedback, independent of GPU brand/OS. Short streaming hitches
 * do not lower the scene tier. Persistent CPU, GPU or mixed load can do so;
 * pixels alone cannot remove draw submission or vertex work. */
export function createSceneBudget({initialTier=1,targetMs=18}={}){
 if(!(Number.isFinite(targetMs)&&targetMs>0))throw Error('Invalid frame target');
 if(!Number.isInteger(initialTier)||!SCENE_TIERS[initialTier])throw Error('Invalid scene tier');
 let tier=initialTier,clock=0,warm=0,slow=0,fast=0,settleUntil=0,retryUntil=0,probe=null;
 const samples=[],sorted=[],state={tier,name:SCENE_TIERS[tier].name,changes:0,reason:'initial',medianMs:targetMs,atFloor:tier===SCENE_TIERS.length-1};
 function change(next,reason){tier=next;state.tier=tier;state.name=SCENE_TIERS[tier].name;state.reason=reason;state.changes++;state.atFloor=tier===SCENE_TIERS.length-1;slow=fast=0;settleUntil=clock+3000;}
 return {update(ms,{cpuMs=0,gpuBackpressure=false,ratio=1,baseRatio=1}={}){
  if(!Number.isFinite(ms)||ms<=0)return;
  if(ms>1000&&!gpuBackpressure){this.reset();return;}
  const elapsed=Math.min(ms,250);clock+=elapsed;warm+=elapsed;samples.push(Math.min(ms,250));if(samples.length>9)samples.shift();
  sorted.length=0;sorted.push(...samples);sorted.sort((a,b)=>a-b);state.medianMs=sorted[Math.floor(sorted.length/2)];
  if(warm<1500||clock<settleUntil)return;
  if(probe&&clock>probe.until)probe=null;
  if(state.medianMs>targetMs*1.15){slow+=elapsed;fast=0;}
  else if(state.medianMs<targetMs*.97&&cpuMs<targetMs*.65&&ratio>=baseRatio*.97){fast+=elapsed;slow=0;}
  else slow=fast=0;
  if(slow>=1500&&tier<SCENE_TIERS.length-1){
   const next=probe?probe.tier:tier+1,failed=!!probe;probe=null;if(failed)retryUntil=clock+60000;
   change(next,failed?'failed-detail-probe':'sustained-frame-cost');
  }else if(fast>=15000&&tier>0&&clock>=retryUntil){const previous=tier;change(tier-1,'stable-headroom');probe={tier:previous,until:clock+8000};}
 },reset(){samples.length=0;warm=slow=fast=0;probe=null;settleUntil=clock+1500;state.reason='reset';},
 get pixelReductionReady(){return state.atFloor&&clock>=settleUntil&&warm>=1500;},get state(){return state;}};
}
