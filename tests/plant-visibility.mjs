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

// A remote camera or a stale grass anchor must immediately restore the
// complete set, independently of the normal turn and movement guards.
{
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),40);
 const camera=new T.PerspectiveCamera(60,1,.1,500);
 camera.updateMatrixWorld();
 const viewer={value:new T.Vector3()};
 for(let i=0;i<40;i++)mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(0,0,-i-1));
 installPlantVisibility(mesh,{viewer,range:30});
 function count(z){
  viewer.value.z=z;
  mesh.onBeforeRender(null,null,camera);
  const submitted=mesh.count;
  for(let i=submitted;i<40;i++)assert(Math.abs(mesh.instanceMatrix.array[i*16+14]-z)>30);
  mesh.onAfterRender();
  assert.equal(mesh.count,40);
  return submitted;
 }
 assert.equal(count(0),32);
 const version=mesh.instanceMatrix.version;
 assert.equal(count(-2.5),32);
 assert.equal(count(-2.6),40);
 assert.equal(count(-8),40);
 assert.equal(count(0),32);
 assert.equal(mesh.instanceMatrix.version,version);
}

// A stationary pool must follow a moving camera without any new roots
// arriving. Preserve the original sparse slots for the next writer.
{
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),80);
 const camera=new T.PerspectiveCamera(60,1,.1,500);
 for(let i=0;i<80;i++){
   mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(i%2?0:100,0,-20));
   mesh.setColorAt(i,new T.Color(i/80,.1,.2));
 }
 const source=mesh.instanceMatrix.array.slice(),colors=mesh.instanceColor.array.slice();
 const restore=installPlantVisibility(mesh,{partial:true});
 for(const x of [0,100,0,100]){
   camera.position.x=x;
   camera.updateMatrixWorld();
   mesh.onBeforeRender(null,null,camera);
   assert.equal(mesh.count,40);
   for(let i=0;i<mesh.count;i++)assert.equal(mesh.instanceMatrix.array[i*16+12],x);
   mesh.onAfterRender();
 }
 restore();
 assert.deepEqual(mesh.instanceMatrix.array,source);
 assert.deepEqual(mesh.instanceColor.array,colors);
}
