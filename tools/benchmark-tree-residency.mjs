// Deterministic production-tree admission/recycling workload. Bytes and draw
// parameters are real Three buffers; this is NOT a GPU timer or FPS benchmark.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as THREE from 'three';
import {generateBotanical} from '../src/botanical-geometry.js';
import {variation,TREE_PRESETS} from '../src/botanical-plan.js';

const option=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=').slice(1).join('=');
const modulePath=resolve(option('module')||'src/botanical-runtime.js');
const {BotanicalBatches}=await import(pathToFileURL(modulePath));
const scene=new THREE.Scene(),batches=new BotanicalBatches(scene),materials=new Map();
const prototypes=TREE_PRESETS.map((preset,i)=>generateBotanical(variation(preset,137+i),'both'));
const handles=[],semantic=[],snapshots=[],seen=new Set();let allocationBytes=0,largestAdmissionBytes=0;
const material=(data,lod,part)=>{const key=[lod,part,part==='bark'?data.barkType:data.leafType].join(':');if(!materials.has(key)){const m=new THREE.MeshStandardMaterial();m.name=key;materials.set(key,m);}return materials.get(key);};
const matrix=new THREE.Matrix4(),color=new THREE.Color();
function inspect(label){
 const hash=createHash('sha256');let liveBytes=0,triangles=0;
 for(const r of handles){if(!r)continue;const h=r.handle,m=h.pool.mesh,g=m.geometry,range=m.getGeometryRangeAt(h.geometry);
  hash.update(r.id+':'+m.material.name+':'+m.getVisibleAt(h.instance)+':'+m.castShadow);
  for(const [name,a] of Object.entries(g.attributes)){
   const data=a.array.subarray(range.vertexStart*a.itemSize,(range.vertexStart+range.vertexCount)*a.itemSize);
   hash.update(name);hash.update(data);liveBytes+=data.byteLength;
  }
  const indices=Uint32Array.from(g.index.array.subarray(range.indexStart,range.indexStart+range.indexCount),v=>v-range.vertexStart);
  hash.update(indices);liveBytes+=indices.byteLength;triangles+=indices.length/3;
  m.getMatrixAt(h.instance,matrix);hash.update(new Float32Array(matrix.elements));m.getColorAt(h.instance,color);hash.update(new Float32Array(color.toArray()));
 }
 // WebGPU emits a draw per unique genome range. More smaller storage pages
 // must not increase that rendered work; page/object bookkeeping is separate.
 const camera=new THREE.PerspectiveCamera();camera.position.set(0,80,200);camera.lookAt(0,0,0);camera.updateMatrixWorld();
 let draws=0;for(const {mesh}of batches.pools.values()){mesh._updateDrawParameters(camera,mesh.geometry,mesh.material);draws+=mesh._multiDrawCount;}
 semantic.push({label,hash:hash.digest('hex'),triangles,draws});
 snapshots.push({label,allocatedBytes:batches.bytes,liveBytes,pages:batches.pools.size,draws});
}
function add(i){
 const data=prototypes[i%prototypes.length],lod=i%3===0?'far':'full',g=data[lod];let admitted=0;
 for(const part of ['bark','foliage']){
  const handle=batches.add(g[part],material(g,lod,part),new THREE.Matrix4().makeTranslation((i%13-6)*11,0,(Math.floor(i/13)%7-3)*12),lod==='full',i*.01);
  handles.push({id:i+':'+part,handle});
  if(!seen.has(handle.pool.id)){seen.add(handle.pool.id);for(const a of [handle.pool.mesh.geometry.index,...Object.values(handle.pool.mesh.geometry.attributes)])admitted+=a.array.byteLength;}
 }
 allocationBytes+=admitted;largestAdmissionBytes=Math.max(largestAdmissionBytes,admitted);
}
const oldOptimize=THREE.BatchedMesh.prototype.optimize,oldResize=THREE.BatchedMesh.prototype.setGeometrySize;
THREE.BatchedMesh.prototype.optimize=()=>{throw Error('Live pages must not compact');};
THREE.BatchedMesh.prototype.setGeometrySize=()=>{throw Error('Live pages must not resize');};
try{
 for(let i=0;i<96;i++)add(i);inspect('initial-96');
 for(let trip=0;trip<8;trip++){
  for(let i=trip*24*2;i<(trip+1)*24*2;i++){batches.remove(handles[i].handle);handles[i]=null;}
  for(let i=96+trip*24;i<120+trip*24;i++)add(i);
  inspect('trip-'+trip);
 }
 const compare=option('compare');if(compare)assert.deepEqual(semantic,JSON.parse(readFileSync(compare,'utf8')).semantic,'geometry, transforms, visibility, shadow flags, reveal times and culled draw ranges must match');
 for(const r of handles)if(r)batches.remove(r.handle);assert.equal(batches.bytes,0);assert.equal(scene.children.length,0);
 const report={kind:'Deterministic native EZ Tree page admission/recycling; byte counts and culled draw ranges, not GPU/FPS timing',sourceSha256:createHash('sha256').update(readFileSync(modulePath)).digest('hex'),passed:true,allocationBytes,largestAdmissionBytes,reusedSlots:batches.reusedSlots,snapshots,semantic};
 const output=option('output');if(output){mkdirSync(dirname(resolve(output)),{recursive:true});writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
 console.log(JSON.stringify({...report,semantic:undefined}));
}finally{batches.dispose();for(const m of materials.values())m.dispose();THREE.BatchedMesh.prototype.optimize=oldOptimize;THREE.BatchedMesh.prototype.setGeometrySize=oldResize;}
