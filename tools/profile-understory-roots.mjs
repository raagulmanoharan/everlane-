// Bounded CPU subsystem comparison, not a GPU or whole-game FPS benchmark.
// UNDERSTORY_SOURCE may point to an original module with resolved imports.
import * as THREE from 'three';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const source=process.env.UNDERSTORY_SOURCE||resolve('src/understory-batches.js');
const {createUnderstoryBatches}=await import(pathToFileURL(source));
const scene=new THREE.Scene(),pool=createUnderstoryBatches(scene),geometry=new THREE.BoxGeometry(.3,.8,.3),material=new THREE.MeshStandardMaterial();
const prototype={kind:'grass',variant:0,stages:[true,false].map(high=>({high,parts:[{geometry,material}]}))};
for(let z=-5;z<=5;z++)for(let x=-5;x<=5;x++){
 const group=new THREE.Group(),points=[],matrices=[];scene.add(group);
 for(let i=0;i<128;i++){const p={x:x*64-30+(i%16)*4,z:z*64-30+Math.floor(i/16)*8};points.push(p);matrices.push(new THREE.Matrix4().makeTranslation(p.x,0,p.z));}
 pool.add(group,prototype,points,matrices,{staticTransforms:true});
}
const times=[],eye=new THREE.Vector3(),digest=createHash('sha256'),meshes=scene.children.filter(m=>m.isInstancedMesh);
for(let i=0;i<1200;i++){
 eye.set(Math.sin(i*.1)*70,2,Math.cos(i*.1)*70);const start=performance.now();pool.update(eye);const ms=performance.now()-start;
 if(i>=200)times.push(ms);
 // Hash outside the measured update to check every selected transform/order.
 for(const m of meshes){digest.update(String(m.count));digest.update(Buffer.from(m.instanceMatrix.array.buffer,0,m.count*16*4));}
}
const sorted=[...times].sort((a,b)=>a-b);
console.log(JSON.stringify({kind:'CPU understory only; no GPU/FPS claim',source,workload:{groups:121,rootsPerGroup:128,warmup:200,frames:1000},p50Ms:sorted[500],p95Ms:sorted[950],p99Ms:sorted[990],rawMs:times,selectedMatricesSha256:digest.digest('hex'),state:pool.state}));
pool.dispose();geometry.dispose();material.dispose();
