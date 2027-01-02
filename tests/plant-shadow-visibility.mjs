import assert from 'node:assert/strict';
import * as T from 'three';
import {createUnderstoryBatches} from '../src/understory-batches.js';
const scene=new T.Scene(),batch=createUnderstoryBatches(scene);
const view=new T.PerspectiveCamera(60,1.6,.1,500),sun=new T.OrthographicCamera(-50,50,50,-50,.1,100);
sun.position.z=50;
const geometry=new T.BoxGeometry(.3,.6,.3);
const prototype={kind:'test',variant:0,stages:[{high:true,parts:[{geometry,material:new T.MeshBasicMaterial()}]}]};
let roots=[];
function tile(n,offset){
  const group=new T.Group(),points=Array.from({length:n},(_,i)=>({x:(i+offset)/100,z:(12+i*.1)*(i%2?1:-1)}));
  scene.add(group);batch.add(group,prototype,points,points.map(p=>new T.Matrix4().makeTranslation(p.x,0,p.z)),{staticTransforms:true});
  roots.push(...points);
  return group;
}
const early=tile(8,0),late=tile(32,8);
const mesh=scene.children.find(o=>o.isInstancedMesh);
function draw(camera,yaw=0){
  camera.rotation.y=yaw;camera.updateMatrixWorld();
  mesh.onBeforeRender(null,scene,camera);
  const seen=[];
  for(let i=0;i<mesh.count;i++)seen.push(Math.round(100*mesh.instanceMatrix.array[i*16+12]));
  mesh.onAfterRender();assert.equal(mesh.count,roots.length);
  const ids=roots.map(p=>Math.round(p.x*100));
  assert.equal(new Set(seen).size,seen.length);
  for(const [i,id] of ids.entries())if(camera===sun||roots[i].z*Math.cos(yaw)<0)
    assert(seen.includes(id),'lost root '+id);
  if(camera===sun)assert.equal(seen.length,roots.length);
  return seen.length;
}
batch.update(new T.Vector3());
assert(draw(view)<roots.length);
draw(sun);draw(view,Math.PI);draw(sun);
view.position.z=3;draw(view,Math.PI);draw(sun);
batch.release(late);roots.length=8;batch.update(new T.Vector3());
draw(view);draw(sun);
tile(22,100);batch.update(new T.Vector3());draw(view);draw(sun);
batch.release(early);roots.splice(0,8);batch.update(new T.Vector3());draw(view);draw(sun);
batch.dispose();
console.log('Camera turns, sunlight, translation, retirement and sparse repopulation passed');
