import {installPlantVisibility} from './render/plant-visibility.js';
import {NATIVE_TREE_LAYER} from './render/foliage-views.js';
import * as THREE from 'three';
import {markDirtySpan} from './render/upload-ranges.js';

export const UNDERSTORY_POOL_CAPACITY=2048;

// Dense plants also cast shadows. Never repartition the matrix buffer
// between the sun and the driver's camera. Trim a hidden suffix using
// each view independently, including when looking behind the vehicle.
function trimShadowCasters(pool){
 const {mesh,slots}=pool,frustum=new THREE.Frustum(),clip=new THREE.Matrix4();
 const root=new THREE.Vector3(),guard=new THREE.Sphere();
 let count=0;
 mesh.onBeforeRender=(_renderer,_scene,camera)=>{
  count=mesh.count;
  if(camera.isArrayCamera||pool.dynamic)return;
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth);
  // These pools are direct children of the scene, with world-space
  // roots. Compression can bring any leaf down to the root plane.
  for(let i=count-1;i>=0;i--){
   const bound=slots[i];
   if(!bound)break;
   root.fromArray(mesh.instanceMatrix.array,i*16+12);
   guard.center.copy(root);
   guard.radius=(bound.radius+root.distanceTo(bound.center))*1.5+.25;
   if(frustum.intersectsSphere(guard))break;
   mesh.count=i;
  }
 };
 mesh.onAfterRender=()=>{mesh.count=count;};
}

/** One shared instanced draw per botanical form/LOD across all terrain tiles.
 * Staged chunks never render early; releasing a chunk retires its roots on the
 * same world update. Buffers are allocated once and never grow while driving. */
export function createUnderstoryBatches(scene,{shadows=true}={}){
 const pools=new Map(),records=new Set(),last=new THREE.Vector3(Infinity,0,Infinity);
 let dirty=true,dropped=0,visitedRoots=0,skippedGroups=0;
 function add(group,prototype,points,matrices,{staticTransforms=false}={}){
  const stages=[];
  for(const stage of prototype.stages){
   const stagePools=[];
   for(const [index,part]of stage.parts.entries()){
    const key=`${prototype.kind}:${prototype.variant}:${stage.high}:${index}`;
    let pool=pools.get(key);
    if(!pool){
     const mesh=new THREE.InstancedMesh(part.geometry,part.material,UNDERSTORY_POOL_CAPACITY);
     mesh.layers.set(NATIVE_TREE_LAYER);
     // Membership/LOD changes explicitly mark their dirty span below. Wind
     // is shader-only; DynamicDrawUsage would re-upload even unchanged roots
     // on every WebGPU shadow/mirror/main pass, ignoring that version gate.
     mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);mesh.count=0;mesh.visible=false;
     mesh.receiveShadow=true;mesh.castShadow=shadows&&stage.high===true;
     mesh.name=`EZ understory ${prototype.kind}:${prototype.variant} ${stage.high?'full':'far'}`;
     // One representative of each full shrub layout is compiled at
     // departure even when only the distant cards are visible.
     if(stage.high&&prototype.kind==='shrub')mesh.userData.departureLayout='shrub-'+index;
     mesh.userData.botanicalPlant=true;scene.add(mesh);
     mesh.boundingSphere=new THREE.Sphere();
     if(!part.geometry.boundingSphere)part.geometry.computeBoundingSphere();
     const restore=mesh.castShadow?null:installPlantVisibility(mesh,{partial:true});
     pool={mesh,restore,count:0,high:stage.high,slots:[]};
     if(mesh.castShadow)trimShadowCasters(pool);
     pools.set(key,pool);
    }
    stagePools.push(pool);
   }
   stages.push({high:stage.high,pools:stagePools});
  }
  // Production opts in for immutable roots, transforms and prototypes. Generic
  // mutable callers retain live bounds. Match the Float32 instance buffer so
  // cached spheres produce exactly the original tight frustum/shadow bounds.
  const packed=new Float32Array(16),rounded=new THREE.Matrix4();
  const bounds=staticTransforms?stages.map(stage=>stage.pools.map(pool=>matrices.map(matrix=>{
   matrix.toArray(packed);rounded.fromArray(packed);
   return pool.mesh.geometry.boundingSphere.clone().applyMatrix4(rounded);
  }))):null;
  // Immutable streamed tiles have fixed roots. A conservative planar box
  // rejects whole distant groups before touching their per-plant LODs/bounds.
  // Mutable callers keep the original live path.
  let rootBox=null;
  if(staticTransforms){
   rootBox={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
   for(const p of points){rootBox.minX=Math.min(rootBox.minX,p.x);rootBox.maxX=Math.max(rootBox.maxX,p.x);rootBox.minZ=Math.min(rootBox.minZ,p.z);rootBox.maxZ=Math.max(rootBox.maxZ,p.z);}
  }
  // Staging a chunk can take many frames. Only a transition into the scene
  // contributes roots, so leave the live instance buffers untouched until then.
  records.add({group,points,matrices,stages,bounds,rootBox,attached:false});
 }
 // Streaming a distant hillside must not repack and upload every visible
 // plant. Use the last completed membership, including when a tile retires.
 function inRange(r,viewer){
  const b=r.rootBox;if(!b)return true;
  const dx=Math.max(b.minX-viewer.x,0,viewer.x-b.maxX),dz=Math.max(b.minZ-viewer.z,0,viewer.z-b.maxZ);
  return dx*dx+dz*dz<=141*141;
 }
 function update(viewer){
  for(const r of records){
   const attached=!!r.group.parent&&r.group.visible;
   if(attached===r.attached)continue;
   if(r.included||attached&&inRange(r,viewer))dirty=true;
   r.attached=attached;
  }
  if(!dirty&&last.distanceToSquared(viewer)<4)return;
  for(const p of pools.values()){p.count=0;p.dynamic=false;p.first=UNDERSTORY_POOL_CAPACITY;p.end=0;}dropped=0;visitedRoots=0;skippedGroups=0;
  for(const r of records){
   r.included=r.attached&&inRange(r,viewer);
   if(!r.included){if(r.attached)skippedGroups++;continue;}
   for(let i=0;i<r.points.length;i++){
    visitedRoots++;
    const p=r.points[i],d2=(p.x-viewer.x)**2+(p.z-viewer.z)**2;if(d2>141*141)continue;
    for(let si=0;si<r.stages.length;si++){
     const stage=r.stages[si];
     // A null tier is a single form shared across both distances.
     if(stage.high!==null&&(stage.high?d2>39*39:d2<21*21))continue;
     for(let pi=0;pi<stage.pools.length;pi++){
      const pool=stage.pools[pi];if(pool.count===UNDERSTORY_POOL_CAPACITY){dropped++;continue;}
      // Each immutable root owns a unique, precomputed Float32 sphere. Its
      // identity also tells us whether that slot's matrix is already on file.
      const slot=pool.count++,bound=r.bounds?.[si][pi][i];
      if(bound&&pool.slots[slot]===bound)continue;
      if(!bound)pool.dynamic=true;
      pool.slots[slot]=bound;
      if(!pool.end)pool.restore?.();
      pool.mesh.setMatrixAt(slot,r.matrices[i]);
      if(!pool.end)pool.first=slot;
      pool.end=slot+1;
     }
    }
   }
  }
  for(const p of pools.values()){
   const m=p.mesh;
   if(!p.end&&m.count===p.count)continue;
   if(!p.end)p.restore?.();
   p.slots.length=p.count; // release retired bounds even on a pure tail shrink
   m.count=p.count;m.visible=!!p.count;m.castShadow=shadows&&p.high===true&&!!p.count;
   if(p.end)markDirtySpan(m.instanceMatrix,p.first*16,(p.end-p.first)*16);
   m.boundingSphere.makeEmpty();
   if(!p.count)continue;
   if(p.dynamic)m.computeBoundingSphere();
   else for(let i=0;i<p.count;i++)m.boundingSphere.union(p.slots[i]);
   m.boundingSphere.radius+=1;
  }
  dirty=false;last.copy(viewer);
 }
 return {add,update,release(group){for(const r of records)if(r.group===group){if(r.included)dirty=true;records.delete(r);}},
  get state(){return {residentBatches:pools.size,residentGroups:records.size,activeInstances:[...pools.values()].reduce((n,p)=>n+p.count,0),fullInstances:[...pools.values()].filter(p=>p.high).reduce((n,p)=>n+p.count,0),capacityPerBatch:UNDERSTORY_POOL_CAPACITY,dropped,visitedRoots,skippedGroups};},
  dispose(){for(const {mesh}of pools.values()){mesh.removeFromParent();mesh.dispose();}pools.clear();records.clear();}
 };
}
