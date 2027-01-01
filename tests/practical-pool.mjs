import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Vector3,Vector4} from 'three';
import {PracticalSpotLight,PracticalPointLight,packPracticalLights} from '../src/render/practical-lights.js';
import {createNightLighting} from '../src/night-lighting.js';
const scene=new Scene(),camera=new PerspectiveCamera();
const kit=createNightLighting(scene,{chunks:new Map(),streamRevision:0});
const pool=scene.children.filter(o=>o instanceof PracticalSpotLight||o instanceof PracticalPointLight);
assert.equal(pool.length,12);
const data=Array.from({length:48},()=>new Vector4());
for(let step=0;step<64;step++){
 camera.position.set(-8300,40,-21376);
 camera.rotation.y=step*.16;camera.updateMatrixWorld();
 for(const [i,l] of pool.entries()){
  l.intensity=(i+step)%4===0||step===0?0:step*3;
  if(step===63)l.intensity=1;
  l.position.copy(camera.position).add(new Vector3(i*3,3,i));
  if(l.isSpotLight){
   l.target.position.copy(camera.position);
   l.decay=i%2===0?2:0;
  }
 }
 scene.updateMatrixWorld();
 const active=pool.filter(l=>l.intensity>0);
 assert.equal(packPracticalLights(pool,data,camera),active.length);
 if(active.length<12)assert(data[4*active.length].w<0);
 for(const [i,l] of active.entries()){
  const source=data[i*4],rgb=data[i*4+1],cone=data[i*4+2],params=data[i*4+3];
  const view=camera.worldToLocal(l.getWorldPosition(new Vector3()));
  assert(new Vector3().copy(source).distanceTo(view)<1e-6);
  assert.equal(source.w,l.distance);
  assert.equal(rgb.w,l.decay);
  assert.deepEqual(rgb.toArray().slice(0,3),l.color.clone().multiplyScalar(l.intensity).toArray());
  if(l.isSpotLight){
   const target=camera.worldToLocal(l.target.getWorldPosition(new Vector3()));
   assert(view.sub(target).normalize().distanceTo(new Vector3().copy(cone))<1e-6);
   assert.equal(cone.w,Math.cos(l.angle));
   assert.equal(params.x,Math.cos(l.angle*(1-l.penumbra)));
   assert.equal(params.y,1);
  }else assert.equal(params.y,0);
 }
}
kit.dispose();
console.log('64 view updates, zero to twelve sources, directions, penumbra, intensity, decay and point lights.');

// Fitted headlamp up vectors follow the car, even when the view is rolled.
// A storm flash is a unit direction independent of camera translation.
const {FlashLight}=await import('../src/render/practical-lights.js');
const flash=new FlashLight(0xffffff,1.5),beam=new PracticalSpotLight(0xffe2b5,15000,155,.60,.94,2);
beam.beamUp=new Vector3(0,1,-.012).normalize();
flash.position.set(45,135,-219);
flash.target.position.set(3,12,21);
scene.add(flash,flash.target,beam,beam.target);
scene.updateMatrixWorld();
camera.rotation.z=.32;
camera.updateMatrixWorld();
assert.equal(packPracticalLights([flash,beam],data,camera),2);
assert.equal(data[3].w,-1);
assert.equal(data[7].w,1);
assert(new Vector3().copy(data[7]).distanceTo(beam.beamUp.clone().transformDirection(camera.matrixWorldInverse))<1e-7);
const direction=flash.position.clone().sub(flash.target.position).transformDirection(camera.matrixWorldInverse);
assert(direction.distanceTo(new Vector3().copy(data[0]))<1e-7);
assert.equal(data[8].w,-1);
flash.visible=false;
beam.layers.set(3);
assert.equal(packPracticalLights([flash,beam],data,camera),0);

// A light behind the eye still illuminates the street if its reach overlaps.
{
 const eye=new PerspectiveCamera(60,1,.1,100);
 const lamp=new PracticalPointLight(0xffffff,1,5);
 const rows=Array.from({length:4},()=>new Vector4());
 for(const [z,expected] of [[-10,1],[2,1],[10,0],[-110,0]]){
  lamp.position.set(0,0,z);lamp.updateMatrixWorld();
  assert.equal(packPracticalLights([lamp],rows,eye,true),expected);
 }
 lamp.distance=0;
 assert.equal(packPracticalLights([lamp],rows,eye,true),1);
}
