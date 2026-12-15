import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCabinMirrors} from '../src/mirrors.js';

const surfaces=Object.fromEntries(['rearMirror','leftMirror','rightMirror'].map(name=>[name,{
  center:[0,0,-1],normal:[0,0,1],u:[1,0,0],v:[0,1,0],
}]));
const scene=new THREE.Scene(),cabin=new THREE.Group(),camera=new THREE.PerspectiveCamera(70,1,.1,100);
scene.add(cabin);camera.updateProjectionMatrix();
const sun=new THREE.DirectionalLight();sun.castShadow=true;scene.add(sun);
let clearCount=0,renderCount=0,target='original';const targets=new Set();
let matrixWalks=0;const updateMatrices=scene.updateMatrixWorld.bind(scene);
scene.updateMatrixWorld=force=>{matrixWalks++;return updateMatrices(force);};
const renderer={
  autoClear:true,autoClearColor:true,autoClearDepth:true,autoClearStencil:true,
  shadowMap:{autoUpdate:true},
  getRenderTarget:()=>target,setRenderTarget:value=>{target=value;if(value?.isRenderTarget)targets.add(value);},
  clear(){clearCount++;},
  render(){renderCount++;if(this.autoClear)this.clear();},
};
function surface(def,geometry,material){
  const group=new THREE.Group();group.position.fromArray(def.center);
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3().fromArray(def.u),new THREE.Vector3().fromArray(def.v),new THREE.Vector3().fromArray(def.normal)));
  cabin.add(group);const mesh=new THREE.Mesh(geometry,material);group.add(mesh);return {group,mesh};
}
const mirrors=createCabinMirrors({surfaces,cabin,camera,renderer,scene,mobile:false,surface});
mirrors.update('cockpit');
assert.equal(renderCount,3,'all three visible reflections must render');
assert.equal(targets.size,3);
for(const target of targets){
  assert.equal(target.depthTexture.type,THREE.FloatType,'mirror depth must match MainSceneHDR, avoiding native pipeline churn');
  assert.equal(target.depthTexture.image.width,target.width);assert.equal(target.depthTexture.image.height,target.height);
  assert.equal(target.texture.type,THREE.HalfFloatType);assert.equal(target.samples,0);
}
assert.equal(clearCount,3,'default auto-clear must clear each reflection once');
assert.equal(target,'original');assert.equal(renderer.shadowMap.autoUpdate,true);
assert.equal(matrixWalks,1,'all mirror views of one pose need only one scene-transform walk');
assert.equal(scene.matrixWorldAutoUpdate,true,'the main view must keep normal scene updates');

clearCount=renderCount=0;renderer.autoClear=false;
mirrors.update('cockpit');
assert.equal(renderCount,3);assert.equal(clearCount,3,'disabled auto-clear needs an explicit clear');
clearCount=renderCount=0;renderer.autoClear=true;renderer.autoClearDepth=false;
mirrors.update('cockpit');
assert.equal(renderCount,3);assert.equal(clearCount,6,'custom clear flags retain the original full clear');
assert.equal(target,'original');assert.equal(renderer.shadowMap.autoUpdate,true);
matrixWalks=0;scene.matrixWorldAutoUpdate=false;
mirrors.update('cockpit');
assert.equal(matrixWalks,0,'caller-owned matrix scheduling must remain caller-owned');
assert.equal(scene.matrixWorldAutoUpdate,false);
scene.matrixWorldAutoUpdate=true;
const ordinaryRender=renderer.render;let attempt=0;
renderer.render=function(){if(++attempt===2)throw Error('mirror failure');return ordinaryRender.call(this);};
assert.throws(()=>mirrors.update('cockpit'),/mirror failure/);
assert.equal(scene.matrixWorldAutoUpdate,true,'a failed aperture must restore scene updates');
assert.equal(target,'original','a failed aperture must restore the render target');
assert(cabin.children.every(mesh=>mesh.visible),'a failed aperture must restore reflective surfaces');
console.log('Mirror clears passed: one default clear per render and safe custom-clear behavior.');

// Model native shadow ownership while exercising the actual mirror scope.
// This checks dispatch/restoration, not GPU output or elapsed frame timings.
let shadowRenders=0,mainCalls=0;renderer.autoClearDepth=true;
renderer.render=function(s,view){
  if(s.matrixWorldAutoUpdate)s.updateMatrixWorld();
  if(sun.shadow.autoUpdate||sun.shadow.needsUpdate){shadowRenders++;sun.shadow.map={};sun.shadow.needsUpdate=false;}
  return ordinaryRender.call(this,s,view);
};
matrixWalks=shadowRenders=renderCount=0;
const result=mirrors.update('cockpit',()=>{
  mainCalls++;assert.equal(scene.matrixWorldAutoUpdate,false);
  assert(cabin.children.every(group=>group.children.every(mesh=>mesh.visible)),'main sees every reflective surface');
  renderer.render(scene,camera);return 'main-result';
});
assert.equal(result,'main-result');assert.equal(mainCalls,1);assert.equal(renderCount,4);
assert.equal(shadowRenders,1,'same current caster set needs one shared sun map');assert.equal(matrixWalks,1);
assert.equal(scene.matrixWorldAutoUpdate,true);assert.equal(sun.shadow.autoUpdate,true);assert.equal(target,'original');
const different=new THREE.Mesh();different.castShadow=true;different.layers.set(1);scene.add(different);
shadowRenders=matrixWalks=0;mirrors.update('cockpit',()=>renderer.render(scene,camera));
assert.equal(shadowRenders,2,'a newly added mirror-only caster forces a main-view refresh');assert.equal(matrixWalks,1);
assert.throws(()=>mirrors.update('cockpit',()=>{throw Error('main failure');}),/main failure/);
assert.equal(scene.matrixWorldAutoUpdate,true);assert.equal(sun.shadow.autoUpdate,true);assert.equal(target,'original');
camera.rotation.y=Math.PI;matrixWalks=shadowRenders=0;
mirrors.update('cockpit',()=>renderer.render(scene,camera));
assert(mirrors.state.every(m=>!m.visible));assert.equal(shadowRenders,1,'no visible mirrors leaves main ownership intact');assert.equal(matrixWalks,1);
matrixWalks=shadowRenders=0;mirrors.update('third-person',()=>renderer.render(scene,camera));
assert.equal(shadowRenders,1);assert.equal(matrixWalks,1);assert.equal(scene.matrixWorldAutoUpdate,true);
scene.remove(different);different.geometry.dispose();different.material.dispose();
console.log('Whole-view scope: same/different casters, main failure, no visible mirrors and third-person dispatch passed.');

// Reduced mirror cadence must never skip the main scene or leave shadows stale.
const realClock=performance.now;let clock=0;performance.now=()=>clock;
try{
 camera.rotation.y=0;renderer.autoClearDepth=true;mirrors.setMode('cockpit');
 for(const hz of [12,20,30,60]){
  mirrors.setRefreshRate(hz);mirrors.setMode('cockpit');renderCount=0;
  mirrors.update('cockpit',()=>renderer.render(scene,camera));assert.equal(renderCount,4);
  clock+=1000/hz*.45;renderCount=shadowRenders=0;
  mirrors.update('cockpit',()=>renderer.render(scene,camera));assert.equal(renderCount,1);assert.equal(shadowRenders,1);
  clock+=1000/hz*.56;renderCount=0;
  const before=mirrors.state.map(m=>m.updates);
  for(let i=0;i<(hz<=30?3:1);i++){
    renderCount=shadowRenders=0;
    mirrors.update('cockpit',()=>renderer.render(scene,camera));
    assert.equal(renderCount,hz<=30?2:4,'cap steady-state mirror work by profile');
    assert.equal(shadowRenders,1,'each frame still supplies current shadows');
    clock+=1000/60;
  }
  assert.deepEqual(mirrors.state.map(m=>m.updates),before.map(n=>n+1),'oldest first without starving a mirror');
  camera.rotation.y=Math.PI;mirrors.update('cockpit',()=>renderer.render(scene,camera));
  camera.rotation.y=0;renderCount=0;mirrors.update('cockpit',()=>renderer.render(scene,camera));assert.equal(renderCount,4,'newly visible mirrors refresh immediately');
 }
 mirrors.setMode('third-person');mirrors.setMode('cockpit');renderCount=0;
 mirrors.update('cockpit',()=>renderer.render(scene,camera));assert.equal(renderCount,4,'camera mode switch invalidates old reflections');
 assert.throws(()=>mirrors.setRefreshRate(0));assert.throws(()=>mirrors.setRefreshRate(NaN));
}finally{performance.now=realClock;}
console.log('Adaptive mirror cadence passed: main/shadow rendering, new apertures and view transitions remain fresh.');
