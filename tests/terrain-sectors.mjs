import assert from 'node:assert/strict';
import * as THREE from 'three';
import {terrainSectors} from '../src/terrain-sectors.js';
import {finishBuild} from '../src/cooperative.js';

for(const n of [128,192,256]){
 const grid=new THREE.PlaneGeometry(8192,8192,n,n);
 grid.rotateX(-Math.PI/2);
 const source=grid.index.array.slice(),p=grid.attributes.position;
 const {group,updateBounds}=terrainSectors(grid,new THREE.MeshBasicMaterial());
 let offset=0;
 const faces=new Set();
 for(const {geometry:g} of group.children){
  assert.equal(g.index,grid.index);
  assert.equal(g.attributes.position,p);
  assert.equal(g.drawRange.start,offset);
  offset+=g.drawRange.count;
 }
 assert.equal(offset,source.length);
 for(let i=0;i<source.length;i+=3)faces.add(source[i]+','+source[i+1]+','+source[i+2]);
 for(let i=0;i<source.length;i+=3)assert(faces.delete(grid.index.array.slice(i,i+3).join(',')));
 assert.equal(faces.size,0);
 for(const scale of [100,700]){
  for(let i=0;i<p.count;i++)p.setY(i,Math.sin(i*.21)*scale);
  finishBuild(updateBounds());
  const point=new THREE.Vector3();
  for(const {geometry:g} of group.children){
   for(let j=g.drawRange.start;j<g.drawRange.start+g.drawRange.count;j++){
    assert(g.boundingSphere.containsPoint(point.fromBufferAttribute(p,g.index.getX(j))));
   }
  }
 }
 let disposed=0;
 for(const m of group.children)m.geometry.addEventListener('dispose',()=>disposed++);
 grid.dispose();
 assert.equal(disposed,group.children.length);
}
console.log('Every terrain face covered once with shared storage and conservative bounds on reuse');

// Check both sides of every triangle edge. A missed midpoint would leave
// a T-junction even if the total area and the outer silhouette looked right.
for(const seam of [8,16]){
 const n=64,row=n+1,grid=new THREE.PlaneGeometry(n,n,n,n);
 grid.rotateX(-Math.PI/2);
 const index=grid.index,p=grid.attributes.position;
 const {group,updateBounds}=terrainSectors(grid,new THREE.MeshBasicMaterial(),{error:1.2,seam});
 const x=i=>i%row,z=i=>Math.floor(i/row);
 for(const peak of [row*17+15,row*47+49,null]){
  for(let i=0;i<p.count;i++)p.setY(i,.1*x(i)+.05*z(i)+(i===peak?18:0));
  const elevations=p.array.slice();
  finishBuild(updateBounds());
  assert.deepEqual(p.array,elevations);
  const used=new Set(),edges=new Map();
  let cursor=0,area=0;
  for(const {geometry:g} of group.children){
   assert.equal(g.index,index);
   assert.equal(g.drawRange.start,cursor);
   assert(g.drawRange.count>0);
   const end=cursor+g.drawRange.count;
   for(;cursor<end;cursor+=3){
    const [a,b,c]=index.array.subarray(cursor,cursor+3);
    const twice=(z(b)-z(a))*(x(c)-x(a))-(x(b)-x(a))*(z(c)-z(a));
    assert(twice>0);
    area+=twice;
    for(const [i,j] of [[a,b],[b,c],[c,a]]){
     used.add(i);
     const key=Math.min(i,j)*p.count+Math.max(i,j);
     edges.set(key,(edges.get(key)??0)+1);
    }
   }
  }
  assert.equal(area,2*n*n);
  assert(cursor<index.count*.65);
  assert.deepEqual(index.updateRanges,[{start:0,count:cursor}]);
  if(peak!==null)assert(used.has(peak));
  for(let i=0;i<p.count;i++)if(x(i)%seam===0||z(i)%seam===0)assert(used.has(i));
  for(const [key,count] of edges){
   const a=Math.floor(key/p.count),b=key%p.count;
   const outside=[x,z].some(f=>f(a)===f(b)&&(f(a)===0||f(a)===n));
   assert.equal(count,outside?1:2,'unpaired edge '+a+'–'+b);
  }
 }
 grid.dispose();
}
console.log('Phone terrain retains ridges, area, winding, seams and buffer identity on rebuild');

// Test the actual submitted ranges against a reference per-face frustum
// check. Reuse the same buffers after each rebuild and each mirror turn.
for(const mode of [null,{error:.35,seam:8},{error:4,seam:16}]){
 const n=64,grid=new THREE.PlaneGeometry(2048,2048,n,n);
 grid.rotateX(-Math.PI/2);
 const {group,updateBounds}=terrainSectors(grid,new THREE.MeshBasicMaterial(),mode);
 group.position.set(-24425,0,-58547);group.updateMatrixWorld();
 const camera=new THREE.PerspectiveCamera(61,16/9,.045,48000);
 const clip=new THREE.Matrix4(),frustum=new THREE.Frustum(),bounds=new THREE.Box3(),point=new THREE.Vector3();
 const p=grid.attributes.position;
 let tested=0;
 for(let i=0;i<16;i++){
  if(!(i%4)){
   for(let j=0;j<p.count;j++)p.setY(j,Math.sin(j*.046+i)*15+Math.sin(j*.002)*67);
   finishBuild(updateBounds());
  }
  camera.coordinateSystem=i%2?THREE.WebGPUCoordinateSystem:THREE.WebGLCoordinateSystem;
  camera.position.copy(group.position).add(new THREE.Vector3(i*53-410,50,145));
  camera.rotation.set(-.11,i*.43,.04,'YXZ');
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
  for(const mesh of group.children){
   const g=mesh.geometry,range={...g.drawRange};
   mesh.onBeforeRender(null,null,camera);
   const {start,count}=g.drawRange;
   assert(start>=range.start&&start+count<=range.start+range.count);
   for(let j=range.start;j<range.start+range.count;j+=3){
    if(j>=start&&j<start+count)continue;
    bounds.makeEmpty();
    for(let k=0;k<3;k++)bounds.expandByPoint(point.fromBufferAttribute(p,g.index.getX(j+k)).applyMatrix4(mesh.matrixWorld));
    assert(!frustum.intersectsBox(bounds),'trimmed a potentially visible face');
    tested++;
   }
   mesh.onAfterRender();
   assert.deepEqual(g.drawRange,range);
  }
 }
 assert(tested>10000);
 grid.dispose();
}
console.log('Per-camera clipping preserves all potentially visible faces after terrain reuse');

// The detailed ring publishes separately. Every omitted triangle must
// lie wholly inside its new hole or outside the actual camera frustum.
{
 const grid=new THREE.PlaneGeometry(8192,8192,128,128);
 grid.rotateX(-Math.PI/2);
 const hole=new THREE.Vector4();
 const {group,updateBounds}=terrainSectors(grid,new THREE.MeshBasicMaterial(),{error:1,seam:8},hole);
 group.position.set(-24400,0,-58700);group.updateMatrixWorld();
 finishBuild(updateBounds());
 const camera=new THREE.PerspectiveCamera(58,16/9,.1,40000);
 const p=grid.attributes.position,point=new THREE.Vector3(),bounds=new THREE.Box3();
 let interior=0;
 for(let i=0;i<24;i++){
   const x=group.position.x+Math.sin(i*.5)*370,z=group.position.z+Math.cos(i*.5)*420;
   hole.set(x-1536,z-1536,x+1536,z+1536);
   camera.position.set(x,90,z);camera.rotation.set(-.16,i*.29,0,'YXZ');
   camera.coordinateSystem=i%2?THREE.WebGLCoordinateSystem:THREE.WebGPUCoordinateSystem;
   camera.updateProjectionMatrix();camera.updateMatrixWorld();
   const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
   for(const mesh of group.children){
     const {geometry:g}=mesh,full={...g.drawRange};
     mesh.onBeforeRender(null,null,camera);
     const {start,count}=g.drawRange;
     for(let j=full.start;j<full.start+full.count;j+=3){
       if(j>=start&&j<start+count)continue;
       bounds.makeEmpty();
       for(let k=0;k<3;k++)bounds.expandByPoint(point.fromBufferAttribute(p,g.index.getX(j+k)).applyMatrix4(mesh.matrixWorld));
       if(!frustum.intersectsBox(bounds))continue;
       assert(bounds.min.x>hole.x&&bounds.min.z>hole.y&&bounds.max.x<hole.z&&bounds.max.z<hole.w);
       interior++;
     }
     mesh.onAfterRender();assert.deepEqual(g.drawRange,full);
   }
 }
 assert(interior>0);
 grid.dispose();
 console.log({coveredFaces:interior});
}
