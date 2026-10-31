import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';

// Interleave distant and nearby geometry builds as the streaming scheduler does.
// Neither may borrow mutable buffers from the other or publish incomplete meshes.
const make=()=>Object.assign(Object.create(World.prototype),{seed:154321,size:64,treeCache:new Map(),buildingCache:new Map()});
const specs=[[0,192,64,16,false],[64,-2688,64,16,false],[0,-5632,2048,64,true]];
const world=make(),jobs=specs.map(s=>world.buildTerrainGeometry(...s)),results=[];let yields=0;
while(results.filter(Boolean).length<jobs.length)for(let i=0;i<jobs.length;i++)if(!results[i]){const r=jobs[i].next();if(r.done)results[i]=r.value;else yields++;}
assert(yields>300,'terrain work must yield within its vertex loops');
for(let i=0;i<specs.length;i++){
 const expected=make().terrainGeometry(...specs[i]),actual=results[i];
 for(const key of Object.keys(expected.attributes))assert.deepEqual(actual.attributes[key].array,expected.attributes[key].array,`interleaved ${key} values must match a complete build`);
 assert.deepEqual(actual.index.array,expected.index.array);actual.dispose();expected.dispose();
}
const group=new THREE.Group();group.userData.ownedGeometries=[];
const material=new THREE.MeshBasicMaterial(),ribbon=world.buildRibbon(192,0,-8,8,material,group,.06,undefined,64,2,false,true);let result,steps=0;
do{assert.equal(group.children.length,0,'partial road ribbons must not be attached');result=ribbon.next();steps++;}while(!result.done);
assert(steps>3);assert.equal(group.children.length,1);assert.equal(result.value,group.children[0]);assert.equal(result.value.geometry.attributes.position.count,66);
for(const g of group.userData.ownedGeometries)g.dispose();material.dispose();
console.log(JSON.stringify({passed:true,checks:['interleaved near and far terrain retain exact heights, normals, colours and indices','ribbons publish complete meshes only'],terrainYields:yields}));
