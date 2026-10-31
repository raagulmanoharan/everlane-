import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
import {approachCenter,approachTangent,approachDistance} from '../src/authored-path.js';
const config=JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig;
const w=Object.assign(Object.create(World.prototype),{seed:-379914100,size:64});
const p=w.authored().plan('north_observatory'),start=p.entryZ+10,q=sitePoint(p,approachCenter(p,start),start);
const car=await createPhysics(w,q.x,q.z,config,{deferRecovery:true});
const yaw=-p.angle-Math.atan(approachTangent(p,start));car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
for(let i=0;i<120;i++)car.step(1/60,new Set());
let passed=false,maxError=0,steps=0;
const forward=new THREE.Vector3(),quat=new THREE.Quaternion();
for(;steps<11000;steps++){
 const pos=car.body.translation(),l=localPoint(p,pos.x,pos.z),error=approachDistance(p,l.x,l.z);maxError=Math.max(maxError,error);
 if(l.z>-p.depth/2-8){passed=true;break;}
 assert(error<p.approach.width/2,`car left access ribbon at ${l.z}: ${error}`);
 const look=Math.min(-p.depth/2,l.z+8/Math.sqrt(1+approachTangent(p,l.z)**2)),target=sitePoint(p,approachCenter(p,look),look),r=car.body.rotation();quat.set(r.x,r.y,r.z,r.w);forward.set(0,0,-1).applyQuaternion(quat);
 const actual=Math.atan2(-forward.x,-forward.z),desired=Math.atan2(-(target.x-pos.x),-(target.z-pos.z));let turn=Math.atan2(Math.sin(desired-actual),Math.cos(desired-actual));
 const keys=new Set(Math.abs(car.speed())<6?['gas']:['brake']);if(Math.abs(turn)>.012)keys.add(turn>0?'left':'right');
 car.step(1/60,keys);assert(!car.recovery.pending,`unexpected recovery ${car.recovery.reason}`);
}
const result={passed,maxError,steps,length:p.approachLength,end:localPoint(p,car.body.translation().x,car.body.translation().z),collision:car.collisionStreaming};car.dispose();assert(passed,JSON.stringify(result));fs.writeFileSync('artifacts/discovery-detours.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
