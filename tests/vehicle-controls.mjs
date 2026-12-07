import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createPhysics} from '../src/physics.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
const {vehicleConfig}=JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url),'utf8'));
const ground={heightAt:()=>0,roadCenter:()=>0},p=await createPhysics(ground,0,0,roadSedanConfig(vehicleConfig)),tick=(n,keys)=>{for(let i=0;i<n;i++)p.step(1/60,new Set(keys))};
tick(120,[]);tick(120,['reverse']);assert(p.speed()>1,'reverse should propel backwards');assert(p.body.translation().z>1,'reverse goes toward rear');
tick(180,['brake']);assert(Math.abs(p.speed())<.1,'brake stops reverse');const stopped=p.body.translation().z;tick(120,['brake']);assert(Math.abs(p.body.translation().z-stopped)<.15,'brake does not reverse automatically');
tick(120,['gas']);assert(p.speed()<-1,'accelerate moves forwards');const prior=p.speed();tick(120,['handbrake']);assert(Math.abs(p.speed())<Math.abs(prior)*.25,'handbrake slows the driven axle');
tick(120,['gas']);let directionBrake=false;for(let i=0;i<600;i++){p.step(1/60,new Set(['reverse']));directionBrake ||= p.drivetrain.directionBrake;}
assert(directionBrake,'held reverse must slow forward motion before changing direction');assert(p.speed()>1,'held reverse must then drive backwards without a separate brake key');
tick(180,['handbrake']);assert(Math.abs(p.speed())<.15,'handbrake must also stop reverse');
tick(120,['gas','left']);const wheels=p.wheelState().wheels;assert(wheels[0].steering>wheels[1].steering&&wheels[1].steering>0,'inside front wheel must steer more');assert.equal(wheels[2].steering,0);assert.equal(wheels[3].steering,0);assert(wheels.some(w=>Math.abs(w.rotation)>1),'wheel spin follows Jolt');assert(wheels.every(w=>Number.isFinite(w.suspensionLength)),'suspension telemetry is finite');p.dispose();console.log(JSON.stringify({passed:true,checks:['reverse','brake holds','forward acceleration','handbrake','Ackermann steering','wheel spin','suspension']}));
