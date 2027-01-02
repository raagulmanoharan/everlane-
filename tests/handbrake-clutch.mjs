import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
const asset=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig;
for(const sport of [false,true]){
 const config=roadSedanConfig(asset,sport);
 for(const reverse of [false,true]){
  const v=await createJoltVehicle(config,0,1.2,0,{surfaceAt:()=> 'asphalt'});
  try{
   v.sim.createCollider(ColliderDesc.cuboid(100,1,200).setTranslation(0,-1,0).setMaterial('asphalt'));
   const speed=()=>-v.body.linvel().z;
   const tick=(n,keys)=>{for(let i=0;i<n;i++){v.input(1/60,speed(),new Set(keys));v.sim.step();}};
   tick(120,['handbrake']);
   // Compare rear-only braking from the same speed. Sport reaches 15 m/s
   // in the original three seconds, versus 11 m/s for Touring.
   for(let i=0;i<180&&Math.abs(speed())<11;i++)tick(1,[reverse?'reverse':'gas']);
   assert(reverse?speed()<-4:speed()>=11);
   tick(20,['handbrake']);
   const wheels=v.wheelAudio();assert(wheels.slice(2).every(w=>Math.abs(w.spin)<.1),'both rear wheels lock without differential creep');
   assert(wheels.slice(0,2).every(w=>Math.abs(w.spin)>1),'parking brake leaves the front wheels rolling');
   assert(v.drivetrain.state.clutch<.01,'parking brake disengages engine from the rear axle');
   tick(240,['handbrake']);assert(Math.abs(speed())<.1,'idle governor cannot drive through a held parking brake');
   tick(120,[reverse?'reverse':'gas']);assert(Math.abs(speed())>2,'releasing the parking brake restores drive');
   tick(120,['handbrake']);v.drivetrain.reset();assert(v.drivetrain.state.clutch>.99,'reset restores clutch coupling immediately');
  }finally{v.sim.free();}
 }
}
console.log('PASS Touring and Sport native forward/reverse parking stop, rear lock, free front wheels, release and clutch reset');
