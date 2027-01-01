import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BotanicalBatches} from '../src/botanical-runtime.js';
import {createUnderstoryBatches} from '../src/understory-batches.js';
const shape=new THREE.BoxGeometry(),material=new THREE.MeshStandardMaterial(),scene=new THREE.Scene();
const data={position:shape.attributes.position.array,normal:shape.attributes.normal.array,uv:shape.attributes.uv.array,index:shape.index.array};
const pages=new BotanicalBatches(scene);
const put=x=>pages.add(data,material,new THREE.Matrix4().makeTranslation(x,0,0),true);
const a=put(-80),b=put(-100);
assert.equal(a.pool,b.pool);
const mesh=a.pool.mesh;
assert(mesh.frustumCulled);
pages.visible(a,false);
assert(mesh.visible);
pages.visible(b,false);
assert(!mesh.visible);
pages.remove(a);
const c=put(4900);
assert.equal(c.pool,b.pool);
assert(mesh.visible);
for(const x of [-100,4900])assert(mesh.boundingSphere.containsPoint(new THREE.Vector3(x,0,0)));
pages.remove(c);
assert(!mesh.visible);
pages.visible(b,true);
assert(mesh.visible);
pages.remove(b);
assert(!mesh.parent);

const plants=createUnderstoryBatches(scene,{shadows:false});
const group=new THREE.Group();scene.add(group);
const points=Array.from({length:32},(_,i)=>({x:0,z:i%2===0?-20:20}));
plants.add(group,{kind:'fern',variant:0,stages:[{high:true,parts:[{geometry:shape,material}]}]},
 points,points.map(p=>new THREE.Matrix4().makeTranslation(0,0,p.z)),{staticTransforms:true});
plants.update(new THREE.Vector3());
const field=scene.children.find(m=>m.isInstancedMesh);
assert(!field.castShadow);
const eye=new THREE.PerspectiveCamera(50,1,.1,100);
for(const turn of [0,Math.PI]){
 eye.rotation.y=turn;eye.updateMatrixWorld();
 field.onBeforeRender(null,scene,eye);
 assert.equal(field.count,turn===0?16:32);
 field.onAfterRender();
 assert.equal(field.count,32);
}
plants.dispose();
console.log('Recycling and hiding pages preserves bounds and live roots. Reverse camera restores all plants.');
