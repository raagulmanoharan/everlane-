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
