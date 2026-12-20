import assert from 'node:assert/strict';
import * as T from 'three';
import {installPlantVisibility} from '../src/render/plant-visibility.js';
import {markDirtyPrefix} from '../src/render/upload-ranges.js';

let tested=0,submitted=0,total=0;
const size=2048;
for(const colored of [false,true]){
 const geo=new T.BoxGeometry(1.2,1,.8);
 const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial(),size);
 const camera=new T.PerspectiveCamera(58,16/9,.045,48000);
 camera.coordinateSystem=T.WebGPUCoordinateSystem;
 const mat=new T.Matrix4(),frustum=new T.Frustum(),clip=new T.Matrix4(),b=new T.Sphere();
 const rgb=new T.Color(),origin=new T.Vector3(-30501,35,-43084),out=new T.Vector3(),a=mesh.instanceMatrix;
 const source=[];
 for(let i=0;i<size;i++){
  mat.makeRotationY(i*3.51).scale(out.set(.4+i%6*.3,1.3,.45));
  mat.setPosition(origin.x+i%64-32,origin.y+Math.sin(i)-1,origin.z+(i>>6)*2-32);
  mesh.setMatrixAt(i,mat);if(colored)mesh.setColorAt(i,rgb.setRGB(i,0,0));
  source.push(a.array.slice(i*16,i*16+16));
 }
 installPlantVisibility(mesh);
 function draw(yaw,dx=0,fov=58,aspect=16/9){
  camera.rotation.set(-.09,yaw,.02,'YXZ');camera.position.copy(origin);camera.position.x+=dx;
  camera.fov=fov;camera.aspect=aspect;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
  mesh.onBeforeRender(null,null,camera);
  const count=mesh.count;
  for(let i=count;i<size;i++){
   mesh.getMatrixAt(i,mat);
   b.copy(geo.boundingSphere).applyMatrix4(mat);b.radius+=.42;
   assert(!frustum.intersectsSphere(b),'hidden instance can enter the frame');
   tested++;
  }
  mesh.onAfterRender();assert.equal(mesh.count,size);
  return count;
 }
 total+=size;
 const c=draw(0);assert(c<size*.65);submitted+=c;
 const ver=a.version;
 for(let i=-10;i<=10;i++)draw(.01*i,.21*i);
 for(const yaw of [Math.PI*.5,-2.5,Math.PI])assert.equal(draw(yaw),size);
 assert.equal(draw(0,4),size);assert.equal(draw(0,0,82,.5),size);
 assert.equal(draw(0),c);assert.equal(a.version,ver,'head turns must not upload buffers');
 markDirtyPrefix(a,size*16);
 assert(draw(Math.PI)<size*.65);
 mesh.castShadow=true;assert.equal(draw(Math.PI),size);
 const used=new Set();
 for(let i=0;i<size;i++){
  mesh.getMatrixAt(i,mat);
  const id=colored?mesh.getColorAt(i,rgb)??rgb:null;
  const k=colored?id.r:Math.round(mat.elements[12]-origin.x+32)+64*Math.round((mat.elements[14]-origin.z+32)/2);
  assert.deepEqual(source[k],a.array.subarray(16*i,16*i+16));used.add(k);
 }
 assert.equal(used.size,size);
}
console.log({tested,submitted,total});
