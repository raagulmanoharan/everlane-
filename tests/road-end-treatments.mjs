import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {roadCells,worldRoadPoint} from '../src/destination-road-network.js';
import {roadEndFinish,roadContactSurface} from '../src/road-endings.js';
import {createMuddyPullOff} from '../src/road-finish-material.js';
import {createRoadsidePlanner} from '../src/roadside.js';
import {drivingSurfaceAt} from '../src/driving-surfaces.js';
import {buildAuthoredApproaches} from '../src/authored-approaches.js';

const planner=createRoadsidePlanner('gentle-bend',{regionAt:()=>({}),heightAt:()=>0,roadCenter:()=>0,roadHeight:()=>0,curvatureAt:()=>1/400,accessAt:(side,z)=>side===1&&z>10&&z<20});
for(const side of [-1,1])for(let z=-300;z<300;z+=2){const access=side===1&&z>=10&&z<20;assert.equal(planner.sample(side,z).kind,access?'none':'guardrail','gentle bends retain rails except actual junction mouths');}
let sites=0,tails=0,aprons=0;
for(const seed of [42,1,-379914100]){
 const world=Object.assign(Object.create(World.prototype),{seed,size:64});
 for(const plan of world.authored().all()){
  sites++;const degree=new Map();for(const arc of plan.journey.graph.edges)for(const id of [arc.from,arc.to])degree.set(id,(degree.get(id)||0)+1);
  for(const node of plan.journey.nodes)if(degree.get(node.id)===1&&node.kind!=='highway'){
   const edge=plan.journey.edges.find(e=>e.to===node.id);
   // The booth photo bays share a painted parking apron. They are a
   // graph leaf but the lane must stay paved right up to the markings.
   if(plan.id==='echo_underpass'&&edge?.id==='photo'){
    assert.equal(edge.role,'return-apron');assert.equal(edge.surface,'asphalt');
    assert(!edge.mudEnd);assert.deepEqual(roadEndFinish(edge,edge.length),[0,1]);
    const end=edge.points.at(-1),q=worldRoadPoint(plan,end.x,end.z);
    assert.equal(drivingSurfaceAt(world,{x:q.x,y:end.y+.055,z:q.z}),'asphalt','booth bay contact must remain paved');
    aprons++;continue;
   }
   assert(edge?.mudEnd,`${plan.id}: every intentional dead end must finish in mud`);tails++;
   assert.deepEqual(roadEndFinish(edge,0),[0,1]);assert.deepEqual(roadEndFinish(edge,edge.length),[1,0]);
   let previous=0;for(let s=0;s<=edge.length;s+=.2){const [mud,coverage]=roadEndFinish(edge,s);assert(mud>=previous&&mud<=1&&coverage>=0&&coverage<=1);assert(mud-previous<.13);previous=mud;}
   assert.equal(roadContactSurface(edge,edge.length),'dirt');const end=edge.points.at(-1),q=worldRoadPoint(plan,end.x,end.z);
   assert.equal(drivingSurfaceAt(world,{x:q.x,y:end.y+.055,z:q.z}),'dirt','tyre contact agrees with the muddy road end');
  }
  for(const edge of plan.journey.edges)if(['main','campus','exit'].includes(edge.role))assert(!edge.mudEnd,'through roads never get a false dead end');
  for(const cell of roadCells(plan))if(cell.finish){assert(cell.structure!=='deck');assert(cell.finish.flat().every(Number.isFinite));}
 }
}
assert.equal(sites,36);assert.equal(aprons,3);assert.equal(tails,39);
const ground={groundHeightAt:(x,z)=>3+x*.04+z*.02},patch=createMuddyPullOff(ground,100,-200,13,24,64,-192),a=patch.attributes;
for(let i=0;i<a.position.count;i++){const x=a.position.getX(i)+64,z=a.position.getZ(i)-192;assert(Math.abs(a.position.getY(i)-ground.groundHeightAt(x,z)-.025)<1e-5);assert(a.normal.getY(i)>.99);assert.equal(a.roadFinish.getX(i),1);}
assert(a.roadFinish.array.some((v,i)=>i%2&&v===0),'the ragged boundary fades into soil');assert(patch.index.count/3<200);patch.dispose();
// The old rectangular photo-stop overlay must not survive behind the new tail.
const material=new THREE.MeshStandardMaterial(),oldGravel=new THREE.MeshStandardMaterial(),mud=new THREE.MeshStandardMaterial();
const fixture={id:'finish-fixture',x:0,z:0,c:1,s:0,angle:.4,width:30,depth:30,journey:{edges:[],fixtures:{boxes:[{x:0,z:0,w:18,d:13,h:.04,y:.025,angle:.2,material:'gravel',solid:false}],trees:[],lights:[],wires:[]}}};
const mock={...ground,authored:()=>({near:()=>[fixture]}),pavements:{asphalt:material,concrete:material},terminalRoadMaterial:mud,journeyGravel:oldGravel};
const group=new THREE.Group();group.userData.ownedGeometries=[];for(const _ of buildAuthoredApproaches(mock,group,0,0)){}
assert.equal(group.children.length,1);assert.equal(group.children[0].material,mud,'photo-stop soil uses the wet irregular treatment');
assert(group.children[0].geometry.attributes.roadFinish,'photo-stop soil needs feathered coverage, not a rectangular slab');
for(const g of group.userData.ownedGeometries)g.dispose();for(const m of [material,oldGravel,mud])m.dispose();
console.log(JSON.stringify({passed:true,sites,muddyDeadEnds:tails,aprons,gentleBendProtection:true,groundedPullOffs:true,matchingContactSurface:true}));
