import assert from 'node:assert/strict';
import * as T from 'three';
import {indexCountyView} from '../src/render/county-view.js';

const root=new T.Group(),g=new T.BufferGeometry(),mesh=new T.Mesh(g),pieces=[];
root.add(mesh);root.position.set(-8256,0,-21376);root.updateMatrixWorld();
const positions=[];
for(let z=-8;z<=8;z++)for(let x=-8;x<=8;x++){
 const start=positions.length;
 for(let i=0;i<32;i++)positions.push(x*230-50,i,z*230-64,x*230+67,i,z*230+21,x*230,i+1,z*230);
 pieces.push({x:x*230,z:z*230,data:{positions:positions.slice(start),min:[-50,0,-64],max:[67,32,21]}});
}
g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
assert.equal(indexCountyView(mesh,pieces,1500,1),positions.length/3*2);
const cam=new T.PerspectiveCamera(57,1.84,.05,48000),clip=new T.Matrix4(),frustum=new T.Frustum(),eye=new T.Vector3();
let n=0,drawn=0;
for(const backend of [T.WebGPUCoordinateSystem,T.WebGLCoordinateSystem]){
 cam.coordinateSystem=backend;cam.updateProjectionMatrix();
 for(let i=0;i<144;i++){
  cam.rotation.set(-.09,i*Math.PI/72,0,'YXZ');
  eye.set(Math.sin(i)*92,9,Math.cos(i)*90);
  cam.position.copy(root.position).add(eye);cam.updateMatrixWorld();
  mesh.onBeforeRender(null,null,cam);
  const version=g.index.version;
  mesh.onBeforeRender(null,null,cam);
  assert.equal(g.index.version,version,'stable view should never re-upload indices');
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(root.matrixWorld),backend);
  const slots=g.index.array.subarray(0,g.drawRange.count);
  const keep=new Set();
  for(let j=0;j<slots.length;j+=96){
   keep.add(slots[j]/96);
   for(let k=1;k<96;k++)assert.equal(slots[j+k],slots[j]+k);
   if(j)assert(slots[j]>slots[j-1]);
  }
  for(let j=0;j<pieces.length;j++){
   if(keep.has(j))continue;
   const {x,z}=pieces[j],box=new T.Box3(new T.Vector3(x-51,-1,z-65),new T.Vector3(x+68,33,z+22));
   assert(box.distanceToPoint(eye)>1500||!frustum.intersectsBox(box));
  }
  drawn+=slots.length/3;n+=positions.length/9;
 }
}
mesh.onBeforeRender(null,null,new T.ArrayCamera());
assert.equal(g.drawRange.count,positions.length/3);
console.log({views:288,fixtureTriangles:n,submitted:drawn});

// A detailed tile replaces only its own proxy triangles. Removal restores
// those indices without camera movement or rebuilding material batches.
{
 const owners=new Float32Array(g.attributes.position.count*2);
 for(let i=0;i<owners.length;i+=12)owners[i]=owners[i+2]=owners[i+4]=1;
 g.setAttribute('proxyOwner',new T.BufferAttribute(owners,2));
 const world={nearCoverageOrigin:new T.Vector2(),nearCoverageData:new Uint8Array(16),gridSize:2,nearCoverage:{version:0}};
 indexCountyView(mesh,pieces,1500,1,world);
 mesh.onBeforeRender(null,null,cam);
 const original=g.index.array.slice(0,g.drawRange.count);
 assert(original.length>0);
 world.nearCoverageData[4]=255;world.nearCoverage.version++;
 mesh.onBeforeRender(null,null,cam);
 assert.deepEqual(g.index.array.slice(0,g.drawRange.count),original.filter(i=>i%6>=3));
 world.nearCoverageData[4]=0;world.nearCoverage.version++;
 mesh.onBeforeRender(null,null,cam);
 assert.deepEqual(g.index.array.slice(0,g.drawRange.count),original);
}

// Two large street fronts share a tile with the camera in the middle.
// Keep the exact triangle order on either side when the player looks back.
{
 const view=new T.BufferGeometry(),street=new T.Mesh(view),eye=new T.PerspectiveCamera(65,1,.1,500);
 const p=[],ranges=[];
 for(const z of [-25,25]){
  for(let j=0;j<192;j++)p.push(-1,0,z,1,0,z,0,1,z);
  ranges.push({min:[-1,0,z],max:[1,1,z],length:576});
 }
 view.setAttribute('position',new T.Float32BufferAttribute(p,3));
 const pieces=ranges.map(r=>({x:0,z:0,data:{positions:p.slice(0,1728),ranges:[r]}}));
 indexCountyView(street,pieces,500,0);
 for(const reverse of [false,true,false]){
  eye.rotation.y=reverse?Math.PI:0;eye.updateMatrixWorld();
  street.onBeforeRender(null,null,eye);
  assert.equal(view.drawRange.count,576);
  assert.deepEqual([...view.index.array.slice(0,576)],Array.from({length:576},(_,i)=>i+(reverse?576:0)));
 }
}
