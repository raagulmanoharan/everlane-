import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {buildCivicSpaces} from '../src/civic-space-renderer.js';
import {releaseChunk} from '../src/world-resources.js';

// Real civic geometry and production disposal; GPU upload and plant prototype
// allocation are covered separately by browser re-entry captures.
assert(process.env.COUNTY_ATLAS_ROOT,'Select an isolated pilot candidate');
const county=readAtlas(),material=new THREE.MeshStandardMaterial(),scene=new THREE.Scene();
let sharedDisposed=0;material.addEventListener('dispose',()=>sharedDisposed++);
const world={county,scene,groundHeightAt:()=>35.72,roadsideLamp:material,
 pavements:{asphalt:material,concrete:material},buildingKit:{metal:material,roof:material,wood:material,marking:material,dark:material}};
const cycles=[];
for(let i=0;i<6;i++){
 const group=new THREE.Group();scene.add(group);
 for(const _ of buildCivicSpaces(world,group,-8000,-20864)){}
 const owned=new Set();group.traverse(o=>{for(const g of o.userData.ownedGeometries||[])owned.add(g);});
 assert(owned.size>0);let disposed=0;for(const g of owned)g.addEventListener('dispose',()=>disposed++);
 let vertices=0;group.traverse(o=>{if(o.geometry)vertices+=o.geometry.attributes.position.count;assert(!o.isLight,'Only fixture descriptors, no new light pool');});
 assert.equal(group.userData.practicalLights.length,3);
 releaseChunk(world,{group});assert.equal(disposed,owned.size);assert.equal(sharedDisposed,0);assert.equal(scene.children.length,0);
 cycles.push({geometries:owned.size,disposed,vertices,fixtureDescriptors:3});
}
for(const c of cycles)assert.deepEqual(c,cycles[0]);material.dispose();
console.log(JSON.stringify({passed:true,cycles,scope:'Civic component allocation/disposal, not whole-world GPU or hardware FPS'}));
