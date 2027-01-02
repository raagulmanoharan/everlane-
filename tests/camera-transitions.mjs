import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createDrivingCameras,COCKPIT_VIEW} from '../src/cameras.js';

const camera=new THREE.PerspectiveCamera(70,2,.045,1900),car=new THREE.Group();
const position=new THREE.Vector3(),modes=[];
const eye=new THREE.Vector3(-.3,1.1,.1);
const rig=createDrivingCameras(camera,{heightAt:()=>0,buildingLotsNear:()=>[]},{driverEye:eye,setViewMode:m=>modes.push(m)});
rig.update(0,car,position,0,-.08);
const initialPosition=camera.position.clone(),initialRotation=camera.quaternion.clone();
rig.setMode('third-person');
assert(camera.position.equals(initialPosition),'button press must not teleport the camera');
assert.equal(camera.fov,COCKPIT_VIEW.fov);
rig.update(0,car,position,0,-.08);
assert(camera.position.equals(initialPosition),'zero-time render must preserve the transition');
assert(camera.quaternion.angleTo(initialRotation)<1e-7);
let previous=camera.position.clone(),lastFov=COCKPIT_VIEW.fov,maxStep=0;
for(let i=0;i<34;i++){
  // Even at motorway speed, interpolation is relative to the moving car.
  position.z-=30/60;
  const rotation=camera.quaternion.clone();
  rig.update(1/60,car,position,0,-.08);
  const relative=camera.position.clone().sub(position);
  maxStep=Math.max(maxStep,relative.distanceTo(previous));
  assert(relative.distanceTo(previous)<.36,'switch must advance smoothly without a position jump');
  assert(camera.fov<=lastFov&&camera.fov>=58);
  assert(camera.quaternion.angleTo(rotation)<.03,'orientation must blend without a hard cut');
  previous.copy(relative);lastFov=camera.fov;
}
assert(!rig.transitioning);assert.equal(camera.fov,58);assert(Math.abs(previous.z-6)<.001,'blend lands on the lower chase mount');

rig.setMode('cockpit');rig.update(.1,car,position,0,-.08);
assert.equal(modes.at(-1),'third-person','mirrors stay off while moving through the cabin');
const partial=camera.position.clone(),partialFov=camera.fov;
rig.setMode('third-person');rig.update(0,car,position,0,-.08);
assert(camera.position.distanceTo(partial)<1e-7,'rapid reversal starts from the displayed pose');
assert.equal(camera.fov,partialFov);
for(let i=0;i<6;i++)rig.update(.1,car,position,0,-.08);
assert(!rig.transitioning);assert.equal(camera.fov,58);
const callCount=modes.length;
rig.setMode('third-person');assert(!rig.transitioning);assert.equal(modes.length,callCount,'same-mode requests do not restart the rig');

rig.setMode('cockpit');
for(let i=0;i<6;i++)rig.update(.1,car,position,0,-.08);
assert.equal(modes.at(-1),'cockpit');assert.equal(camera.fov,COCKPIT_VIEW.fov);
assert(camera.position.distanceTo(position.clone().add(eye))<1e-7);

// Recovery cancels an in-flight switch and places the camera at the new car.
rig.setMode('third-person');rig.update(.1,car,position,0,-.08);
position.set(0,0,-10000);rig.reset();rig.update(0,car,position,0,-.08);
assert(!rig.transitioning);assert.equal(camera.fov,58);
assert(camera.position.distanceTo(position)<8,'reset must discard the old camera path');
rig.setMode('cockpit',{immediate:true});rig.update(0,car,position,0,-.08);
assert.equal(camera.fov,COCKPIT_VIEW.fov);assert(!rig.transitioning);
console.log({passed:true,maxRelativeStep:maxStep,checks:['smooth position, rotation and FOV','moving vehicle attachment','rapid reversal','same-mode stability','mirrors only at the eye','recovery and scripted snaps']});
