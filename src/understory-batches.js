import * as THREE from 'three';

export const UNDERSTORY_POOL_CAPACITY=2048;

function markDirtyPrefix(attribute,count){
 if(!count)return;
 // The renderer clears ranges after consumption. A second repack can shrink
 // the draw before that happens; retain all earlier pending writes as well.
 const ranges=attribute.updateRanges;
 for(const range of ranges)count=Math.max(count,range.start+range.count);
 if(ranges.length){ranges[0].start=0;ranges[0].count=count;ranges.length=1;}
 else attribute.addUpdateRange(0,count);
 attribute.needsUpdate=true;
}

/** One shared instanced draw per botanical form/LOD across all terrain tiles.
 * Staged chunks never render early; releasing a chunk retires its roots on the
 * same world update. Buffers are allocated once and never grow while driving. */
export function createUnderstoryBatches(scene){
 const pools=new Map(),records=new Set(),last=new THREE.Vector3(Infinity,0,Infinity);
 let dirty=true,dropped=0;
 function add(group,prototype,points,matrices){
  const stages=[];
  for(const stage of prototype.stages){
   const stagePools=[];
   for(const [index,part]of stage.parts.entries()){
    const key=`${prototype.kind}:${prototype.variant}:${stage.high}:${index}`;
    let pool=pools.get(key);
    if(!pool){
     const mesh=new THREE.InstancedMesh(part.geometry,part.material,UNDERSTORY_POOL_CAPACITY);
     mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.count=0;mesh.visible=false;
     mesh.receiveShadow=true;mesh.castShadow=stage.high;
     mesh.name=`EZ understory ${prototype.kind}:${prototype.variant} ${stage.high?'full':'far'}`;
     mesh.userData.botanicalPlant=true;scene.add(mesh);
     pool={mesh,count:0,high:stage.high};pools.set(key,pool);
    }
    stagePools.push(pool);
   }
   stages.push({high:stage.high,pools:stagePools});
  }
  records.add({group,points,matrices,stages,attached:false});dirty=true;
 }
 function update(viewer){
  for(const r of records){const attached=!!r.group.parent&&r.group.visible;if(attached!==r.attached){r.attached=attached;dirty=true;}}
  if(!dirty&&last.distanceToSquared(viewer)<4)return;
  for(const p of pools.values())p.count=0;dropped=0;
  for(const r of records){
   if(!r.attached)continue;
   for(let i=0;i<r.points.length;i++){
    const p=r.points[i],d=Math.hypot(p.x-viewer.x,p.z-viewer.z);if(d>141)continue;
    for(const stage of r.stages){
     if(stage.high?d>39:d<21)continue;
     for(const pool of stage.pools){if(pool.count===UNDERSTORY_POOL_CAPACITY){dropped++;continue;}pool.mesh.setMatrixAt(pool.count++,r.matrices[i]);}
    }
   }
  }
  for(const p of pools.values()){
   const m=p.mesh;m.count=p.count;m.visible=!!p.count;m.castShadow=p.high&&!!p.count;
   if(p.count){markDirtyPrefix(m.instanceMatrix,p.count*16);m.computeBoundingSphere();m.boundingSphere.radius+=1;}
  }
  dirty=false;last.copy(viewer);
 }
 return {add,update,release(group){for(const r of records)if(r.group===group)records.delete(r);dirty=true;},
  get state(){return {residentBatches:pools.size,residentGroups:records.size,activeInstances:[...pools.values()].reduce((n,p)=>n+p.count,0),fullInstances:[...pools.values()].filter(p=>p.high).reduce((n,p)=>n+p.count,0),capacityPerBatch:UNDERSTORY_POOL_CAPACITY,dropped};},
  dispose(){for(const {mesh}of pools.values()){mesh.removeFromParent();mesh.dispose();}pools.clear();records.clear();}
 };
}
