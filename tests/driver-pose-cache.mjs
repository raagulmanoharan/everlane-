import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createDriver} from '../src/driver.js';

// Parse the real sealed mesh/skin/bone data. Embedded image decoding is stubbed:
// this checks skeletal geometry and visibility, not textures or raster output.
const bytes=fs.readFileSync(new URL('../public/assets/anonymous-driver/model.glb',import.meta.url));
const document=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
assert(!document.animations?.length,'pose reuse requires the sealed, unanimated rig');
const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
const steering=JSON.parse(fs.readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url))).steering;
const load=GLTFLoader.prototype.loadAsync,self=globalThis.self,bitmap=globalThis.createImageBitmap;
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
GLTFLoader.prototype.loadAsync=function(url){assert.equal(url,'/assets/anonymous-driver/model.glb?v=2.0.0');return this.parseAsync(data,'');};
const unitVectors=THREE.Quaternion.prototype.setFromUnitVectors;
let rotations=0;
THREE.Quaternion.prototype.setFromUnitVectors=function(...args){rotations++;return unitVectors.apply(this,args);};
const actors=[];
async function actor(){
 const scene=new THREE.Scene(),cabin=new THREE.Group(),camera=new THREE.PerspectiveCamera();scene.add(cabin,camera);
 const driver=await createDriver({cabin,camera,steering}),bones=[];
 driver.root.traverse(o=>{if(o.isBone)bones.push(o);});
 assert.equal(bones.length,80);const value={scene,cabin,camera,driver,bones};actors.push(value);return value;
}
const matrixError=(a,b)=>Math.max(...a.elements.map((value,i)=>Math.abs(value-b.elements[i])));
const quaternionError=(a,b)=>Math.min(Math.max(...a.toArray().map((v,i)=>Math.abs(v-b.toArray()[i]))),Math.max(...a.toArray().map((v,i)=>Math.abs(v+b.toArray()[i]))));
// Compose independently of stale matrixWorld fields, so the cache path cannot
// pass by waiting for the renderer or a later scene traversal to repair them.
function worldMatrices(root){
 const matrices=new Map();
 function visit(node,parent){const local=new THREE.Matrix4().compose(node.position,node.quaternion,node.scale),world=parent.clone().multiply(local);matrices.set(node,world);for(const child of node.children)visit(child,world);}
 visit(root,new THREE.Matrix4());return matrices;
}
let maximumMatrixError=0,maximumQuaternionError=0,maximumGripErrorDifference=0,cases=0;
try{
 const cached=await actor(),solved=await actor();
 const poses=[[0,0,0,0,0,0],[250,25,-1000,.13,.8,-.08],[-30000,700,28000,-.25,2.4,.3],[12000,-20,5000,.8,-2.8,-.7],[0,0,0,0,Math.PI,0]];
 for(const angle of [0,.6,.6,-.6,-.6,1.4,1.4,-1.4,-1.4,0,-0,0])for(const pose of poses){
  for(const a of [cached,solved]){a.cabin.position.set(...pose.slice(0,3));a.cabin.rotation.set(...pose.slice(3));a.camera.position.set(pose[0]+5,pose[1]+2,pose[2]+5);a.driver.setViewMode(cases%2?'third-person':'cockpit');}
  // The reference deliberately changes angle first, forcing a new exact IK
  // solve at the requested angle rather than sharing the cached branch.
  solved.driver.update(angle+.125);solved.driver.update(angle);solved.scene.updateMatrixWorld(true);
  cached.driver.update(angle);cached.scene.updateMatrixWorld(true);
  for(let i=0;i<cached.bones.length;i++){
   const m=matrixError(cached.bones[i].matrixWorld,solved.bones[i].matrixWorld),q=quaternionError(cached.bones[i].quaternion,solved.bones[i].quaternion);
   maximumMatrixError=Math.max(maximumMatrixError,m);maximumQuaternionError=Math.max(maximumQuaternionError,q);
   assert(m<1e-6,'rigid-invariant world pose stays within one micrometre of a fresh solve');
   assert(q<2e-6,'local orientation stays within the original world-space solver rounding');
  }
  const grip=cached.driver.state.handErrors,reference=solved.driver.state.handErrors;
  assert(grip.every(error=>error<.025),'hands keep the original rim-contact tolerance');
  maximumGripErrorDifference=Math.max(maximumGripErrorDifference,...grip.map((v,i)=>Math.abs(v-reference[i])));
  assert.equal(cached.camera.layers.mask,solved.camera.layers.mask);cases++;
 }

 // Cached local pose still updates every world bone without any scene walk.
 cached.driver.update(.6);rotations=0;cached.cabin.position.set(30000,100,-28000);cached.cabin.rotation.set(.18,.7,-.12);cached.driver.update(.6);
 assert.equal(rotations,0,'identical steering under a rigid move needs no arm solve');
 const expected=worldMatrices(cached.scene);
 for(const bone of cached.bones)assert(matrixError(bone.matrixWorld,expected.get(bone))<1e-8,'standalone repeat refreshes every bone immediately');
 const head=cached.driver.root.getObjectByName('Bip01_Head');
 cached.driver.setViewMode('third-person');cached.camera.position.copy(head.getWorldPosition(new THREE.Vector3()));cached.driver.update(.6);assert(!cached.camera.layers.isEnabled(1),'camera near the head remains hidden with a cached arm pose');
 cached.camera.position.x+=2;cached.driver.update(.6);assert(cached.camera.layers.isEnabled(1),'camera movement still updates head visibility');
 cached.driver.setViewMode('cockpit');cached.driver.update(.6);assert(!cached.camera.layers.isEnabled(1));

 // Scale, reflection and shear retain the old solver. Returning to a rigid
 // transform must solve once before it can reuse a pose again.
 for(const scale of [[1.2,1,1],[1,1.1,1],[-1,1,1]]){
  cached.cabin.scale.set(...scale);rotations=0;cached.driver.update(.6);assert.equal(rotations,4);
  rotations=0;cached.driver.update(.6);assert.equal(rotations,4,'non-rigid repeats never reuse an old pose');
  solved.cabin.position.copy(cached.cabin.position);solved.cabin.quaternion.copy(cached.cabin.quaternion);solved.cabin.scale.copy(cached.cabin.scale);
  solved.driver.update(.725);solved.driver.update(.6);solved.scene.updateMatrixWorld(true);cached.scene.updateMatrixWorld(true);
  for(let i=0;i<cached.bones.length;i++)assert(matrixError(cached.bones[i].matrixWorld,solved.bones[i].matrixWorld)<1e-8,'non-rigid fallback preserves a fresh solve');
  cached.cabin.scale.set(1,1,1);rotations=0;cached.driver.update(.6);assert.equal(rotations,4,'non-rigid fallback invalidates the prior rigid pose');
  rotations=0;cached.driver.update(.6);assert.equal(rotations,0);
 }
 cached.cabin.matrixAutoUpdate=false;cached.cabin.matrix.identity();cached.cabin.matrix.elements[4]=.1;cached.cabin.matrixWorldNeedsUpdate=true;rotations=0;cached.driver.update(.6);assert.equal(rotations,4,'a skewed ancestor is not treated as a rigid rotation');
 cached.cabin.matrixAutoUpdate=true;rotations=0;cached.driver.update(.6);assert.equal(rotations,4);rotations=0;cached.driver.update(.6);assert.equal(rotations,0);
 const tiny=.6+Number.EPSILON;rotations=0;cached.driver.update(tiny);assert.equal(rotations,4,'tiny steering changes are not rounded away');
 // The arm cache must not stall the face or let the grip drift in a turn.
 {
 const live=await actor(),bone=name=>live.bones.find(b=>b.name.replaceAll(' ','_')==='Bip01_'+name);
 const head=bone('Head'),lid=bone('REyeBlinkTop'),open=lid.position.clone(),start=head.quaternion.clone();
 live.driver.update(.5);rotations=0;
 const hand=bone('R_Hand'),grip=hand.matrixWorld.clone();
 for(let i=0;i<147;i++)live.driver.update(.5,.02,{forwardG:-.7,rightG:.5});
 assert(head.quaternion.angleTo(start)>.1,'gaze follows the turn');
 assert(lid.position.distanceTo(open)>1e-5,'the eyelid closes at 2.94 seconds');
 live.driver.update(.5,.15);
 assert(lid.position.distanceTo(open)<1e-8);
 assert.equal(rotations,0);assert(matrixError(hand.matrixWorld,grip)<1e-8);
 const looking=head.quaternion.clone();
 live.driver.update(.5,0,null,null,0,1);
 assert(head.quaternion.angleTo(looking)>.58,'stopped driver looks across the cabin');
 assert(matrixError(hand.matrixWorld,grip)<1e-8);
 live.driver.update(.5,0);
 assert(head.quaternion.angleTo(looking)<1e-6,'driver returns to the road');
 const barrel=new THREE.Object3D();
 barrel.position.set(.157,.831,-.66);
 const thumb=bone('L_Finger02'),finger=bone('L_Finger22');
 const lock=new THREE.Vector3(0,0,.028).add(barrel.position);
 for(let i=0;i<=30;i++){
  barrel.rotation.z=.43-1.26*Math.min(i/15,1)+.7*Math.max(0,(i-15)/15);
  live.driver.update(.5,1/60,null,barrel,1);
  const center=thumb.getWorldPosition(new THREE.Vector3()).lerp(finger.getWorldPosition(new THREE.Vector3()),.5);
  assert(center.distanceTo(lock)<.012,'working glove follows the key '+center.distanceTo(lock));
  assert(matrixError(hand.matrixWorld,grip)<1e-8);
 }
 live.driver.update(.5);
 assert(matrixError(hand.matrixWorld,grip)<1e-8);
 }
 console.log(JSON.stringify({passed:true,bones:80,rigidCases:cases,maximumMatrixError,maximumQuaternionError,maximumGripErrorDifference,checks:['exact-angle cache','real rig fresh-solve parity','immediate world matrices','live grip error','live head visibility','gaze, blink and grip','passenger glance and key grip','non-rigid fallback and invalidation'],hardwareFpsMeasured:false}));
}finally{
 GLTFLoader.prototype.loadAsync=load;THREE.Quaternion.prototype.setFromUnitVectors=unitVectors;
 if(self===undefined)delete globalThis.self;else globalThis.self=self;
 if(bitmap===undefined)delete globalThis.createImageBitmap;else globalThis.createImageBitmap=bitmap;
 for(const {driver}of actors){
  driver.root.traverse(o=>{
   if(!o.isMesh)return;
   o.geometry.dispose();
   for(const material of Array.isArray(o.material)?o.material:[o.material]){
    for(const value of Object.values(material))if(value?.isTexture)value.dispose();
    material.dispose();
   }
  });
  driver.root.removeFromParent();
 }
}
