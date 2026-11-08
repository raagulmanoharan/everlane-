import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import WebGPUAttributeUtils from '../node_modules/three/src/renderers/webgpu/utils/WebGPUAttributeUtils.js';
import {botanicalGeometry,BotanicalBatches} from '../src/botanical-runtime.js';
import {benchmarkBotanicalUploads} from '../tools/benchmark-botanical-uploads.mjs';

const position=new Float32Array([0,0,0,1,0,0,0,1,0]);
const normal=new Int16Array([-32768,32767,0,16384,-16384,8192,32767,0,-32768]);
const snowNormal=new Int8Array([-128,127,0,64,-64,32,127,0,-128]);
const data={position,normal,snowNormal,uv:new Float32Array(6),canopy:new Uint8Array([0,127,255]),index:new Uint16Array([0,1,2])};
const hash=()=>createHash('sha256').update(normal).update(snowNormal).digest('hex'),before=hash();
const geometry=botanicalGeometry(data,{alignedNormals:true});
const allCanopy=new Uint8Array(Array.from({length:256},(_,i)=>i));
const canopyGeometry=botanicalGeometry({...data,canopy:allCanopy});
assert.deepEqual(canopyGeometry.attributes.canopy.array,Float32Array.from(allCanopy,value=>value/255),'every canopy scalar retains its exact Float32 encoding');
assert.deepEqual(allCanopy,new Uint8Array(Array.from({length:256},(_,i)=>i)),'decoding must not mutate worker-owned packed values');
canopyGeometry.dispose();
for(const [name,canonical,max]of [['normal',normal,32767],['snowNormal',snowNormal,127]]){
 const a=geometry.attributes[name];assert.equal(a.itemSize,4);assert(a.normalized);assert.equal(a.count,position.length/3);
 for(let i=0;i<a.count;i++){
  for(let axis=0;axis<3;axis++)assert.equal(a.getComponent(i,axis),Math.max(-1,canonical[i*3+axis]/max));
  assert.equal(a.array[i*4+3],0);
 }
}
assert.equal(geometry.attributes.position.array,position,'positions are shared unchanged');
assert.equal(geometry.index.array,data.index,'indices are shared unchanged');
assert.equal(hash(),before,'worker packed normal payloads stay immutable');
const compact=botanicalGeometry(data);assert.equal(compact.attributes.normal.itemSize,3,'static and experimental consumers keep their canonical compact layout');assert.equal(compact.attributes.snowNormal.itemSize,3);
function nativeCopy(attribute){
 const records=new WeakMap(),backend={getBufferAttribute:a=>a,get(a){if(!records.has(a))records.set(a,{});return records.get(a);},device:{createBuffer({size}){const bytes=new ArrayBuffer(size);return {bytes,getMappedRange:()=>bytes,unmap(){}};}}};
 const native=new WebGPUAttributeUtils(backend);native.createAttribute(attribute,0);
 return {layout:native.getVertexBufferLayout({getAttributes:()=>[attribute]}),bytes:new Uint8Array(backend.get(attribute).buffer.bytes)};
}
for(const name of ['normal','snowNormal']){
 const before=nativeCopy(compact.attributes[name]),after=nativeCopy(geometry.attributes[name]);
 assert.deepEqual(after.layout,before.layout,'native vertex layout is unchanged');
 assert.deepEqual(after.bytes,before.bytes,'native GPU capacity and every stored bit match legacy packed3 input');
}
compact.dispose();geometry.dispose();

const floats={...data,normal:new Float32Array([0,1,0,1,0,0,0,0,1]),snowNormal:new Float32Array([0,1,0,1,0,0,0,0,1])};
const floatGeometry=botanicalGeometry(floats,{alignedNormals:true});
assert.equal(floatGeometry.attributes.normal.itemSize,3,'already native float3 stays compact');
assert.equal(floatGeometry.attributes.normal.array,floats.normal);floatGeometry.dispose();

const scene=new THREE.Scene(),material=new THREE.MeshStandardMaterial(),batches=new BotanicalBatches(scene);
const first=batches.add(data,material,new THREE.Matrix4().makeTranslation(2,0,0),true),second=batches.add(data,material,new THREE.Matrix4(),true);
const page=first.pool.mesh;
batches.remove(first);const replacement=batches.add(data,material,new THREE.Matrix4().makeTranslation(3,0,0),true);
assert.equal(replacement.pool.mesh,page);assert.equal(batches.reusedSlots,1);
assert.equal(page.geometry.attributes.normal.itemSize,4);
const matrix=new THREE.Matrix4();page.getMatrixAt(replacement.instance,matrix);assert.equal(matrix.elements[12],3);
batches.remove(second);batches.remove(replacement);assert.equal(scene.children.length,0);assert.equal(batches.bytes,0);
batches.dispose();material.dispose();

const report=await benchmarkBotanicalUploads({pageVertices:1024});
for(const sample of report.samples){
 assert.equal(sample.vertexPreparations,0,'small dirty updates must not repack the page');
 assert.equal(sample.allocatedGpuBytes,sample.pageVertices*4*(sample.name==='normal'?2:1),'GPU allocation preserves the existing native aligned layout');
 assert.equal(sample.writeBytes,sample.changedVertices*4*(sample.name==='normal'?2:1),'only the changed aligned vertex range reaches the queue');
}
console.log(JSON.stringify({passed:true,checks:['exact normalized XYZ and padding','immutable canonical worker data','unchanged positions/indices','float3 compatibility','BatchedMesh slot reuse and disposal','native GPU allocation and dirty writes','zero page-wide repacking'],samples:report.samples}));
