import {BotanicalMaterial,configureBotanicalMaterial} from './render/vegetation-nodes.js';
import * as THREE from 'three';
import {botanicalPlan,TREE_PRESETS} from './botanical-plan.js';
import {BotanicalGenerator,BotanicalBatches,loadBotanicalTextures} from './botanical-runtime.js';
import {NATIVE_TREE_LAYER} from './render/foliage-views.js';
const CAPACITY=8192;
export const TREE_DETAIL=Object.freeze({fullStart:110,fullEnd:150,fadeStart:170,fadeEnd:210,prefetch:35,release:55});
const palettes=[new THREE.Color('#ffffff'),new THREE.Color('#eaf0d9')];

/** Unique EZ Tree genomes, generated in workers and retained independently of view direction. */
export class Vegetation{
 constructor(scene,{seed=0}={}){
  this.scene=scene;this.seed=seed;this.treeCount=0;this.treeReferences=new Map();this.records=new Map();this.materials=new Map();this.pending=new Set();this.anchor=new THREE.Vector3();this.lastPosition=new THREE.Vector3(Infinity,0,Infinity);this.highStart=TREE_DETAIL.fullStart;this.highEnd=TREE_DETAIL.fullEnd;this.fadeEnd=TREE_DETAIL.fadeEnd;this.membershipVersion=0;this.poolVersion=0;this.time=0;this.wind=.3;this.loaded=false;this.disposed=false;this.error=null;
  this.uniforms={vegTime:{value:0},vegRevealTime:{value:performance.now()/1000},vegWind:{value:.3},vegDaylight:{value:1},vegWetness:{value:0},vegVehicle:{value:new THREE.Vector3()},vegAnchor:{value:this.anchor},vegLodRange:{value:new THREE.Vector2(this.highStart,this.highEnd)},vegFadeRange:{value:new THREE.Vector2(TREE_DETAIL.fadeStart,this.fadeEnd)},vegSeason:{value:palettes[0].clone()},vegRetention:{value:1},vegAutumn:{value:0},vegSnow:{value:0}};
  this.uploads=[];this.settling=0;this.uploadStats={completed:0,discarded:0,maxSliceMs:0,peakQueued:0};
  this.batches=new BotanicalBatches(scene);this.generator=new BotanicalGenerator();this.ready=loadBotanicalTextures().then(textures=>{this.textures=textures;this.loaded=true;return this;});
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
  // Keep CPU visibility's two-metre sleeve ahead of the continuous shader fade.
  const last=this.scheduledDetail;
  if(!last||Math.max(Math.abs(lod.x-last[0]),Math.abs(lod.y-last[1]),Math.abs(fade.x-last[2]),Math.abs(fade.y-last[3]))>=1){this.scheduledDetail=[lod.x,lod.y,fade.x,fade.y];return true;}
  return false;
 }
 material(data,leaves,high,plant=false){
  const evergreen=data.leafType==='pine',key=[leaves?data.leafType:data.barkType,leaves,high,plant].join(':');
  if(this.materials.has(key))return this.materials.get(key);
  // Native pine textures have fine needles and use a .3 cutoff in EZ Tree.
  // Applying the broadleaf cutoff was clipping those needles even at LOD0.
  const alphaTest=evergreen&&!plant?.30:.38;
  const m=new BotanicalMaterial(leaves?{map:this.textures[data.leafType+':leaf'],color:0xffffff,side:THREE.DoubleSide,roughness:.85,alphaTest,forceSinglePass:true}:{map:this.textures[data.barkType+':color'],normalMap:this.textures[data.barkType+':normal'],normalScale:new THREE.Vector2(.75,.75),roughnessMap:this.textures[data.barkType+':roughness'],roughness:.96,color:0xffffff});
  // Native trees and their always-resident impostors share exactly the same
  // atmospheric response. Their own LOD coverage already handles streaming.
  if(!plant)m.defines={PERSISTENT_SCENERY:1};
  this.shader(m,{leaves,high,evergreen,plant,plantHeight:10,species:data.leafType});
  this.materials.set(key,m);return m;
 }
 request(record,detail){
  const details=detail==='both'?['full','far']:[detail];
  if(this.disposed||details.some(level=>record[level]||record.waiting.has(level)))return;
  for(const level of details)record.waiting.add(level);
  const distance=Math.hypot(record.t.wx-this.anchor.x,record.t.wz-this.anchor.z);
  const request=this.generator.generate(record.plan.options,detail,distance+(detail==='full'?0:10));
  (record.requests ||= new Set()).add(request);
  const job=request.then(data=>{
   if(!data||this.disposed||this.records.get(record.plan.id)!==record)return;
   const uploads=details.map(level=>new Promise((resolve,reject)=>{
    this.uploads.push({record,detail:level,data:detail==='both'?data[level]:data,resolve,reject});
   }));
   this.uploadStats.peakQueued=Math.max(this.uploadStats.peakQueued,this.uploads.length);
   if(this.settling)this.flushUploads(Infinity,Infinity);
   else if(this.uploads.length>=8)this.generator.setPaused(true);
   return Promise.all(uploads);
  }).catch(error=>{if(!this.disposed)this.error=error;}).finally(()=>{record.requests.delete(request);for(const level of details)record.waiting.delete(level);this.pending.delete(job);});
  this.pending.add(job);
 }
 treeId(t){return t.id===undefined?`${t.wx},${t.wz}`:t.id;}
 addTreeRecord(t,id,pairDetails){
  if(this.records.has(id))return;
  const plant=t.id===undefined?{...t,id}:t;
  const record={t:plant,plan:botanicalPlan(plant,this.seed),waiting:new Set()};
  this.records.set(id,record);this.schedule(record,pairDetails);
 }
 setTrees(trees,{pairDetails=false}={}){
  if(trees.length>CAPACITY)throw new Error('Vegetation reserve exceeded');
  const references=new Map();
  for(const t of trees){const id=this.treeId(t);references.set(id,(references.get(id)||0)+1);}
  for(const [id,record]of this.records)if(!references.has(id)){this.release(record);this.records.delete(id);}
  for(const t of trees)this.addTreeRecord(t,this.treeId(t),pairDetails);
  this.treeReferences=references;this.treeCount=trees.length;this.membershipVersion++;
 }
 // Streaming changes only the entering and leaving tiles. Apply the net
 // membership before touching any worker or GPU state. A duplicate identity
 // moving between retained tiles must keep the same tree and reveal time.
 updateTreeMembership(entered,left,{pairDetails=false}={}){
  const changes=new Map();
  const change=(tree,delta)=>{
   const id=this.treeId(tree);changes.set(id,(changes.get(id)||0)+delta);
  };
  let count=this.treeCount;
  for(const trees of left){count-=trees.length;for(const tree of trees)change(tree,-1);}
  for(const trees of entered){count+=trees.length;for(const tree of trees)change(tree,1);}
  if(count<0||count>CAPACITY)throw new Error('Vegetation reserve exceeded');
  for(const [id,delta]of changes){
   const next=(this.treeReferences.get(id)||0)+delta;
   if(next<0)throw new Error('Unbalanced vegetation tile membership');
   changes.set(id,next);
  }
  for(const [id,next]of changes){
   if(next>0){this.treeReferences.set(id,next);continue;}
   this.treeReferences.delete(id);
   const record=this.records.get(id);if(record){this.release(record);this.records.delete(id);}
  }
  // Maintain entering-tile order so worker admission matches the full scan.
  for(const trees of entered)for(const tree of trees){const id=this.treeId(tree);this.addTreeRecord(tree,id,pairDetails);}
  this.treeCount=count;this.membershipVersion++;
  return count;
 }
 schedule(record,pairDetails=false){const d=Math.hypot(record.t.wx-this.anchor.x,record.t.wz-this.anchor.z);if(d>this.fadeEnd+45){this.release(record);return;}if(d>this.highEnd+TREE_DETAIL.release&&record.full){this.batches.remove(record.full);record.full=null;if(record.fullBark){this.batches.remove(record.fullBark);record.fullBark=null;}}const near=d<this.highEnd+TREE_DETAIL.prefetch,far=d>this.highStart-20;if(pairDetails&&near&&far)this.request(record,'both');if(near)this.request(record,'full');if(far)this.request(record,'far');this.applyVisibility(record);}
 applyVisibility(record){
  const d=Math.hypot(record.t.wx-this.anchor.x,record.t.wz-this.anchor.z);
  this.batches.visible(record.fullBark,d<this.highEnd+2);
  this.batches.visible(record.farBark,d>this.highStart-2&&d<this.fadeEnd+5);
  this.batches.visible(record.full,d<this.highEnd+2);
  this.batches.visible(record.far,d>this.highStart-2&&d<this.fadeEnd+5);
  this.impostors?.setReady(record.plan.id,(record.full?1:0)+(record.far?2:0),record.fullBorn,record.farBorn);
 }
 flushUploads(budget=1.5,limit=1){
  const start=performance.now();let completed=0;
  while(this.uploads.length&&completed<limit&&performance.now()-start<budget){
   const job=this.uploads.shift(),{record,detail,data}=job,t=record.t;
   const distance=Math.hypot(t.wx-this.anchor.x,t.wz-this.anchor.z);
   if(this.disposed||this.records.get(record.plan.id)!==record||distance>this.fadeEnd+45||(detail==='full'&&distance>this.highEnd+TREE_DETAIL.prefetch)){this.uploadStats.discarded++;job.resolve();continue;}
   try{
    const plan=record.plan,scale=plan.height/10,matrix=new THREE.Matrix4().compose(new THREE.Vector3(t.wx,t.y,t.wz),new THREE.Quaternion().setFromEuler(new THREE.Euler(plan.lean,t.rotation,0)),new THREE.Vector3(scale*plan.width,scale,scale/plan.width));
    // Startup already hides loading; during driving, reveal a newly uploaded
    // level gradually while its matching impostor fills the remaining pixels.
    const born=this.settling?-1000000:performance.now()/1000;record[detail+'Born']=born;
    record[detail+'Bark']=this.batches.add(data.bark,this.material(data,false,detail==='full'),matrix,detail==='full',born);
    record[detail]=this.batches.add(data.foliage,this.material(data,true,detail==='full'),matrix,detail==='full',born);
    record[detail+'Bark'].pool.mesh.layers.set(NATIVE_TREE_LAYER);record[detail].pool.mesh.layers.set(NATIVE_TREE_LAYER);
    record.leafCount=data.leafCount;this.applyVisibility(record);this.poolVersion++;completed++;this.uploadStats.completed++;job.resolve();
   }catch(error){job.reject(error);}
  }
  if(this.uploads.length<4)this.generator.setPaused(false);
  if(Number.isFinite(budget))this.uploadStats.maxSliceMs=Math.max(this.uploadStats.maxSliceMs,performance.now()-start);
  return completed;
 }
 async settled(){this.settling++;try{this.flushUploads(Infinity,Infinity);this.generator.setPaused(false);while(this.pending.size)await Promise.all([...this.pending]);if(this.error)throw this.error;}finally{this.settling--;}}
 release(record){for(const request of record.requests||[])request.cancel?.();for(const key of ['full','far','fullBark','farBark'])if(record[key]){this.batches.remove(record[key]);record[key]=null;}this.impostors?.setReady(record.plan.id,0);}
 setVehicle(position){this.uniforms.vegVehicle.value.copy(position);}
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
  if(detailChanged||this.anchor.distanceToSquared(this.lastPosition)>9){for(const record of this.records.values())this.schedule(record);this.lastPosition.copy(this.anchor);}
  if(!deferUploads)this.flushUploads(deadline===Infinity?1.5:Math.max(0,Math.min(1.5,deadline-performance.now())));
 }
 get state(){const records=[...this.records.values()],species={},presets={},geometries=[];for(const r of records){species[r.plan.species]=(species[r.plan.species]||0)+1;presets[r.plan.preset]=(presets[r.plan.preset]||0)+1;for(const g of [r.full,r.far,r.fullBark,r.farBark])if(g)geometries.push(g);}
  return {ready:this.loaded,representation:'individually seeded EZ Tree release/v2.0.0 native geometry',trees:this.treeCount,wholeTreeSprites:this.impostors?.state.instances||0,membershipVersion:this.membershipVersion,poolVersion:this.poolVersion,nearInstances:records.filter(r=>r.full?.visible).length,middleInstances:records.filter(r=>r.far?.visible).length,pending:this.pending.size,workerCount:2,error:this.error?.message??null,species,presets,availablePresets:TREE_PRESETS,uniqueGenomes:new Set(records.map(r=>r.plan.seed)).size,wind:this.wind,time:this.time,leafRetention:this.uniforms.vegRetention.value,autumnWeight:this.uniforms.vegAutumn.value,snowWeight:this.uniforms.vegSnow.value,evergreenTrees:species.Pine||0,lodRange:[this.highStart,this.highEnd],fadeRange:this.uniforms.vegFadeRange.value.toArray(),renderedTriangles:geometries.filter(m=>m.visible).reduce((n,m)=>n+m.triangles,0),geometryBytes:this.batches.bytes,uploads:{...this.uploadStats,queued:this.uploads.length,reusedSlots:this.batches.reusedSlots},drawBatches:this.batches.pools.size,sample:records.slice(0,12).map(r=>({id:r.plan.id,preset:r.plan.preset,seed:r.plan.seed,x:r.t.wx,y:r.t.y,z:r.t.wz,height:r.plan.height,width:r.plan.width,leafSprays:r.leafCount,detail:!!r.full}))};
 }
 dispose(){this.disposed=true;for(const job of this.uploads.splice(0))job.resolve();for(const r of this.records.values())this.release(r);this.records.clear();this.treeReferences.clear();this.treeCount=0;this.batches.dispose();this.generator.dispose();for(const m of this.materials.values()){m.dispose();}for(const t of Object.values(this.textures||{}))t.dispose();this.materials.clear();}
}
