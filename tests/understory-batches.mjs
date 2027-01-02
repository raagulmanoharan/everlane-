import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createUnderstoryBatches,UNDERSTORY_POOL_CAPACITY} from '../src/understory-batches.js';
import {generateBotanical} from '../src/botanical-geometry.js';
import {variation} from '../src/botanical-plan.js';
import {readFileSync} from 'node:fs';
import {createShrubStandin} from '../src/shrub-standins.js';
import {bankVisible} from '../src/world-streaming.js';

const scene=new THREE.Scene(),batches=createUnderstoryBatches(scene),geometry=new THREE.BoxGeometry(.3,.5,.3),material=new THREE.MeshStandardMaterial();
const prototype={kind:'grass',variant:0,stages:[true,false].map(high=>({high,parts:[{geometry,material}]}))};
const viewer=new THREE.Vector3(),group=new THREE.Group(),points=[{x:5,z:0},{x:30,z:0},{x:100,z:0},{x:200,z:0}],matrices=points.map(p=>new THREE.Matrix4().makeTranslation(p.x,0,p.z));
batches.add(group,prototype,points,matrices,{staticTransforms:true});batches.update(viewer);assert.equal(batches.state.activeInstances,0,'staged chunks must not reveal plants early');
scene.add(group);batches.update(viewer);assert.equal(batches.state.activeInstances,4);assert.equal(batches.state.fullInstances,2);
const meshes=scene.children.filter(o=>o.isInstancedMesh);assert.equal(meshes.length,2);assert(meshes.every(m=>m.instanceMatrix.count===UNDERSTORY_POOL_CAPACITY));
const pending=new THREE.Group(),versions=meshes.map(m=>m.instanceMatrix.version);
batches.add(pending,prototype,points,matrices,{staticTransforms:true});batches.update(viewer);
batches.release(pending);batches.update(viewer);
assert.deepEqual(meshes.map(m=>m.instanceMatrix.version),versions,'staging and cancelling an invisible tile must not upload every live shrub again');
const distant=new THREE.Group();scene.add(distant);
batches.add(distant,prototype,[{x:240,z:0}],[new THREE.Matrix4().makeTranslation(240,0,0)],{staticTransforms:true});
batches.update(viewer);
batches.release(distant);distant.removeFromParent();batches.update(viewer);
assert.deepEqual(meshes.map(m=>m.instanceMatrix.version),versions,'publishing and removing distant tiles should leave live GPU buffers alone');
batches.update(new THREE.Vector3(0,0,3));
assert.deepEqual(meshes.map(m=>m.instanceMatrix.version),versions,'movement with unchanged LODs reuses every root');
for(const m of meshes)m.instanceMatrix.clearUpdateRanges();
const appended=new THREE.Group();scene.add(appended);
batches.add(appended,prototype,[points[1]],[matrices[1]],{staticTransforms:true});batches.update(viewer);
for(const m of meshes)assert.deepEqual(m.instanceMatrix.updateRanges,[{start:32,count:16}],'upload the appended matrix only');
batches.release(appended);appended.removeFromParent();batches.update(viewer);
for(const m of meshes)assert.deepEqual(m.instanceMatrix.updateRanges,[{start:32,count:16}],'tail shrink must keep unconsumed writes');
const bank={boundingSphere:new THREE.Sphere(new THREE.Vector3(-20,50,0),12)};
assert(bankVisible(bank,{x:140,z:0},viewer,112),'near edge is still fading even though the tile centre is out of range');
assert(!bankVisible(bank,{x:145,z:0},viewer,112),'fully faded group should be culled');
const samePool=meshes.map(m=>m.uuid),other=new THREE.Group();scene.add(other);batches.add(other,prototype,points,matrices,{staticTransforms:true});batches.update(viewer);
assert.equal(batches.state.residentBatches,2,'another tile must reuse the same draw batches');assert.equal(batches.state.activeInstances,8);assert.equal(batches.state.dropped,0);
batches.release(group);group.removeFromParent();batches.update(viewer);assert.equal(batches.state.activeInstances,4,'retired roots disappear without waiting for movement');
batches.update(new THREE.Vector3(1000,0,0));assert.equal(batches.state.activeInstances,0);
batches.update(viewer);assert.equal(batches.state.activeInstances,4);assert.deepEqual(scene.children.filter(o=>o.isInstancedMesh).map(m=>m.uuid),samePool,'travel reuses fixed buffers');
// Sloped, scaled and elevated immutable roots: the cached bounds must contain
// every transformed prototype, including wind padding and movement/repacking.
const slopeGroup=new THREE.Group();scene.add(slopeGroup);
const slopePoints=Array.from({length:80},(_,i)=>({x:Math.sin(i)*140,z:Math.cos(i)*140}));
const slopeMatrices=slopePoints.map((p,i)=>new THREE.Matrix4().compose(new THREE.Vector3(p.x,i*2-50,p.z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),i*.12),new THREE.Vector3(.2+i%4,1+i%5,1)));
batches.add(slopeGroup,prototype,slopePoints,slopeMatrices,{staticTransforms:true});
for(const eye of [viewer,new THREE.Vector3(70,5,40),new THREE.Vector3(-50,60,-15),viewer]){
 batches.update(eye);
 for(const mesh of meshes){
  const high=mesh.name.endsWith('full'),expected=[...points.map((p,i)=>({p,m:matrices[i]})),...slopePoints.map((p,i)=>({p,m:slopeMatrices[i]}))].filter(({p})=>{const d=Math.hypot(p.x-eye.x,p.z-eye.z);return d<=141&&(high?d<=39:d>=21);});
  assert.equal(mesh.count,expected.length,'optimizing bounds cannot change selected roots');
  const originalBound=new THREE.Sphere().makeEmpty();
  for(let i=0;i<mesh.count;i++){
   const matrix=new THREE.Matrix4();mesh.getMatrixAt(i,matrix);
   assert.deepEqual(matrix.elements,expected[i].m.elements.map(Math.fround),'root transforms remain exact');
   const bound=geometry.boundingSphere.clone().applyMatrix4(matrix);
   originalBound.union(bound);
   assert(bound.center.distanceTo(mesh.boundingSphere.center)+bound.radius+.99<=mesh.boundingSphere.radius+1e-4,'conservative sphere encloses root and wind');
  }
  if(mesh.count){
   originalBound.radius+=1;
   assert.deepEqual(mesh.boundingSphere,originalBound,'cached bounds must be identical to the original tight union, including Float32 rounding');
  }
 }
}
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

// The low heath keeps one 3-angle form through the near/far overlap. It
// must never double up, vanish beside the camera, or enter the shadow map.
{
 const field=new THREE.Scene(),heath=createUnderstoryBatches(field),bank=new THREE.Group();
 const card=createShrubStandin(atlas.entries[4]);
 const prototype={kind:'heath',variant:4,stages:[{high:null,parts:[{geometry:card,material}]}]};
 const roots=[0,19,22,38,40,105,141,155].map(x=>({x,z:0}));
 const transforms=roots.map(p=>new THREE.Matrix4().makeTranslation(p.x,0,p.z));
 field.add(bank);heath.add(bank,prototype,roots,transforms,{staticTransforms:true});
 for(const x of [0,27,84,131,-26,8]){
   heath.update(new THREE.Vector3(x,0,0));
   const draws=field.children.filter(o=>o.isInstancedMesh);
   assert.equal(draws.length,1);assert.equal(draws[0].castShadow,false);
   assert.equal(draws[0].count,roots.filter(r=>Math.abs(r.x-x)<=141).length);
 }
 heath.release(bank);heath.update(new THREE.Vector3());
 assert.equal(heath.state.activeInstances,0);
 heath.dispose();card.dispose();
}

// Draw order deliberately differs from the streaming order. Retire the
// last group, then replace it. No retired root may survive in a front slot.
{
 const field=new THREE.Scene(),batch=createUnderstoryBatches(field);
 const form={kind:'heath',variant:1,stages:[{high:null,parts:[{geometry,material}]}]};
 function addRow(z){
  const bank=new THREE.Group(),points=Array.from({length:16},(_,x)=>({x,z}));
  field.add(bank);batch.add(bank,form,points,points.map(p=>new THREE.Matrix4().makeTranslation(p.x,0,p.z)),{staticTransforms:true});
  return bank;
 }
 addRow(50);const tail=addRow(-50);
 batch.update(viewer);
 const mesh=field.children.find(o=>o.isInstancedMesh);
 const camera=new THREE.PerspectiveCamera(64,1,.1,500);
 camera.updateMatrixWorld();
 const draw=()=>{
  mesh.onBeforeRender(null,field,camera);
  const zs=Array.from({length:mesh.count},(_,i)=>mesh.instanceMatrix.array[i*16+14]);
  mesh.onAfterRender();
  return zs;
 };
 assert.deepEqual(draw(),Array(16).fill(-50));
 const version=mesh.instanceMatrix.version;
 batch.update(new THREE.Vector3(3,0,0));
 assert.equal(mesh.instanceMatrix.version,version,'static roots stay resident');
 batch.release(tail);batch.update(viewer);
 assert.deepEqual(draw(),[],'tail retirement after frustum partition');
 const next=addRow(-61);batch.update(viewer);
 assert.deepEqual(draw(),Array(16).fill(-61));
 batch.release(next);addRow(-70);batch.update(viewer);
 assert.deepEqual(draw(),Array(16).fill(-70),'new tail overwrites only the canonical slots');
 camera.rotation.y=Math.PI;camera.updateMatrixWorld();
 assert.deepEqual(draw().sort((a,b)=>a-b),[...Array(16).fill(-70),...Array(16).fill(50)]);
 batch.dispose();
}

// Sun and eye see different ends of the same native shrub batch.
// Changing views may trim the draw but must not move the live slots.
{
 const field=new THREE.Scene(),batch=createUnderstoryBatches(field),bank=new THREE.Group();
 field.add(bank);
 const shape=new THREE.BoxGeometry(1,2,1).translate(0,1,0);
 const form={kind:'shrub',variant:2,stages:[{high:true,parts:[{geometry:shape,material}]}]};
 const plants=[-24,-16,11,22].map(z=>({x:0,z}));
 batch.add(bank,form,plants,plants.map(p=>new THREE.Matrix4().makeTranslation(0,0,p.z)),{staticTransforms:true});
 batch.update(new THREE.Vector3());
 const mesh=field.children.find(o=>o.isInstancedMesh);
 const eye=new THREE.PerspectiveCamera(55,1.8,.1,90),sun=new THREE.OrthographicCamera(-42,42,42,-42,.1,150);
 sun.position.z=70;
 const version=mesh.instanceMatrix.version;
 function draw(camera,expected){
  camera.updateMatrixWorld();
  mesh.onBeforeRender(null,field,camera);
  assert.equal(mesh.count,expected);
  mesh.onAfterRender();
  assert.equal(mesh.count,4);assert.equal(mesh.instanceMatrix.version,version);
 }
 draw(eye,2);draw(sun,4);draw(eye,2);
 eye.rotation.y=Math.PI;draw(eye,4);
 eye.rotation.y=0;eye.position.z=22;draw(eye,4);
 batch.release(bank);batch.update(new THREE.Vector3());assert.equal(mesh.count,0);
 batch.dispose();shape.dispose();
}
