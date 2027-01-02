import {BotanicalMaterial,configureBotanicalMaterial} from './render/vegetation-nodes.js';
import * as THREE from 'three';
import {botanicalAppearance,botanicalPlan,TREE_PRESETS} from './botanical-plan.js';
import {treePriority,BotanicalGenerator,BotanicalBatches,loadBotanicalTextures} from './botanical-runtime.js';
import {setVehicleRight} from './render/plant-clearance.js';
import {NATIVE_TREE_LAYER} from './render/foliage-views.js';
const CAPACITY=8192;
const SWEEP_GROUPS=6,SWEEP_STEP=.5;
const MiB=1024*1024;
export const TREE_PAGE_RESIDENCY=Object.freeze({limit:320*MiB,closeReserve:48*MiB,closeDistance:64,retryTravel:24});
// Reserve room for roots beside the road. A covered tree beyond this
// budget can wait on its permanent four-view atlas instead of vanishing.
export const MOBILE_TREE_PAGE_RESIDENCY=Object.freeze({limit:40*MiB,closeReserve:14*MiB,closeDistance:32,retryTravel:18});
export const TREE_DETAIL=Object.freeze({fullStart:110,fullEnd:150,fadeStart:170,fadeEnd:210,prefetch:35,farPrefetch:32,release:55});
const palettes=[new THREE.Color('#ffffff'),new THREE.Color('#eaf0d9')];

/** Unique EZ Tree genomes, generated in workers and retained independently of view direction. */
export class Vegetation{
 constructor(scene,{seed=0,mobile=false,pageResidency=mobile?MOBILE_TREE_PAGE_RESIDENCY:TREE_PAGE_RESIDENCY,textureLoader}={}){
  this.mobile=mobile;
  this.textureLoader=textureLoader;
  this.pageResidency=pageResidency;
  this.drawEdges=new Set();
  this.sweeps=Array.from({length:SWEEP_GROUPS},()=>new Set());
  this.nextSweep=0;this.nextGroup=0;
  this.scene=scene;this.seed=seed;this.trees=[];this.records=new Map();this.materials=new Map();this.pending=new Set();this.anchor=new THREE.Vector3();this.lastPosition=new THREE.Vector3(Infinity,0,Infinity);this.highStart=TREE_DETAIL.fullStart;this.highEnd=TREE_DETAIL.fullEnd;this.fadeEnd=TREE_DETAIL.fadeEnd;this.membershipVersion=0;this.poolVersion=0;this.time=0;this.wind=.3;this.loaded=false;this.disposed=false;this.error=null;
  this.uniforms={vegTime:{value:0},vegRevealTime:{value:performance.now()/1000},vegWind:{value:.3},vegDaylight:{value:1},vegWetness:{value:0},vegVehicle:{value:new THREE.Vector3()},vegRight:{value:new THREE.Vector2(1,0)},vegAnchor:{value:this.anchor},vegLodRange:{value:new THREE.Vector2(this.highStart,this.highEnd)},vegFadeRange:{value:new THREE.Vector2(TREE_DETAIL.fadeStart,this.fadeEnd)},vegSeason:{value:palettes[0].clone()},vegRetention:{value:1},vegAutumn:{value:0},vegSnow:{value:0}};
  this.uploads=[];this.settling=0;this.uploadStats={completed:0,discarded:0,maxSliceMs:0,peakQueued:0,deferredToCards:0,uncoveredAdmissions:0,peakPageBytes:0,peakNewPageBytesPerFlush:0};
  // A single sparsely populated species must not cost two 4 MiB pages.
  this.batches=new BotanicalBatches(scene,mobile?{pageBudget:.75*MiB}:undefined);this.generator=new BotanicalGenerator();this.ready=loadBotanicalTextures(textureLoader).then(textures=>{this.textures=textures;this.loaded=true;return this;});
 }
 setDetailRange(range){
  if(range.length!==4||range.some(v=>!Number.isFinite(v)||v<0)||range.some((v,i)=>i&&v<=range[i-1]))throw Error('Invalid tree detail ranges');
  this.detailTarget=range;this.detailClock=performance.now()/1000;
  if(!this.records.size){this.highStart=range[0];this.highEnd=range[1];this.fadeEnd=range[3];this.uniforms.vegLodRange.value.set(range[0],range[1]);this.uniforms.vegFadeRange.value.set(range[2],range[3]);}
 }
 updateDetailRange(){
  if(!this.detailTarget)return false;
  const now=performance.now()/1000,step=Math.max(0,Math.min(.25,now-this.detailClock))*24;this.detailClock=now;
  const lod=this.uniforms.vegLodRange.value,fade=this.uniforms.vegFadeRange.value,move=(v,t)=>v+Math.sign(t-v)*Math.min(Math.abs(t-v),step);
  lod.set(move(lod.x,this.detailTarget[0]),move(lod.y,this.detailTarget[1]));fade.set(move(fade.x,this.detailTarget[2]),move(fade.y,this.detailTarget[3]));
  this.highStart=lod.x;this.highEnd=lod.y;this.fadeEnd=fade.y;
  // Visibility sleeves cover up to 3 m of movement plus a metre of LOD drift.
  const last=this.scheduledDetail;
  if(!last||Math.max(Math.abs(lod.x-last[0]),Math.abs(lod.y-last[1]),Math.abs(fade.x-last[2]),Math.abs(fade.y-last[3]))>=1){this.scheduledDetail=[lod.x,lod.y,fade.x,fade.y];return true;}
  return false;
 }
 material(data,leaves,high,plant=false){
  const evergreen=data.leafType==='pine',key=[leaves?data.leafType:data.barkType,leaves,high,plant].join(':');
  if(this.materials.has(key))return this.materials.get(key);
  // Native pine textures have fine needles and use a .3 cutoff in EZ Tree.
  // Applying the broadleaf cutoff was clipping those needles even at LOD0.
  const alphaTest=plant?.38:evergreen?.30:.45;
  const m=new BotanicalMaterial(leaves?{map:this.textures[data.leafType+':leaf'],color:0xffffff,side:THREE.DoubleSide,roughness:.85,alphaTest,forceSinglePass:true}:{map:this.textures[data.barkType+':color'],normalMap:this.textures[data.barkType+':normal'],normalScale:new THREE.Vector2(.75,.75),roughnessMap:this.textures[data.barkType+':roughness'],roughness:.96,color:0xffffff});
  // Native trees and their always-resident impostors share exactly the same
  // atmospheric response. Their own LOD coverage already handles streaming.
  if(!plant)m.defines={PERSISTENT_SCENERY:1};
  // A single native tier covers the phone foreground right up to the
  // driver. Keep its outer fade, weather, binding and timed atlas reveal.
  this.shader(m,{leaves,high:this.mobile&&!plant?null:high,evergreen,plant,plantHeight:10,species:data.leafType});
  this.materials.set(key,m);return m;
 }
 hasBudgetFallback(record,detail){return !!(record.budgetHolds?.[detail]&&this.impostors?.hasCoverage(record.plan.id));}
 detailHeld(record,detail){
  const hold=record.budgetHolds?.[detail];if(!hold)return false;
  const d=Math.hypot(record.t.wx-this.anchor.x,record.t.wz-this.anchor.z), policy=this.pageResidency;
  if(!this.hasBudgetFallback(record,detail)||!policy)return false;
  // Retry a tree that enters the close reserve immediately. Otherwise require
  // both reusable space and real movement, avoiding regeneration on every tick.
  if((this.mobile||detail==='full')&&hold.distance>=policy.closeDistance&&d<policy.closeDistance)return false;
  return hold.revision===this.batches.reuseRevision||Math.hypot(this.anchor.x-hold.x,this.anchor.z-hold.z)<policy.retryTravel;
 }
 request(record,detail){
  const details=detail==='both'?['full','far']:[detail];
  if(this.disposed||details.some(level=>record[level]||record.waiting.has(level)||this.detailHeld(record,level)))return;
  for(const level of details)record.waiting.add(level);
  const distance=Math.hypot(record.t.wx-this.anchor.x,record.t.wz-this.anchor.z);
  if(this.mobile&&!record.plan.options)record.plan=botanicalPlan(record.t,this.seed);
  const request=this.generator.generate(record.plan.options,this.mobile&&detail==='far'?'mobile':detail,distance+(detail==='full'?0:10),record.t,this.anchor);
  (record.requests ||= new Set()).add(request);
  const job=request.then(data=>{
   if(!data||this.disposed||this.records.get(record.plan.id)!==record)return;
   const uploads=details.map(level=>new Promise((resolve,reject)=>{
    this.uploads.push({record,detail:level,data:detail==='both'?data[level]:data,resolve,reject});
   }));
   this.uploadStats.peakQueued=Math.max(this.uploadStats.peakQueued,this.uploads.length);
   if(this.settling)this.flushUploads(Infinity,Infinity);
   else if(this.uploads.length>=this.backlogLimit())this.generator.setPaused(true);
   return Promise.all(uploads);
  }).catch(error=>{if(!this.disposed)this.error=error;}).finally(()=>{record.requests.delete(request);for(const level of details)record.waiting.delete(level);this.pending.delete(job);});
  this.pending.add(job);
 }
 setTrees(trees,{pairDetails=false}={}){
  if(trees.length>CAPACITY)throw new Error('Vegetation reserve exceeded');
  // Chunk trees are immutable. Keep resident identities instead of cloning
  // the entire forest and rescheduling it whenever one distant tile arrives.
  this.trees=trees.map(t=>t.id===undefined?{...t,id:`${t.wx},${t.wz}`}:t);const ids=new Set(this.trees.map(t=>t.id));
  for(const [id,record]of this.records)if(!ids.has(id)){this.release(record);record.group?.delete(record);this.records.delete(id);}
  for(const t of this.trees)if(!this.records.has(t.id)){const record={t,plan:this.mobile?botanicalAppearance(t,this.seed):botanicalPlan(t,this.seed),waiting:new Set()};if(this.sweeps){record.group=this.sweeps[this.nextGroup++%SWEEP_GROUPS];record.group.add(record);}
   this.records.set(t.id,record);this.schedule(record,pairDetails);}
  this.membershipVersion++;
 }
 schedule(record,pairDetails=false){
  const dx=record.t.wx-this.anchor.x,dz=record.t.wz-this.anchor.z;
  const distanceSq=dx*dx+dz*dz,limit=this.fadeEnd+45;
  if(distanceSq>limit*limit){
   if(record.full||record.far||record.waiting.size)this.release(record);
   return;
  }
  const d=Math.sqrt(distanceSq);
  if(d>this.highEnd+TREE_DETAIL.release&&record.full){
   this.batches.remove(record.full);record.full=null;
   if(record.fullBark){this.batches.remove(record.fullBark);record.fullBark=null;}
  }
  // Keep the outer reserve as four-view crowns until it is approaching
  // the fade. The separate release distance avoids churn on reversals.
  // Avoid requesting out-of-sight detail behind a moving car when a
  // persistent matching card is already present. Keep a reversal sleeve.
  const receding=this.travel&&dx*this.travel.x+dz*this.travel.z<0&&this.impostors?.hasCoverage?.(record.plan.id);
  const near=!this.mobile&&d<this.highEnd+(receding?12:TREE_DETAIL.prefetch);
  const far=(this.mobile||d>this.highStart-28)&&(d<this.fadeEnd+(receding?12:TREE_DETAIL.farPrefetch)||!this.impostors);
  if(pairDetails&&near&&far)this.request(record,'both');
  if(near&&!record.full&&!record.waiting.has('full'))this.request(record,'full');
  if(far&&!record.far&&!record.waiting.has('far'))this.request(record,'far');
  this.applyVisibility(record,d);
 }
 applyVisibility(record,d=Math.hypot(record.t.wx-this.anchor.x,record.t.wz-this.anchor.z)){
  const now=this.uniforms?.vegRevealTime?.value??Infinity;
  const replacement=record.full?record.fullBorn??-1000000:1e9;
  const full=d<this.highEnd+5;
  // Retain the actual 3D crown when the detailed mesh is waiting on a
  // worker, held for memory, or still in the 650 ms reveal.
  const far=d<this.fadeEnd+5&&(d>this.highStart-5||!record.full||now-replacement<.65);
  if(record.far){
   this.batches.setSuccessor?.(record.far,record.farBorn,replacement);
   this.batches.setSuccessor?.(record.farBark,record.farBorn,replacement);
  }
  // The five metre sleeve protects staggered worker requests and the
  // impostor handoff. Only revisit roots in that sleeve for actual draws.
  // Others cannot reach a cutoff before their next half-metre sweep.
  if(this.drawEdges){
   const edge=record.full&&Math.abs(d-this.highEnd)<=5||
     record.far&&(Math.abs(d-this.highStart)<=5||Math.abs(d-this.fadeEnd)<=5);
   if(edge)this.drawEdges.add(record);else this.drawEdges.delete(record);
   this.drawAt(record,d,now);
  }else this.setDraws(record,full,far);
  const flags=(full&&record.full?1:0)+(far&&record.far?2:0);
  if(record.flags!==flags){
   this.impostors?.setReady(record.plan.id,flags,record.fullBorn,record.farBorn);
   record.flags=flags;
  }
 }
 setDraws(record,full,far){
  this.batches.visible(record.fullBark,full);
  this.batches.visible(record.farBark,far);
  this.batches.visible(record.full,full);
  this.batches.visible(record.far,far);
 }
 drawAt(record,d,now){
  // Match the shader's root distance, with room for float32 coordinates
  // and timestamp rounding. Keep the lower mesh through the entire reveal.
  const full=d<this.highEnd+.12;
  const far=d<this.fadeEnd+.12&&(d>this.highStart-.12||!record.full||now-(record.fullBorn??-1e6)<.67);
  this.setDraws(record,full,far);
 }
 flushUploads(budget=1.5,limit=1){
  const start=performance.now();let completed=0,newPageBytes=0;
  while(this.uploads.length&&completed<limit&&performance.now()-start<budget){
   // Worker completion order can be stale after a fast bend. Within
   // the existing one-tree allowance, prefer a nearby uncovered crown.
   // Keep startup deterministic and preserve FIFO outside the close band.
   let next=0;
   if(limit===1&&!this.opening&&this.pageResidency&&this.uploads.length>1){
    let nearest=this.pageResidency.closeDistance;
    for(let i=0;i<this.uploads.length;i++){
     const {record:r}=this.uploads[i];
     if(r.full||r.far)continue;
     const d=treePriority(r.t,this.anchor,this.generator.lead);
     if(d<nearest){nearest=d;next=i;}
    }
   }
   const job=next?this.uploads.splice(next,1)[0]:this.uploads.shift();
   const {record,detail,data}=job,t=record.t;
   const distance=Math.hypot(t.wx-this.anchor.x,t.wz-this.anchor.z);
   if(this.disposed||this.records.get(record.plan.id)!==record||distance>this.fadeEnd+45||(detail==='full'&&distance>this.highEnd+TREE_DETAIL.prefetch)){this.uploadStats.discarded++;job.resolve();continue;}
   try{
    const high=detail==='full',barkMat=this.material(data,false,high),leafMat=this.material(data,true,high);
    const barkPlan=this.batches.plan(data.bark,barkMat),leafPlan=this.batches.plan(data.foliage,leafMat);
    const added=barkPlan.pageBytes+leafPlan.pageBytes,policy=this.pageResidency;
    const cap=policy&&((this.mobile||high)&&distance<policy.closeDistance?policy.limit:policy.limit-policy.closeReserve);
    if(policy&&added&&this.batches.bytes+added>cap){
     if(this.impostors?.hasCoverage(record.plan.id)){
      (record.budgetHolds??={})[detail]={revision:this.batches.reuseRevision,distance,x:this.anchor.x,z:this.anchor.z};
      this.uploadStats.deferredToCards++;job.resolve();continue;
     }
     // Never trade a missing tree for a prettier memory graph.
     this.uploadStats.uncoveredAdmissions++;
    }
    const plan=record.plan,scale=plan.height/10,matrix=new THREE.Matrix4().compose(new THREE.Vector3(t.wx,t.y,t.wz),new THREE.Quaternion().setFromEuler(new THREE.Euler(plan.lean,t.rotation,0)),new THREE.Vector3(scale*plan.width,scale,scale*plan.width));
    // Same existing fade from the already-resident card to its native mesh.
    const born=this.settling||this.opening?-1000000:performance.now()/1000;
    const bark=this.batches.add(data.bark,barkMat,matrix,high,born,barkPlan);
    try{record[detail]=this.batches.add(data.foliage,leafMat,matrix,high,born,leafMat===barkMat?undefined:leafPlan);}
    catch(error){this.batches.remove(bark);throw error;}
    record[detail+'Bark']=bark;record[detail+'Born']=born;
    if(record.budgetHolds)delete record.budgetHolds[detail];
    newPageBytes+=added;
    this.uploadStats.peakPageBytes=Math.max(this.uploadStats.peakPageBytes??0,this.batches.bytes);
    record[detail+'Bark'].pool.mesh.layers.set(NATIVE_TREE_LAYER);record[detail].pool.mesh.layers.set(NATIVE_TREE_LAYER);
    record.leafCount=data.leafCount;this.applyVisibility(record);this.poolVersion++;completed++;this.uploadStats.completed++;job.resolve();
   }catch(error){job.reject(error);}
  }
  if(this.uploads.length<this.uploadThreshold())this.generator.setPaused(false);
  if(Number.isFinite(budget)){
   this.uploadStats.maxSliceMs=Math.max(this.uploadStats.maxSliceMs,performance.now()-start);
   this.uploadStats.peakNewPageBytesPerFlush=Math.max(this.uploadStats.peakNewPageBytesPerFlush??0,newPageBytes);
  }
  return completed;
 }
 // The general QA path may drain synchronously. Opening a drive must keep
 // the browser available while both workers deliver their remaining trees.
 async settleOpening(yieldTask){
  while(!this.disposed&&this.pending.size){
   if(this.error)throw this.error;
   this.flushUploads(4,3);
   // A chain of high-priority scheduler.yield continuations can starve
   // incoming worker messages. Sleep between batches when waiting for work.
   if(this.uploads.length)await yieldTask();
   else if(this.pending.size)await new Promise(resolve=>setTimeout(resolve,4));
  }
  if(this.error)throw this.error;
 }
 async settled(){this.settling++;try{this.flushUploads(Infinity,Infinity);this.generator.setPaused(false);while(this.pending.size)await Promise.all(this.pending);if(this.error)throw this.error;}finally{this.settling--;}}
 release(record){this.drawEdges?.delete(record);for(const request of record.requests||[])request.cancel?.();for(const key of ['full','far','fullBark','farBark'])if(record[key]){this.batches.remove(record[key]);record[key]=null;}record.flags=0;this.impostors?.setReady(record.plan.id,0);}
 setVehicle(position,orientation){
  this.uniforms.vegVehicle.value.copy(position);
  if(orientation)setVehicleRight(this.uniforms.vegRight.value,orientation);
 }
  shader(material,options){return configureBotanicalMaterial(material,this.uniforms,options);}

 update(position,time,weather={},{deferUploads=false,deadline=Infinity}={}){
  this.anchor.copy(position);this.time=Number.isFinite(weather.elapsed)?weather.elapsed:Number.isFinite(time)?time:this.time;this.wind=THREE.MathUtils.clamp(weather.wind??.3,0,1);this.uniforms.vegTime.value=this.time;this.uniforms.vegRevealTime.value=performance.now()/1000;this.uniforms.vegWind.value=this.wind;this.uniforms.vegDaylight.value=weather.daylight??1;this.uniforms.vegWetness.value=THREE.MathUtils.clamp(weather.wetness??0,0,1);
  const cycle=weather.seasonPhase??Math.max(0,weather.elapsed??0)/(1800*7),season=weather.seasonIndex??Math.floor(cycle)%4,progress=THREE.MathUtils.smoothstep(cycle-Math.floor(cycle),.77,1),next=(season+1)%4,phase=cycle%4,weight=center=>1-THREE.MathUtils.smoothstep(Math.min(Math.abs(phase-center),4-Math.abs(phase-center)),.25,1);
  const snowBlend=weather.snowBlend??weight(3.5);
  // A little blended frost should not perforate an otherwise leafy canopy.
  // Keep full coverage through the damp/misty seasons; leaf loss eases in only
  // as the world commits to winter. Deep winter still exposes broadleaf limbs.
  const winterLeafLoss=THREE.MathUtils.smoothstep(snowBlend,.45,.95);
  this.uniforms.vegSeason.value.copy(palettes[0]).lerp(palettes[1],weather.gloomy?0:weight(1.5));const retention=[1,1,.72,.07];this.uniforms.vegRetention.value=weather.gloomy?1-winterLeafLoss*.86:THREE.MathUtils.lerp(retention[season],retention[next],progress);this.uniforms.vegAutumn.value=weather.gloomy?0:Math.max(weight(2.5),weight(3.5)*.82);this.uniforms.vegSnow.value=snowBlend*.92;
  const detailChanged=this.updateDetailRange();
  this.refreshDistanceBands(detailChanged);
  this.refreshDrawEdges();
  if(!deferUploads)this.flushUploads(deadline===Infinity?1.5:Math.max(0,Math.min(1.5,deadline-performance.now())));
 }
 // Eight staged trees can leave workers idle for several car lengths on
 // a slow frame. Keep both workers fed with a shorter queue in motion.
 backlogLimit(){return this.generator.lead?3:8;}
 uploadThreshold(){return Math.ceil(this.backlogLimit()/2);}
 setTravelPriority(heading,step){
  if(!heading||step<.06){this.generator.lead=null;return;}
  const lead=this.generator.lead??={x:0,z:0};
  const distance=Math.min(this.mobile?36:42,step*32);
  lead.x=heading.x*distance;lead.z=heading.z*distance;
 }
 refreshDrawEdges(){
  if(!this.drawEdges?.size)return;
  const now=this.uniforms.vegRevealTime.value;
  for(const r of this.drawEdges)this.drawAt(r,Math.hypot(r.t.wx-this.anchor.x,r.t.wz-this.anchor.z),now);
 }
 // Replace the 3 m all-tree pass with staggered half-metre steps.
 // Round up on fast travel. Cuts and quality changes refresh everything.
 refreshDistanceBands(detailChanged){
  const distance=this.anchor.distanceTo(this.lastPosition);
  if(!detailChanged&&distance<SWEEP_STEP)return;
  const steps=Math.ceil(distance/SWEEP_STEP);
  if(detailChanged||steps>=SWEEP_GROUPS||!this.sweeps){
   this.travel=null;
   for(const record of this.records.values())this.schedule(record);
  }else{
   this.travel=(this.travel||new THREE.Vector3()).subVectors(this.anchor,this.lastPosition);
   for(let n=0;n<steps;n++){
    for(const record of this.sweeps[this.nextSweep])this.schedule(record);
    this.nextSweep=(this.nextSweep+1)%SWEEP_GROUPS;
   }
  }
  this.lastPosition.copy(this.anchor);
 }
 get state(){const records=[...this.records.values()],species={},presets={},geometries=[];for(const r of records){species[r.plan.species]=(species[r.plan.species]||0)+1;presets[r.plan.preset]=(presets[r.plan.preset]||0)+1;for(const g of [r.full,r.far,r.fullBark,r.farBark])if(g)geometries.push(g);}
  return {ready:this.loaded,representation:'individually seeded EZ Tree release/v2.0.0 native geometry',trees:this.trees.length,wholeTreeSprites:this.impostors?.state.instances||0,membershipVersion:this.membershipVersion,poolVersion:this.poolVersion,nearInstances:records.filter(r=>r.full?.visible).length,middleInstances:records.filter(r=>r.far?.visible).length,pending:this.pending.size,workerCount:2,error:this.error?.message??null,species,presets,availablePresets:TREE_PRESETS,uniqueGenomes:new Set(records.map(r=>r.plan.seed)).size,wind:this.wind,time:this.time,leafRetention:this.uniforms.vegRetention.value,autumnWeight:this.uniforms.vegAutumn.value,snowWeight:this.uniforms.vegSnow.value,evergreenTrees:species.Pine||0,lodRange:[this.highStart,this.highEnd],fadeRange:this.uniforms.vegFadeRange.value.toArray(),renderedTriangles:geometries.filter(m=>m.visible).reduce((n,m)=>n+m.triangles,0),geometryBytes:this.batches.bytes,uploads:{...this.uploadStats,queued:this.uploads.length,reusedSlots:this.batches.reusedSlots},drawBatches:this.batches.pools.size,sample:records.slice(0,12).map(r=>({id:r.plan.id,preset:r.plan.preset,seed:r.plan.seed,x:r.t.wx,y:r.t.y,z:r.t.wz,height:r.plan.height,width:r.plan.width,leafSprays:r.leafCount,detail:!!(this.mobile?r.far:r.full)}))};
 }
 dispose(){this.disposed=true;for(const job of this.uploads.splice(0))job.resolve();for(const r of this.records.values())this.release(r);this.records.clear();for(const group of this.sweeps||[])group.clear();this.batches.dispose();this.generator.dispose();for(const m of this.materials.values()){m.dispose();}for(const t of Object.values(this.textures||{}))t.dispose();this.materials.clear();}
}
