import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createDrivingCameras,COCKPIT_VIEW} from '../src/cameras.js';
const sceneCamera=new THREE.PerspectiveCamera(70,2,.045,1900),calls=[];
const world={heightAt:()=>0,buildingLotsNear:()=>[]},cockpit={driverEye:new THREE.Vector3(-.3,1.1,.1),setViewMode:m=>calls.push(m)};
const car=new THREE.Group(),position=new THREE.Vector3(0,0,0),cameras=createDrivingCameras(sceneCamera,world,cockpit);
cameras.update(.016,car,position,0,-.08);assert(sceneCamera.position.distanceTo(cockpit.driverEye)<1e-8);assert.equal(cameras.mode,'cockpit');
cameras.setMode('third-person',{immediate:true});cameras.update(0,car,position,.24,-.08);assert.equal(sceneCamera.fov,58);assert(sceneCamera.position.z>6);assert(sceneCamera.position.y>2.4&&sceneCamera.position.y<2.6,'lower chase mount keeps upcoming crests in view');assert.equal(calls.at(-1),'third-person');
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
 assert(Math.abs(hillCamera.position.y-hillPosition.y-(2.5-grade*6.6))<.001);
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
assert(lens.fov>59.2&&lens.fov<=59.25,'cap automatic zoom at 1.25 degrees');
assert(Math.abs(lens.position.x)<.01);
const turnDirection=lens.getWorldDirection(new THREE.Vector3());
assert(turnDirection.x<-.01&&turnDirection.x>-.03,'look a little into the turn');
const stopped=lens.quaternion.clone();
drive.update(0,sedan,hillPosition,0,.025,37,.02);
assert(stopped.angleTo(lens.quaternion)<1e-7);
for(let i=0;i<180;i++)drive.update(1/60,sedan,hillPosition,0,.025,0,0);
assert(lens.fov===58&&Math.abs(lens.position.x)<.001,'no automatic orbit on stopping');
