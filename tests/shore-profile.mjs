import assert from 'node:assert/strict';
import {AUTHORED_DISCOVERY_BY_ID as sites} from '../src/authored-discovery-plans.js';
import {islandShelf,shoreCut,shoreDepth} from '../src/shore-profile.js';
import {basinSurface} from '../src/authored-site-streaming.js';

// Include the engineered regional-road harbour as well as the two template
// basins. It is wider and shallower than the unadapted layout.
for(const [name,override] of [['keeper_pier'],['reservoir_steps'],['keeper_pier',{x:-19,z:77,rx:292,rz:153}]]){
 const base=sites[name].waterLayout,w=override?{...base,basin:override}:base,b=w.basin,surface=basinSurface(w,{id:name,c:.6,s:.8});
 const landmark=surface.attributes.waterLandmark;
 const light=name==='keeper_pier';
 const {position,waterDepth,normal}=surface.attributes;
 assert.equal(waterDepth.count,position.count);
 assert(surface.index.count<=2500*3);
 let deep=0,shallow=0;
 for(let i=0;i<position.count;i++){
   assert(normal.getY(i)>.999);
   const x=position.getX(i)+b.x,z=position.getZ(i)+b.z;
   const d=waterDepth.getX(i);
   const dx=(light?14:20)-x,dz=(light?79:48)-z;
   assert(Math.abs(landmark.getX(i)-(.6*dx+.8*dz))<.0001);
   assert(Math.abs(landmark.getY(i)-(.6*dz-.8*dx))<.0001);
   assert(Math.abs(shoreDepth(w,x,z)-d)<1e-5);
   if(d>8)deep++;else if(d>0&&d<6)shallow++;
 }
 assert(deep>300&&shallow>36);
 // A shaped coast has variable-radius waterlines. The water mesh always
 // finishes on dry ground, and the level of the driving terrace is untouched.
 const samples=[];
 for(let a=-1.55;a<=1.55;a+=.025){
  let outer=0;
  for(let r=0;r<=1.015;r+=.003){
   const x=b.x+b.rx*r*Math.sin(a),z=b.z+b.rz*r*Math.cos(a);
   if(shoreDepth(w,x,z)>0)outer=r;
   assert(shoreCut(w,x,z)>=0&&shoreCut(w,x,z)<=1);
  }
  assert(outer>.55&&outer<.99);
  samples.push(outer);
 }
 const range=Math.min(b.rx,b.rz)*(Math.max(...samples)-Math.min(...samples));
 assert(range>30);
 for(const island of w.islands)assert.equal(islandShelf(island,island.x,island.z),1);
 for(let row=position.count-125;row<position.count;row++){
  // The rim hides in dry land. Otherwise a second arc appears from above.
  const x=position.getX(row)+b.x,z=position.getZ(row)+b.z;
  assert.equal(shoreDepth(w,x,z),0);
 }
 for(let x=-50;x<=50;x+=5)assert.equal(shoreCut(w,x,w.shoreZ),0);
 console.log(name,{triangles:surface.index.count/3,shallow,deep,shoreRangeMetres:+range.toFixed(1)});
 surface.dispose();
}
