import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCabinMirrors} from '../src/mirrors.js';

const surfaces=Object.fromEntries(['rearMirror','leftMirror','rightMirror'].map(name=>[name,{
  center:[0,0,-1],normal:[0,0,1],u:[1,0,0],v:[0,1,0],
}]));
const scene=new THREE.Scene(),cabin=new THREE.Group(),camera=new THREE.PerspectiveCamera(70,1,.1,100);
scene.add(cabin);camera.updateProjectionMatrix();
let clearCount=0,renderCount=0,target='original';
const renderer={
  autoClear:true,autoClearColor:true,autoClearDepth:true,autoClearStencil:true,
  shadowMap:{autoUpdate:true},
  getRenderTarget:()=>target,setRenderTarget:value=>{target=value;},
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
assert.equal(clearCount,3,'default auto-clear must clear each reflection once');
assert.equal(target,'original');assert.equal(renderer.shadowMap.autoUpdate,true);

clearCount=renderCount=0;renderer.autoClear=false;
mirrors.update('cockpit');
assert.equal(renderCount,3);assert.equal(clearCount,3,'disabled auto-clear needs an explicit clear');
clearCount=renderCount=0;renderer.autoClear=true;renderer.autoClearDepth=false;
mirrors.update('cockpit');
assert.equal(renderCount,3);assert.equal(clearCount,6,'custom clear flags retain the original full clear');
assert.equal(target,'original');assert.equal(renderer.shadowMap.autoUpdate,true);
console.log('Mirror clears passed: one default clear per render and safe custom-clear behavior.');
