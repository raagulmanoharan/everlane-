import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {routeDistance,surveyDirections,surveyMapPath,sightlineContains,drawSurveyMap,drawCountyMap,drawSurveyBillboard,surveyEntrance} from '../src/survey-wayfinding.js';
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

let text=[],strokes=[],strokePoints=[];
const ctx=new Proxy({fillText:s=>text.push(s),beginPath:()=>{strokePoints=[];},moveTo:(x,y)=>strokePoints.push([x,y]),lineTo:(x,y)=>strokePoints.push([x,y]),stroke(){strokes.push({color:this.strokeStyle,width:this.lineWidth,points:[...strokePoints]});}}, {get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>ctx,width:0,height:0})};
// A non-monotonic through route and sideways spur cannot be represented by the
// old single local-Z access curve. All three must survive plotting unchanged.
const straight={roadCenter:()=>0,roadHeight:()=>0},fixture={id:'map-fixture',name:'Network fixture',mapCode:'NS-99',routeZ:-100,side:1,x:100,z:-300,c:0,s:1,forecourt:{x:0,z:-20},approachLength:230,journey:{label:'Inlet loop',junctions:[{x:10,z:-100,routeZ:-100},{x:10,z:-420,routeZ:-420}],edges:[
 {id:'main',role:'main',points:[{x:-200,z:-90},{x:-100,z:-40},{x:0,z:-20}]},
 {id:'exit',role:'exit',points:[{x:0,z:-20},{x:80,z:-40},{x:120,z:-90}]},
 {id:'view',role:'view',points:[{x:-100,z:-40},{x:-80,z:30}]},
]}};
const fixturePath=surveyMapPath(straight,fixture,{x:12,z:50});
assert.deepEqual(fixturePath.routes.map(e=>e.id),['main','exit','view']);
assert.deepEqual(fixturePath.routes.find(e=>e.id==='exit').points.at(-1),{x:10,z:-420});
assert.deepEqual(fixturePath.routes.find(e=>e.id==='view').points.at(-1),{x:130,z:-220});
assert.deepEqual(fixturePath.destination,{x:80,z:-300});
assert.equal(fixturePath.continuations[0].at(-1).z,-420,'show highway continuation to the second junction');
drawSurveyMap(ctx,straight,fixture,{x:12,z:50});
assert(strokes.some(s=>s.color==='#bfa275'&&s.width===6&&s.points.length===3),'plot the main road');
assert(strokes.some(s=>s.color==='#83b0ab'&&s.points.length===3),'plot the real exit road');
assert(strokes.some(s=>s.color==='#a6a48c'&&s.points.length===2),'plot the optional viewpoint spur');
assert(text.some(t=>t.includes('SECOND JUNCTION')),'through-route directions must not tell the driver to retrace the approach');
let maps=0,backward=0;const returnVariants=new Set(['through']);
// Keep all navigation variants covered even when the authored campuses migrate
// from return-only driveways to connected through streets.
for(const circuit of [true,false]){
 const local={...fixture,journey:{...fixture.journey,junctions:fixture.journey.junctions.slice(0,1),edges:circuit?fixture.journey.edges:fixture.journey.edges.filter(e=>e.id==='main')}};
 text=[];drawSurveyMap(ctx,straight,local,{x:12,z:50});
 assert(text.some(t=>t.includes(circuit?'LOCAL CIRCUIT':'RETURN VIA INLET LOOP')));
 returnVariants.add(circuit?'circuit':'return');
}
const gravelTexture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
for(const seed of [1,42,-379914100]){
 const w=Object.assign(Object.create(World.prototype),{seed,size:64,gravelTexture,roadsideMetal:new THREE.MeshBasicMaterial(),pavements:{asphalt:new THREE.MeshBasicMaterial(),concrete:new THREE.MeshBasicMaterial()}}),planner=w.authored();
 for(const c of planner.clues()){
  const p=planner.plan(c.siteId),d=surveyDirections(w,p,c.z);if(!d.ahead)backward++;
  assert(d.distance>=Math.abs(c.z-d.entrance.routeZ),'never use straight-line distance across bends');
  const sign=c.kind==='map'?{x:c.x+c.side*5.2,z:c.z-5}:c,eye={x:w.roadCenter(c.z+50),z:c.z+50};
  for(const t of [0,.25,.5,.75,1])assert(planner.treeExcludes(sign.x+(eye.x-sign.x)*t,sign.z+(eye.z-sign.z)*t,3),`${c.id}: maintain the reading corridor`);
  text=[];
  if(c.kind==='billboard'){
   drawSurveyBillboard(ctx,w,p,c.z,{},0);assert(text.includes(d.headline));assert(text.includes(d.instruction));assert(text.some(t=>t.includes(p.journey.label.toUpperCase())));assert(!text.some(t=>t.includes('SERVICE DRIVE')));continue;
  }
  const origin=sign,path=surveyMapPath(w,p,origin);
  assert.deepEqual(path.road[0],{x:w.roadCenter(origin.z),z:origin.z});
  const entrance=surveyEntrance(p);assert.deepEqual(path.road.at(-1),{x:w.roadCenter(entrance.routeZ),z:entrance.routeZ});
  assert(Math.hypot(path.access[0].x-w.roadCenter(entrance.routeZ),path.access[0].z-entrance.routeZ)<w.roadHalfWidth(entrance.routeZ)+.01,'the branch joins its actual highway entry edge');
  assert.equal(path.routes.length,p.journey.edges.length,'map must include every real exit and optional spur');
  for(const edge of p.journey.edges){const mapped=path.routes.find(e=>e.id===edge.id);assert.equal(mapped.role,edge.role);assert.equal(mapped.points.length,edge.points.length);for(const i of [0,Math.floor(edge.points.length/2),edge.points.length-1]){const q=edge.points[i];assert.deepEqual(mapped.points[i],{x:p.x+q.x*p.c+q.z*p.s,z:p.z-q.x*p.s+q.z*p.c});}}
  assert.equal(path.continuations.length,p.journey.junctions.length-1,'show both county-road connections where present');
  const court=p.forecourt;assert.deepEqual(path.destination,{x:p.x+court.x*p.c+court.z*p.s,z:p.z-court.x*p.s+court.z*p.c},'arrival marker belongs at the actual viewing court');
  drawSurveyMap(ctx,w,p,origin);assert(text.some(t=>t.includes('YOU ARE HERE')));assert(text.some(t=>t.includes(`TURN ${surveyDirections(w,p,origin.z).turn}`)));assert(text.some(t=>t.includes(p.mapCode)));assert(!text.some(t=>/same service drive|FOLLOW BLUE PLATES/.test(t)));
  if(p.journey.junctions.length>1)assert(text.some(t=>t.includes('SECOND JUNCTION')),'the map must describe the actual downstream highway connection');
  else if(p.journey.edges.some(e=>e.role==='exit'))assert(text.some(t=>t.includes('LOCAL CIRCUIT')),'a local circuit is distinct from a highway through-route');
  else assert(text.some(t=>t.includes(`RETURN VIA ${p.journey.label.toUpperCase()}`)),'a single entrance needs truthful return directions');
  maps++;
 }
 text=[];drawCountyMap(ctx,planner.all());for(const p of planner.all())assert(text.some(t=>t.includes(p.name)));
 // Actual board geometry: no support reaches into the print; each side has
 // its own face, with the same map and no mirrored lettering.
 const wayfinding=createAuthoredWayfinding(w),c=planner.clues().find(c=>c.kind==='map'),group=new THREE.Group();group.userData.ownedGeometries=[];
 w.authoredRenderer={buildBillboard:()=>new THREE.Group()};
 wayfinding.populate(group,Math.round(c.x/64)*64,Math.round(c.z/64)*64);
 const faces=group.children.filter(o=>o.geometry?.userData.signFace&&o.geometry.parameters.width===3.4);
 assert.equal(faces.length,2);assert.equal(faces[0].material,faces[1].material);
 assert(Math.abs(Math.abs(faces[0].rotation.y-faces[1].rotation.y)-Math.PI)<1e-12);
 const eye=new THREE.Vector3(c.x,c.y,c.z+3),boardPosition=new THREE.Vector3(c.x+c.side*5.2,c.y,c.z-5);
 const towardCar=eye.sub(boardPosition).normalize(),front=new THREE.Vector3(0,0,1).applyQuaternion(faces[0].quaternion);
 assert(front.dot(towardCar)>.999,'the map must face the parked car inside its pull-off');
 const mapBottom=faces[0].position.y-1.275;
 const supports=group.children.filter(o=>o.geometry?.type==='CylinderGeometry');assert(supports.length>=2);
 for(const post of supports){post.geometry.computeBoundingBox();assert(post.geometry.boundingBox.max.y<=mapBottom,'post must not cross printed content');}
 group.userData.ownedGeometries.forEach(g=>g.dispose());wayfinding.dispose();w.roadsideMetal.dispose();w.pavements.asphalt.dispose();w.pavements.concrete.dispose();
}
assert(backward>0,'cover signs placed beyond their destination');
assert.equal(returnVariants.size,3);
gravelTexture.dispose();
console.log(JSON.stringify({passed:true,seeds:3,maps,backward,returnVariants:[...returnVariants],checks:['measured routes','both travel directions','complete route graphs','origin and arrival markers','second highway junctions','return variants','tree sightlines','readable faces','support clearance']}));
