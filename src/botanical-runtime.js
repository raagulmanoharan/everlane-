import * as THREE from 'three';

/** A bounded two-worker queue. Trees are generated in the all-direction streaming reserve. */
export class BotanicalGenerator{
 constructor(){this.queue=[];this.jobs=new Map();this.next=0;this.disposed=false;this.workers=Array.from({length:2},()=>{const worker=new Worker(new URL('./botanical-worker.js',import.meta.url),{type:'module'}),slot={worker,busy:false};worker.onmessage=({data})=>{const job=this.jobs.get(data.id);this.jobs.delete(data.id);slot.busy=false;if(data.error)job?.reject(new Error(data.error));else job?.resolve(data.result);this.pump();};worker.onerror=e=>{for(const job of this.jobs.values())job.reject(new Error(e.message));this.jobs.clear();this.queue.length=0;this.workers.forEach(s=>{s.busy=false;s.worker.terminate();});this.disposed=true;};return slot;});}
 generate(options,detail='full',priority=0){return new Promise((resolve,reject)=>{if(this.disposed){reject(new Error('Botanical generator disposed'));return;}const id=++this.next;this.jobs.set(id,{resolve,reject});this.queue.push({id,options,detail,priority});this.queue.sort((a,b)=>a.priority-b.priority);this.pump();});}
 pump(){for(const s of this.workers)if(!s.busy&&this.queue.length){const task=this.queue.shift();s.busy=true;s.worker.postMessage(task);}}
 dispose(){this.disposed=true;for(const s of this.workers)s.worker.terminate();for(const job of this.jobs.values())job.reject(new Error('Botanical generator disposed'));this.jobs.clear();this.queue.length=0;}
}

export function botanicalGeometry(data){const g=new THREE.BufferGeometry();for(const name of ['position','normal','uv'])g.setAttribute(name,new THREE.BufferAttribute(data[name],name==='uv'?2:3,name==='normal'&&data[name] instanceof Int16Array));g.setIndex(new THREE.BufferAttribute(data.index,1));g.computeBoundingBox();g.computeBoundingSphere();g.boundingSphere.radius+=.8;return g;}

/** Multi-draw preserves every unique tree while avoiding one draw per mesh. */
export class BotanicalBatches{
 constructor(scene){this.scene=scene;this.pools=new Map();}
 add(data,material,matrix,shadows){
  const g=botanicalGeometry(data),v=g.attributes.position.count,i=g.index.count;let pool=this.pools.get(material.uuid);
  if(!pool){const vertices=Math.max(80000,v*3),indices=Math.max(160000,i*3),mesh=new THREE.BatchedMesh(128,vertices,indices,material);mesh.sortObjects=false;mesh.frustumCulled=false;mesh.perObjectFrustumCulled=true;mesh.castShadow=shadows;mesh.receiveShadow=true;mesh.customDepthMaterial=material.userData.windDepth;mesh.name='Unique EZ Tree multi-draw';this.scene.add(mesh);pool={mesh,vertices,indices,fragmented:false};this.pools.set(material.uuid,pool);}
  const m=pool.mesh;if((m.unusedVertexCount<v||m.unusedIndexCount<i)&&pool.fragmented){m.optimize();pool.fragmented=false;}
  if(m.unusedVertexCount<v||m.unusedIndexCount<i){pool.vertices=Math.ceil(Math.max(pool.vertices*1.35,pool.vertices-m.unusedVertexCount+v));pool.indices=Math.ceil(Math.max(pool.indices*1.35,pool.indices-m.unusedIndexCount+i));m.setGeometrySize(pool.vertices,pool.indices);}
  if(m.instanceCount===m.maxInstanceCount)m.setInstanceCount(m.maxInstanceCount*2);
  const geometry=m.addGeometry(g),instance=m.addInstance(geometry);m.setMatrixAt(instance,matrix);g.dispose();
  return {pool,geometry,instance,visible:true,triangles:i/3,bytes:Object.values(data).reduce((n,a)=>n+a.byteLength,0)};
 }
 visible(handle,value){if(handle){handle.visible=value;handle.pool.mesh.setVisibleAt(handle.instance,value);}}
 remove(handle){if(!handle)return;const p=handle.pool;p.mesh.deleteGeometry(handle.geometry);p.fragmented=true;if(!p.mesh.instanceCount){this.scene.remove(p.mesh);p.mesh.dispose();this.pools.delete(p.mesh.material.uuid);}}
 get bytes(){let bytes=0;for(const p of this.pools.values()){bytes+=p.mesh.geometry.index?.array.byteLength||0;for(const a of Object.values(p.mesh.geometry.attributes))bytes+=a.array.byteLength;}return bytes;}
 dispose(){for(const p of this.pools.values()){this.scene.remove(p.mesh);p.mesh.dispose();}this.pools.clear();}
}

export async function loadBotanicalTextures(){
 const loader=new THREE.TextureLoader(),textures={},jobs=[];
 for(const bark of ['Bark001','Bark002','Bark003'])for(const [channel,suffix] of [['color','Color'],['normal','NormalGL'],['roughness','Roughness']])jobs.push([`${bark}:${channel}`,`${bark}_1K-JPG_${suffix}.jpg`,channel==='color']);
 for(const leaf of ['oak','ash','aspen','pine'])jobs.push([`${leaf}:leaf`,`${leaf}.png`,true]);
 await Promise.all(jobs.map(async([key,file,color])=>{const t=await loader.loadAsync('/assets/ez-tree-v2/'+file);t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.premultiplyAlpha=false;textures[key]=t;}));return textures;
}
