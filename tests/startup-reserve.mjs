import assert from 'node:assert/strict';
import * as THREE from 'three';
import {chunkWindow,streamLead} from '../src/streaming.js';
import {preloadWorld,updateWorld,isWorldReady,prioritizeGroundedTiles} from '../src/world-streaming.js';

// Real scheduling with cheap geometry: opening coverage must hold at tile
// edges/corners, then expand without replacing the opening landscape.
function fixture(){
 const w={size:64,radius:4,retentionRadius:5,gridSize:11,scene:new THREE.Scene(),
  chunks:new Map(),treeCache:new Map(),buildingCache:new Map(),pendingChunks:[],streamCursor:0,streamRevision:0,lastCell:'',
  lastPosition:new THREE.Vector3(),weather:{elapsed:0},grassViewer:{value:new THREE.Vector3()},
  grass:{material:{userData:{grassUniforms:{time:{value:0}}}}},
  nearCoverageData:new Uint8Array(484),nearCoverage:{},nearCoverageOrigin:new THREE.Vector2(),
  vegetation:{anchor:new THREE.Vector3(),records:new Map(),setVehicle(){},setTrees(){},update(){}},
  boundary:()=>({outside:()=>false}),updateDistant(){},release(c){c.group.removeFromParent();},
  prioritizeJourney(tiles,p){return prioritizeGroundedTiles(tiles,p);},
  *buildChunk(x,z){const group=new THREE.Group();group.position.set(x*64,0,z*64);group.userData.trees=[];return {group};},
  update(p,options){updateWorld(this,p,options);}};
 return w;
}
const counts=[];
for(const x of [0,31.99,32,63.99])for(const z of [0,31.99,32,63.99]){
 const p=new THREE.Vector3(x,0,z),w=fixture();
 preloadWorld(w,p,{initialDistance:220});
 assert(isWorldReady(w,p,220),'complete opening coverage including cell edges');
 assert(w.chunks.size<81,'distant corners wait until driving');counts.push(w.chunks.size);
 const initial=new Map(w.chunks);
 assert.equal(w.preloading,false);assert.equal(w.preloadDistance,Infinity);
 for(let n=0;n<100&&w.chunks.size<81;n++)w.update(p);
 assert.equal(w.chunks.size,81,'normal runtime restores full reserve');
 for(const [key,chunk]of initial)assert.equal(w.chunks.get(key),chunk,'opening terrain stays resident');
 assert.equal(w.radius,4);assert.equal(w.retentionRadius,5);
 const all=chunkWindow(p,{radius:6}).wanted;
 for(const t of all){const distance=Math.hypot(Math.max(0,Math.abs(t.x*64-x)-32),Math.max(0,Math.abs(t.z*64-z)-32));if(distance<=220)assert(initial.has(t.key),'no omitted visible tile');}
}
const legacy=fixture();preloadWorld(legacy,new THREE.Vector3());assert.equal(legacy.chunks.size,81,'recovery/full preload unchanged');
const failure=fixture();failure.update=()=>{throw Error('injected build failure');};
assert.throws(()=>preloadWorld(failure,new THREE.Vector3(),{initialDistance:220}),/injected/);
assert.equal(failure.preloading,false);assert.equal(failure.preloadDistance,Infinity);assert.equal(failure.lastCell,'');
assert.throws(()=>preloadWorld(fixture(),new THREE.Vector3(),{initialDistance:0}),/Invalid/);
// Forward preparation stays within the same 81-target / 121-retained caps.
// Check diagonal travel, stopping, a reversal and all four cell corners.
for(const heading of [{x:0,z:-1},{x:1,z:0},{x:.707,z:.707},{x:-.707,z:-.707}]){
 const lead=streamLead(heading);
 for(const x of [-31.99,31.99])for(const z of [-31.99,31.99]){
  const p=new THREE.Vector3(x,0,z),plan=chunkWindow(p,{lead});
  assert.equal(plan.wanted.length,81);
  assert(plan.wanted.every(t=>Math.abs(t.x-plan.cx)<=5&&Math.abs(t.z-plan.cz)<=5));
  for(const t of chunkWindow(p).wanted){
   const d=Math.hypot(Math.max(0,Math.abs(t.x*64-x)-32),Math.max(0,Math.abs(t.z*64-z)-32));
   if(d<=180)assert(plan.wanted.some(v=>v.key===t.key),'retain complete near ground in every direction');
  }
 }
}
assert.deepEqual(streamLead({x:.6,z:.8},{x:0,z:1}),{x:0,z:1},'heading hysteresis prevents churn');
assert.deepEqual(streamLead({x:.6,z:.8},{x:1,z:1}),{x:1,z:1});
const moving=fixture(),p=new THREE.Vector3();preloadWorld(moving,p);
for(let i=0;i<80;i++){p.z-=.25;moving.update(p);assert(moving.chunks.size<=121);}
assert.deepEqual(moving.streamLead,{x:0,z:-1});
assert([...moving.targetKeys].some(key=>key.endsWith(',-5')),'prepare one tile farther ahead before a cell crossing');
for(let i=0;i<80;i++){p.z+=.25;moving.update(p);assert(isWorldReady(moving,p,150,{detail:false}));assert(moving.chunks.size<=121);}
assert.deepEqual(moving.streamLead,{x:0,z:1},'reversing reorients preparation inside the same cell');
console.log(JSON.stringify({passed:true,openingTiles:[Math.min(...counts),Math.max(...counts)],runtimeTiles:81,positions:counts.length}));
