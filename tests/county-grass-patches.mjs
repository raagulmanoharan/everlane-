import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {finishBuild} from '../src/cooperative.js';
import {COUNTY_PATCH_CAPACITY,buildGrassCover} from '../src/grass-cover.js';
const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{
 county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64,
 matrix:new THREE.Matrix4(),treeCache:new Map(),buildingCache:new Map(),
 grass:{geometry:new THREE.PlaneGeometry(),material:new THREE.MeshBasicMaterial()}
});
const geometry=world.terrainGeometry(64,192,64,16);
const build=()=>buildGrassCover(world,geometry,1,3);
function validate(group) {
 assert(group.isGroup && group.children.length===4);
 const tuples=[];
 for(const mesh of group.children){
  assert(mesh.count>0 && mesh.count<=COUNTY_PATCH_CAPACITY);
  const matrices=mesh.instanceMatrix.array;
  assert.equal(mesh.instanceMatrix.updateRanges[0].count,mesh.count*16);
  for(let i=0;i<mesh.count;i++){
   const root=new THREE.Vector3().fromArray(matrices,i*16+12);
   assert(mesh.boundingSphere.containsPoint(root));
   tuples.push(root.toArray().join(','));
  }
 }
 assert.equal(group.count,tuples.length);
 assert.equal(new Set(tuples).size,tuples.length);
 for(const mesh of [...group.children])world.recycleGrass(mesh);
 return tuples;
}
const before=validate(finishBuild(build()));
const partial=build();
while(world.grassPool.get(COUNTY_PATCH_CAPACITY).length)assert(!partial.next().done);
partial.return();
assert.equal(world.grassPool.get(COUNTY_PATCH_CAPACITY).length,4);
assert.deepEqual(validate(finishBuild(build())),before);
console.log({patches:4,stableRootCount:before.length});
