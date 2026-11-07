// Bounded CPU/native-upload diagnostic. The recorded queue is not a GPU timer.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import * as THREE from 'three';
import WebGPUAttributeUtils from '../node_modules/three/src/renderers/webgpu/utils/WebGPUAttributeUtils.js';

function payload(){
 const count=32,position=new Float32Array(count*3),normal=new Int16Array(count*3),snowNormal=new Int8Array(count*3);
 for(let i=0;i<count;i++){
  position.set([i%4,Math.floor(i/4),i%3*.125],i*3);
  normal.set([i%2?16384:-16384,24576,8192],i*3);
  snowNormal.set([i%2?63:-63,100,31],i*3);
 }
 return {position,normal,snowNormal,uv:new Float32Array(count*2),canopy:new Uint8Array(count).fill(127),index:new Uint16Array([0,1,2,0,2,3])};
}
function writer(){
 const data=new WeakMap(),writes=[];
 const backend={getBufferAttribute:a=>a.isInterleavedBufferAttribute?a.data:a,get(a){if(!data.has(a))data.set(a,{});return data.get(a);},
  device:{createBuffer({size}){const bytes=new ArrayBuffer(size);return {bytes,getMappedRange:()=>bytes,unmap(){}};},queue:{writeBuffer(buffer,offset,array,start=0,count=array.length-start){
   const bytes=new Uint8Array(array.buffer,array.byteOffset+start*array.BYTES_PER_ELEMENT,count*array.BYTES_PER_ELEMENT);
   new Uint8Array(buffer.bytes).set(bytes,offset);writes.push(bytes.length);
  }}}};
 return {backend,native:new WebGPUAttributeUtils(backend),writes};
}

export async function benchmarkBotanicalUploads({modulePath=resolve('src/botanical-runtime.js'),pageVertices=80000,iterations=1}={}){
 assert(Number.isInteger(pageVertices)&&pageVertices>=512&&pageVertices<=524288);
 assert(Number.isInteger(iterations)&&iterations>=1&&iterations<=20);
 const {botanicalGeometry}=await import(pathToFileURL(modulePath));
 const source=payload(),canonicalHash=createHash('sha256').update(source.normal).update(source.snowNormal).digest('hex');
 const geometry=botanicalGeometry(source,{alignedNormals:true}),material=new THREE.MeshStandardMaterial(),batch=new THREE.BatchedMesh(8,pageVertices,pageVertices*2,material);
 const id=batch.addGeometry(geometry,256,256);batch.addInstance(id);
 const samples=[];
 try{
  for(const name of ['normal','snowNormal']){
   const attribute=batch.geometry.attributes[name],record=writer();
   // These normalized attributes do not require GPUBufferUsage constants in
   // the native writer, and do not touch the real GPU or a browser.
   record.native.createAttribute(attribute,0);attribute.clearUpdateRanges();
   const gpu=record.backend.get(attribute),originalSubarray=attribute.array.subarray;
   let preparations=0;
   attribute.array.subarray=function(...args){preparations++;return originalSubarray.apply(this,args);};
   const startVertex=16,changedVertices=8;
   attribute.setY(startVertex,.375);attribute.setZ(startVertex+changedVertices-1,-.625);
   attribute.addUpdateRange(startVertex*attribute.itemSize,changedVertices*attribute.itemSize);
   record.native.updateAttribute(attribute);
   // Count one actual preparation pass separately. Timed updates below use
   // native typed-array methods without the instrumentation wrapper.
   delete attribute.array.subarray;record.writes.length=0;
   const begin=performance.now();
   for(let i=0;i<iterations;i++){
    attribute.addUpdateRange(startVertex*attribute.itemSize,changedVertices*attribute.itemSize);attribute.needsUpdate=true;
    record.native.updateAttribute(attribute);
   }
   const elapsedMs=performance.now()-begin;
   const packed=new attribute.array.constructor(gpu.buffer.bytes),gpuStride=4;
   for(let i=0;i<attribute.count;i++)for(let axis=0;axis<3;axis++){
    assert.equal(packed[i*gpuStride+axis],attribute.array[i*attribute.itemSize+axis],`${name} GPU value differs at ${i}/${axis}`);
   }
   for(let i=0;i<attribute.count;i++)assert.equal(packed[i*gpuStride+3],0,'padding stays zero');
   samples.push({name,pageVertices:attribute.count,itemSize:attribute.itemSize,changedVertices,iterations,
    cpuAttributeBytes:attribute.array.byteLength,allocatedGpuBytes:gpu.buffer.bytes.byteLength,writeBytes:record.writes.reduce((n,v)=>n+v,0),
    vertexPreparations:preparations,elapsedMs,gpuSha256:createHash('sha256').update(packed).digest('hex')});
  }
  assert.equal(createHash('sha256').update(source.normal).update(source.snowNormal).digest('hex'),canonicalHash,'worker payload was mutated');
  return {module:modulePath,sourceSha256:createHash('sha256').update(readFileSync(modulePath)).digest('hex'),
   kind:'Actual Three WebGPUAttributeUtils on real BatchedMesh pages, recorded GPU queue; CPU diagnostic, not GPU/FPS evidence',samples};
 }finally{geometry.dispose();batch.dispose();material.dispose();}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const option=name=>process.argv.find(v=>v.startsWith(`--${name}=`))?.slice(name.length+3);
 const report=await benchmarkBotanicalUploads({modulePath:resolve(option('module')||'src/botanical-runtime.js'),pageVertices:Number(option('vertices')||80000),iterations:Number(option('iterations')||1)});
 const output=option('output');if(output){mkdirSync(dirname(output),{recursive:true});writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify(report,null,2));
}
