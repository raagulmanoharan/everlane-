import assert from 'node:assert/strict';
import {driveSeconds,createVehiclePose} from '../src/vehicle-pose.js';
import {createPhysics} from '../src/physics.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
import {readFileSync} from 'node:fs';

const {vehicleConfig}=JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url)));
const flat={heightAt:()=>0,roadCenter:()=>0,roadHalfWidth:()=>100};
const gas=new Set(['gas']),brake=new Set(['brake']);
async function drive(hz){
 const car=await createPhysics(flat,-1.8,0,roadSedanConfig(vehicleConfig));
 try{
  for(let n=0;n<180;n++)car.step(1/60,brake);
  const cold=car.collisionStreaming.emergencyBuilds;
  let accumulator=0,steps=0,reads=0;
  const sample=car.wheelState;
  car.wheelState=()=>{reads++;return sample()};
  const pose=createVehiclePose(car);
  reads=0;
  for(let i=0;i<40*hz;i++){
   accumulator+=driveSeconds(1/hz);
   const count=Math.floor(accumulator*60);
   pose.step(1/60,gas,count);
   steps+=count;
   accumulator-=count/60;
   assert(Math.abs(pose.sample(1).position.z-car.body.translation().z)<1e-5);

  }
  const speed=Math.abs(car.speed())*3.6,distance=-car.body.translation().z;
  assert.equal(steps,2400);
  assert.equal(reads,Math.min(2400,80*hz));
  assert(speed>136&&speed<150);
  assert(distance>1100);
  assert(car.audioState().wheels.every(w=>w.contact&&w.surface==='asphalt'));
  assert.equal(car.recovery.count,0);
  assert.equal(car.collisionStreaming.emergencyBuilds,cold);
  for(let n=0;n<420;n++)car.step(1/60,brake);
  assert.equal(car.speed(),0);
  return {speed,distance,steps,reads};
 }finally{car.dispose()}
}
const normal=await drive(60);
for(const hz of [8,5]){
 const sample=await drive(hz);
 console.log(hz,sample);
 // Collision tile publication is time-budgeted independently of the fixed steps.
 assert.equal(sample.steps,normal.steps);
 assert(Math.abs(sample.speed-normal.speed)<.1);
 assert(Math.abs(sample.distance-normal.distance)<1);
}
for(const elapsed of [NaN,-1,Infinity])assert.equal(driveSeconds(elapsed),0);
assert.equal(driveSeconds(30),.2);
console.log('Matched Touring at 60, 8 and 5 Hz on streamed collision tiles',normal);
