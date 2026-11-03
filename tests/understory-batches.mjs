import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createUnderstoryBatches,UNDERSTORY_POOL_CAPACITY} from '../src/understory-batches.js';
import {generateBotanical} from '../src/botanical-geometry.js';
import {variation} from '../src/botanical-plan.js';
import {readFileSync} from 'node:fs';
import {createShrubStandin} from '../src/shrub-standins.js';

const scene=new THREE.Scene(),batches=createUnderstoryBatches(scene),geometry=new THREE.BoxGeometry(.3,.5,.3),material=new THREE.MeshStandardMaterial();
const prototype={kind:'grass',variant:0,stages:[true,false].map(high=>({high,parts:[{geometry,material}]}))};
const viewer=new THREE.Vector3(),group=new THREE.Group(),points=[{x:5,z:0},{x:30,z:0},{x:100,z:0},{x:200,z:0}],matrices=points.map(p=>new THREE.Matrix4().makeTranslation(p.x,0,p.z));
batches.add(group,prototype,points,matrices);batches.update(viewer);assert.equal(batches.state.activeInstances,0,'staged chunks must not reveal plants early');
scene.add(group);batches.update(viewer);assert.equal(batches.state.activeInstances,4);assert.equal(batches.state.fullInstances,2);
const meshes=scene.children.filter(o=>o.isInstancedMesh);assert.equal(meshes.length,2);assert(meshes.every(m=>m.instanceMatrix.count===UNDERSTORY_POOL_CAPACITY));
const samePool=meshes.map(m=>m.uuid),other=new THREE.Group();scene.add(other);batches.add(other,prototype,points,matrices);batches.update(viewer);
assert.equal(batches.state.residentBatches,2,'another tile must reuse the same draw batches');assert.equal(batches.state.activeInstances,8);assert.equal(batches.state.dropped,0);
batches.release(group);group.removeFromParent();batches.update(viewer);assert.equal(batches.state.activeInstances,4,'retired roots disappear without waiting for movement');
batches.update(new THREE.Vector3(1000,0,0));assert.equal(batches.state.activeInstances,0);
batches.update(viewer);assert.equal(batches.state.activeInstances,4);assert.deepEqual(scene.children.filter(o=>o.isInstancedMesh).map(m=>m.uuid),samePool,'travel reuses fixed buffers');
batches.dispose();assert(!scene.children.some(o=>o.isInstancedMesh));geometry.dispose();material.dispose();

for(const preset of ['Bush 1','Bush 2','Bush 3']){
 const options=variation(preset,5713),native=generateBotanical(options,'both'),understory=generateBotanical(options,'understory');
 assert.deepEqual(native.full.foliage.position,understory.full.foliage.position,'every near leaf remains intact');
 assert.deepEqual(native.far.bark.position,understory.full.bark.position,'use the native reduced twig skeleton');
 assert(understory.full.bark.index.length<native.full.bark.index.length/3);
 assert(understory.far.foliage.index.length<=native.far.foliage.index.length*.51);
 assert(understory.far.foliage.bounds.radius>understory.full.foliage.bounds.radius*.85,'compensated distant sprays retain the crown silhouette');
}
const atlas=JSON.parse(readFileSync(new URL('../src/shrub-standin-atlas.json',import.meta.url),'utf8'));
assert.equal(atlas.entries.length,6);
for(const entry of atlas.entries){
 const card=createShrubStandin(entry),source=generateBotanical(variation(entry.preset,entry.seed),'full');
 assert.equal(card.index.count/3,12,'a distant shrub must be twelve triangles, independent of its native complexity');
 const p=source.foliage.position;for(let i=0;i<p.length;i+=3)assert(Math.hypot(p[i],p[i+2])<entry.width/2,'the baked views enclose the matching full crown');
 card.computeBoundingBox();assert.equal(card.boundingBox.min.y,Math.fround(entry.bottom));assert([...card.attributes.uv.array].every(v=>v>0&&v<1));
 assert(source.foliage.index.length/card.index.count>30,'stand-ins must materially reduce geometry');card.dispose();
}
console.log('Understory: shared bounded draws, staged publication, same-frame release, travel reuse and intact close leaves passed.');
