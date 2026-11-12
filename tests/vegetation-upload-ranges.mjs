import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import * as THREE from 'three';
import WebGPUAttributeUtils from '../node_modules/three/src/renderers/webgpu/utils/WebGPUAttributeUtils.js';
import Attributes from '../node_modules/three/src/renderers/common/Attributes.js';
import {AttributeType} from '../node_modules/three/src/renderers/common/Constants.js';
import {acquireGrass,recycleGrass} from '../src/world-resources.js';
import {createGroundcoverDetail} from '../src/groundcover-detail.js';
import {configureGrassCover} from '../src/grass-cover.js';
import {createUnderstoryBatches,UNDERSTORY_POOL_CAPACITY} from '../src/understory-batches.js';
import {createForestImpostors,FOREST_LIMITS} from '../src/forest-impostors.js';

// Exercise Three's native attribute writer with a recorded GPU queue. This
// measures deterministic transfer requests/correctness, not GPU time or FPS.
const baseline=process.argv.includes('--baseline');
const record=process.argv.find(v=>v.startsWith('--record='))?.slice(9);
const compare=process.argv.find(v=>v.startsWith('--compare='))?.slice(10);
const semantic=[],samples=[];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function nativeWriter(){
 const records=new WeakMap(),writes=[],allocations=[];
 const backend={getBufferAttribute:a=>a.isInterleavedBufferAttribute?a.data:a,
  get(a){if(!records.has(a))records.set(a,{});return records.get(a);},
  device:{createBuffer(spec){const bytes=new ArrayBuffer(spec.size),buffer={bytes,getMappedRange:()=>bytes,unmap(){},destroy(){}};allocations.push(spec.size);return buffer;},
   queue:{writeBuffer(buffer,offset,data,start=0,count=data.length-start){
    const bytes=new Uint8Array(data.buffer,data.byteOffset+start*data.BYTES_PER_ELEMENT,count*data.BYTES_PER_ELEMENT);
    new Uint8Array(buffer.bytes).set(bytes,offset);writes.push(bytes.length);
   }}}};
 const native=new WebGPUAttributeUtils(backend);
 // Go through Three's real admission/version policy as well as its writer.
 // The previous test-only version check missed DynamicDrawUsage forcing a
 // complete upload on every shadow/mirror/main pass despite unchanged data.
 backend.createAttribute=a=>native.createAttribute(a,0);
 backend.updateAttribute=a=>native.updateAttribute(a);
 backend.destroyAttribute=()=>{};
 const attributeManager=new Attributes(backend,{createAttribute(){},destroyAttribute(){}});
 function consume(attributes,label,counts){
  const unique=[...new Set(attributes.map(a=>backend.getBufferAttribute(a)))],start=writes.length,allocated=allocations.length;
  for(const a of unique)attributeManager.update(a,AttributeType.VERTEX);
  let occupiedBytes=0;
  for(const a of unique){const d=backend.get(a),count=counts.get(a),bytes=count*a.array.BYTES_PER_ELEMENT;occupiedBytes+=bytes;
   assert.deepEqual(new Uint8Array(d.buffer.bytes,0,bytes),new Uint8Array(a.array.buffer,a.array.byteOffset,bytes),label+' GPU prefix differs');}
  const sample={label,writeBytes:writes.slice(start).reduce((n,v)=>n+v,0),allocationBytes:allocations.slice(allocated).reduce((n,v)=>n+v,0),occupiedBytes};samples.push(sample);return sample;
 }
 return {consume,gpu:a=>new Float32Array(backend.get(backend.getBufferAttribute(a)).buffer.bytes)};
}
function understory(){
 const scene=new THREE.Scene(),batches=createUnderstoryBatches(scene),geometry=new THREE.BoxGeometry(.3,.5,.3),material=new THREE.MeshStandardMaterial();
 const prototype={kind:'fixture',variant:0,stages:[true,false].map(high=>({high,parts:[{geometry,material}]}))};
 const writer=nativeWriter(),viewer=new THREE.Vector3(),groups=[];
 function add(points){const group=new THREE.Group(),matrices=points.map((p,i)=>new THREE.Matrix4().makeTranslation(p.x,i*.125,p.z));scene.add(group);groups.push(group);batches.add(group,prototype,points,matrices);return {group,matrices};}
 const meshes=()=>scene.children.filter(m=>m.isInstancedMesh);
 function consume(label){const active=meshes().filter(m=>m.visible),counts=new Map(active.map(m=>[m.instanceMatrix,m.count*16]));
  return writer.consume(active.map(m=>m.instanceMatrix),'understory/'+label,counts);}
 function snapshot(label){semantic.push({label:'understory/'+label,state:batches.state,meshes:meshes().map(m=>({count:m.count,visible:m.visible,castShadow:m.castShadow,hash:hash(new Uint8Array(m.instanceMatrix.array.buffer,0,m.count*64)),bounds:m.boundingSphere?.toArray?.()||m.boundingSphere&&{center:m.boundingSphere.center.toArray(),radius:m.boundingSphere.radius}}))});}
 try{
  const first=add([{x:5,z:0},{x:30,z:0},{x:100,z:0},{x:200,z:0}]);batches.update(viewer);consume('first-allocation');snapshot('initial');
  for(let pass=0;pass<4;pass++){const unchanged=consume('unchanged-view-'+pass);if(!baseline)assert.equal(unchanged.writeBytes,0,'unchanged understory roots must not upload on another render pass');}
  const second=add([{x:6,z:0},{x:31,z:0},{x:99,z:0}]);batches.update(viewer);
  const pendingRanges=meshes().map(m=>structuredClone(m.instanceMatrix.updateRanges));
  batches.update(new THREE.Vector3(2,0,0));batches.update(viewer);
  if(!baseline)for(const [i,m]of meshes().entries())assert(m.instanceMatrix.updateRanges.some(r=>r.start===0&&r.count>=Math.max(...pendingRanges[i].map(r=>r.start+r.count))),'another update preserves the earlier pending prefix');
  const grown=consume('growth');snapshot('growth');
  if(!baseline)assert.equal(grown.writeBytes,grown.occupiedBytes,'upload only populated understory prefixes');
  // Shrink, mutate a matrix, and grow again before a renderer consumes writes.
  batches.release(second.group);second.group.removeFromParent();batches.update(viewer);
  first.matrices[1].elements[13]=2.125;batches.update(new THREE.Vector3(2,0,0));
  first.matrices[0].elements[12]=-0;batches.update(viewer);consume('negative-zero');
  assert(Object.is(writer.gpu(meshes()[0].instanceMatrix)[12],-0),'signed zero matrix mutation survives');
  first.matrices[0].elements[12]=0;batches.update(new THREE.Vector3(2,0,0));consume('positive-zero');
  assert(Object.is(writer.gpu(meshes()[0].instanceMatrix)[12],0),'positive zero replaces negative zero');
  first.matrices[0].elements[12]=5;batches.update(viewer);
  add([{x:7,z:0}]);batches.update(viewer);consume('unconsumed-shrink-mutation-growth');snapshot('pending');
  batches.update(new THREE.Vector3(1000,0,0));assert.equal(batches.state.activeInstances,0);snapshot('empty');
  batches.update(viewer);consume('return-after-zero');snapshot('return');
  const over=add(Array.from({length:UNDERSTORY_POOL_CAPACITY+1},()=>({x:30,z:0})));batches.update(viewer);consume('capacity');snapshot('capacity');
  assert.equal(batches.state.activeInstances,UNDERSTORY_POOL_CAPACITY*2);assert(batches.state.dropped>0);
  batches.release(over.group);over.group.removeFromParent();batches.update(viewer);consume('capacity-shrink');snapshot('capacity-shrink');
  const before=meshes().map(m=>m.instanceMatrix.version);batches.update(viewer);assert.deepEqual(meshes().map(m=>m.instanceMatrix.version),before,'stationary unchanged selection stays idle');
  first.matrices[0].elements[0]=1+1e-9;batches.update(new THREE.Vector3(2,0,0));
  consume('float32-rounding');assert.equal(writer.gpu(meshes()[0].instanceMatrix)[0],1,'mutable double rounds to the same GPU Float32 value');
  first.matrices[0].elements[0]=1;batches.update(viewer);
  const radius=meshes()[0].boundingSphere.radius;geometry.scale(2,2,2);geometry.computeBoundingSphere();batches.update(new THREE.Vector3(2,0,0));
  assert(meshes()[0].boundingSphere.radius>radius,'geometry bound changes still refresh instance bounds');
 }finally{batches.dispose();assert.equal(meshes().length,0);geometry.dispose();material.dispose();}
}
async function forest(){
 const originalLoad=THREE.TextureLoader.prototype.loadAsync,originalNow=performance.now;
 THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture();let now=0;performance.now=()=>now;
 const uniforms=Object.fromEntries(['vegTime','vegRevealTime','vegWind','vegRetention','vegWetness','vegSnow','vegAutumn','vegDaylight'].map(k=>[k,{value:0}]));
 Object.assign(uniforms,{vegAnchor:{value:new THREE.Vector3()},vegLodRange:{value:new THREE.Vector2(90,130)},vegFadeRange:{value:new THREE.Vector2(150,210)}});
 const scene=new THREE.Scene(),world={scene,seed:42,vegetation:{uniforms},trees:[],farGroveCache:new Map()};
 // Empty far groves isolate reserve uploads from terrain/ecology generation.
 for(let x=-64;x<=64;x++)for(let z=-64;z<=64;z++)world.farGroveCache.set(x+','+z,[]);
 world.buildTreePlacements=function*(x,z){return x===0&&z===0?world.trees:[];};
 const make=(count,offset=0)=>Array.from({length:count},(_,i)=>({id:'tree:'+(i+offset),wx:(i+offset)%20,y:4,wz:Math.floor((i+offset)/20),scale:1,rotation:(i%17)*.1,forest:.7,conifers:.3}));
 const forest=createForestImpostors(world),writer=nativeWriter();await forest.ready;
 const meshes=()=>scene.children.filter(m=>m.name==='Instanced four-view forest');
 let station=0;
 function update(trees,{immediate=true}={}){world.trees=trees;station=(station+128)%512;forest.update(new THREE.Vector3(station,0,0),immediate);}
 function consume(label){const active=meshes().filter(m=>m.visible&&m.geometry.instanceCount),attributes=[],counts=new Map();
  for(const mesh of active){const g=mesh.geometry;for(const a of Object.values(g.attributes)){if(a.isInterleavedBufferAttribute){attributes.push(a);counts.set(a.data,g.instanceCount*a.data.stride);}else if(a.isInstancedBufferAttribute){attributes.push(a);counts.set(a,g.instanceCount*a.itemSize);}}}
  return writer.consume(attributes,'forest/'+label,counts);}
 function snapshot(label){semantic.push({label:'forest/'+label,state:{instances:forest.state.instances,handoff:forest.state.handoff,pending:forest.state.pending},meshes:meshes().map(m=>{
   const g=m.geometry,attributes={};for(const [name,a]of Object.entries(g.attributes))if(a.isInstancedBufferAttribute||a.isInterleavedBufferAttribute){const values=new Float32Array(g.instanceCount*a.itemSize);for(let i=0;i<g.instanceCount;i++)for(let j=0;j<a.itemSize;j++)values[i*a.itemSize+j]=a.isInterleavedBufferAttribute?a.data.array[i*a.data.stride+a.offset+j]:a.array[i*a.itemSize+j];attributes[name]=hash(values);}
   return {count:g.instanceCount,visible:m.visible,attributes};})});}
 try{
  update(make(32));consume('first-allocation');snapshot('initial');
  for(let pass=0;pass<4;pass++){const unchanged=consume('unchanged-view-'+pass);if(!baseline)assert.equal(unchanged.writeBytes,0,'unchanged far-forest traits and readiness must not re-upload per view');}
  update(make(32));consume('second-allocation');
  update(make(256));const grown=consume('growth');snapshot('growth');
  if(!baseline)assert.equal(grown.writeBytes,grown.occupiedBytes,'upload only populated forest prefixes');
  update(make(8));consume('shrink');snapshot('shrink');
  // The inactive buffer still contains tree255. Readiness changes queued there
  // must survive publishing a smaller prefix before the renderer sees it.
  const inactive=meshes().find(m=>!m.visible),ready=inactive.geometry.attributes.treeReady,born=inactive.geometry.attributes.treeBorn;
  forest.setReady('tree:255',3,12.5,17.25);update(make(4));consume('pending-inactive-readiness');
  assert.equal(writer.gpu(ready)[255],3,'unconsumed readiness outside new prefix survives');
  assert.equal(writer.gpu(born)[510],12.5,'unconsumed birth time outside new prefix survives');snapshot('pending-ready');
  // Reuse a buffer twice without consuming its earlier larger prefix.
  update(make(12));update(make(64));update(make(3));update(make(8));consume('unconsumed-growth-shrink');snapshot('pending-growth');
  update(make(16,4),{immediate:false});assert(forest.state.handoff);consume('handoff-start');snapshot('handoff-start');
  now+=FOREST_LIMITS.handoffSeconds*500;forest.update(new THREE.Vector3(station+128,0,0));assert(forest.state.handoff);const middle=consume('handoff-mid');if(!baseline)assert.equal(middle.writeBytes,0,'handoff animation changes uniforms, not forest roots');snapshot('handoff-mid');
  now+=FOREST_LIMITS.handoffSeconds*500+1;forest.update(new THREE.Vector3(station,0,0));assert(!forest.state.handoff);consume('handoff-end');snapshot('handoff-end');
  update([]);consume('empty');snapshot('empty');
  // Keep fixture cell0 within the reserve while cycling the same buffers.
  station=-128;update(make(FOREST_LIMITS.capacity));consume('capacity');snapshot('capacity');
  update(make(4));consume('capacity-shrink');snapshot('capacity-shrink');
  assert.throws(()=>update(make(FOREST_LIMITS.capacity+1)),/capacity exceeded/);
 }finally{forest.dispose();assert.equal(meshes().length,0);performance.now=originalNow;THREE.TextureLoader.prototype.loadAsync=originalLoad;}
}
function grass(){
 const geometry=new THREE.PlaneGeometry(),material=new THREE.MeshStandardMaterial({vertexColors:true});
 material.userData.grassUniforms={time:{value:0},windDirection:{value:new THREE.Vector2(.92,.39)},windStrength:{value:.4}};
 const world={preloading:true,grass:{geometry,material},surfaceUniforms:{surfaceSnow:{value:0},surfaceWetness:{value:.86},surfaceAutumn:{value:0},surfaceSummer:{value:0}}};
 configureGrassCover(world);
 const mesh=acquireGrass(world,128),group=new THREE.Group(),scene=new THREE.Scene(),detail=createGroundcoverDetail(scene),writer=nativeWriter();
 for(let i=0;i<128;i++){mesh.setMatrixAt(i,new THREE.Matrix4().makeTranslation(i%16,0,Math.floor(i/16)));mesh.setColorAt(i,new THREE.Color(.2,.3,.1));}
 mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
 group.userData.grass=mesh;group.add(mesh);scene.add(group);detail.add(world,group);detail.update(new THREE.Vector3());
 const roots=[mesh,...scene.children.filter(m=>m.isInstancedMesh)];
 function consume(label){const attrs=roots.flatMap(m=>[m.instanceMatrix,m.instanceColor]),counts=new Map(roots.flatMap(m=>[[m.instanceMatrix,m.count*16],[m.instanceColor,m.count*3]]));return writer.consume(attrs,'grass/'+label,counts);}
 try{
  consume('first-allocation');
  for(let pass=0;pass<4;pass++){const unchanged=consume('unchanged-view-'+pass);if(!baseline)assert.equal(unchanged.writeBytes,0,'unchanged stand-ins, blades and colours must not upload on another render pass');}
  // A new selected near field swaps real staging arrays, then its version and
  // ranges must publish exactly once. Native writer validates every live byte.
  detail.update(new THREE.Vector3(8,0,0));consume('detail-buffer-swap');
  const settled=consume('detail-buffer-swap-next-pass');if(!baseline)assert.equal(settled.writeBytes,0);
  recycleGrass(world,mesh);const reused=acquireGrass(world,128);assert.equal(reused,mesh);
  reused.setMatrixAt(0,new THREE.Matrix4().makeTranslation(30,2,18));reused.instanceMatrix.needsUpdate=true;
  consume('recycled-new-roots');const again=consume('recycled-next-pass');if(!baseline)assert.equal(again.writeBytes,0);
 }finally{detail.dispose();mesh.dispose();geometry.dispose();material.dispose();}
}
understory();await forest();grass();
if(compare){const previous=JSON.parse(readFileSync(compare,'utf8'));assert.deepEqual(semantic,previous.semantic,'placements, LOD, reveal state, bounds and instance bytes match baseline');}
const report={kind:'Real production reserve/batching modules and native Three WebGPU attribute writer with a recorded GPU queue; not hardware timing or FPS',hardwareTiming:false,baseline,semantic,samples,passed:true};
if(record){const path=resolve(record);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify({passed:true,baseline,semanticSnapshots:semantic.length,samples}));
