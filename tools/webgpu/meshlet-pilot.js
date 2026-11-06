// Bounded, QA-only integrated renderer experiment. Production keeps its tree
// batches. Do not enable this for an unbounded streaming route: r187 preparation
// still clusterizes each whole geometry on the main thread.
import * as THREE from 'three/webgpu';
import {MeshletDrawingPipeline} from 'three/addons/pipelines/MeshletDrawingPipeline.js';
import {meshletFoliageGeometry,meshletFoliageMaterial} from '../../src/render/meshlet-foliage.js';

export function meshletDiagnostics(pipeline){
 const records=[...pipeline._records].map(ref=>ref.deref()).filter(Boolean),entries=records.flatMap(r=>r.entries);
 return {revision:'187',records:records.length,entries:entries.length,clusters:pipeline.info.clusters,triangles:pipeline.info.triangles,
  deformed:entries.filter(e=>e.batch?.unbounded).length,unbounded:entries.filter(e=>e.batch?.unbounded?.value>0).length,
  geometryPoolBytes:pipeline._geometryPool?.bytes??null};
}
function extract(handle){
 const page=handle.pool.mesh,source=page.geometry,range=page.getGeometryRangeAt(handle.geometry),geometry=new THREE.BufferGeometry();
 for(const [name,a]of Object.entries(source.attributes)){
  if(name==='batchId')continue;
  geometry.setAttribute(name,new THREE.BufferAttribute(a.array.slice(range.vertexStart*a.itemSize,(range.vertexStart+range.vertexCount)*a.itemSize),a.itemSize,a.normalized));
 }
 geometry.setIndex(new THREE.BufferAttribute(Uint32Array.from(source.index.array.subarray(range.indexStart,range.indexStart+range.indexCount),v=>v-range.vertexStart),1));
 geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}

export async function admitMeshletPilot({world,renderer,scene,camera,maxTrees=12}){
 if(!Number.isInteger(maxTrees)||maxTrees<1||maxTrees>24)throw Error('Foliage pilot admits 1–24 resident trees');
 const admissions={main:0,shadow:0},previousPipeline=renderer.drawingPipeline,selected=new WeakSet(),group=new THREE.Group();group.name='Bounded meshlet foliage review';scene.add(group);
 // Small revision-pinned selector: other game surfaces keep normal WebGPU draws.
 class FoliagePipeline extends MeshletDrawingPipeline{
  _isMeshlet(object,...args){const accepted=selected.has(object)&&super._isMeshlet(object,...args);if(accepted)admissions[this._shadowPass?'shadow':'main']++;return accepted;}
 }
 const pipeline=new FoliagePipeline({lodThreshold:.001,shadowLodThreshold:.001,occlusionCulling:false});
 const vegetation=world.vegetation,entries=[],materials=new Map(),records=[...vegetation.records.values()].filter(r=>r.full&&r.fullBark&&r.full.visible).sort((a,b)=>Math.hypot(a.t.wx-camera.position.x,a.t.wz-camera.position.z)-Math.hypot(b.t.wx-camera.position.x,b.t.wz-camera.position.z)).slice(0,maxTrees);
 let bytes=0;
 for(const record of records)for(const leaves of [false,true]){
  const handle=record[leaves?'full':'fullBark'],source=handle.pool.mesh.material,matrix=new THREE.Matrix4();handle.pool.mesh.getMatrixAt(handle.instance,matrix);
  const scale=new THREE.Vector3().setFromMatrixScale(matrix);if(Math.min(scale.x,scale.y,scale.z)<.4)continue;
  const original=extract(handle),geometry=meshletFoliageGeometry(original,{leaves,born:record.fullBorn});original.dispose();geometry.boundingSphere.radius+=2.6;
  let material=materials.get(source);
  if(!material){material=meshletFoliageMaterial(source,vegetation.uniforms,{leaves,high:true,evergreen:record.plan.evergreen,species:record.plan.species.toLowerCase()});materials.set(source,material);}
  const mesh=new THREE.Mesh(geometry,material);mesh.matrixAutoUpdate=false;mesh.matrix.copy(matrix);mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=record.plan.id+':meshlet-'+(leaves?'leaves':'bark');group.add(mesh);selected.add(mesh);
  bytes+=geometry.index.array.byteLength+Object.values(geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0);entries.push({mesh,handle,id:record.plan.id});
 }
 const cleanup=()=>{for(const {mesh}of entries)mesh.geometry.dispose();for(const m of materials.values())m.dispose();scene.remove(group);};
 if(!entries.length){cleanup();throw Error('No resident full-detail trees to admit');}
 if(bytes>64*1024*1024){cleanup();throw Error('Bounded foliage review exceeded its 64 MiB source-geometry cap');}
 renderer.drawingPipeline=pipeline;
 const start=performance.now();try{await pipeline.prepareAsync(group,camera);}catch(error){renderer.drawingPipeline=previousPipeline;pipeline.dispose();cleanup();throw error;}const preparationMs=performance.now()-start;
 for(const {handle}of entries)handle.pool.mesh.setVisibleAt(handle.instance,false);
 const visible=vegetation.batches.visible.bind(vegetation.batches),remove=vegetation.batches.remove.bind(vegetation.batches),lookup=new Map(entries.map(e=>[e.handle,e]));
 vegetation.batches.visible=(handle,value)=>{const e=lookup.get(handle);if(e){e.mesh.visible=value;handle.visible=value;handle.pool.mesh.setVisibleAt(handle.instance,false);}else visible(handle,value);};
 vegetation.batches.remove=handle=>{const e=lookup.get(handle);if(e){group.remove(e.mesh);e.mesh.geometry.dispose();lookup.delete(handle);}remove(handle);};
 let disposed=false,cullingReadback=[];
 // Explicit review-only readback. The addon's public counters are asynchronous
 // and can still be zero after a small number of frames. Admissions alone do
 // not prove that the selected trees were inside the view and actually drawn.
 async function measure(){
  await renderer.backend.device.queue.onSubmittedWorkDone();
  cullingReadback=[];
  for(const ref of pipeline._records){
   const record=ref.deref(),culling=record?.culling;if(!culling)continue;
   const counters=new Uint32Array(await renderer.getArrayBufferAsync(culling.countersAttribute));
   let submitted=0;const batches=[];
   for(const entry of record.entries){
    const batch=entry.batch;if(!batch)continue;
    const near=counters[1+batch.index*2],far=batch.farMaterial?counters[2+batch.index*2]:0;
    submitted+=Math.min(near,batch.queueCapacity)+Math.min(far,batch.queueCapacity);
    batches.push({near,far,capacity:batch.queueCapacity,unbounded:batch.unbounded?.value??null});
   }
   cullingReadback.push({shadow:culling.shadow,requestedClusters:counters[0],clusterCapacity:culling.capacity.clusters,submittedClusters:submitted,paddedTriangles:submitted*64,batches});
  }
  return cullingReadback;
 }
 return {measure,state:()=>({kind:'Bounded resident-tree review; new arrivals stay normal WebGPU',trees:new Set(entries.map(e=>e.id)).size,meshes:lookup.size,admittedSourceGeometryBytes:bytes,admissions:{...admissions},preparationMs,hardwarePerformance:false,cullingReadback,...meshletDiagnostics(pipeline)}),dispose(){if(disposed)return;disposed=true;vegetation.batches.visible=visible;vegetation.batches.remove=remove;for(const {mesh,handle}of lookup.values()){handle.pool.mesh.setVisibleAt(handle.instance,handle.visible);mesh.geometry.dispose();}for(const m of materials.values())m.dispose();scene.remove(group);renderer.drawingPipeline=previousPipeline;pipeline.dispose();}};
}
