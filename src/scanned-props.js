import * as THREE from 'three/webgpu';
import {uniform,mix,float} from 'three/tsl';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {MeshStandardNodeMaterial} from './render/materials.js';
import {surfaceLayer,live} from './render/surface-nodes.js';
import {configureSnowMaterial} from './snow.js';
import catalog from './scanned-prop-catalog.js';
import {SCANNED_PROP_SITES,SCANNED_PROP_LIMITS,resolveScannedProps,scannedPropWeights} from './scanned-prop-plan.js';

const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
function nearestDistance(entries,p){let distance=Infinity;for(const e of entries)distance=Math.min(distance,Math.hypot(p.x-e.worldX,p.z-e.worldZ));return distance;}
/** Optional separately licensed package. Empty base URL makes no requests and
 * preserves the existing world. Only two authored pilots can admit instances. */
export function createScannedProps(world,{baseURL=import.meta.env?.VITE_MEGASCANS_ASSET_BASE||'',load=null}={}){
 const enabled=!!baseURL,assets=new Map(),sites=new Map(),errors=[],loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 let disposed=false,renderer=null,camera=null,queue=Promise.resolve(),loads=0,active=null;
 const owned={geometries:new Set(),materials:new Set(),textures:new Set()},position=new THREE.Vector3(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3(),matrix=new THREE.Matrix4();
 async function acquire(id){
  const spec=catalog.assets[id];let model;
  if(load)model=await load(id,spec);
  else{
   const response=await fetch(baseURL.replace(/\/$/,'')+'/'+spec.file,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw Error(id+': HTTP '+response.status);
   const bytes=await response.arrayBuffer();if(bytes.byteLength!==spec.bytes)throw Error(id+': payload size mismatch');
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
   if(digest!==spec.sha256)throw Error(id+': package hash mismatch');
   model=(await loader.parseAsync(bytes,'')).scene;
  }
  model.updateMatrixWorld(true);
  const levels=[],maps=new Set(),oldMaterials=new Set(),oldGeometries=new Set();
  const allocated={geometries:new Set(),materials:new Set(),textures:new Set()};
  const own=(kind,value)=>{allocated[kind].add(value);owned[kind].add(value);};
  // Track everything before validation, so an incomplete or rejected package
  // cannot retain loader resources or partially built native materials.
  model.traverse(o=>{if(o.geometry)oldGeometries.add(o.geometry);for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){oldMaterials.add(m);for(const v of Object.values(m))if(v?.isTexture){maps.add(v);own('textures',v);}}});
  try{
  for(let i=0;i<3;i++){
   const mesh=model.getObjectByName(id+'-lod'+i);if(!mesh?.isMesh)throw Error(id+': missing LOD '+i);
   const source=mesh.material;oldMaterials.add(source);oldGeometries.add(mesh.geometry);
   // Meshopt quantization carries its decode scale/offset on the glTF node.
   // Bake it once before instancing, expanding POSITION first so an integer
   // normalized accessor cannot clamp metre-sized coordinates back to [-1,1].
   const geometry=mesh.geometry.clone(),p=geometry.getAttribute('position'),points=new Float32Array(p.count*3);
   for(let j=0;j<p.count;j++){points[j*3]=p.getX(j);points[j*3+1]=p.getY(j);points[j*3+2]=p.getZ(j);}
   geometry.setAttribute('position',new THREE.BufferAttribute(points,3));geometry.applyMatrix4(mesh.matrixWorld);geometry.computeBoundingBox();geometry.computeBoundingSphere();own('geometries',geometry);
   if(i===0){const size=geometry.boundingBox.getSize(new THREE.Vector3()).toArray();if(size.some((v,j)=>Math.abs(v-spec.dimensionsMetres[j])>.035))throw Error(id+': decoded metre scale mismatch');}
   const fade=uniform(i===0?1:0),m=new MeshStandardNodeMaterial({name:'Scanned '+id+' LOD '+i,map:source.map,normalMap:source.normalMap,roughnessMap:source.roughnessMap,metalnessMap:source.metalnessMap,aoMap:source.aoMap,aoMapIntensity:.65,color:source.color,metalness:source.metalness,roughness:source.roughness,alphaHash:true,defines:{MATERIAL_RELIEF:1}});
   m.normalScale.copy(source.normalScale);const wet=live(world.surfaceUniforms.surfaceWetness);
   surfaceLayer(m,'scanned-wetness',90,s=>({color:s.color.mul(mix(float(1),float(.88),wet)),roughness:s.roughness.mul(mix(float(1),float(.82),wet)).max(.46)}));
   configureSnowMaterial(m,world.surfaceUniforms.surfaceSnow);
   surfaceLayer(m,'scanned-distance-fade',110,s=>({opacity:s.opacity.mul(fade)}));
   own('materials',m);levels.push({geometry,material:m,fade});
  }
  if(renderer&&!disposed){
   // Yield between uploads. No per-frame downloads or whole-catalog startup.
   for(const texture of maps){if(disposed)break;renderer.initTexture(texture);await tick();}
   if(disposed)return null;
   const warm=new THREE.Group();
   for(const level of levels){const mesh=new THREE.InstancedMesh(level.geometry,level.material,1);mesh.receiveShadow=true;mesh.frustumCulled=false;warm.add(mesh);}
   try{await renderer.compileAsync(warm,camera,world.scene);}finally{warm.traverse(o=>{if(o.isInstancedMesh)o.dispose();});}
  }
  loads++;return {levels,spec};
  }catch(error){
   for(const kind of Object.keys(allocated))for(const resource of allocated[kind])if(owned[kind].delete(resource))resource.dispose();
   throw error;
  }finally{
   for(const m of oldMaterials)m.dispose();
   for(const g of oldGeometries)g.dispose();
  }
 }
 function ensure(id){
  if(assets.has(id))return assets.get(id).promise;
  const record={value:null,error:null};assets.set(id,record);
  record.promise=queue=queue.then(async()=>{
   if(disposed)return null;
   try{const value=await acquire(id);if(!disposed)record.value=value;else disposeOwned();return value;}
   catch(error){record.error=error.message;errors.push(error.message);console.warn('Scanned prop unavailable:',error.message);return null;}
  });
  return record.promise;
 }
 function getSite(id){
  if(sites.has(id))return sites.get(id);
  const plan=world.authored().plan(id);if(!plan)return null;
  const entries=resolveScannedProps(world,plan),record={plan,entries,group:null,batches:[],ready:false};sites.set(id,record);return record;
 }
 async function request(record){
  await Promise.all([...new Set(record.entries.map(e=>e.asset))].map(ensure));record.ready=true;
 }
 function publish(record){
  if(record.group||!record.ready||disposed)return;
  const group=new THREE.Group();group.name='Megascans pilot '+record.plan.id;group.position.set(record.plan.x,record.plan.y,record.plan.z);group.rotation.y=record.plan.angle;
  for(const id of new Set(record.entries.map(e=>e.asset))){
   const prototype=assets.get(id)?.value;if(!prototype)continue;
   const entries=record.entries.filter(e=>e.asset===id),batch={id,entries,meshes:[],prototype};
   for(const level of prototype.levels){
    const mesh=new THREE.InstancedMesh(level.geometry,level.material,entries.length);mesh.name='Scanned '+id;mesh.receiveShadow=true;mesh.castShadow=false;
    for(const [i,e]of entries.entries()){position.set(e.x,e.y,e.z);rotation.setFromAxisAngle(THREE.Object3D.DEFAULT_UP,e.yaw);scale.setScalar(e.scale);matrix.compose(position,rotation,scale);mesh.setMatrixAt(i,matrix);}
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.visible=false;group.add(mesh);batch.meshes.push(mesh);
   }
   record.batches.push(batch);
  }
  record.group=group;group.visible=false;world.scene.add(group);
 }
 function update(anchor,viewer=anchor,{allowNear=false,claimPublication}={}){
  if(!enabled||disposed)return;
  let nearest=null,siteDistance=Infinity;
  for(const id of SCANNED_PROP_SITES){
   const r=getSite(id);if(!r)continue;const distance=Math.hypot(anchor.x-r.plan.x,anchor.z-r.plan.z);
   if(distance<SCANNED_PROP_LIMITS.prefetch&&!r.request)r.request=request(r);
   // If an unusually slow download arrives in clear foreground, defer it
   // until a later approach. Loading/recovery curtains can explicitly admit it.
   const propDistance=nearestDistance(r.entries,anchor);
   if(r.ready&&!r.group&&(allowNear||propDistance>SCANNED_PROP_LIMITS.publish)
     &&(!claimPublication||claimPublication('scanned-props')))publish(r);
   if(distance<siteDistance&&distance<SCANNED_PROP_LIMITS.visible){nearest=r;siteDistance=distance;}
   if(r.group)r.group.visible=false;
  }
  active=nearest?.group?nearest:null;if(!active)return;active.group.visible=true;
  for(const batch of active.batches){
   const distance=nearestDistance(batch.entries,viewer),weights=scannedPropWeights(distance);
   batch.meshes.forEach((mesh,i)=>{batch.prototype.levels[i].fade.value=weights[i];mesh.visible=weights[i]>.001;});
  }
 }
 function disposeOwned(){for(const set of Object.values(owned)){for(const v of set)v.dispose();set.clear();}}
 const api={
  bindRenderer(r,c){renderer=r;camera=c;},update,
  async prepare(anchor){if(!enabled||disposed)return;update(anchor);await Promise.all([...sites.values()].filter(r=>Math.hypot(anchor.x-r.plan.x,anchor.z-r.plan.z)<SCANNED_PROP_LIMITS.prefetch).map(r=>r.request));update(anchor,anchor,{allowNear:true});},
  collidersNear(z,radius){
   const out=[];if(!enabled)return out;
   for(const r of sites.values())if(r.group)for(const b of r.batches)for(const e of b.entries){
    if(e.asset==='mossy-rock'||e.asset==='coastal-shelf'||Math.abs(e.worldZ-z)>radius+4)continue;
    out.push({id:e.id,x:e.worldX,z:e.worldZ,y:r.plan.y+e.y+e.dims[1]/2,halfExtents:e.dims.map(v=>v/2),rotationY:r.plan.angle+e.yaw});
   }return out;
  },
  dispose(){disposed=true;for(const r of sites.values())if(r.group){r.group.removeFromParent();for(const b of r.batches)for(const mesh of b.meshes)mesh.dispose();}sites.clear();disposeOwned();active=null;},
  get state(){let placements=0,triangles=0,draws=0;for(const b of active?.batches||[]){placements+=b.entries.length;b.meshes.forEach((m,i)=>{if(m.visible){draws++;triangles+=b.entries.length*b.prototype.spec.lodTriangles[i];}});}return {enabled,loadedPrototypes:loads,pending:[...assets.values()].filter(r=>!r.value&&!r.error).length,errors:[...errors],activeSite:active?.plan.id||null,placements,triangles,draws,residentSites:[...sites.values()].filter(r=>r.group).length,estimatedTextureBytes:[...assets.values()].reduce((s,r)=>s+(r.value?.spec.estimatedTextureBytes||0),0),caps:SCANNED_PROP_LIMITS};},
 };
 return api;
}
