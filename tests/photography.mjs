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
const targets={...post.targets},stages=[...post.composer.passes];
for(let i=0;i<20;i++){
  post.setPhoto({focusDistance:20,focalLength:50,fStop:2.8,frame:{x:.2,y:.12,width:.6,height:.76}});
  assert.equal(post.state.depthOfField.focusDistance,20);
  assert.equal(post.state.depthOfField.photo,true);
  assert.equal(post.state.motionBlur.enabled,false,'a still must not inherit driving smear');
  post.setPhoto({focusDistance:100});
  assert.equal(post.state.depthOfField.focusDistance,100);
  post.resize(3840,2880);
  assert.deepEqual(post.state.softOcclusion.resolution,[720,540],'photo export preserves AO budget');
  assert(post.state.volumetricFog.resolution[0]<=480 && post.state.volumetricFog.resolution[1]<=270,'photo does not uncap volume work');
  post.resize(1440,900);
  post.setPhoto(null);
  assert.equal(post.state.depthOfField.photo,false);
  assert.equal(post.state.motionBlur.enabled,true);
  assert.deepEqual(post.targets,targets,'repeated focus/resize must reuse owned targets');
  assert.deepEqual(post.composer.passes,stages,'mode transitions must not accumulate optical stages');
}
post.dispose();
console.log('Photography: matching optical framing, hardware-bounded 11 MP export, repeated entry/exit and target reuse passed.');
