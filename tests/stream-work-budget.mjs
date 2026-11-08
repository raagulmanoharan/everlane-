import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {createStreamWorkBudget,STREAM_WORK} from '../src/stream-work-budget.js';
import {updateWorld} from '../src/world-streaming.js';
import {createWorldBackdrop} from '../src/world-backdrop.js';
import {createForestImpostors} from '../src/forest-impostors.js';
import {createCountySilhouettes} from '../src/county-silhouettes.js';
import {createGroundcoverDetail} from '../src/groundcover-detail.js';
import {configureGrassCover} from '../src/grass-cover.js';
import {Vegetation} from '../src/vegetation.js';
import {BotanicalBatches} from '../src/botanical-runtime.js';

let clock=0;
const originalNow=performance.now;
performance.now=()=>clock;
try{
 // The actual World scheduler runs continuous near terrain and six busy queues.
 // Each mock slice has an explicit finite cost, independent of clock reads.
 const calls=Array(6).fill(0),maintenance=Array(5).fill(0),first=[],position=new THREE.Vector3();
 let frameEnd=0,firstQueue=null;
 const work=createStreamWorkBudget(),begin=work.begin;
 work.begin=options=>frameEnd=begin(options);
 const slice=queue=>{
  assert(clock<frameEnd,'no queued work starts after the shared deadline');
  firstQueue??=queue;calls[queue]++;clock+=.25;
 };
 const advance=(queue,end,local)=>{const deadline=Math.min(end,clock+local);while(clock<deadline)slice(queue);};
 const group={position:new THREE.Vector3(),userData:{trees:[]}};
 const w={size:64,radius:4,retentionRadius:5,gridSize:11,lastCell:'0,0',lastPosition:new THREE.Vector3(),
  boundary:()=>({outside:()=>false}),weather:{elapsed:0},grassViewer:{value:new THREE.Vector3()},
  grass:{material:{userData:{grassUniforms:{time:{value:0}}}}},chunks:new Map([['0,0',{group}]]),
  targetKeys:new Set(['0,0']),pendingChunks:[],streamCursor:0,streamWorkBudget:work,
  chunkJob:{x:0,z:0,key:'0,0',task:{next(){clock+=.25;return {done:false};}}},
  farJob:{task:{next(){slice(0);return {done:false};}}},
  vegetation:{anchor:new THREE.Vector3(),setVehicle(){},
   update(_position,_time,_weather,options){assert(options.deferUploads);maintenance[0]++;clock+=.125;},
   flushUploads(budget){advance(2,frameEnd,budget);}},
  undergrowth:{update(_position,_weather,options){assert(options.deferDetail);maintenance[1]++;clock+=.125;},
   advanceDetail(_position,end){advance(5,end,1);}},
  countySilhouettes:{update(_position,force,end){assert.equal(force,false);maintenance[2]++;advance(1,end,1.1);}},
  backdrop:{update(_position,_weather,force,end){assert(!force);maintenance[3]++;advance(3,end,.8);}},
  forestImpostors:{update(_position,force,end){assert(!force);maintenance[4]++;advance(4,end,.75);}},
 };
 for(let frame=0;frame<18;frame++){
  firstQueue=null;updateWorld(w,position);first.push(firstQueue);
  assert(work.state.elapsedMs<=STREAM_WORK.budgetMs+.25,'shared window permits at most one indivisible-slice overrun');
  clock+=20;
 }
 assert.deepEqual(first.slice(0,6),[0,1,2,3,4,5],'every background queue gets first access despite continuous near terrain');
 assert(first.slice(6,12).every((q,i)=>q===i));assert(calls.every(n=>n>0));
 assert.deepEqual(maintenance,Array(5).fill(18),'maintenance runs exactly once even when later queues cannot advance');
 work.begin({recovery:true});assert.equal(work.limit(12,{reserveBackground:true}),clock+12);
 work.begin({force:true});assert.equal(work.limit(0,{reserveBackground:true}),Infinity);
 const drained=[];work.queues((i,end)=>{assert.equal(end,Infinity);for(let n=0;n<20;n++)clock++;drained.push(i);});
 assert.equal(new Set(drained).size,6,'preload does not leave a capped background queue behind');

 // An expired deadline must not run even the first next() of a terrain build.
 // Complete force and cooperative builds still produce identical attributes.
 const texture=new THREE.Texture(),backdrops=[];
 const terrainWorld=()=>({scene:new THREE.Scene(),seed:5,rockTexture:texture,grassTexture:texture,rockWeatheringTexture:texture,
  surfaceUniforms:{surfaceSnow:{value:0}},boundary:()=>({lakesNear:()=>[]}),
  heightAt(x,z){clock+=.001;return Math.sin(x*.001)*30+Math.cos(z*.002)*12;}});
 const a=terrainWorld(),b=terrainWorld(),fast=createWorldBackdrop(a),slow=createWorldBackdrop(b);backdrops.push(fast,slow);
 try{
  const before=clock;slow.update(position,{},false,clock);assert.equal(clock,before);assert.equal(slow.state.terrainMeshes,0);assert(slow.state.pending);
  fast.update(position,{},true,-1);assert.equal(fast.state.terrainMeshes,3);assert(!fast.state.pending);
  let turns=0;do{slow.update(position,{},false,clock+.2);assert(++turns<5000);}while(slow.state.pending);
  const signature=scene=>scene.children[0].children.filter(m=>Number.isInteger(m.userData.mountainLOD)).sort((a,b)=>a.userData.mountainLOD-b.userData.mountainLOD).map(m=>{
   const h=createHash('sha256');for(const key of ['position','normal','mountainConcavity'])h.update(new Uint8Array(m.geometry.attributes[key].array.buffer));return h.digest('hex');
  });
  assert.deepEqual(signature(a.scene),signature(b.scene));assert.equal(slow.state.terrainBuffers,6);

  // Let the horizon run before far terrain, then publish a replacement later
  // in the same frame. Its shader cutout must immediately follow the new mesh.
  const oldFar=new THREE.Group(),newFar=new THREE.Group();newFar.position.set(512,0,256);
  Object.assign(w,{scene:new THREE.Scene(),chunkJob:null,farCell:'latest',farTerrain:oldFar,
   roadSamples:new Float32Array(4),roadRange:new THREE.Vector2(),roadLookup:{needsUpdate:false},
   farJob:{task:{next:()=>({done:true,value:{key:'latest',group:newFar,samples:new Float32Array(4),oz:256}})}},
   release({group}){group.removeFromParent();}});
  w.scene.add(oldFar);Object.defineProperty(a,'farTerrain',{get:()=>w.farTerrain});
  let beforePublication;
  w.backdrop={update(...args){fast.update(...args);beforePublication=fast.state.nearCutout;},syncFarTerrain(){fast.syncFarTerrain();}};
  const queues=work.queues;work.queues=advance=>{for(const q of [3,0,1,2,4,5])advance(q,frameEnd);};
  try{updateWorld(w,position);}finally{work.queues=queues;}
  assert.deepEqual(beforePublication,[-1008,-1008,1008,1008]);
  assert.deepEqual(fast.state.nearCutout,[-496,-752,1520,1264],'new far reserve and backdrop mask publish together');
  assert.equal(oldFar.parent,null);assert.equal(newFar.parent,w.scene);
 }finally{backdrops.forEach(x=>x.dispose());texture.dispose();}

 // The real forest and city reserve queues preserve pending requests, but do
 // not enter their builders when earlier work has consumed this frame.
 const load=THREE.TextureLoader.prototype.loadAsync;
 THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();
 let placements=0;
 const forest=createForestImpostors({scene:new THREE.Scene(),seed:1,vegetation:{uniforms:{vegAnchor:{value:new THREE.Vector3()},vegLodRange:{value:new THREE.Vector2(90,130)},vegFadeRange:{value:new THREE.Vector2(150,210)}}},*buildTreePlacements(){placements++;return [];}});
 try{await forest.ready;forest.update(position,false,clock);assert.equal(placements,0);assert(forest.state.pending);}
 finally{forest.dispose();THREE.TextureLoader.prototype.loadAsync=load;}
 const source=new THREE.MeshStandardMaterial(),proxyWorld={scene:new THREE.Scene(),
  county:{cellsNear(){throw Error('expired proxy queue entered geometry query');},supportsNear:()=>[],districts:{within:()=>[]}},
  nearCoverage:new THREE.DataTexture(new Uint8Array(4),1,1),nearCoverageOrigin:new THREE.Vector2(),gridSize:11,
  pavements:{asphalt:source,concrete:source},buildingKit:{townWalls:[source],houseColors:[source],limewash:source,roof:source},groundHeightAt:()=>0};
 const proxy=createCountySilhouettes(proxyWorld);
 try{proxy.update(position,false,clock);assert(proxy.state.pending);assert.equal(proxyWorld.scene.children.length,0);}
 finally{proxy.dispose();source.dispose();proxyWorld.nearCoverage.dispose();}

 // Near blades keep staged data private on expiry; preload still drains the
 // exact same work even when the optional normal-play deadline has expired.
 const detailScene=new THREE.Scene(),detailGroup=new THREE.Group(),plantGeometry=new THREE.PlaneGeometry(),plantMaterial=new THREE.MeshStandardMaterial();
 plantMaterial.userData.grassUniforms={time:{value:0},windDirection:{value:new THREE.Vector2(1,0)},windStrength:{value:.2}};
 const detailWorld={preloading:false,grass:{material:plantMaterial},surfaceUniforms:{surfaceSnow:{value:0},surfaceWetness:{value:.8},surfaceAutumn:{value:0},surfaceSummer:{value:0}}};
 configureGrassCover(detailWorld);
 const grass=new THREE.InstancedMesh(plantGeometry,plantMaterial,1);grass.setMatrixAt(0,new THREE.Matrix4());grass.count=1;detailGroup.userData.grass=grass;detailScene.add(detailGroup);
 const detail=createGroundcoverDetail(detailScene);detail.add(detailWorld,detailGroup);
 try{detail.update(position,clock);assert(detail.state.pending);assert.equal(detail.state.published,0);detailWorld.preloading=true;detail.update(position,-1);assert(!detail.state.pending);assert.equal(detail.state.instances,1);}
 finally{detail.dispose();grass.dispose();plantGeometry.dispose();plantMaterial.dispose();}

 // Deferring uploads changes neither the weather uniforms nor upload ownership.
 const meshGeometry=new THREE.BoxGeometry(),meshMaterial=new THREE.MeshStandardMaterial(),uploadScene=new THREE.Scene();
 const data={position:meshGeometry.attributes.position.array,normal:meshGeometry.attributes.normal.array,uv:meshGeometry.attributes.uv.array,index:meshGeometry.index.array};
 const record={t:{wx:0,y:0,wz:0,rotation:0},plan:{id:'0',height:10,width:1,lean:0},waiting:new Set()},uniforms=Object.fromEntries(['vegTime','vegRevealTime','vegWind','vegDaylight','vegWetness','vegRetention','vegAutumn','vegSnow'].map(k=>[k,{value:0}]));uniforms.vegSeason={value:new THREE.Color()};
 let completed=0;
 const v=Object.assign(Object.create(Vegetation.prototype),{anchor:new THREE.Vector3(),lastPosition:new THREE.Vector3(),records:new Map([['0',record]]),uniforms,
  uploads:[{record,detail:'full',data:{bark:data,foliage:data,leafCount:1},resolve(){completed++;},reject(error){throw error;}}],
  generator:{setPaused(){}},fadeEnd:210,highEnd:150,highStart:110,poolVersion:0,settling:0,uploadStats:{completed:0,discarded:0,maxSliceMs:0},
  batches:new BotanicalBatches(uploadScene),material:()=>meshMaterial});
 try{
  v.update(position,0,{wetness:.7,wind:.4},{deadline:clock});assert.equal(completed,0);assert.equal(v.uniforms.vegWetness.value,.7);
  v.update(position,0,{wetness:.8},{deferUploads:true});assert.equal(completed,0);assert.equal(v.uploads.length,1);assert.equal(v.uniforms.vegWetness.value,.8);
  v.flushUploads(Infinity,1);assert.equal(completed,1);assert.equal(v.uploads.length,0);v.release(record);
 }finally{v.batches.dispose();meshGeometry.dispose();meshMaterial.dispose();}
 console.log(JSON.stringify({passed:true,sharedWorkMs:STREAM_WORK.budgetMs,fairQueues:6,expiredBuildersSkipped:true,preloadAndGeometryParity:true,hardwareFpsMeasured:false}));
}finally{performance.now=originalNow;}
