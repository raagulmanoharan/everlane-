import * as THREE from 'three';
import {markDirtyPrefix} from './render/upload-ranges.js';

export const UNDERSTORY_POOL_CAPACITY=2048;

/** One shared instanced draw per botanical form/LOD across all terrain tiles.
 * Staged chunks never render early; releasing a chunk retires its roots on the
 * same world update. Buffers are allocated once and never grow while driving. */
export function createUnderstoryBatches(scene){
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
     // Membership/LOD changes explicitly mark their dirty prefix below. Wind
     // is shader-only; DynamicDrawUsage would re-upload even unchanged roots
     // on every WebGPU shadow/mirror/main pass, ignoring that version gate.
     mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);mesh.count=0;mesh.visible=false;
     mesh.receiveShadow=true;mesh.castShadow=stage.high;
     mesh.name=`EZ understory ${prototype.kind}:${prototype.variant} ${stage.high?'full':'far'}`;
     mesh.userData.botanicalPlant=true;scene.add(mesh);
     mesh.boundingSphere=new THREE.Sphere();
     if(!part.geometry.boundingSphere)part.geometry.computeBoundingSphere();
     pool={mesh,count:0,high:stage.high,instances:[],changed:false};pools.set(key,pool);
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
 function update(viewer){
  for(const r of records){const attached=!!r.group.parent&&r.group.visible;if(attached!==r.attached){r.attached=attached;dirty=true;}}
  if(!dirty&&last.distanceToSquared(viewer)<4)return;
  for(const p of pools.values()){p.count=0;p.dynamic=false;p.changed=false;}dropped=0;visitedRoots=0;skippedGroups=0;
  for(const r of records){
   if(!r.attached)continue;
   if(r.rootBox){
    const b=r.rootBox,dx=Math.max(b.minX-viewer.x,0,viewer.x-b.maxX),dz=Math.max(b.minZ-viewer.z,0,viewer.z-b.maxZ);
    // The shader fades at 22/38/140 m. Allow for movement of up to
    // two metres between CPU sweeps, in either direction.
    if(dx*dx+dz*dz>142*142){skippedGroups++;continue;}
   }
   for(let i=0;i<r.points.length;i++){
    visitedRoots++;
    const p=r.points[i],d2=(p.x-viewer.x)**2+(p.z-viewer.z)**2;if(d2>142*142)continue;
    for(let si=0;si<r.stages.length;si++){
     const stage=r.stages[si];if(stage.high?d2>40*40:d2<20*20)continue;
     for(let pi=0;pi<stage.pools.length;pi++){
      const pool=stage.pools[pi];if(pool.count===UNDERSTORY_POOL_CAPACITY){dropped++;continue;}
      // A static sphere uniquely identifies this immutable placement and
      // part. The same slot can keep its GPU matrix across camera movement.
      const index=pool.count++,bound=r.bounds?.[si][pi][i];
      if(bound&&bound===pool.instances[index])continue;
      pool.instances[index]=bound;
      pool.changed=true;
      if(!bound)pool.dynamic=true;
      pool.mesh.setMatrixAt(index,r.matrices[i]);
     }
    }
   }
  }
  for(const p of pools.values()){
   const m=p.mesh;
   if(!p.changed&&p.count===m.count)continue;
   p.instances.length=p.count;
   m.count=p.count;m.visible=!!p.count;m.castShadow=p.high&&!!p.count;
   m.boundingSphere.makeEmpty();
   if(p.count){
    if(p.changed)markDirtyPrefix(m.instanceMatrix,p.count*16);
    if(p.dynamic)m.computeBoundingSphere();
    else for(const bound of p.instances)m.boundingSphere.union(bound);
    m.boundingSphere.radius+=1;
   }
  }
  dirty=false;last.copy(viewer);
 }
 return {add,update,release(group){for(const r of records)if(r.group===group){if(r.attached)dirty=true;records.delete(r);}},
  get state(){return {residentBatches:pools.size,residentGroups:records.size,activeInstances:[...pools.values()].reduce((n,p)=>n+p.count,0),fullInstances:[...pools.values()].filter(p=>p.high).reduce((n,p)=>n+p.count,0),capacityPerBatch:UNDERSTORY_POOL_CAPACITY,dropped,visitedRoots,skippedGroups};},
  dispose(){for(const {mesh}of pools.values()){mesh.removeFromParent();mesh.dispose();}pools.clear();records.clear();}
 };
}
