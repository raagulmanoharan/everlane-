// Separate the response to the driver's inputs from the response to suspension
// noise. No renderer is needed to check the actual pose of the driving lens.
import * as THREE from 'three';
import {createDrivingCameras} from '../src/cameras.js';
import {readAtlas} from './world/read-atlas.mjs';
import {avenueAt} from '../src/crosstown.js';

const degrees=THREE.MathUtils.radToDeg;
const range=xs=>Math.max(...xs)-Math.min(...xs);
function cameraProbe(world={}){
 const camera=new THREE.PerspectiveCamera(58,16/9,.045,48000);
 const rig=createDrivingCameras(camera,{heightAt:()=>0,...world},{});
 const car=new THREE.Group(),p=car.position;
 rig.setMode('third-person',{immediate:true});
 const step=(dt,speed=0,steer=0,yaw=0)=>rig.update(dt,car,p,yaw,.025,speed,steer);
 return {camera,rig,car,p,step};
}
function motion(hz){
 const {camera,rig,car,p,step}=cameraProbe();
 const fov=[],swing=[],drift=[],push=[],shake=[];
 step(0);
 for(let i=0;i<hz*12;i++){
  const t=i/hz,speed=Math.min(t*6,31,Math.max(0,(10-t)*8));
  p.z-=speed/hz;
  step(1/hz,speed,.032*Math.sin(t*6));
  const v=camera.getWorldDirection(new THREE.Vector3());
  fov.push(camera.fov);swing.push(degrees(Math.atan2(v.x,-v.z)));
  drift.push(camera.position.x-p.x);push.push(camera.position.z-p.z);
 }
 rig.setMode('cockpit',{immediate:true});
 step(0);
 for(let i=0;i<3*hz;i++){
  const t=i/hz;
  car.rotation.set(.024*Math.sin(t*29),0,.04*Math.sin(t*24),'YXZ');
  const last=camera.quaternion.clone();step(1/hz,17);
  shake.push(degrees(last.angleTo(camera.quaternion))*hz);
 }
 return {hz,fovRangeDeg:range(fov),yawRangeDeg:range(swing),sideTravelM:range(drift),zoomTravelM:range(push),
  cockpitRmsDegPerSec:Math.sqrt(shake.reduce((sum,x)=>sum+x*x,0)/shake.length)};
}
function obstructions(){
 // Simulate sweeping right past a thin pole. A clear destination can hide
 // a blocked, interpolated boom. Check the displayed sightline independently.
 let blocked=0,count=0;
 for(const dir of [-1,1])for(const x of [.75,1.3,1.9,2.3,2.75]){
  const box={x:dir*x,y:2,z:4,halfExtents:[.09,2,.09]};
  const {step,camera}=cameraProbe({placeCollidersNear:()=>[box]});
  step(0);
  for(let i=0;i<30;i++){
   step(1/60,0,0,dir*1.1);
   const p=camera.position;
   const ray=new THREE.Ray(new THREE.Vector3(0,1.44,0),p.clone().sub(new THREE.Vector3(0,1.44,0)).normalize());
   const hit=ray.intersectBox(new THREE.Box3(new THREE.Vector3(box.x-.14,0,3.86),new THREE.Vector3(box.x+.14,4,4.14)),new THREE.Vector3());
   if(hit&&ray.origin.distanceTo(hit)<ray.origin.distanceTo(p))blocked++;
   count++;
  }
 }
 // Approach real shop fronts from outside and point the boom into the facade.
 const county=readAtlas(),a=avenueAt(county,70);
 const lots=county.districts.within(a.x,a.z,120).filter(l=>l.crosstown==='shops');
 let shopClips=0,shops=0;
 for(const lot of lots){
  const b=lot.colliders[0],c=Math.cos(lot.angle),s=Math.sin(lot.angle);
  const center=new THREE.Vector3(lot.x+c*b.center[0]+s*b.center[2],lot.y+b.center[1],lot.z-s*b.center[0]+c*b.center[2]);
  const {camera,p,car,step}=cameraProbe({county,nearbyLotsAt:()=>[]});
  car.rotation.y=lot.angle;
  p.copy(center).addScaledVector(new THREE.Vector3(s,0,c),-b.halfExtents[2]-4);
  p.y=lot.y;
  step(0);
  const q=camera.position.clone().sub(center).applyAxisAngle(new THREE.Vector3(0,1,0),-lot.angle);
  if(q.z > -b.halfExtents[2]-.1)shopClips++;
  shops++;
 }
 if(!shops)throw Error('No district frontages found');
 return {orbitSamples:count,blocked,shops,shopClips};
}
const report={motion:[30,60,120].map(motion),obstructions:obstructions()};
console.log(JSON.stringify(report,(_,n)=>typeof n==='number'?+n.toFixed(4):n,2));
if(process.argv.includes('--check')&&(report.obstructions.blocked||report.obstructions.shopClips||
 report.motion.some(m=>m.sideTravelM>.1||m.fovRangeDeg>1.5||m.zoomTravelM>.35||m.cockpitRmsDegPerSec>10||m.yawRangeDeg>4)))process.exitCode=1;
