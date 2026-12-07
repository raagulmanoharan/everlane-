import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
const context=new Proxy({}, {get:(o,k)=>k in o?o[k]:(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context,width:0,height:0})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const results=[];
for(const id of ['keeper_pier','hollow_grove','sad_hill']){
 const world=Object.assign(Object.create(World.prototype),{seed:42,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
 const renderer=createAuthoredDiscoveryRenderer(world),plan=world.authored().plan(id);
 assert.equal(renderer.state.builds,0);assert.equal(renderer.state.cachedTemplates,0);
 const colliders=renderer.collidersFor(plan);
 assert(Array.isArray(colliders));
 if(id==='keeper_pier')assert(colliders.length>0,'pier solids remain available before visual batching');
 // Grove trunks belong to vegetation collision, not this decorative template;
 // an empty authored collider list there is valid and must also be cacheable.
 assert.equal(renderer.state.builds,0,'cold collision metadata does not finish visual batches');
 assert.equal(renderer.state.pendingTemplates,1);
 const task=renderer.buildSteps(plan);let steps=0,result;
 do{result=task.next();assert(++steps<100000,'staged template must terminate');}while(!result.done);
 assert(steps>1);assert.equal(renderer.state.pendingTemplates,0);assert.equal(renderer.state.builds,1);
 assert.deepEqual(result.value.userData.authoredColliders,colliders);
 const again=renderer.build(plan);
 const meshes=[];result.value.traverse(o=>{if(o.isMesh)meshes.push(o);});
 const repeated=[];again.traverse(o=>{if(o.isMesh)repeated.push(o);});
 assert.equal(meshes.length,repeated.length);assert(meshes.length>0);
 meshes.forEach((mesh,i)=>{assert.equal(mesh.geometry,repeated[i].geometry);assert.equal(mesh.material,repeated[i].material);});
 assert.equal(renderer.state.builds,1,'revisits share the prepared template');
 results.push({id,steps,colliders:colliders.length,meshes:meshes.length});renderer.dispose();
}
console.log(JSON.stringify({passed:true,results}));
