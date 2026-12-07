import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../../src/world.js';
import {readAtlas} from '../world/read-atlas.mjs';
import {COUNTY} from '../../src/county-config.js';
import {createCountyRoute} from '../../src/county-route.js';
const atlas=readAtlas();
import {createPhysics} from '../../src/physics.js';
import {createSecondBell,secondBellAnchors} from '../../src/second-bell-story.js';
import {roadSedanConfig} from '../../src/vehicle-handling.js';
import {createAuthoredDiscoveryRenderer} from '../../src/authored-discovery-renderer.js';

// One continuous production-car drive through every transition. A new car is
// spawned only at the highway start of each travel direction; no edge teleports.
const context=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const seed=atlas.manifest.seedNumber,config=roadSedanConfig(JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
const world=Object.assign(Object.create(World.prototype),{county:atlas,route:createCountyRoute(atlas),seed,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
const renderer=createAuthoredDiscoveryRenderer(world);world.authoredRenderer=renderer;
const siteIds=(process.env.DRIVER_SITES||'keeper_pier,hollow_grove').split(','),results=[],report={passed:false,seed,sites:siteIds,atlasRoot:process.env.COUNTY_ATLAS_ROOT||COUNTY.assetRoot,vehicleMass:config.mass,evidenceKind:'Continuous production physics and ordinary analogue controls; not native browser visual acceptance',results};


const {pilotCourse,createPilotDriver}=await import('./pilot-journey.js');
try{
 for(const siteId of siteIds)for(const direction of [1,-1]){
  const course=pilotCourse(world,{siteId,direction}),first=course.phases[0].points[0],next=course.phases[0].points[1];
  const car=await createPhysics(world,first.x,first.z,config,{deferRecovery:true});
  try{
   const yaw=Math.atan2(-(next.x-first.x),-(next.z-first.z));car.body.setTranslation({x:first.x,y:first.y+1.2,z:first.z},true);car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
   for(let i=0;i<120;i++)car.step(1/60,new Set());
   const driver=createPilotDriver(course,car,config);driver.start();
   const story=process.env.DRIVER_STORY==='1'&&siteId==='echo_underpass'?createSecondBell(secondBellAnchors(world.authored().plan(siteId))):null;let offerSeen=false;
   for(let i=0;i<Math.ceil(course.length*60)+3000;i++){
    car.step(1/60,driver.sample(1/60));const s=driver.state;
    if(story){const v=car.body.linvel();story.update(1/60,car.body.translation(),Math.hypot(v.x,v.z),{grounded:car.vehicle.hasGroundContact()});offerSeen ||= story.state.offer;}
    if(s.failed||s.finished)break;
   }
   const state=driver.state;if(story){state.encounterOfferSeen=offerSeen;assert(offerSeen,'Ordinary apron stop must make June interactable');}results.push(state);assert(!state.failed,state.failed);assert(state.finished,'Did not complete');assert(state.results.every(p=>p.stopped));console.log(JSON.stringify(state));
  }finally{car.dispose();}
 }
 report.passed=true;
}finally{
 const output=process.env.DRIVER_PHYSICS_OUTPUT||'artifacts/webgpu-port/rendered-driver-physics';mkdirSync(output,{recursive:true});writeFileSync(output+'/report.json',JSON.stringify({...report,evidenceKind:'New browser-driver controller tested with full production physics; no rendered-journey claim'},null,2));renderer.dispose();texture.dispose();
}
