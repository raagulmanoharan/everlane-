import assert from 'node:assert/strict';
import * as T from 'three';
import {compileDeparture} from '../src/render/opening-variants.js';
import {createUnderstoryBatches} from '../src/understory-batches.js';

const scene=new T.Scene(),camera=new T.PerspectiveCamera(),batches=createUnderstoryBatches(scene);
const geometry=new T.BoxGeometry(1,1,1),material=new T.MeshBasicMaterial();
const parts=[{geometry,material},{geometry,material}];
for(const variant of [3,5]){
  const tile=new T.Group();scene.add(tile);
  batches.add(tile,{kind:'shrub',variant,stages:[{high:true,parts},{high:false,parts:[parts[0]]}]},
    [{x:0,z:-70}],[new T.Matrix4().makeTranslation(0,0,-70)],{staticTransforms:true});
}
batches.update(new T.Vector3());
const plants=scene.children.filter(m=>m.isInstancedMesh);
const capture=()=>plants.map(m=>[m.visible,m.frustumCulled,m.count,m.castShadow,m.instanceMatrix.version]);
const original=capture();
assert.equal(plants.filter(m=>m.visible).length,2);
for(const fail of [true,false]){
  const task=compileDeparture({async compileAsync(){
    const forced=plants.filter(m=>!m.frustumCulled&&m.visible);
    assert.deepEqual(forced.map(m=>m.userData.departureLayout).sort(),['shrub-0','shrub-1']);
    if(fail)throw Error('context lost');
  }},scene,camera);
  if(fail)await assert.rejects(task,/context lost/);
  else await task;
  assert.deepEqual(capture(),original);
}
batches.dispose();
console.log('Distant shrub layouts compiled once, flags restored after success and loss');
