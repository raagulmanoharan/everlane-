import * as THREE from 'three';
import {botanicalPlan,TREE_PRESETS} from './botanical-plan.js';
import {BotanicalGenerator,BotanicalBatches,loadBotanicalTextures} from './botanical-runtime.js';
import {GRASS_WIND_GLSL} from './grass-wind.js';
const CAPACITY=8192;
export const TREE_DETAIL=Object.freeze({fullStart:110,fullEnd:150,fadeStart:170,fadeEnd:210,prefetch:35,release:55});
const palettes=[new THREE.Color('#ffffff'),new THREE.Color('#eaf0d9')];

/** Unique EZ Tree genomes, generated in workers and retained independently of view direction. */
export class Vegetation{
 constructor(scene,{seed=0}={}){
  this.scene=scene;this.seed=seed;this.trees=[];this.records=new Map();this.materials=new Map();this.pending=new Set();this.anchor=new THREE.Vector3();this.lastPosition=new THREE.Vector3(Infinity,0,Infinity);this.highStart=TREE_DETAIL.fullStart;this.highEnd=TREE_DETAIL.fullEnd;this.fadeEnd=TREE_DETAIL.fadeEnd;this.membershipVersion=0;this.poolVersion=0;this.time=0;this.wind=.3;this.loaded=false;this.disposed=false;this.error=null;
  this.uniforms={vegTime:{value:0},vegRevealTime:{value:performance.now()/1000},vegWind:{value:.3},vegDaylight:{value:1},vegWetness:{value:0},vegVehicle:{value:new THREE.Vector3()},vegAnchor:{value:this.anchor},vegLodRange:{value:new THREE.Vector2(this.highStart,this.highEnd)},vegFadeRange:{value:new THREE.Vector2(TREE_DETAIL.fadeStart,this.fadeEnd)},vegSeason:{value:palettes[0].clone()},vegRetention:{value:1},vegAutumn:{value:0},vegSnow:{value:0}};
  this.uploads=[];this.settling=0;this.uploadStats={completed:0,discarded:0,maxSliceMs:0,peakQueued:0};
  this.batches=new BotanicalBatches(scene);this.generator=new BotanicalGenerator();this.ready=loadBotanicalTextures().then(textures=>{this.textures=textures;this.loaded=true;return this;});
 }
 material(data,leaves,high,plant=false){
  const evergreen=data.leafType==='pine',key=[leaves?data.leafType:data.barkType,leaves,high,plant].join(':');
  if(this.materials.has(key))return this.materials.get(key);
  // Native pine textures have fine needles and use a .3 cutoff in EZ Tree.
  // Applying the broadleaf cutoff was clipping those needles even at LOD0.
  const alphaTest=evergreen&&!plant?.30:.38;
  const m=new THREE.MeshStandardMaterial(leaves?{map:this.textures[data.leafType+':leaf'],color:0xffffff,side:THREE.DoubleSide,roughness:.85,alphaTest,forceSinglePass:true}:{map:this.textures[data.barkType+':color'],normalMap:this.textures[data.barkType+':normal'],normalScale:new THREE.Vector2(.75,.75),roughnessMap:this.textures[data.barkType+':roughness'],roughness:.96,color:0xffffff});
  // Native trees and their always-resident impostors share exactly the same
  // atmospheric response. Their own LOD coverage already handles streaming.
  if(!plant)m.defines={PERSISTENT_SCENERY:1};
  this.shader(m,{leaves,high,evergreen,plant,plantHeight:10,species:data.leafType});
  const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:leaves?m.map:null,alphaTest:leaves?alphaTest:0,side:m.side});this.shader(depth,{leaves,high,evergreen,plant,plantHeight:10,species:data.leafType});m.userData.windDepth=depth;this.materials.set(key,m);return m;
 }
 request(record,detail){
  const details=detail==='both'?['full','far']:[detail];
  if(this.disposed||details.some(level=>record[level]||record.waiting.has(level)))return;
  for(const level of details)record.waiting.add(level);
  const distance=Math.hypot(record.t.wx-this.anchor.x,record.t.wz-this.anchor.z);
  const job=this.generator.generate(record.plan.options,detail,distance+(detail==='full'?0:10)).then(data=>{
   if(this.disposed||this.records.get(record.plan.id)!==record)return;
   const uploads=details.map(level=>new Promise((resolve,reject)=>{
    this.uploads.push({record,detail:level,data:detail==='both'?data[level]:data,resolve,reject});
   }));
   this.uploadStats.peakQueued=Math.max(this.uploadStats.peakQueued,this.uploads.length);
   if(this.settling)this.flushUploads(Infinity,Infinity);
   else if(this.uploads.length>=8)this.generator.setPaused(true);
   return Promise.all(uploads);
  }).catch(error=>{if(!this.disposed)this.error=error;}).finally(()=>{for(const level of details)record.waiting.delete(level);this.pending.delete(job);});
  this.pending.add(job);
 }
 setTrees(trees,{pairDetails=false}={}){
  if(trees.length>CAPACITY)throw new Error('Vegetation reserve exceeded');
  // Chunk trees are immutable. Keep resident identities instead of cloning
  // the entire forest and rescheduling it whenever one distant tile arrives.
  this.trees=trees.map(t=>t.id===undefined?{...t,id:`${t.wx},${t.wz}`}:t);const ids=new Set(this.trees.map(t=>t.id));
  for(const [id,record]of this.records)if(!ids.has(id)){this.release(record);this.records.delete(id);}
  for(const t of this.trees)if(!this.records.has(t.id)){const record={t,plan:botanicalPlan(t,this.seed),waiting:new Set()};this.records.set(t.id,record);this.schedule(record,pairDetails);}
  this.membershipVersion++;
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
   if(this.disposed||this.records.get(record.plan.id)!==record||Math.hypot(t.wx-this.anchor.x,t.wz-this.anchor.z)>this.fadeEnd+45){this.uploadStats.discarded++;job.resolve();continue;}
   try{
    const plan=record.plan,scale=plan.height/10,matrix=new THREE.Matrix4().compose(new THREE.Vector3(t.wx,t.y,t.wz),new THREE.Quaternion().setFromEuler(new THREE.Euler(plan.lean,t.rotation,0)),new THREE.Vector3(scale*plan.width,scale,scale/plan.width));
    // Startup already hides loading; during driving, reveal a newly uploaded
    // level gradually while its matching impostor fills the remaining pixels.
    const born=this.settling?-1000000:performance.now()/1000;record[detail+'Born']=born;
    record[detail+'Bark']=this.batches.add(data.bark,this.material(data,false,detail==='full'),matrix,detail==='full',born);
    record[detail]=this.batches.add(data.foliage,this.material(data,true,detail==='full'),matrix,detail==='full',born);record.leafCount=data.leafCount;this.applyVisibility(record);this.poolVersion++;completed++;this.uploadStats.completed++;job.resolve();
   }catch(error){job.reject(error);}
  }
  if(this.uploads.length<4)this.generator.setPaused(false);
  if(Number.isFinite(budget))this.uploadStats.maxSliceMs=Math.max(this.uploadStats.maxSliceMs,performance.now()-start);
  return completed;
 }
 async settled(){this.settling++;try{this.flushUploads(Infinity,Infinity);this.generator.setPaused(false);while(this.pending.size)await Promise.all([...this.pending]);if(this.error)throw this.error;}finally{this.settling--;}}
 release(record){for(const key of ['full','far','fullBark','farBark'])if(record[key]){this.batches.remove(record[key]);record[key]=null;}this.impostors?.setReady(record.plan.id,0);}
 setVehicle(position){this.uniforms.vegVehicle.value.copy(position);}
  shader(material,{leaves,high,evergreen=false,plant=false,plantHeight=1,species=''}){
    material.defines={...material.defines,SURFACE_FOG_PLANT:1};
    material.customProgramCacheKey=()=>`ez-desktop-foliage-v12-${leaves}-${high}-${evergreen}-${plant}-${plantHeight}-${species}`;
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,this.uniforms);
      const hasColorVertex=shader.vertexShader.includes('#include <color_vertex>');
      // Damp bark and waxy leaves share the weather state without new maps.
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,max(.40,roughnessFactor*${leaves?'.64':'.86'}),vegWetness*(1.-vegSnow));
      `);
      // Rounded crown normals already point out of the volume. Flipping them
      // for a card's back face would turn half the crown shading inside out.
      if(leaves)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;','/* rounded EZ leaf normals remain outward */'));
      shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
        uniform float vegTime,vegWind;uniform vec3 vegAnchor,vegVehicle;varying float vVegDistance;varying float vVegScale;varying vec3 vVegLocal;varying float vVegSeasonSeed;varying vec3 vVegWorldNormal;varying vec2 vLeafUv;${plant?GRASS_WIND_GLSL:'varying float vVegBorn;'}
        ${leaves&&!plant?'attribute vec3 snowNormal;varying vec3 vLeafSnowNormal;':''}
      `).replace('#include <begin_vertex>',`#include <begin_vertex>
        ${plant||hasColorVertex?'':`vVegBorn=-1000000.;
        #ifdef USE_BATCHING_COLOR
        vVegBorn=getBatchingColor(getIndirectIndex(gl_DrawID)).r;
        #endif`}
        vLeafUv=uv;mat4 botanicalInstance=mat4(1.);
        #ifdef USE_INSTANCING
        botanicalInstance=instanceMatrix;
        #endif
        #ifdef USE_BATCHING
        botanicalInstance=batchingMatrix;
        #endif
        vec3 treeRoot=(modelMatrix*botanicalInstance*vec4(0.,0.,0.,1.)).xyz;
        mat3 foliageInstance=mat3(botanicalInstance);
        vec3 foliageScaleSq=vec3(dot(foliageInstance[0],foliageInstance[0]),dot(foliageInstance[1],foliageInstance[1]),dot(foliageInstance[2],foliageInstance[2]));
        vVegWorldNormal=normalize(mat3(modelMatrix)*foliageInstance*(${plant?'plantBentNormal':'normal'}/foliageScaleSq));
        ${leaves&&!plant?'vLeafSnowNormal=normalize(mat3(modelMatrix)*foliageInstance*(snowNormal/foliageScaleSq));':''}
        vVegScale=length(botanicalInstance[1].xyz);vVegDistance=distance(treeRoot.xz,vegAnchor.xz);vVegLocal=position;vVegSeasonSeed=fract(sin(dot(treeRoot.xz,vec2(12.9898,78.233)))*43758.5453);
        ${plant?`
        transformed+=plantOffset*${plantHeight.toFixed(1)};
        float crownFlex=pow(clamp(position.y/${plantHeight.toFixed(1)},0.,1.),2.);
        vec3 wp=(modelMatrix*botanicalInstance*vec4(position,1.)).xyz;
        vec2 away=wp.xz-vegVehicle.xz;float brush=(1.-smoothstep(.7,3.2,length(away)))*crownFlex;
        vec3 push=vec3(normalize(away+vec2(.001)).x,0.,normalize(away+vec2(.001)).y)*brush*.12;
        vec3 basisX=(modelMatrix*botanicalInstance)[0].xyz,basisZ=(modelMatrix*botanicalInstance)[2].xyz;
        transformed.xz+=vec2(dot(push,basisX)/dot(basisX,basisX),dot(push,basisZ)/dot(basisZ,basisZ));
        `:`float windPhase=treeRoot.x*.037+treeRoot.z*.029;
        float windGust=.64+.36*sin(vegTime*.43-treeRoot.x*.012-treeRoot.z*.018);
        float crownFlex=pow(clamp(position.y/10.,0.,1.),2.1);
        float branchWave=.45+.65*sin(vegTime*.92+windPhase)+.20*sin(vegTime*1.63+position.y*.77+windPhase);
        vec3 sharedWind=normalize(vec3(.92,0.,.39)),sharedAcross=vec3(sharedWind.z,0.,-sharedWind.x);
        vec3 basisX=(modelMatrix*botanicalInstance)[0].xyz,basisZ=(modelMatrix*botanicalInstance)[2].xyz;
        vec2 localWind=vec2(dot(sharedWind,basisX)/dot(basisX,basisX),dot(sharedWind,basisZ)/dot(basisZ,basisZ));
        vec2 localAcross=vec2(dot(sharedAcross,basisX)/dot(basisX,basisX),dot(sharedAcross,basisZ)/dot(basisZ,basisZ));
        float bend=crownFlex*vegWind*windGust*.62;
        transformed.xz+=localWind*branchWave*bend+localAcross*sin(vegTime*.71+windPhase*.83)*bend*.30;
        ${leaves?`float flutter=sin(vegTime*2.4+position.x*2.1+position.z*1.3+windPhase)*sin(vegTime*1.6+position.y*2.4);transformed.xz+=localWind*flutter*vegWind*crownFlex*.024;transformed.y+=flutter*vegWind*crownFlex*.008;`:''}`}
      `);
      if(plant)shader.vertexShader=shader.vertexShader.replace('#include <batching_vertex>',`#include <batching_vertex>
        mat4 plantFrame=modelMatrix;
        #ifdef USE_INSTANCING
        plantFrame*=instanceMatrix;
        #endif
        #ifdef USE_BATCHING
        plantFrame*=batchingMatrix;
        #endif
        vec3 plantOffset,plantBentNormal;
        grassWindDeform(plantFrame[3].xyz,mat3(plantFrame),position/${plantHeight.toFixed(1)},normal,
          vec2(.92,.39),vegTime,vegWind*.55,plantOffset,plantBentNormal);
      `).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=plantBentNormal;');
      // Batch colors carry timestamps, not albedo. The native tree materials
      // do not use vertex colors; reuse Three's existing color fetch and leave
      // their appearance unchanged. Depth shaders fetch it in begin_vertex.
      if(!plant)shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
        #ifdef USE_BATCHING_COLOR
        vVegBorn=batchingColor.r;
        vColor.rgb=vec3(1.);
        #else
        vVegBorn=-1000000.;
        #endif`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
        uniform vec2 vegLodRange,vegFadeRange;uniform float vegDaylight,vegWetness;uniform vec3 vegSeason;uniform float vegRetention,vegAutumn,vegSnow;varying float vVegDistance;varying float vVegScale;varying vec3 vVegLocal;varying float vVegSeasonSeed;varying vec3 vVegWorldNormal;varying vec2 vLeafUv;${plant?'':'uniform float vegRevealTime;varying float vVegBorn;'}
        ${leaves&&!plant?'varying vec3 vLeafSnowNormal;':''}
        float vegetationHash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
        vec3 vegetationAutumnHue(float seed){vec3 hue=mix(vec3(.62,.33,.045),vec3(.42,.105,.018),seed);return hue/dot(hue,vec3(.2126,.7152,.0722));}
      `).replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
        float nearWeight=1.-smoothstep(${plant?'22.':'vegLodRange.x'},${plant?'38.':'vegLodRange.y'},vVegDistance);
        float pixelNoise=vegetationHash(gl_FragCoord.xy);
        ${high===null?'':high?'if(pixelNoise>=nearWeight)discard;':'if(pixelNoise<nearWeight)discard;'}
        ${plant?'':'float treeReveal=clamp((vegRevealTime-vVegBorn)/.65,0.,1.);if(treeReveal<1.&&vegetationHash(gl_FragCoord.xy+vec2(11.7,53.3))>=treeReveal)discard;'}
        float rangeWeight=1.-smoothstep(${plant?'95.':'vegFadeRange.x'},${plant?'140.':'vegFadeRange.y'},vVegDistance);
        if(vegetationHash(gl_FragCoord.yx+vec2(33.,17.))>=rangeWeight)discard;
        ${leaves&&!evergreen?'if(vegetationHash(floor(vVegLocal.xz*3.)+floor(vVegLocal.y*5.)*vec2(13.,7.)+vVegSeasonSeed*73.)>vegRetention)discard;':''}
      `);
      // Remap hue using the original texture luminance: multiplying green
      // albedo by an orange tint leaves an olive canopy. The fine leaf contrast
      // and per-vertex shading survive this remap without a flat color overlay.
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        ${leaves&&species==='aspen'?'float aspenLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));diffuseColor.rgb=mix(diffuseColor.rgb,aspenLuma*vec3(.74,1.06,.56),.70);':''}
        diffuseColor.rgb*=1.-vegWetness*${leaves?'.26':'.16'}*(1.-vegSnow);
        ${leaves?'diffuseColor.rgb*=mix(vec3(.88,.94,.86),vec3(1.05,1.035,.96),vVegSeasonSeed);':''}
        ${leaves&&!evergreen?`diffuseColor.rgb*=vegSeason;float foliageLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));diffuseColor.rgb=mix(diffuseColor.rgb,foliageLuma*vegetationAutumnHue(vVegSeasonSeed),vegAutumn);`:''}

        // An upper leaf face can carry snow; its visible underside cannot.
        float foliageSnow=vegSnow*${leaves&&!plant?'smoothstep(.12,.70,normalize(vLeafSnowNormal).y*(gl_FrontFacing?1.:-1.))*mix(.18,1.,vCanopyExposure)':leaves?'smoothstep(.12,.70,normalize(vVegWorldNormal).y*(gl_FrontFacing?1.:-1.))':'smoothstep(.18,.82,normalize(vVegWorldNormal).y)'};
        foliageSnow*=.85+.15*sin(vVegLocal.x*7.1+sin(vVegLocal.z*5.3))*sin(vVegLocal.y*9.2);
        foliageSnow*=${leaves?(evergreen?'.96':'.62'):'.80'};
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.83,.87,.87),foliageSnow);
      `);
      if(leaves)shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        ${!evergreen?'float foliageEmissionLuma=dot(totalEmissiveRadiance,vec3(.2126,.7152,.0722));totalEmissiveRadiance=mix(totalEmissiveRadiance,foliageEmissionLuma*vegetationAutumnHue(vVegSeasonSeed),vegAutumn);':''}
        totalEmissiveRadiance*=1.-foliageSnow;
      `);
      if(leaves&&!plant){
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float canopy;varying float vCanopyExposure;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCanopyExposure=canopy;');
        shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vCanopyExposure;').replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
          // Worker-baked sky visibility follows the actual branches and sprays,
          // not a generic spherical gradient. Direct light remains untouched.
          reflectedLight.indirectDiffuse*=mix(.30,1.,vCanopyExposure);
          reflectedLight.indirectSpecular*=mix(.65,1.,vCanopyExposure);
          // Thin-leaf sky transmission follows actual ambient irradiance and
          // canopy exposure. It cannot glow at night or illuminate deep crowns.
          #if defined(RE_IndirectDiffuse)
          float leafThrough=(1.-abs(dot(normal,geometryViewDir)))*vCanopyExposure;
          reflectedLight.indirectDiffuse+=(irradiance+iblIrradiance)*diffuseColor.rgb
            *vec3(.72,.88,.45)*leafThrough*${evergreen?'.012':'.035'}*(1.-foliageSnow);
          #endif
        `);
      }
    };
  }
 update(position,time,weather={}){
  this.anchor.copy(position);this.time=Number.isFinite(weather.elapsed)?weather.elapsed:Number.isFinite(time)?time:this.time;this.wind=THREE.MathUtils.clamp(weather.wind??.3,0,1);this.uniforms.vegTime.value=this.time;this.uniforms.vegRevealTime.value=performance.now()/1000;this.uniforms.vegWind.value=this.wind;this.uniforms.vegDaylight.value=weather.daylight??1;this.uniforms.vegWetness.value=THREE.MathUtils.clamp(weather.wetness??0,0,1);
  const cycle=weather.seasonPhase??Math.max(0,weather.elapsed??0)/(1800*7),season=weather.seasonIndex??Math.floor(cycle)%4,progress=THREE.MathUtils.smoothstep(cycle-Math.floor(cycle),.77,1),next=(season+1)%4,phase=cycle%4,weight=center=>1-THREE.MathUtils.smoothstep(Math.min(Math.abs(phase-center),4-Math.abs(phase-center)),.25,1);
  const snowBlend=weather.snowBlend??weight(3.5);
  // A little blended frost should not perforate an otherwise leafy canopy.
  // Keep full coverage through the damp/misty seasons; leaf loss eases in only
  // as the world commits to winter. Deep winter still exposes broadleaf limbs.
  const winterLeafLoss=THREE.MathUtils.smoothstep(snowBlend,.45,.95);
  this.uniforms.vegSeason.value.copy(palettes[0]).lerp(palettes[1],weather.gloomy?0:weight(1.5));const retention=[1,1,.72,.07];this.uniforms.vegRetention.value=weather.gloomy?1-winterLeafLoss*.86:THREE.MathUtils.lerp(retention[season],retention[next],progress);this.uniforms.vegAutumn.value=weather.gloomy?0:Math.max(weight(2.5),weight(3.5)*.82);this.uniforms.vegSnow.value=snowBlend*.92;
  if(this.anchor.distanceToSquared(this.lastPosition)>9){for(const record of this.records.values())this.schedule(record);this.lastPosition.copy(this.anchor);}
  this.flushUploads();
 }
 get state(){const records=[...this.records.values()],species={},presets={},geometries=[];for(const r of records){species[r.plan.species]=(species[r.plan.species]||0)+1;presets[r.plan.preset]=(presets[r.plan.preset]||0)+1;for(const g of [r.full,r.far,r.fullBark,r.farBark])if(g)geometries.push(g);}
  return {ready:this.loaded,representation:'individually seeded EZ Tree release/v2.0.0 native geometry',trees:this.trees.length,wholeTreeSprites:this.impostors?.state.instances||0,membershipVersion:this.membershipVersion,poolVersion:this.poolVersion,nearInstances:records.filter(r=>r.full?.visible).length,middleInstances:records.filter(r=>r.far?.visible).length,pending:this.pending.size,workerCount:2,error:this.error?.message??null,species,presets,availablePresets:TREE_PRESETS,uniqueGenomes:new Set(records.map(r=>r.plan.seed)).size,wind:this.wind,time:this.time,leafRetention:this.uniforms.vegRetention.value,autumnWeight:this.uniforms.vegAutumn.value,snowWeight:this.uniforms.vegSnow.value,evergreenTrees:species.Pine||0,lodRange:[this.highStart,this.highEnd],fadeRange:this.uniforms.vegFadeRange.value.toArray(),renderedTriangles:geometries.filter(m=>m.visible).reduce((n,m)=>n+m.triangles,0),geometryBytes:this.batches.bytes,uploads:{...this.uploadStats,queued:this.uploads.length,reusedSlots:this.batches.reusedSlots},drawBatches:this.batches.pools.size,sample:records.slice(0,12).map(r=>({id:r.plan.id,preset:r.plan.preset,seed:r.plan.seed,x:r.t.wx,y:r.t.y,z:r.t.wz,height:r.plan.height,width:r.plan.width,leafSprays:r.leafCount,detail:!!r.full}))};
 }
 dispose(){this.disposed=true;for(const job of this.uploads.splice(0))job.resolve();for(const r of this.records.values())this.release(r);this.records.clear();this.batches.dispose();this.generator.dispose();for(const m of this.materials.values()){m.userData.windDepth.dispose();m.dispose();}for(const t of Object.values(this.textures||{}))t.dispose();this.materials.clear();}
}
