import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BotanicalBatches,BOTANICAL_PAGE_BUDGET} from '../src/botanical-runtime.js';
import {generateBotanical} from '../src/botanical-geometry.js';
import {variation} from '../src/botanical-plan.js';
const scene=new THREE.Scene(),batches=new BotanicalBatches(scene),material=new THREE.MeshStandardMaterial(),data=generateBotanical(variation('Oak Medium',7)).foliage,handles=[];
const originalCompact=THREE.BatchedMesh.prototype.optimize,originalResize=THREE.BatchedMesh.prototype.setGeometrySize;
THREE.BatchedMesh.prototype.optimize=()=>{throw new Error('Streaming must never compact live geometry');};
THREE.BatchedMesh.prototype.setGeometrySize=()=>{throw new Error('Streaming must never resize live buffers');};
for(let i=0;i<12;i++)handles.push(batches.add(data,material,new THREE.Matrix4().makeTranslation(i*20,0,0),true));
assert.equal(scene.children.length,3);assert.equal(batches.pools.size,3);
assert.equal([...batches.pools.values()].reduce((n,p)=>n+p.mesh.instanceCount,0),12);
const m=new THREE.Matrix4();handles[7].pool.mesh.getMatrixAt(handles[7].instance,m);assert.equal(m.elements[12],140);
// Keep every page live so we exercise slot reuse instead of page disposal.
for(let i=0;i<12;i+=2)batches.remove(handles[i]);
for(let i=0;i<12;i+=2)handles[i]=batches.add(data,material,new THREE.Matrix4().makeTranslation(0,0,i*20),true);
assert.equal(batches.reusedSlots,6,'Retired slots must be overwritten, not appended');
assert.equal(scene.children.length,3);assert.equal([...batches.pools.values()].reduce((n,p)=>n+p.mesh.instanceCount,0),12);
// Budget the existing native representation: WebGPU already pads packed
// normals/snow normals to vec4, decodes canopy to float, and uses uint32 page
// indices. Retaining that layout replaces repeated temporary page copies.
// Smaller byte-bounded pages can increase page count, but never tree geometry
// or per-genome draws. No page-wide resize/compaction is allowed while driving.
const vertices=data.position.length/3,aligned=bytes=>Math.ceil(bytes/4)*4;
const nativeVertexBytes=12+aligned(data.normal.BYTES_PER_ELEMENT*3)+8+(data.canopy?4:0)+(data.snowNormal?aligned(data.snowNormal.BYTES_PER_ELEMENT*3):0);
const nativePayloadBytes=vertices*nativeVertexBytes+data.index.length*4;
assert(batches.bytes<12*nativePayloadBytes*3,'retained aligned buffers stay inside the native payload reserve');
let nativePageBytes=0;for(const page of batches.pools.values()){
 assert(page.vertices<=524288&&page.indices<=1048576);assert.equal(page.mesh.maxInstanceCount,128);
 const bytes=page.vertices*nativeVertexBytes+page.indices*page.mesh.geometry.index.array.BYTES_PER_ELEMENT;
 assert(bytes<=BOTANICAL_PAGE_BUDGET.bytes,'ordinary page first-use upload fits its byte budget');
 nativePageBytes+=bytes;
}
assert.equal(batches.bytes,nativePageBytes,'persistent CPU page layout equals existing native GPU capacity');
batches.visible(handles[0],false);assert.equal(handles[0].pool.mesh.getVisibleAt(handles[0].instance),false);
for(const h of handles)batches.remove(h);assert.equal(scene.children.length,0);assert.equal(batches.bytes,0);batches.dispose();material.dispose();console.log('unique-geometry multi-draw: transforms, growth, recycling, visibility and disposal passed');
THREE.BatchedMesh.prototype.optimize=originalCompact;THREE.BatchedMesh.prototype.setGeometrySize=originalResize;
