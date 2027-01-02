import assert from 'node:assert/strict';
import * as THREE from 'three';
import {installGrassRows} from '../src/render/grass-rows.js';

const viewer={value:new THREE.Vector3()},camera=new THREE.PerspectiveCamera(55,1.9,.1,1400);
const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial(),800);
const points=[],radius=82,rows=installGrassRows(mesh,20,viewer,radius);
let tested=0,trimmed=0;
for(let move=0;move<4;move++){
  rows.reset();points.length=0;
  mesh.position.set(-24500+64*move,38,-51000);
  mesh.updateMatrixWorld();
  for(let row=0;row<20;row++){
    if((row+move)%7===0)continue;
    for(let x=-15;x<=15;x++){
      const point=new THREE.Vector3(x,Math.sin(x*.2)*4,1.5*row-15);
      rows.include(row,points.length,...point.toArray());
      points.push(point.add(mesh.position));
    }
  }
  mesh.count=points.length;
  const data=mesh.instanceMatrix.array.slice(),ver=mesh.instanceMatrix.version;
  for(let k=0;k<80;k++){
    camera.coordinateSystem=k%2?THREE.WebGLCoordinateSystem:THREE.WebGPUCoordinateSystem;
    camera.position.copy(mesh.position).add(new THREE.Vector3(Math.cos(k)*22,2,Math.sin(k)*55));
    viewer.value.copy(camera.position).addScalar(k%3?0:65);
    camera.rotation.set(-.14,k*.45,0,'YXZ');camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const clip=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const frustum=new THREE.Frustum().setFromProjectionMatrix(clip,camera.coordinateSystem);
    mesh.onBeforeRender(null,null,camera);
    for(let i=mesh.count;i<points.length;i++){
      const p=points[i];
      assert(Math.hypot(p.x-viewer.value.x,p.z-viewer.value.z)>radius||
        !frustum.intersectsSphere(new THREE.Sphere(p,6)),'discarded a visible plant');
      trimmed++;
    }
    tested+=points.length;
    mesh.onAfterRender();assert.equal(mesh.count,points.length);
  }
  assert.deepEqual(mesh.instanceMatrix.array,data);
  assert.equal(mesh.instanceMatrix.version,ver);
}
assert(trimmed>tested*.15);
console.log({tested,trimmed});
