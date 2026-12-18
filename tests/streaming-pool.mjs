import assert from 'node:assert/strict';
import * as THREE from 'three';
import {COUNTY_PATCH_CAPACITY,GRASS_CAPACITY} from '../src/grass-cover.js';
import {World} from '../src/world.js';
import {chunkWindow} from '../src/streaming.js';
const geometry=new THREE.PlaneGeometry(),material=new THREE.MeshBasicMaterial(),scene=new THREE.Scene();
const world=Object.assign(Object.create(World.prototype),{scene,grass:{geometry,material}});
const mesh=world.acquireGrass(COUNTY_PATCH_CAPACITY);mesh.setMatrixAt(0,new THREE.Matrix4());mesh.setColorAt(0,new THREE.Color(0x778855));mesh.count=1;const group=new THREE.Group();group.userData.ownedGeometries=[];group.add(mesh);scene.add(group);
world.release({group});assert.equal(mesh.parent,null,'retired chunks cannot retain pooled instances');assert.equal(world.grassPool.get(COUNTY_PATCH_CAPACITY).length,1);assert.equal(world.acquireGrass(COUNTY_PATCH_CAPACITY),mesh,'matching instance buffers are reused');assert.equal(world.reusedGrassBuffers,1);world.recycleGrass(mesh);
// County chunks split into four patches. Both pools must reject overflow.
for(const [capacity,limit] of [[COUNTY_PATCH_CAPACITY,32],[GRASS_CAPACITY,8]]){
  let disposed=0;
  const existing=world.grassPool.get(capacity)?.length??0;
  for(let i=existing;i<limit+5;i++){
    const item=new THREE.InstancedMesh(geometry,material,capacity);
    item.userData.grassPoolCapacity=capacity;
    item.addEventListener('dispose',()=>disposed++);
    world.recycleGrass(item);
  }
  assert.equal(world.grassPool.get(capacity).length,limit,'the reuse pool is bounded');
  assert.equal(disposed,5,'overflow buffers are disposed');
}
for(const list of world.grassPool.values())for(const item of list)item.dispose();geometry.dispose();material.dispose();
const p=new THREE.Vector3(0,0,0),forward=chunkWindow(p,{direction:-1}),reverse=chunkWindow(p,{direction:1});const index=(plan,z)=>plan.wanted.findIndex(c=>c.x===0&&c.z===z);assert(index(forward,-3)<index(forward,3),'forward travel prepares ahead first');assert(index(reverse,3)<index(reverse,-3),'reverse travel prepares behind first');
console.log(JSON.stringify({passed:true,checks:['buffer reuse','detached retired meshes','bounded pool','overflow disposal','direction-aware priorities']}));
