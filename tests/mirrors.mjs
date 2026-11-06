import assert from 'node:assert/strict';
import * as THREE from 'three';
import {fitMirrorCamera,mirrorGeometry} from '../src/mirrors.js';
const w=.22,h=.06;
for(const coordinateSystem of [THREE.WebGLCoordinateSystem,THREE.WebGPUCoordinateSystem])for(const offset of [0,.12,.4])for(const angle of [0,.3,-.5]){
 const matrix=new THREE.Matrix4().compose(new THREE.Vector3(12,4,-3),new THREE.Quaternion().setFromEuler(new THREE.Euler(.1,angle,0)),new THREE.Vector3(1,1,1));
 const eye=new THREE.Vector3(offset,.04,.65).applyMatrix4(matrix),camera=new THREE.PerspectiveCamera();camera.far=900;camera.coordinateSystem=coordinateSystem;
 assert(fitMirrorCamera(camera,eye,matrix,w,h));
 const local=camera.position.clone().applyMatrix4(matrix.clone().invert());assert(Math.abs(local.x-offset)<1e-8);assert(Math.abs(local.z+.65)<1e-8);
 for(const [x,y,px,py] of [[w/2,-h/2,-1,-1],[-w/2,-h/2,1,-1],[w/2,h/2,-1,1]]){
  const p=new THREE.Vector3(x,y,0).applyMatrix4(matrix).project(camera);assert(Math.abs(p.x-px)<1e-7);assert(Math.abs(p.y-py)<1e-7);
 }
 // Everything behind the silver surface is clipped out of the reflection.
 const behind=new THREE.Vector3(0,0,-.01).applyMatrix4(matrix).project(camera);assert(behind.z < (coordinateSystem===THREE.WebGPUCoordinateSystem?0:-1));
 const nearPoint=new THREE.Vector3(0,0,-camera.near).applyMatrix4(camera.matrixWorld).project(camera);
 assert(Math.abs(nearPoint.z-(coordinateSystem===THREE.WebGPUCoordinateSystem?0:-1))<1e-7,'off-axis mirror near plane must use the selected backend clip depth');
}
const geometry=mirrorGeometry(w,h),p=geometry.attributes.position;
for(let i=0;i<p.count;i++){assert(Math.abs(p.getX(i))<=w/2+1e-6);assert(Math.abs(p.getY(i))<=h/2+1e-6);assert(!(Math.abs(p.getX(i))>w/2-.001&&Math.abs(p.getY(i))>h/2-.001));}
console.log(JSON.stringify({passed:true,reflectedEyeCases:18,cornerProjection:'exact',nearPlane:'mirror surface',roundedAperture:true}));

// Each fitted glass boundary must retain the actual model's asymmetric rim.
const {fittedMirrorSurface}=await import('../src/mirrors.js');
const {mirrorApertures}=await import('../src/mirror-apertures.js');
const {readFileSync}=await import('node:fs');
const {surfaces}=JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url)));
for(const name of Object.keys(mirrorApertures)){
 const original=surfaces[name],fit=fittedMirrorSurface(original,name),p=fit.geometry.attributes.position,uv=fit.geometry.attributes.uv;
 const offset=new THREE.Vector3().fromArray(fit.def.center).sub(new THREE.Vector3().fromArray(original.center));
 const dx=offset.dot(new THREE.Vector3().fromArray(original.u)),dy=offset.dot(new THREE.Vector3().fromArray(original.v));
 for(let i=0;i<p.count;i++){
  assert(mirrorApertures[name].some(v=>Math.hypot(v[0]-p.getX(i)-dx,v[1]-p.getY(i)-dy,v[2]-p.getZ(i))<1e-6),'glass must match a measured rim vertex');
  assert(uv.getX(i)>=-1e-6&&uv.getX(i)<=1+1e-6&&uv.getY(i)>=-1e-6&&uv.getY(i)<=1+1e-6);
 }
 fit.geometry.dispose();
}
console.log('All three mirror apertures match the measured model rims.');
