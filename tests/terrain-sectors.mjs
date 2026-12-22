import assert from 'node:assert/strict';
import * as THREE from 'three';
import {terrainSectors} from '../src/terrain-sectors.js';
import {finishBuild} from '../src/cooperative.js';

for(const n of [192,256]){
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
