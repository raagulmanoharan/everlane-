import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {routeDistance,surveyDirections,surveyMapPath,sightlineContains,drawSurveyMap,drawCountyMap,drawSurveyBillboard} from '../src/survey-wayfinding.js';
import {createAuthoredWayfinding} from '../src/authored-approaches.js';
import * as THREE from 'three';

const slope={roadCenter:z=>z*.5,roadHeight:z=>z*.2};
assert(Math.abs(routeDistance(slope,100,-2900)-3000*Math.hypot(1,.5,.2))<1e-8,'distance must include road bends/grade');
assert.equal(routeDistance(slope,100,100),0);
for(const side of [-1,1]){
 const p={routeZ:0,side,mapCode:'NS-01'};
 const ahead=surveyDirections(slope,p,3000),back=surveyDirections(slope,p,-3000),returning=surveyDirections(slope,p,-3000,1);
 assert(ahead.ahead);assert(!back.ahead);assert(returning.ahead);
 assert.equal(ahead.turn,side===1?'RIGHT':'LEFT');assert.equal(back.turn,side===1?'LEFT':'RIGHT');assert.equal(back.turn,returning.turn);
 assert(back.headline.endsWith('BACK'));assert(back.instruction.includes('RETURN TOWARD START'));
}
assert(sightlineContains(50,50,{x:0,z:0},{x:100,z:100},20,7));
assert(!sightlineContains(150,150,{x:0,z:0},{x:100,z:100},20,7),'view corridors must stay bounded');

let text=[];const ctx=new Proxy({fillText:s=>text.push(s)}, {get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>ctx,width:0,height:0})};
let maps=0,backward=0;
for(const seed of [1,42,-379914100]){
 const w=Object.assign(Object.create(World.prototype),{seed,size:64,roadsideMetal:new THREE.MeshBasicMaterial(),pavements:{asphalt:new THREE.MeshBasicMaterial()}}),planner=w.authored();
 for(const c of planner.clues()){
  const p=planner.plan(c.siteId),d=surveyDirections(w,p,c.z);if(!d.ahead)backward++;
  assert(d.distance>=Math.abs(c.z-p.routeZ),'never use straight-line distance across bends');
  const sign=c.kind==='map'?{x:c.x+c.side*5.2,z:c.z-5}:c,eye={x:w.roadCenter(c.z+50),z:c.z+50};
  for(const t of [0,.25,.5,.75,1])assert(planner.treeExcludes(sign.x+(eye.x-sign.x)*t,sign.z+(eye.z-sign.z)*t,3),`${c.id}: maintain the reading corridor`);
  text=[];
  if(c.kind==='billboard'){
   drawSurveyBillboard(ctx,w,p,c.z,{},0);assert(text.includes(d.headline));assert(text.includes(d.instruction));continue;
  }
  const origin=sign,path=surveyMapPath(w,p,origin);
  assert.deepEqual(path.road[0],{x:w.roadCenter(origin.z),z:origin.z});
  assert.deepEqual(path.road.at(-1),{x:p.roadX,z:p.routeZ});
  assert(Math.hypot(path.access[0].x-p.roadX,path.access[0].z-p.routeZ)<w.roadHalfWidth(p.routeZ)+.01,'service route joins the actual highway edge');
  assert(Math.hypot(path.access.at(-1).x-p.x,path.access.at(-1).z-p.z)<.01,'map leads into actual destination');
  drawSurveyMap(ctx,w,p,origin);assert(text.some(t=>t.includes('YOU ARE HERE')));assert(text.some(t=>t.includes(`TURN ${surveyDirections(w,p,origin.z).turn}`)));assert(text.some(t=>t.includes(p.mapCode)));maps++;
 }
 text=[];drawCountyMap(ctx,planner.all());for(const p of planner.all())assert(text.some(t=>t.includes(p.name)));
 // Actual board geometry: no support reaches into the print; each side has
 // its own face, with the same map and no mirrored lettering.
 const wayfinding=createAuthoredWayfinding(w),c=planner.clues().find(c=>c.kind==='map'),group=new THREE.Group();group.userData.ownedGeometries=[];
 w.authoredRenderer={buildBillboard:()=>new THREE.Group()};
 wayfinding.populate(group,Math.round(c.x/64)*64,Math.round(c.z/64)*64);
 const faces=group.children.filter(o=>o.geometry?.userData.signFace&&o.geometry.parameters.width===3.4);
 assert.equal(faces.length,2);assert.equal(faces[0].material,faces[1].material);
 assert(Math.abs(faces[0].rotation.y-faces[1].rotation.y)===Math.PI);
 const mapBottom=faces[0].position.y-1.275;
 const supports=group.children.filter(o=>o.geometry?.type==='CylinderGeometry');assert(supports.length>=2);
 for(const post of supports){post.geometry.computeBoundingBox();assert(post.geometry.boundingBox.max.y<=mapBottom,'post must not cross printed content');}
 group.userData.ownedGeometries.forEach(g=>g.dispose());wayfinding.dispose();w.roadsideMetal.dispose();w.pavements.asphalt.dispose();
}
assert(backward>0,'cover signs placed beyond their destination');
console.log(JSON.stringify({passed:true,seeds:3,maps,backward,checks:['measured routes','both travel directions','actual map endpoints','tree sightlines','readable faces','support clearance']}));
