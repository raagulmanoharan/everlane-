// The tunnel must leave the original highway physically drivable above it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});globalThis.document={createElement:()=>({getContext:()=>ctx})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1),w=Object.assign(Object.create(World.prototype),{seed:-379914100,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture});
w.authoredRenderer=createAuthoredDiscoveryRenderer(w);
const u=w.authored().plan('echo_underpass').journey.underpass,config=JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig,car=await createPhysics(w,w.roadCenter(u.z+65),u.z+65,config,{deferRecovery:true});
try{
 const yaw=Math.atan((w.roadCenter(u.z+66)-w.roadCenter(u.z+64))/2);car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
 for(let i=0;i<120;i++)car.step(1/60,new Set());let crossed=false,lowest=Infinity;
 const f=new THREE.Vector3(),q=new THREE.Quaternion();
 for(let i=0;i<5000;i++){
  const p=car.body.translation(),targetZ=p.z-7,r=car.body.rotation();q.set(r.x,r.y,r.z,r.w);f.set(0,0,-1).applyQuaternion(q);
  const current=Math.atan2(-f.x,-f.z),desired=Math.atan2(-(w.roadCenter(targetZ)-p.x),7),turn=Math.atan2(Math.sin(desired-current),Math.cos(desired-current));
  const keys=new Set(Math.abs(car.speed())<6?['gas']:['brake']);if(Math.abs(turn)>.012)keys.add(turn>0?'left':'right');car.step(1/60,keys);
  assert(!car.recovery.pending,'highway bridge crossing triggered recovery');
  if(Math.abs(p.z-u.z)<20){lowest=Math.min(lowest,p.y-w.roadHeight(p.z));assert(p.y>w.roadHeight(p.z)+.25,'car fell through upper deck into tunnel');}
  if(p.z<u.z-65){crossed=true;break;}
 }
 if(!crossed)console.log({position:car.body.translation(),speed:car.speed(),underpass:u,lowest});assert(crossed,'vehicle did not complete upper highway crossing');console.log(JSON.stringify({passed:true,upperDeckCrossed:true,minimumChassisAboveRoad:lowest}));
}finally{car.dispose();w.authoredRenderer.dispose();texture.dispose();}
