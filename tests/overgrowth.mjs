import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {planUndergrowth,UNDERGROWTH_LIMIT,lotVegetationExcludes,undergrowthAllowed} from '../src/overgrowth.js';
import {buildGrassCover,GRASS_CAPACITY} from '../src/grass-cover.js';
import {finishBuild} from '../src/cooperative.js';
import {sitePoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';

const flat={seed:42,size:64,roadCenter:()=>0,roadHalfWidth:()=>8,forestAt:()=>0,nearbyLotsAt:()=>[],authored:()=>({detailAllowed:()=>false}),boundary:()=>({offset:x=>x}),ruralFieldAt:()=>({type:'farmland',weight:1}),groundcoverExcludes:()=>false,neighborhoodLaneAt:()=>0,waterAt:()=>false,liminalExcludes:()=>false,branchExcludes:()=>false,siteAt:()=>({active:false}),matrix:new THREE.Matrix4(),acquireGrass:n=>new THREE.InstancedMesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial(),n),recycleGrass(){}};
const cells=[0,64,128],points=cells.flatMap(x=>{
 const a=finishBuild(planUndergrowth(flat,x,0));assert.deepEqual(a,finishBuild(planUndergrowth(flat,x,0)));
 assert(a.length<=UNDERGROWTH_LIMIT);assert(a.filter(p=>p.kind==='shrub').length<=6);assert(a.every(p=>p.x>=x-32&&p.x<x+32&&p.z>=-32&&p.z<32));return a;
});
assert(points.length>200,'open country must have mixed undergrowth without any forest requirement');
assert.equal(new Set(points.map(p=>`${p.x},${p.z}`)).size,points.length,'chunk boundaries cannot double-plant roots');
for(const kind of ['grass','fern','shrub'])assert(points.some(p=>p.kind===kind));
assert(points.every(p=>Math.abs(p.x)>9.5),'the usable highway remains clear');
assert.equal(finishBuild(planUndergrowth({...flat,waterAt:()=>true},64,0)).length,0);
assert.equal(finishBuild(planUndergrowth(flat,1024,0)).length,0,'off-road traversal cannot expand the planting corridor indefinitely');
const ground=new THREE.PlaneGeometry(64,64,16,16);ground.rotateX(-Math.PI/2);
const counts={};for(const type of ['farmland','barren','pasture']){
 const w={...flat,ruralFieldAt:()=>({type,weight:1})},mesh=finishBuild(buildGrassCover(w,ground,1,0));
 assert(mesh.count<GRASS_CAPACITY);assert(mesh.count>GRASS_CAPACITY*.987,'all flat soils, including barren and abandoned fields, must retain continuous root coverage');counts[type]=mesh.count;
 mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
}
ground.dispose();
// A rotated property: lawns and grading shoulders are growable; doors, drives,
// water, detached sheds and overhead structures have their own real footprints.
const lot={x:30,z:-20,angle:.7,offset:30,near:10,far:50,width:10,depth:8,lotHalfWidth:18,housing:{parts:[{role:'entry_path',x:0,z:-10,w:1.2,d:12}]},colliders:[{center:[0,3,0],halfExtents:[5,3,4]},{center:[9,2,8],halfExtents:[2,2,3]},{center:[10,5,-10],halfExtents:[4,.2,4]}]};
const local=(x,z)=>[lot.x+x*Math.cos(lot.angle)+z*Math.sin(lot.angle),lot.z-x*Math.sin(lot.angle)+z*Math.cos(lot.angle)];
for(const p of [[0,0],[0,-10],[9,8]])assert(lotVegetationExcludes(lot,...local(...p)));
for(const p of [[8,0],[10,-10],[-12,9]])assert(!lotVegetationExcludes(lot,...local(...p)));

const world=Object.assign(Object.create(World.prototype),{seed:-379914100,size:64}),sites=[];
for(const p of world.authored().all()){
 let planted=0;
 for(const side of [-1,1]){
  const q=sitePoint(p,side*(p.width/2+12),-p.depth/2+10),ox=Math.round(q.x/64)*64,oz=Math.round(q.z/64)*64;
  const plants=finishBuild(planUndergrowth(world,ox,oz));planted+=plants.length;assert(plants.length<=UNDERGROWTH_LIMIT);
  for(const root of plants){assert(!world.waterAt(root.x,root.z));assert(!world.authored().groundcoverExcludes(root.x,root.z,.5));}
 }
 for(const e of p.journey.edges)for(const t of [.05,.35,.65,.95]){const lane=sampleJourney(p,e.id,t),q=sitePoint(p,lane.x,lane.z);assert(!undergrowthAllowed(world,q.x,q.z),'all discovery driving lanes remain unplanted');assert(world.authored().groundcoverExcludes(q.x,q.z,.15),'continuous low cover must also respect every lane');}
 assert(planted>0,`${p.id}: reserved tree sightlines must not erase all low growth`);sites.push({id:p.id,planted});
}
const report={passed:true,openCountryPlants:points.length,grassPerTile:counts,cap:UNDERGROWTH_LIMIT,sites};
writeFileSync('artifacts/overgrowth-placement.json',JSON.stringify(report,null,2));console.log(report);
