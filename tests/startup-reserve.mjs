import assert from 'node:assert/strict';
import * as THREE from 'three';
import {chunkWindow} from '../src/streaming.js';
import {preloadWorld,preloadWorldAsync,updateWorld,isWorldReady,prioritizeGroundedTiles} from '../src/world-streaming.js';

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
// Cooperative boot must build exactly the synchronous opening, yielding while
// it is still incomplete. Background reserves also finish behind the curtain.
for(const x of [0,31.99,32,63.99]){
 const p=new THREE.Vector3(x,0,31.99),w=fixture(),reference=fixture(),progress=[];
 let yields=0,background=4;
 w.backdrop={get state(){return{pending:background>0};},update(p,weather,immediate){assert.equal(immediate,false);background=Math.max(0,background-1);}};
 preloadWorld(reference,p,{initialDistance:220});
 await preloadWorldAsync(w,p,{onProgress:q=>progress.push(q),yieldTask:async()=>{yields++;assert(w.preloading&&w.cooperativePreload);}});
 assert.deepEqual([...w.chunks.keys()].sort(),[...reference.chunks.keys()].sort());
 assert(isWorldReady(w,p,220));assert(yields>=w.chunks.size,'each publication yields to the browser');
 assert.equal(background,0);assert.equal(w.cooperativePreload,false);assert.equal(w.preloading,false);assert.equal(w.lastCell,'');
 assert.equal(progress.at(-1).completed,progress.at(-1).total);
 assert(progress.every((q,i)=>!i||q.completed>progress[i-1].completed));
}
const failedAsync=fixture();failedAsync.update=()=>{throw Error('injected async build failure');};
await assert.rejects(preloadWorldAsync(failedAsync,new THREE.Vector3()),/injected/);
assert.equal(failedAsync.preloading,false);assert.equal(failedAsync.cooperativePreload,false);assert.equal(failedAsync.preloadDistance,Infinity);
await assert.rejects(preloadWorldAsync(fixture(),new THREE.Vector3(),{initialDistance:0}),/Invalid/);
console.log(JSON.stringify({passed:true,openingTiles:[Math.min(...counts),Math.max(...counts)],runtimeTiles:81,positions:counts.length}));

// A complete row leaves the window every 64 m. A diagonal crossing replaces
// seventeen tiles. Keep the near window intact even during an abrupt reversal.
{
 const w=fixture(),p=new THREE.Vector3();
 let releases=0,peak=0,total=0;
 const release=w.release;
 w.release=chunk=>{releases++;release(chunk);};
 preloadWorld(w,p);
 for(const [x,z] of [[64,0],[128,64],[64,0],[128,0],[64,0]]){
  p.set(x,0,z);
  const expected=chunkWindow(p).wanted.map(t=>t.key).sort();
  for(let i=0;i<35;i++){
   releases=0;w.update(p);peak=Math.max(peak,releases);total+=releases;
   assert(isWorldReady(w,p,180),'terrain underneath and around the car stays complete');
   assert(w.chunks.size<=121);
   assert.equal(w.chunks.size,w.scene.children.length);
  }
  assert.deepEqual([...w.chunks.keys()].sort(),expected);
 }
 console.log({peakRetiredPerFrame:peak,totalRetired:total});
 assert.equal(total,61);
 assert.equal(peak,1);
}

{
 const {warmDriveReserve}=await import('../src/world-streaming.js');
 const w=fixture(),p=new THREE.Vector3(),eye=new THREE.Vector3(0,2,6);
 preloadWorld(w,p,{initialDistance:220});
 const initial=new Map(w.chunks);
 let ticks=0;
 while(warmDriveReserve(w,p,eye)){assert(++ticks<=81);}
 assert.equal(w.chunks.size,81);
 assert(ticks>=81-initial.size,"at most one publication per tick");
 assert.equal(warmDriveReserve(w,p,eye),false);
 for(const [key,chunk] of initial)assert.equal(w.chunks.get(key),chunk);
 assert(w.vegetation.anchor.equals(eye));
 // An immediate skip takes over the partially built reserve in place.
 const skip=fixture();preloadWorld(skip,p,{initialDistance:220});
 warmDriveReserve(skip,p,eye);
 for(let i=0;i<90;i++)skip.update(new THREE.Vector3(i*.4,0,0));
 assert.equal(skip.chunks.size,81);
 assert(isWorldReady(skip,new THREE.Vector3(36,0,0)));
 console.log({filmWarmupTicks:ticks,remainingTiles:81-w.chunks.size});
}
