import assert from 'node:assert/strict';
import * as THREE from 'three';
import {photoFov,finderFov,captureSize} from '../src/photo-optics.js';
import {createPostProcessing} from '../src/postprocessing.js';

// A photographed ray at a frame edge must have the same angle in preview/export.
for(const focalLength of [28,35,50,85]){
  const preview=Math.tan(THREE.MathUtils.degToRad(finderFov(focalLength)/2))*.76;
  const sensor=Math.tan(THREE.MathUtils.degToRad(photoFov(focalLength)/2));
  assert(Math.abs(preview-sensor)<1e-12);
}
assert.deepEqual(captureSize(16384),{width:3840,height:2880});
assert.deepEqual(captureSize(4096,2048),{width:2048,height:1536});
const renderer={getPixelRatio:()=>1,getSize:t=>t.set(1440,900)},camera=new THREE.PerspectiveCamera(70,1.6,.045,1900);
const post=createPostProcessing(renderer,new THREE.Scene(),camera,{width:1440,height:900});
const drivingPasses=[...post.composer.passes],target1=post.composer.renderTarget1,target2=post.composer.renderTarget2;
for(let i=0;i<20;i++){
  post.setPhoto({focusDistance:20,focalLength:50,fStop:2.8,frame:{x:.2,y:.12,width:.6,height:.76}});
  const optics=post.composer.passes.find(p=>p.material?.name==='WayfarerOptics');assert.equal(optics.material.name,'WayfarerOptics');
  assert.equal(optics.uniforms.focusDistance.value,20);assert.equal(drivingPasses.find(p=>p.uniforms?.motionAmount).enabled,false);
  assert.equal(post.state.depthOfField.photo,true);assert.equal(post.composer.passes.length,drivingPasses.length+1);
  post.setPhoto({focusDistance:100});assert.equal(post.composer.passes.length,drivingPasses.length+1,'focus changes must not insert duplicate passes');
  post.resize(3840,2880);assert.deepEqual(post.state.softOcclusion.resolution,[720,540],'photo export preserves AO budget');post.resize(1440,900);
  post.setPhoto(null);assert.deepEqual(post.composer.passes,drivingPasses);assert.equal(drivingPasses.find(p=>p.uniforms?.motionAmount).enabled,true);
  assert.equal(post.composer.renderTarget1,target1);assert.equal(post.composer.renderTarget2,target2,'capture reuses the composer, without orphaning targets');
}
post.dispose();
console.log('Photography: matching optical framing, hardware-bounded 11 MP export, repeated entry/exit and target reuse passed.');
