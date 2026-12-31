// The atmosphere, tree identities, roads and simulation never change tier.
// Only render resolution, reflection cadence and existing detail levels scale.
export const PHONE_FRAME_MS=1000/30;
export const SCENE_TIERS=Object.freeze([
 {name:'full',mirrorHz:60,shadowSize:2048,reflection:'full',aoScale:.5,volumeScale:1,trees:[69,104,143,181]},
 {name:'balanced',mirrorHz:30,shadowSize:1024,reflection:'reduced',aoScale:.4,volumeScale:.85,trees:[44,66,114,152]},
 {name:'lean',mirrorHz:20,shadowSize:1024,reflection:false,aoScale:.3,volumeScale:.65,trees:[35,55,95,130]},
 {name:'minimum',mirrorHz:12,shadowSize:512,reflection:false,aoScale:.25,volumeScale:.5,trees:[28,46,74,104]},
].map(v=>Object.freeze({...v,trees:Object.freeze(v.trees)})));

// Keep the same road graph and physics. iOS starts with the smaller
// native ring. The shared scene budget can promote it after stable frames.
// The phone has a single native tree level. Keep its silhouette solid
// for longer instead of leaving a wide band of overlapping stippled
// crowns. A 10 m handover still spans 12 frames at 90 km/h and 30 Hz.
export const PHONE_TIERS=Object.freeze([
 Object.freeze({trees:Object.freeze([18,30,64,74]),mirrorHz:10}),
 Object.freeze({trees:Object.freeze([12,22,50,60]),mirrorHz:7}),
]);
export const PHONE_PIXELS=1080*504, RECOVERY_PIXELS=720*360;
export function renderPixelLimits(width,height,dpr=1,mobile=false,reduced=false){
 const area=Math.max(1,width)*Math.max(1,height);
 if(mobile){
  // Smaller phone viewports (especially with the address bar open) can
  // spend the same fixed pixel budget on finer edge and road samples.
  const baseRatio=Math.min(Math.max(.1,dpr),reduced?1.15:1.5,Math.sqrt((reduced?RECOVERY_PIXELS:PHONE_PIXELS)/area));
  if(reduced)return {baseRatio,minRatio:baseRatio};
  // The drawing buffer stays fixed. Under sustained pressure shade a
  // smaller centred region, keeping at least one sample per CSS pixel on
  // common handsets. Limit the minimum on larger touchscreens.
  const minRatio=Math.min(baseRatio,Math.max(baseRatio*.74,Math.min(1,Math.sqrt(900*440/area))));
  return {baseRatio,minRatio};
 }
 const baseRatio=Math.min(Math.max(.1,dpr),1.5,Math.sqrt(1920*1080/area));
 // Keep tiny surfaces at full scale. Give 720p laptops and larger devices
 // a last GPU reserve only after the minimum scene tier has settled.
 return {baseRatio,minRatio:Math.min(baseRatio,Math.max(baseRatio*.75,Math.sqrt(960*540/area)))};
}

// Keep costly world passes at their existing 1080p cap. Only the final image
// may reach 1440p, with spatial reconstruction instead of CSS magnification.
export function presentationPixelRatio(width,height,dpr=1,mobile=false,reduced=false){
 if(mobile)return renderPixelLimits(width,height,dpr,true,reduced).baseRatio;
 return Math.min(Math.max(.1,dpr),2,Math.sqrt(2560*1440/(Math.max(1,width)*Math.max(1,height))));
}

/** Active-frame feedback, independent of GPU brand/OS. Short streaming hitches
 * do not lower the scene tier. Persistent CPU, GPU or mixed load can do so;
 * pixels alone cannot remove draw submission or vertex work. */
export function createSceneBudget({initialTier=1,targetMs=18,pixelsFirst=false,bestTier=0}={}){
 if(!(Number.isFinite(targetMs)&&targetMs>0))throw Error('Invalid frame target');
 if(!Number.isInteger(initialTier)||!SCENE_TIERS[initialTier]||!Number.isInteger(bestTier)||bestTier<0||bestTier>initialTier)throw Error('Invalid scene tier');
 let tier=initialTier,clock=0,warm=0,slow=0,fast=0,settleUntil=0,retryUntil=0,probe=null;
 // Greywater pilot. Try one pixel step before sacrificing the silhouette.
 // CPU-bound, already capped and extremely slow frames retain the old path.
 let trial=false,holdUntil=0,gpuWait=0;
 const samples=[],sorted=[],state={tier,name:SCENE_TIERS[tier].name,changes:0,reason:'initial',medianMs:targetMs,atFloor:tier===SCENE_TIERS.length-1};
 function change(next,reason,delay=3000){tier=next;state.tier=tier;state.name=SCENE_TIERS[tier].name;state.reason=reason;state.changes++;state.atFloor=tier===SCENE_TIERS.length-1;slow=fast=0;settleUntil=clock+delay;}
 return {update(ms,{cpuMs=0,gpuBackpressure=false,ratio=1,baseRatio=1,minRatio=baseRatio}={}){
  if(!Number.isFinite(ms)||ms<=0)return;
  if(ms>1000&&!gpuBackpressure){this.reset();return;}
  const elapsed=Math.min(ms,250);clock+=elapsed;warm+=elapsed;samples.push(Math.min(ms,250));if(samples.length>9)samples.shift();
  sorted.length=0;sorted.push(...samples);sorted.sort((a,b)=>a-b);state.medianMs=sorted[Math.floor(sorted.length/2)];
  // A cold GPU can sit below 20 Hz while the original controller waits
  // over ten seconds to unlock resolution changes. Only shorten the dwell
  // after a full window of severe pressure. A lone upload cannot trigger it.
  // A 30 Hz drive can be missing every other refresh for seconds before
  // the ordinary dwell reacts. Require repeated missed GPU submissions,
  // with enough idle CPU time to distinguish them from asset decoding.
  const blocked=gpuBackpressure&&Number.isFinite(cpuMs)&&ms>1.5*cpuMs;
  gpuWait=Math.max(0,Math.min(900,gpuWait+(blocked?elapsed:-elapsed)));
  const underLoad=state.medianMs>targetMs*2.45||gpuWait>=550&&state.medianMs>targetMs*1.5;
  const severe=!probe&&clock>=retryUntil&&samples.length===9&&underLoad;
  const canTry=pixelsFirst&&!severe&&!probe&&tier===Math.max(1,bestTier)&&minRatio<baseRatio&&Number.isFinite(cpuMs)&&cpuMs<targetMs;
  if(canTry&&trial&&ratio<baseRatio*.97)holdUntil=clock+1700;
  trial=canTry&&ratio>=baseRatio*.97;
  if(warm<(severe?950:1500)||clock<settleUntil)return;
  if(canTry&&(trial||clock<holdUntil)&&state.medianMs>targetMs*1.15){
    // A stalled or failed pixel probe must never freeze scene adaptation.
    if(warm<4000||clock<holdUntil){slow=fast=0;return;}
  }
  if(probe&&clock>probe.until)probe=null;
  if(state.medianMs>targetMs*1.15){slow+=elapsed;fast=0;}
  else if(state.medianMs<targetMs*.97&&cpuMs<targetMs*.65&&ratio>=baseRatio*.97){fast+=elapsed;slow=0;}
  else slow=fast=0;
  if(slow>=(severe?740:1500)&&tier<SCENE_TIERS.length-1){
   const next=probe?probe.tier:tier+1,failed=!!probe;probe=null;if(failed)retryUntil=clock+60000;
   change(next,failed?'failed-detail-probe':'sustained-frame-cost',severe?1170:3000);
  }else if(fast>=15000&&tier>bestTier&&clock>=retryUntil){const previous=tier;change(tier-1,'stable-headroom');probe={tier:previous,until:clock+8000};}
 },reset(){trial=false;holdUntil=gpuWait=0;samples.length=0;warm=slow=fast=0;probe=null;settleUntil=clock+1500;state.reason='reset';},
 get pixelReductionReady(){return trial||state.atFloor&&clock>=settleUntil&&warm>=1500;},get state(){return state;}};
}
