import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {finishBuild} from '../src/cooperative.js';
import {COUNTY} from '../src/county-config.js';
import {indexRoadNetwork} from '../src/destination-road-network.js';

const context=new Proxy({}, {get:(o,k)=>k in o?o[k]:(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context,width:0,height:0})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const plans=AUTHORED_DISCOVERIES.map((p,i)=>({...p,x:100,y:20,z:-1000-i*2000,routeZ:-1000-i*2000,c:1,s:0,angle:0}));
const plan=plans.find(p=>p.id==='north_observatory');
const world={stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,
 authored:()=>({all:()=>plans,plan:id=>plans.find(p=>p.id===id)}),surfaceUniforms:{surfaceSnow:{value:0}}};
const renderer=createAuthoredDiscoveryRenderer(world),initialMaterials=renderer.state.sharedMaterials;
let sharedDisposed=0;renderer.mapMaterial.addEventListener('dispose',()=>sharedDisposed++);
const disposed=new Set(),originalDispose=THREE.BufferGeometry.prototype.dispose;
THREE.BufferGeometry.prototype.dispose=function(){disposed.add(this);originalDispose.call(this);};
try{
 const colliders=renderer.collidersFor(plan);
 assert(colliders.length>0);assert.equal(renderer.state.builds,0,'physics metadata does not construct visual batches');
 assert.equal(renderer.state.pendingTemplates,1);
 const task=renderer.buildSteps(plan);assert.equal(task.next().done,false);
 const beforeQuery=renderer.state;
 assert.equal(renderer.collidersFor(plan),colliders);
 assert.deepEqual(renderer.state,beforeQuery,'a repeated collision query does not drain the staged template');
 task.return();renderer.cancelBuild(plan);
 assert(disposed.size>0,'cancellation releases queued source and resumed primitive geometry');
 assert.equal(renderer.state.cachedTemplates,0);assert.equal(renderer.state.pendingTemplates,0);
 assert.equal(renderer.state.geometryBytes,0);assert.equal(renderer.state.sharedMaterials,initialMaterials);
 assert.equal(sharedDisposed,0,'cancellation keeps shared materials alive');
 assert.equal(renderer.collidersFor(plan),colliders,'immutable collider descriptors survive visual cancellation');
 assert.equal(renderer.state.cachedTemplates,0,'collision-only revisits do not recreate visual work');

 // Cancel after at least one complete merged batch, not only while recording.
 const later=renderer.buildSteps(plan);
 let steps=0,result;
 do{result=later.next();steps++;assert(steps<5000);}while(!result.done&&renderer.state.geometryBytes===0);
 assert(!result.done);const disposedBefore=disposed.size;
 later.return();renderer.cancelBuild(plan);
 assert(disposed.size>disposedBefore,'partially merged output is also released');
 assert.equal(renderer.state.geometryBytes,0);

 // A synchronous existing caller can finish the same template safely while a
 // streaming consumer is suspended. Both final instances still share buffers.
 const staged=renderer.buildSteps(plan);staged.next();
 const sync=renderer.build(plan),incremental=finishBuild(staged);
 assert.equal(renderer.state.builds,1);assert.equal(renderer.state.pendingTemplates,0);
 assert.deepEqual(sync.userData.authoredColliders,colliders);
 assert.deepEqual(incremental.userData.authoredColliders,colliders);
 assert.equal(sync.children.find(o=>o.isMesh).geometry,incremental.children.find(o=>o.isMesh).geometry);
 assert.deepEqual(incremental.userData.ownedGeometries,[]);
 assert.equal(sharedDisposed,0);

 // The initial private-root yield is not a metadata-ready signal. A physics
 // fallback must finish the rest of the planning phase before returning solids.
 const other=plans.find(p=>p.id==='last_mile_overlook'),beforeMetadata=renderer.state.cachedColliderPlans;
 const planning=renderer.buildSteps(other);assert.equal(planning.next().done,false);
 assert.equal(renderer.state.cachedColliderPlans,beforeMetadata);
 const otherColliders=renderer.collidersFor(other);
 assert(otherColliders.length>0);assert.equal(renderer.state.cachedColliderPlans,beforeMetadata+1);
 assert.equal(renderer.state.builds,1,'metadata fallback does not drain visual commands');
 planning.return();renderer.cancelBuild(other);
 assert.equal(renderer.state.cachedTemplates,1,'cancelled initial planning leaves only the ready shared template');
}finally{THREE.BufferGeometry.prototype.dispose=originalDispose;renderer.dispose();texture.dispose();}
assert.equal(sharedDisposed,1);

// Real stored access metadata asks terrain for the checkpoint/fence supports.
// A one-time failure here used to leave a closed generator cached forever:
// metadata retries spun, while build retries could publish its disposed root.
const stored=JSON.parse(fs.readFileSync(new URL(`../public${COUNTY.assetRoot}/sites.json`,import.meta.url))).find(p=>p.id==='north_observatory');
indexRoadNetwork(stored.journey);
for(const path of ['metadata','build']){
 const retryTexture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
 const failure=new Error('one-time access terrain failure');let shouldThrow=true,groundCalls=0;
 const retryWorld={...world,stoneTexture:retryTexture,asphaltTexture:retryTexture,gravelTexture:retryTexture,
  groundHeightAt(){groundCalls++;if(shouldThrow){shouldThrow=false;throw failure;}return stored.y;}};
 const retryRenderer=createAuthoredDiscoveryRenderer(retryWorld);
 try{
  if(path==='metadata'){
   const waiting=retryRenderer.buildSteps(stored);waiting.next();
   assert.throws(()=>retryRenderer.collidersFor(stored),error=>error===failure);
   assert.throws(()=>waiting.next(),error=>error===failure,'a suspended consumer cannot revive a failed record');
  }else assert.throws(()=>retryRenderer.build(stored),error=>error===failure);
  assert(groundCalls>0);assert.equal(retryRenderer.state.cachedTemplates,0);
  assert.equal(retryRenderer.state.pendingTemplates,0);assert.equal(retryRenderer.state.builds,0);
  const solids=retryRenderer.collidersFor(stored);assert(solids.length>0);
  const restored=retryRenderer.build(stored);
  assert.equal(restored.userData.authoredDiscovery.id,stored.id);
  assert.deepEqual(restored.userData.authoredColliders,solids);
  assert.equal(retryRenderer.state.builds,1);assert.equal(retryRenderer.state.pendingTemplates,0);
 }finally{retryRenderer.dispose();retryTexture.dispose();}
}
console.log('Authored template staging: metadata readiness, cancellation, shared ownership, synchronous handoff and failed-build retries passed.');
