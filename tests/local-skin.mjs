import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {localizeSkin} from '../src/local-skin.js';

// Compare to Three's unmodified attached skinning using the real driver GLB.
// An offset/scaled model root is deliberate: rebasing just the bones must not
// apply the imported model's scale and seated translation a second time.
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const bytes=fs.readFileSync('public/assets/anonymous-driver/model.glb');
const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
async function actor(local){
 const {scene:root}=await new GLTFLoader().parseAsync(buffer,'');
 const anchor=new THREE.Group();anchor.add(root);
 root.position.set(-.4,.3,-.5);root.rotation.y=.7;root.scale.setScalar(.01);
 const meshes=[];root.traverse(o=>{if(o.isSkinnedMesh)meshes.push(o);});
 anchor.updateMatrixWorld(true);
 if(local)localizeSkin(root,anchor);
 return {anchor,root,meshes};
}
const reference=await actor(false),candidate=await actor(true);
let maxWorldError=0,maxGpuError=0,cases=0,maxPaletteTranslation=0;
for(const position of [[0,0,0],[-19358,74,-55381],[30000,-50,28000]])for(const rotation of [[0,0,0],[.12,2.1,-.15]])for(const scale of [[1,1,1],[1.2,1,.8]]){
 for(const a of [reference,candidate]){
  // Reference stays at the origin: packed weights are not exactly sum=1, so
  // even default CPU skinning leaks large translations into weighted positions.
  a.anchor.position.set(...(a===reference?[0,0,0]:position));a.anchor.rotation.set(...rotation);a.anchor.scale.set(...scale);a.anchor.updateMatrixWorld(true);
  for(const mesh of a.meshes)mesh.skeleton.update();
 }
 for(let m=0;m<candidate.meshes.length;m++){
  const a=reference.meshes[m],b=candidate.meshes[m],positions=b.geometry.attributes.position;
  for(let index=0;index<positions.count;index+=Math.max(1,Math.floor(positions.count/100))){
   const expected=a.getVertexPosition(index,new THREE.Vector3()).applyMatrix4(a.matrixWorld).add(new THREE.Vector3(...position));
   const actual=b.getVertexPosition(index,new THREE.Vector3()).applyMatrix4(b.matrixWorld);
   const error=actual.distanceTo(expected);maxWorldError=Math.max(maxWorldError,error);
   assert(error<1e-7,`CPU skinned world position must preserve the original Three pose: ${JSON.stringify({error,m,index,position,rotation,scale,actual,expected})}`);
   const base=new THREE.Vector3().fromBufferAttribute(positions,index).applyMatrix4(b.bindMatrix),sum=new THREE.Vector3();
   const indices=new THREE.Vector4().fromBufferAttribute(b.geometry.attributes.skinIndex,index),weights=new THREE.Vector4().fromBufferAttribute(b.geometry.attributes.skinWeight,index);
   for(let k=0;k<4;k++){
    const matrix=new THREE.Matrix4().fromArray(b.skeleton.boneMatrices,indices.getComponent(k)*16);
    maxPaletteTranslation=Math.max(maxPaletteTranslation,...matrix.elements.slice(12,15).map(Math.abs));
    sum.addScaledVector(base.clone().applyMatrix4(matrix),weights.getComponent(k));
   }
   sum.applyMatrix4(b.bindMatrixInverse).applyMatrix4(b.matrixWorld);
   maxGpuError=Math.max(maxGpuError,sum.distanceTo(expected));
   assert(sum.distanceTo(expected)<.0001,'uploaded float32 palette keeps submillimetre accuracy');cases++;
  }
 }
}
assert(maxPaletteTranslation<100,'uploaded bones never contain county-scale translations');
console.log(JSON.stringify({passed:true,cases,maxWorldError,maxGpuError,maxPaletteTranslation}));
