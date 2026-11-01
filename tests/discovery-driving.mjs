import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});globalThis.document={createElement:()=>({getContext:()=>ctx})};
const w=Object.assign(Object.create(World.prototype),{seed:-379914100,size:64});
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);w.authoredRenderer=createAuthoredDiscoveryRenderer(Object.assign(w,{stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture}));
const config=JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig,results=[];
for(const id of ['north_observatory','keeper_pier','echo_underpass']){
 const p=w.authored().plan(id),start=-p.depth/2-8,end=id==='echo_underpass'?60:p.forecourt.z-5,q=sitePoint(p,0,start),car=await createPhysics(w,q.x,q.z,config,{deferRecovery:true}),yaw=-p.angle;
 car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);for(let i=0;i<120;i++)car.step(1/60,new Set());let passed=false,maxSide=0;
 for(let i=0;i<3600;i++){
  const pos=car.body.translation(),loc=localPoint(p,pos.x,pos.z);maxSide=Math.max(maxSide,Math.abs(loc.x));if(loc.z>end){passed=true;break;}
  const speed=Math.abs(car.speed()),keys=new Set(speed<6?['gas']:['brake']);car.step(1/60,keys);assert(!car.recovery.pending,`${id} triggered ${car.recovery.reason}`);
 }
 const pos=car.body.translation();results.push({id,passed,maxSide,final:localPoint(p,pos.x,pos.z),height:pos.y-p.y});
 if(id==='keeper_pier'){
  for(let i=0;i<1600;i++){car.step(1/60,new Set(Math.abs(car.speed())<4?['gas']:['brake']));assert(!car.recovery.pending,'land viewing court should stay above water');}
  const stop=localPoint(p,car.body.translation().x,car.body.translation().z);assert(stop.z<p.waterLayout.vehicleStopZ-.2,'vehicle barrier must stop car before narrow service pier');assert(stop.z>p.forecourt.z,'car should reach the viewing terrace');results.at(-1).waterfrontStop=stop;
 }
 car.dispose();assert(passed,`${id} blocked: ${JSON.stringify(results.at(-1))}`);assert(maxSide<1.5);
}
w.authoredRenderer.dispose();texture.dispose();fs.writeFileSync('artifacts/discovery-driving.json',JSON.stringify({passed:true,results},null,2));console.log(JSON.stringify({passed:true,results}));
