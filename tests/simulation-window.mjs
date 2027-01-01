import assert from 'node:assert/strict';
import {simulationWindow} from '../src/simulation-window.js';
import {driveSeconds} from '../src/vehicle-pose.js';
import {fitStaticBounds} from '../src/render/static-bounds.js';
import {Mesh,PlaneGeometry,MeshBasicMaterial,PerspectiveCamera,Frustum,Matrix4} from 'three';
const clock=simulationWindow();
for(const rate of [15,20,30,60,90,120]){
 for(let i=1;i<32;i++){
  let sum=0;
  for(let k=1;k<=i;k++)sum+=clock.advance(k/rate,k===i);
  assert(Math.abs(sum-driveSeconds(i/rate))<1e-9);
 }
}
assert.equal(clock.advance(1/60,false),1/60);
clock.reset();
assert.equal(clock.advance(1/60,true),1/60);
const mesh=new Mesh(new PlaneGeometry(140,2),new MeshBasicMaterial());
const camera=new PerspectiveCamera(70,2,.1,800);
const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().copy(camera.projectionMatrix));
mesh.position.z=6;mesh.updateMatrixWorld();
assert(mesh.intersectsFrustum(frustum));
fitStaticBounds(mesh);
assert(!mesh.intersectsFrustum(frustum));
mesh.rotation.y=Math.PI/3;mesh.updateMatrixWorld();
assert(mesh.intersectsFrustum(frustum));
mesh.rotation.y=0;mesh.position.z=-30;mesh.updateMatrixWorld();
assert(mesh.intersectsFrustum(frustum));
console.log('Fixed-step consumption across skipped submissions and rotated bounds passed');
