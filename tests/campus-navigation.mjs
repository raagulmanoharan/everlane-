import assert from 'node:assert/strict';
import * as THREE from 'three';
import {atSurveyArrival,surveyDirections,surveyMapPath} from '../src/survey-wayfinding.js';
import {journeyLookahead,prioritizeJourney} from '../src/world-streaming.js';
import {connectRoadNetwork,indexRoadNetwork,nearestRoadSurface,roadSurfaceCandidates} from '../src/destination-road-network.js';
import {createDrivingCameras} from '../src/cameras.js';

const site={id:'navigation-fixture',x:400,y:40,z:-100,c:0,s:1,side:1,angle:Math.PI/2,width:1800,depth:2000,routeZ:180,forecourt:{x:0,z:-72,width:70,depth:30},arrivalVolumes:[{x:-92,z:4,width:36,depth:100},{x:0,z:-72,width:70,depth:30}]};
const worldPoint=(x,z,y=41)=>({x:site.x+x*site.c+z*site.s,z:site.z-x*site.s+z*site.c,y});
assert(!atSurveyArrival(site,{x:0,z:site.z,y:41}),'passing a huge campus on the highway is not an arrival');
assert(!atSurveyArrival(site,worldPoint(0,0)),'the full campus rectangle must not substitute for an arrival volume');
assert(atSurveyArrival(site,worldPoint(-92,4)),'driving into the hall records the site');
assert(atSurveyArrival(site,worldPoint(0,-72)),'the actual entrance court records the site');
assert(!atSurveyArrival(site,worldPoint(-92,4,60)),'an elevated crossing above a volume is not a visit');

function edge(id,a,b,role=id){
 const length=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(length/10),points=[];
 for(let i=0;i<=n;i++){const t=i/n;points.push({x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t,y:a[2]??40,s:length*t});}
 return{id,role,width:8,length,points,surface:'asphalt',structure:'ground'};
}
site.journey={label:'Research district',junctions:[{x:392,z:180,y:40,routeZ:180,side:-1,edge:'main'}],edges:[edge('main',[0,-220],[0,0]),edge('campus',[0,0],[0,180]),edge('view',[0,-80],[100,-80]),edge('upper',[-100,-40,49],[100,-40,49],'exit')]};
connectRoadNetwork(site,site.journey);indexRoadNetwork(site.journey);
// The same cell contains two grades. Cache candidates only, leaving height,
// world transforms and final distance to each individual road sample.
const raw={...site,journey:{grid:new Map(site.journey.grid)}};
for(const z of [-220,-129,-64,-40,0,128,640,-40])for(const x of [0,-64,64,512,0]){
 for(const height of [40,49,null]){
  const opts={height},point=worldPoint(x,z);
  assert.deepEqual(nearestRoadSurface(site,x,z,opts),nearestRoadSurface(raw,x,z,opts));
  assert.deepEqual(nearestRoadSurface(site,point.x,point.z,{...opts,worldSpace:true}),nearestRoadSurface(raw,point.x,point.z,{...opts,worldSpace:true}));
 }
 assert.deepEqual(roadSurfaceCandidates(site,x,z),roadSurfaceCandidates(raw,x,z));
}
assert.equal(nearestRoadSurface(site,0,-40,{height:49}).edge,'upper');
assert.equal(nearestRoadSurface(site,0,-40,{height:40}).edge,'main');
const moving={journey:{edges:[edge('old',[0,-20],[0,20])]}};
indexRoadNetwork(moving.journey);assert.equal(nearestRoadSurface(moving,0,0).edge,'old');
moving.journey.edges=[edge('new',[512,-20],[512,20])];indexRoadNetwork(moving.journey);
assert.equal(nearestRoadSurface(moving,0,0),null);
assert.equal(nearestRoadSurface(moving,512,0).edge,'new');
const targets=journeyLookahead(site,{edge:'main',s:80},1);
assert(targets.some(t=>t.edge==='view'),'prepare the optional fork before the decision');
assert(targets.some(t=>t.edge==='campus'),'continue preparing across the current edge boundary');
assert(!targets.some(t=>t.edge==='upper'),'a grade-separated crossing is not a graph branch');
assert(targets.length<=16&&targets.every(t=>t.distance<=155),'lookahead work stays within its bounded prefix');
const returning=journeyLookahead(site,{edge:'campus',s:30},-1);
assert(returning.some(t=>t.edge==='main'),'the same graph supports a lateral/reversed return');
const directions=surveyDirections({roadCenter:()=>0,roadHeight:()=>40},site,300);
assert.equal(directions.turn,'LEFT','the primary ramp can be on the opposite side from its destination');
assert.equal(directions.entrance.side,-1);
const path=surveyMapPath({roadCenter:()=>0,roadHeight:()=>40},site,{x:0,z:300});
assert.equal(path.routes.length,4,'the local map retains the real campus, fork and elevated route');

// Heading changes affect priority without changing the bounded resident set.
const tiles=[];for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++)tiles.push({x,z,key:`${x},${z}`,distance:x*x+z*z});
prioritizeJourney({size:64,streamHeading:{x:1,z:0},authored:()=>({near:()=>[]})},tiles,{x:0,z:0,y:0});
assert(tiles.findIndex(t=>t.x===3&&t.z===0)<tiles.findIndex(t=>t.x===-3&&t.z===0),'eastbound campus travel prepares eastward tiles first');
assert.equal(tiles.length,81,'prefetch only reorders the existing reserve');

let boxes=[],queries=0;
const camera=new THREE.PerspectiveCamera(70,2,.045,1900),car=new THREE.Group(),position=new THREE.Vector3(0,.9,0);
const world={heightAt:()=>0,buildingLotsNear:()=>[],placeCollidersNear(){queries++;return boxes;},streamRevision:0};
const rig=createDrivingCameras(camera,world,{driverEye:new THREE.Vector3(0,1.1,0)});
rig.setMode('third-person',{immediate:true});
boxes=[{x:-7,y:5,z:0,halfExtents:[.4,5,60]},{x:7,y:5,z:0,halfExtents:[.4,5,60]},{x:0,y:10,z:0,halfExtents:[7,.4,60]}];
rig.update(0,car,position,0,-.08);assert(camera.position.z>6,'a real open hall does not become a phantom solid building');
for(let i=0;i<20;i++)rig.update(.016,car,position,0,-.08);
assert.equal(queries,1,'stationary camera queries reuse nearby structural boxes');
boxes=[{x:0,y:3,z:4,halfExtents:[12,3,.4],rotationY:Math.PI/4}];world.streamRevision++;
rig.reset();rig.update(0,car,position,0,-.08);
assert(camera.position.z<3,'authored rotated structure walls shorten the chase boom');
boxes=[{x:0,y:5,z:35,halfExtents:[12,.3,40]}];world.streamRevision++;
rig.reset();rig.update(0,car,position,0,-.6);
assert(camera.position.z<6,'the chase camera respects a long roof even when its centre is far away');
console.log(JSON.stringify({passed:true,arrivalVolumes:true,graphLookahead:targets.length,headingPriority:true,realStructureCamera:true}));
