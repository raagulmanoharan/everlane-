import * as THREE from 'three';

// Bias work toward the next second of driving. Keep a contribution from
// the current eye so a bend never strands the foreground. Both queues
// read the same live offset, including after a reversal or recovery.
export function treePriority(root,eye,lead){
 const x=root.wx-eye.x,z=root.wz-eye.z;
 const distance=Math.sqrt(x*x+z*z);
 if(!lead)return distance;
 return .22*distance+.78*Math.hypot(x-lead.x,z-lead.z);
}

/** A bounded two-worker queue. Trees are generated in the all-direction streaming reserve. */
export class BotanicalGenerator{
 constructor(){this.queue=[];this.jobs=new Map();this.next=0;this.disposed=false;this.workers=Array.from({length:2},()=>{const worker=new Worker(new URL('./botanical-worker.js',import.meta.url),{type:'module'}),slot={worker,busy:false};worker.onmessage=({data})=>{const job=this.jobs.get(data.id);this.jobs.delete(data.id);slot.busy=false;if(data.error)job?.reject(new Error(data.error));else job?.resolve(data.result);this.pump();};worker.onerror=e=>{for(const job of this.jobs.values())job.reject(new Error(e.message));this.jobs.clear();this.queue.length=0;this.workers.forEach(s=>{s.busy=false;s.worker.terminate();});this.disposed=true;};return slot;});}
 generate(options,detail='full',priority=0,root,eye){
  const id=++this.next;
  const promise=new Promise((resolve,reject)=>{
   if(this.disposed){reject(new Error('Botanical generator disposed'));return;}
   this.jobs.set(id,{resolve,reject});this.queue.push({id,options,detail,priority,root,eye});
   this.pump();
  });
  promise.cancel=()=>{
   const job=this.jobs.get(id);if(!job)return;
   this.jobs.delete(id);const index=this.queue.findIndex(task=>task.id===id);
   if(index>=0)this.queue.splice(index,1);
   // An in-flight worker keeps its slot until its reply arrives; only queued
   // work is removed. Resolve retirement normally, without a fake asset error.
   job.resolve(null);
  };
  return promise;
 }
 // Pick at dispatch, not when a tile first arrives. The eye is a live
 // reference on this thread only. Never transfer a tree or camera to a worker.
 pump(){
  if(this.paused)return;
  for(const slot of this.workers)if(!slot.busy&&this.queue.length){
   let best=Infinity,index=0;
   for(let i=0;i<this.queue.length;i++){
    const {root,eye,priority,detail}=this.queue[i];
    const score=root&&eye?treePriority(root,eye,this.lead)+(detail==='full'?0:10):priority;
    if(score<best){best=score;index=i;}
   }
   const [{id,options,detail}]=this.queue.splice(index,1);
   slot.busy=true;
   slot.worker.postMessage({id,options,detail});
  }
 }
 setPaused(value){this.paused=value;if(!value)this.pump();}
 dispose(){this.disposed=true;for(const s of this.workers)s.worker.terminate();for(const job of this.jobs.values())job.reject(new Error('Botanical generator disposed'));this.jobs.clear();this.queue.length=0;}
}

function normalAttribute(array,normalized,aligned){
 // Native WebGPU already stores these packed vec3 normals in aligned vec4
 // buffers. Keeping that layout on the CPU avoids repacking every vertex of
 // an entire BatchedMesh page whenever a single streamed tree changes it.
 // Worker payloads remain immutable and XYZ keep their exact quantized bits.
 if(aligned&&normalized&&(3*array.BYTES_PER_ELEMENT)%4){
  const aligned=new array.constructor(array.length/3*4);
  for(let source=0,target=0;source<array.length;source+=3,target+=4){aligned[target]=array[source];aligned[target+1]=array[source+1];aligned[target+2]=array[source+2];}
  return new THREE.BufferAttribute(aligned,4,true);
 }
 return new THREE.BufferAttribute(array,3,normalized);
}

export function botanicalGeometry(data,{alignedNormals=false}={}){
 const packed=(a,normalized)=>data.webgpu?new THREE.BufferAttribute(a,4,true):normalAttribute(a,normalized,alignedNormals);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(data.position,3));g.setAttribute('normal',packed(data.normal,data.normal instanceof Int16Array));g.setAttribute('uv',new THREE.BufferAttribute(data.uv,2));g.setIndex(new THREE.BufferAttribute(data.index,1));
 // WebGPU has no scalar unorm8 vertex format. Decode only this scalar;
 if(data.webgpu&&data.canopy)g.setAttribute('canopy',new THREE.BufferAttribute(data.canopy,1));
 else if(data.canopy){
  // TypedArray.from(callback) creates an iterator/callback per leaf. Decode
  // directly into the same GPU scalar layout without changing worker data.
  const canopy=new Float32Array(data.canopy.length);
  for(let i=0;i<canopy.length;i++)canopy[i]=data.canopy[i]/255;
  g.setAttribute('canopy',new THREE.BufferAttribute(canopy,1));
 }
 if(data.snowNormal)g.setAttribute('snowNormal',packed(data.snowNormal,true));
 if(data.bounds){g.boundingBox=new THREE.Box3(new THREE.Vector3(...data.bounds.min),new THREE.Vector3(...data.bounds.max));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(...data.bounds.center),data.bounds.radius);}
 else{g.computeBoundingBox();g.computeBoundingSphere();g.boundingSphere.radius+=.8;}
 return g;
}

function geometryStride(data){
 const aligned=(array,normalized)=>array.BYTES_PER_ELEMENT*(normalized&&(3*array.BYTES_PER_ELEMENT)%4?4:3);
 return 3*data.position.BYTES_PER_ELEMENT+aligned(data.normal,data.normal instanceof Int16Array)+2*data.uv.BYTES_PER_ELEMENT+(data.canopy?4:0)+(data.snowNormal?aligned(data.snowNormal,true):0);
}

/** Fixed-size multi-draw pages. Retired geometry slots are overwritten in place;
 * a streamed tree never compacts or resizes all the already-visible trees. */
export const BOTANICAL_PAGE_BUDGET=Object.freeze({bytes:4*1024*1024,trees:32,vertices:524288,indices:1048576});

function pageCapacity(stride,reservedV,reservedI,pageBudget){
 // A tree used to reserve up to 32 copies regardless of their byte size.
 // Keep each ordinary upload within 4 MiB, including sparse first draws.
 // Budget the actual aligned layout, including uint32 indices, instead. A
 // single oversized genome still fits intact; no live page is ever resized.
 const copies=Math.max(1,Math.min(BOTANICAL_PAGE_BUDGET.trees,Math.floor(pageBudget/(reservedV*stride+reservedI*4))));
 return {vertices:Math.max(reservedV,Math.min(BOTANICAL_PAGE_BUDGET.vertices,reservedV*copies)),
  indices:Math.max(reservedI,Math.min(BOTANICAL_PAGE_BUDGET.indices,reservedI*copies))};
}

export class BotanicalBatches{
 constructor(scene,{pageBudget=BOTANICAL_PAGE_BUDGET.bytes}={}){this.pageBudget=pageBudget;this.scene=scene;this.pools=new Map();this.materialPools=new Map();this.serial=0;this.reusedSlots=0;this.revealColor=new THREE.Color();this.pageBytes=0;this.reuseRevision=0;}
 plan(data,material){
  const v=data.position.length/3,i=data.index.length;
  const pages=this.materialPools.get(material.uuid)||[];
  let pool=null,slot=null,waste=Infinity;
  for(const page of pages)for(const free of page.free){
   if(free.vertices<v||free.indices<i)continue;
   const extra=free.vertices-v+(free.indices-i)*.2;
   if(extra<waste){pool=page;slot=free;waste=extra;}
  }
  const reservedV=Math.ceil(v/256)*256,reservedI=Math.ceil(i/512)*512;
  if(!pool)pool=pages.find(p=>p.mesh.unusedVertexCount>=reservedV&&p.mesh.unusedIndexCount>=reservedI&&p.mesh.instanceCount<p.mesh.maxInstanceCount);
  if(pool)return {pool,slot,pages,reservedV,reservedI,pageBytes:0};
  const stride=geometryStride(data),{vertices,indices}=pageCapacity(stride,reservedV,reservedI,this.pageBudget);
  return {pool,slot,pages,reservedV,reservedI,vertices,indices,pageBytes:vertices*stride+indices*(vertices>65535?4:2)};
 }
 add(data,material,matrix,shadows,revealStart,planned){
  const g=botanicalGeometry(data,{alignedNormals:true}),i=g.index.count;
  let {pool,slot,pages,reservedV,reservedI,vertices,indices,pageBytes}=planned??this.plan(data,material);
  if(!pool){
   const mesh=new THREE.BatchedMesh(128,vertices,indices,material);
   mesh.sortObjects=false;mesh.frustumCulled=true;mesh.perObjectFrustumCulled=true;mesh.castShadow=shadows;mesh.receiveShadow=true;mesh.name='Unique EZ Tree multi-draw';
   pool={id:++this.serial,mesh,vertices,indices,free:[],live:0,shown:0,pageBytes};this.pageBytes+=pageBytes;pages.push(pool);this.materialPools.set(material.uuid,pages);this.pools.set(pool.id,pool);this.scene.add(mesh);
  }
  const m=pool.mesh;
  if(slot){pool.free.splice(pool.free.indexOf(slot),1);m.setGeometryAt(slot.geometry,g);this.reusedSlots++;}
  else slot={geometry:m.addGeometry(g,reservedV,reservedI),vertices:reservedV,indices:reservedI};
  const instance=m.addInstance(slot.geometry);m.setMatrixAt(instance,matrix);
  // The per-instance color texture carries a reveal timestamp. Tree shaders
  // read it without tinting the material; other batch users need no texture.
  if(revealStart!==undefined)m.setColorAt(instance,this.revealColor.setRGB(revealStart,1,1));
  // Reject hidden pages before Three binds the multi-draw textures.
  // Union the same transformed bounds used by the per-tree frustum
  // test. Refit on insertion and reuse, never on a wind-only frame.
  m.computeBoundingSphere();
  m.boundingSphere.radius+=.1;
  m.visible=true;pool.shown++;
  g.dispose();pool.live++;
  return {pool,slot,geometry:slot.geometry,instance,visible:true,triangles:i/3,bytes:Object.values(data).reduce((n,a)=>n+(a?.byteLength||0),0)};
 }
 // The far mesh covers the near band until its own replacement has faded
 // in. Keep both timestamps on the instance, even when a page is recycled.
 setSuccessor(handle,born,fullBorn){
  if(!handle||handle.released||handle.fullBorn===fullBorn)return;
  handle.fullBorn=fullBorn;
  handle.pool.mesh.setColorAt(handle.instance,this.revealColor.setRGB(born,fullBorn,1));
 }
 visible(handle,value){
  if(!handle||handle.released||handle.visible===value)return;
  const pool=handle.pool;
  handle.visible=value;
  pool.mesh.setVisibleAt(handle.instance,value);
  pool.shown+=value?1:-1;
  pool.mesh.visible=pool.shown>0;
 }
 remove(handle){
  if(!handle||handle.released)return;
  this.visible(handle,false);handle.released=true;
  const p=handle.pool;p.mesh.deleteInstance(handle.instance);p.free.push(handle.slot);p.live--;this.reuseRevision++;
  if(!p.live){
   this.pageBytes-=p.pageBytes;
   this.scene.remove(p.mesh);p.mesh.dispose();this.pools.delete(p.id);
   const pages=this.materialPools.get(p.mesh.material.uuid);pages.splice(pages.indexOf(p),1);if(!pages.length)this.materialPools.delete(p.mesh.material.uuid);
  }
 }
 get bytes(){return this.pageBytes;}
 dispose(){for(const p of this.pools.values()){this.scene.remove(p.mesh);p.mesh.dispose();}this.pools.clear();this.materialPools.clear();this.pageBytes=0;}
}

export async function loadBotanicalTextures(loader=new THREE.TextureLoader()){
 const textures={},jobs=[];
 for(const bark of ['Bark001','Bark002','Bark003'])for(const [channel,suffix] of [['color','Color'],['normal','NormalGL'],['roughness','Roughness']])jobs.push([`${bark}:${channel}`,`${bark}_1K-JPG_${suffix}.jpg`,channel==='color']);
 for(const leaf of ['oak','ash','aspen','pine'])jobs.push([`${leaf}:leaf`,`${leaf}.png`,true]);
 await Promise.all(jobs.map(async([key,file,color])=>{const t=await loader.loadAsync('/assets/ez-tree-v2/'+file);t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.premultiplyAlpha=false;textures[key]=t;}));return textures;
}
