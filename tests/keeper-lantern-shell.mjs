import assert from 'node:assert/strict';
import * as THREE from 'three';
import {keeperLanternGeometry,KEEPER_LANTERN as spec} from '../src/keeper-pier-details.js';

const cx=14,cz=79,epsilon=.00001;
const [glazing,trim]=[true,false].map(lit=>keeperLanternGeometry(cx,cz,lit));
let tris=0;
for(const g of [glazing,trim]){
 const p=g.getAttribute('position'),n=g.getAttribute('normal');
 assert.equal(g.getAttribute('uv').count,p.count);
 assert.equal(p.count%4,0,'indexed quads retain flat facet normals');
 assert.equal(g.index.count*2,p.count*3,'two triangles per facet');
 tris+=g.index.count/3;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)-cx,z=p.getZ(i)-cz;
  assert(Math.abs(Math.hypot(x,z)-spec.radius)<epsilon);
  assert(n.getX(i)*x+n.getZ(i)*z>spec.radius*.97,'each facet faces outward');
  assert(Math.abs(n.getY(i))<epsilon,'no visible glowing caps');
 }
}
for(const [g,low,high] of [[glazing,spec.lensBase,spec.lensTop],[trim,spec.sill,spec.roof]]){
 g.computeBoundingBox();
 assert(Math.abs(g.boundingBox.min.y-low)<epsilon);
 assert(Math.abs(g.boundingBox.max.y-high)<epsilon);
}
const oldLantern=new THREE.CylinderGeometry(3.8,3.8,4.4,32);
assert(tris<oldLantern.index.count/3,'must not add submitted triangles');
assert.equal(tris,spec.panes*6);
for(const g of [glazing,trim,oldLantern])g.dispose();
console.log({passed:true,oldTriangles:128,lanternTriangles:tris,passes:'outward facets, continuous sill/roof alignment, native UVs, no geometric caps'});
