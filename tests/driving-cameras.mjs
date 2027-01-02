import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createDrivingCameras,COCKPIT_VIEW} from '../src/cameras.js';
const sceneCamera=new THREE.PerspectiveCamera(70,2,.045,1900),calls=[];
const world={heightAt:()=>0,buildingLotsNear:()=>[]},cockpit={driverEye:new THREE.Vector3(-.3,1.1,.1),setViewMode:m=>calls.push(m)};
const car=new THREE.Group(),position=new THREE.Vector3(0,0,0),cameras=createDrivingCameras(sceneCamera,world,cockpit);
cameras.update(.016,car,position,0,-.08);assert(sceneCamera.position.distanceTo(cockpit.driverEye)<1e-8);assert.equal(cameras.mode,'cockpit');
cameras.update(.016,car,position,1.45,-.65);
assert.ok(sceneCamera.position.x<cockpit.driverEye.x-.11&&sceneCamera.position.z<cockpit.driverEye.z-.08,'seat glance should clear the driver shoulder');
cameras.update(.016,car,position,0,-.08);
assert.ok(sceneCamera.position.distanceTo(cockpit.driverEye)<1e-8,'no lingering lean on return');
cameras.setMode('third-person',{immediate:true});cameras.update(0,car,position,.24,-.08);assert.equal(sceneCamera.fov,58);assert(sceneCamera.position.z>5.7);assert(sceneCamera.position.y>2.20&&sceneCamera.position.y<2.28,'lower chase mount keeps upcoming crests in view');assert.equal(calls.at(-1),'third-person');
const before=sceneCamera.position.clone();position.z=-3;cameras.update(.016,car,position,0,-.08);assert(sceneCamera.position.clone().sub(position).distanceTo(before)<1);assert(sceneCamera.position.y>.6);
world.heightAt=(x,z)=>z>3?5:0;cameras.reset();cameras.update(.1,car,position,1,.2);assert(sceneCamera.position.y>=world.heightAt(sceneCamera.position.x,sceneCamera.position.z)+.6);
world.heightAt=()=>0;position.set(0,0,0);world.buildingLotsNear=()=>[{x:0,y:0,z:4,angle:0,colliders:[{center:[0,3,0],halfExtents:[2,3,1]}]}];
cameras.reset();cameras.update(0,car,position,0,-.08);assert(sceneCamera.position.z<2.7,'chase camera must shorten before a building');
cameras.setMode('cockpit',{immediate:true});cameras.update(0,car,position,0,0);assert.equal(sceneCamera.fov,COCKPIT_VIEW.fov);assert(sceneCamera.position.distanceTo(cockpit.driverEye)<1e-8);
console.log(JSON.stringify({passed:true,checks:['mode switches and field of view','stable damped follow','terrain clearance','building occlusion avoidance','cockpit eye restored']},null,2));

// Sustained hills change the horizon in either direction. A paused render must
// not discard damping and turn suspension pitch into an immediate camera snap.
const hillCamera=new THREE.PerspectiveCamera(58,2,.045,1900),hillCar=new THREE.Group(),hillPosition=new THREE.Vector3(0,1,0);
const hillWorld={heightAt:()=>-10,buildingLotsNear:()=>[]},rig=createDrivingCameras(hillCamera,hillWorld,{});
rig.setMode('third-person',{immediate:true});rig.update(0,hillCar,hillPosition,0,-.08);
const flat=new THREE.Vector3();hillCamera.getWorldDirection(flat);
for(const grade of [.10,-.10]){
 hillCar.rotation.x=Math.atan(grade);
 for(let i=0;i<240;i++)rig.update(1/60,hillCar,hillPosition,0,-.08);
 const direction=new THREE.Vector3();hillCamera.getWorldDirection(direction);
 assert((direction.y-flat.y)*Math.sign(grade)>.07,'chase must follow sustained climbs and descents');
 assert(Math.abs(hillCamera.position.y-hillPosition.y-(2.26-grade*6))<.001);
}
const angles=[];
for(let i=0;i<360;i++){
 hillCar.rotation.x=(i%2?1:-1)*.02;rig.update(1/120,hillCar,hillPosition,0,-.08);
 const before=hillCamera.quaternion.clone();rig.update(0,hillCar,hillPosition,0,-.08);
 assert(before.angleTo(hillCamera.quaternion)<1e-7,'zero-time readback preserves the damped mount');
 if(i>240)angles.push(new THREE.Vector3(0,0,-1).applyQuaternion(hillCamera.quaternion).y);
}
assert(Math.max(...angles)-Math.min(...angles)<.0015,'rapid chassis pitch must not shake the horizon');
rig.setMode('cockpit',{immediate:true});rig.update(0,hillCar,hillPosition,.3,.2);
const expected=hillCar.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.2,.3,0,'YXZ')));
assert(expected.angleTo(hillCamera.quaternion)<1e-7,'manual cockpit and photography framing remain exact');
console.log({sustainedHillPitch:true,highFrequencyPitchRange:Math.max(...angles)-Math.min(...angles),manualLook:true});

// Starting and stopping never orbit the vehicle. Preserve modest turn preview.
const lens=new THREE.PerspectiveCamera(58,2,.045,48000);
const sedan=new THREE.Group(),drive=createDrivingCameras(lens,hillWorld,{});
drive.setMode('third-person',{immediate:true});
drive.update(0,sedan,hillPosition,0,.025);
assert.equal(lens.position.x,0,'parked rig stays on the centreline');
for(let i=0;i<150;i++)drive.update(1/60,sedan,hillPosition,0,.025,37,.02);
assert(lens.fov>63.9&&lens.fov<=64,'bound the chase lens at speed');
assert(Math.abs(lens.position.x)<.01);
const turnDirection=lens.getWorldDirection(new THREE.Vector3());
assert(turnDirection.x<-.01&&turnDirection.x>-.03,'look a little into the turn');
const stopped=lens.quaternion.clone();
drive.update(0,sedan,hillPosition,0,.025,37,.02);
assert(stopped.angleTo(lens.quaternion)<1e-7);
for(let i=0;i<180;i++)drive.update(1/60,sedan,hillPosition,0,.025,0,0);
assert(lens.fov===58&&Math.abs(lens.position.x)<.001,'no automatic orbit on stopping');

// The car can rotate through an exact half-turn on impact. Interpolating
// opposed unit vectors leaves the chase camera stuck in front of the car.
const crashCam=new THREE.PerspectiveCamera(58,1.78,.045,2000);
const crashCar=new THREE.Group(),origin=new THREE.Vector3(0,1,0);
const tracking=createDrivingCameras(crashCam,hillWorld,{driverEye:new THREE.Vector3(.4,1.28,-.15)});
tracking.setMode('third-person',{immediate:true});
tracking.update(0,crashCar,origin,0,.025);
crashCar.rotation.y=Math.PI;
for(let i=0;i<140;i++){
  const last=crashCam.position.clone();
  tracking.update(1/60,crashCar,origin,0,.025);
  assert(crashCam.position.distanceTo(last)<.54,'orbit speed is bounded');
  assert(Math.abs(Math.hypot(crashCam.position.x,crashCam.position.z)-6)<.001);
}
assert(crashCam.position.z< -5.99);
crashCar.rotation.y=0;
tracking.reset();
const moving=(v,z=-17)=>tracking.update(1/60,crashCar,origin,0,.025,17,0,{x:v,y:0,z});
for(let i=0;i<100;i++)moving(7);
assert(crashCam.position.x<-.95,'tracks the heading of a slide');
for(let i=0;i<100;i++)moving(0,7);
assert(Math.abs(crashCam.position.x)<.002&&crashCam.position.z>5.9,'reverse remains behind');
tracking.setMode('cockpit',{immediate:true});
const load=(dt,groundedWheels=4)=>tracking.update(dt,crashCar,origin,0,COCKPIT_VIEW.pitch,15,0,null,{groundedWheels,forwardG:-1,rightG:.75});
load(0);
const rest=crashCam.position.clone();
for(let i=0;i<90;i++)load(1/60);
assert(Math.abs(crashCam.position.z-rest.z+.035)<.0001);
assert(crashCam.position.x<rest.x-.013);
const braking=crashCam.position.clone();
load(0,0);assert(braking.equals(crashCam.position),'zero-time exposure retains spring state');
for(let i=0;i<90;i++)load(1/60,0);
assert(crashCam.position.distanceTo(rest)<.0001,'free fall releases the mount');
tracking.reset();load(0);assert(crashCam.position.equals(rest));

// Check the height of visible road over the sedan, independent of screen DPR.
function chaseSightline(mobile,pitch=-.08,speed=0){
 const lens=new THREE.PerspectiveCamera(58,750/342,.045,1900);
 const rig=createDrivingCameras(lens,{heightAt:()=>0,buildingLotsNear:()=>[],mobile},{});
 rig.setMode('third-person',{immediate:true});
 rig.update(0,new THREE.Group(),new THREE.Vector3(),0,pitch,speed);
 lens.updateMatrixWorld(true);
 const y=(h,z)=>(1-new THREE.Vector3(0,h,z).project(lens).y)/2;
 const roof=y(1.44,1);
 return {roof,gap:roof-y(0,-20),bumper:y(.15,2.35),height:lens.position.y};
}
const baseView=chaseSightline(false),phoneView=chaseSightline(true);
assert(phoneView.gap>baseView.gap+.018,'phone chase leaves more space for the lane');
assert(phoneView.roof>baseView.roof+.03&&phoneView.roof<baseView.roof+.05,'controlled reframing');
console.log({baseView,phoneView});

// Actual neutral pitch on entry, in both layouts and at speed.
for(const mobile of [false,true])for(const speed of [0,24,53]){
 const view=chaseSightline(mobile,.025,speed);
 console.log({mobile,speed,...view});
 assert(view.gap>.005&&view.bumper<.94&&view.bumper-view.roof>.26);
 assert(view.height>=1.7&&view.height<=2.07);
}
