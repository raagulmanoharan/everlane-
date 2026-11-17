import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Vegetation} from '../src/vegetation.js';
import {SCENE_TIERS} from '../src/performance-policy.js';
import {detailedFoliageView,proxyFoliageView,foliageShadowView,NATIVE_TREE_LAYER} from '../src/render/foliage-views.js';
import {createMirrorShadowReuse} from '../src/render/mirror-shadow-reuse.js';
const main=new THREE.PerspectiveCamera(),mirror=new THREE.PerspectiveCamera(),sun=new THREE.DirectionalLight(),scene=new THREE.Scene();
main.layers.enable(1);mirror.layers.enable(1);detailedFoliageView(main);proxyFoliageView(mirror);foliageShadowView(sun.shadow.camera);
assert(main.layers.isEnabled(NATIVE_TREE_LAYER));assert(!mirror.layers.isEnabled(NATIVE_TREE_LAYER));assert(mirror.userData.foliageProxy);assert(main.clone().layers.isEnabled(NATIVE_TREE_LAYER),'photo clone retains native trees');
sun.castShadow=true;sun.shadow.map={};scene.add(sun);const tree=new THREE.Mesh();tree.castShadow=true;tree.layers.set(NATIVE_TREE_LAYER);scene.add(tree);
assert(tree.layers.test(sun.shadow.camera.layers),'mirror proxy never removes native shadow casters');
const reuse=createMirrorShadowReuse(scene);reuse.begin();sun.shadow.needsUpdate=false;reuse.afterRender(mirror);reuse.beforeMain(main);assert.equal(sun.shadow.autoUpdate,false);reuse.end();assert(sun.shadow.autoUpdate);
const v=Object.assign(Object.create(Vegetation.prototype),{records:new Map([['tree',{}]]),uniforms:{vegLodRange:{value:new THREE.Vector2(110,150)},vegFadeRange:{value:new THREE.Vector2(170,210)}}});
const nativeNow=performance.now;let now=0;performance.now=()=>now;
try{
 for(const tier of [3,0,2,1]){
  const target=SCENE_TIERS[tier].trees;v.setDetailRange(target);
  for(let i=0;i<1000;i++){
   const before=[...v.uniforms.vegLodRange.value,...v.uniforms.vegFadeRange.value];now+=16.667;v.updateDetailRange();
   const after=[...v.uniforms.vegLodRange.value,...v.uniforms.vegFadeRange.value];
   after.forEach((n,j)=>{assert(Math.abs(n-before[j])<=.401);assert(Math.abs(n-target[j])<=Math.abs(before[j]-target[j])+1e-8);assert(Math.abs(n-v.scheduledDetail[j])<1.01);});
   assert(after.every((n,j)=>!j||n>after[j-1]),'the complementary full/far/impostor transitions remain ordered');
  }
  assert.deepEqual([...v.uniforms.vegLodRange.value,...v.uniforms.vegFadeRange.value],target);
 }
}finally{performance.now=nativeNow;}
console.log('PASS main/photo/mirror/shadow layer coverage and continuous bidirectional tree LOD transitions.');
