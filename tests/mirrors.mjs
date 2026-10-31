import assert from 'node:assert/strict';
import * as THREE from 'three';
import {fitMirrorCamera,mirrorGeometry} from '../src/mirrors.js';
const w=.22,h=.06;
for(const offset of [0,.12,.4])for(const angle of [0,.3,-.5]){
 const matrix=new THREE.Matrix4().compose(new THREE.Vector3(12,4,-3),new THREE.Quaternion().setFromEuler(new THREE.Euler(.1,angle,0)),new THREE.Vector3(1,1,1));
 const eye=new THREE.Vector3(offset,.04,.65).applyMatrix4(matrix),camera=new THREE.PerspectiveCamera();camera.far=900;
 assert(fitMirrorCamera(camera,eye,matrix,w,h));
 const local=camera.position.clone().applyMatrix4(matrix.clone().invert());assert(Math.abs(local.x-offset)<1e-8);assert(Math.abs(local.z+.65)<1e-8);
 for(const [x,y,px,py] of [[w/2,-h/2,-1,-1],[-w/2,-h/2,1,-1],[w/2,h/2,-1,1]]){
  const p=new THREE.Vector3(x,y,0).applyMatrix4(matrix).project(camera);assert(Math.abs(p.x-px)<1e-7);assert(Math.abs(p.y-py)<1e-7);
 }
 // Everything behind the silver surface is clipped out of the reflection.
 const behind=new THREE.Vector3(0,0,-.01).applyMatrix4(matrix).project(camera);assert(behind.z < -1);
}
const geometry=mirrorGeometry(w,h),p=geometry.attributes.position;
for(let i=0;i<p.count;i++){assert(Math.abs(p.getX(i))<=w/2+1e-6);assert(Math.abs(p.getY(i))<=h/2+1e-6);assert(!(Math.abs(p.getX(i))>w/2-.001&&Math.abs(p.getY(i))>h/2-.001));}
console.log(JSON.stringify({passed:true,reflectedEyeCases:9,cornerProjection:'exact',nearPlane:'mirror surface',roundedAperture:true}));
