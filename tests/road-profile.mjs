import assert from 'node:assert/strict';
import * as THREE from 'three';
import {highwayCrossSection,highwaySurfaceAt,buildHighwayProfile} from '../src/road-profile.js';
import {createPhysics} from '../src/physics.js';
const base={size:64,roadHalfWidth:()=>8.1,roadCenter:z=>Math.sin(z/240)*12,roadHeight:z=>Math.sin(z/150)*2,groundHeightAt:()=>0};
const finish=g=>{let r;do{r=g.next();}while(!r.done);return r.value;};
for(const z of [-160,-32,32,224]){
 const world={...base,roadMaterial:new THREE.MeshStandardMaterial(),vergeMaterial:new THREE.MeshStandardMaterial()},groups=[];
 for(const center of [z-32,z+32]){const group=new THREE.Group();group.userData.ownedGeometries=[];finish(buildHighwayProfile(world,0,center,group));groups.push(group);}
 const [a,b]=groups.map(g=>g.children[0].geometry.attributes.position);
 for(let k=0;k<9;k++)for(let c=0;c<3;c++)assert(Math.abs(a.array[(a.count-9+k)*3+c]+(c===2?z-32:0)-b.array[k*3+c]-(c===2?z+32:0))<1e-5,'road stations join at chunk boundary');
 const points=highwayCrossSection(world,z);assert(points[4][1]>points[1][1]+.09,'centre drains to edges');assert(points[1][1]>points[0][1]+.08,'compacted asphalt has actual edge thickness');
 for(let k=1;k<points.length;k++){const [a,b]=[points[k-1],points[k]];assert(b[0]>a[0]);assert(Math.abs((b[1]-a[1])/(b[0]-a[0]))<.45,'bevel remains driveable');assert(Math.abs(highwaySurfaceAt(world,(a[0]+b[0])/2,z)-(a[1]+b[1])/2)<1e-8,'surface query matches the collision/render strip');}
 assert(groups.every(g=>g.children.length===1&&g.children[0].geometry.index.count===1536),'same single road batch, bounded 512 triangles per chunk');
 for(const g of groups)g.children[0].geometry.dispose();world.roadMaterial.dispose();world.vergeMaterial.dispose();
}
const bridge={...base,bridgeAt:z=>z>=0&&z<=100?{start:0,end:100}:null};
for(const z of [0,20,100])for(const p of highwayCrossSection(bridge,z))assert(Math.abs(p[1]-base.roadHeight(z)-.06)<1e-8,'bridge deck stays flush');
let previous=highwayCrossSection(bridge,-21)[4][1]-base.roadHeight(-21);
for(let z=-20;z<=0;z+=.5){const current=highwayCrossSection(bridge,z)[4][1]-base.roadHeight(z);assert(Math.abs(current-previous)<.007,'bridge approach has no step');previous=current;}
const flat={heightAt:()=>0,roadCenter:()=>0,roadHalfWidth:()=>8.1,roadHeight:()=>0};flat.highwayProfile=z=>highwayCrossSection(flat,z);
for(const x of [0,7.6,8.35]){
 const physics=await createPhysics(flat,x,0);
 try{
  for(let i=0;i<240;i++)physics.step(1/60,new Set());
  for(let i=0;i<4;i++)if(physics.vehicle.wheelIsInContact(i)){
   const point=physics.vehicle.wheelContactPoint(i),section=highwayCrossSection(flat,point.z);
   // The authored road edge is ragged in Z. A fixed 8.38 m cutoff incorrectly
   // calls a supported wheel 'off road' when the actual bevel extends farther.
   const onProfile=point.x>=section[0][0]&&point.x<=section.at(-1)[0];
   const expected=onProfile?highwaySurfaceAt(flat,point.x,point.z):0;
   assert(Math.abs(point.y-expected)<.025,`real tyre contact follows the raised surface at ${x}`);
  }
  assert(physics.audioState().wheels.filter(w=>w.contact).length>=3,'car stays supported across bevel');
 }finally{physics.dispose();}
}
console.log('Road profiles: crown, tapered edge, shared chunk seams, bridge transitions, bounded batches and actual Jolt tyre contacts passed.');
