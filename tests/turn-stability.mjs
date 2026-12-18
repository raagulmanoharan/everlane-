import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';

const {vehicleConfig}=JSON.parse(readFileSync(new URL('../public/assets/uploaded-car-surfaces.json',import.meta.url)));
const config=roadSedanConfig(vehicleConfig);
const yaw=q=>Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y));
function speed(body){
 const q=body.rotation(),v=body.linvel();
 return -(v.x*2*(q.x*q.z+q.w*q.y)+v.y*2*(q.y*q.z-q.w*q.x)+v.z*(1-2*(q.x*q.x+q.y*q.y)));
}

// No handbrake or scripted countersteer. Hold the key for 1.5 seconds and
// then release it while keeping the accelerator down.
for(const surface of ['asphalt','gravel','dirt'])for(const wetness of [0,1])
for(const side of ['left','right'])for(const target of [8,16,20]){
 const car=await createJoltVehicle(config,0,1.2,0,{surfaceAt:()=>surface,wetness:()=>wetness});
 try{
  car.sim.createCollider(ColliderDesc.cuboid(600,1,1200).setTranslation(0,-1,-500).setMaterial('terrain'));
  const idle=new Set(),gas=new Set(['gas']),turn=new Set(['gas',side]);
  const tick=keys=>{car.input(1/60,speed(car.body),keys);car.sim.step();};
  for(let i=0;i<120;i++)tick(idle);
  for(let i=0;i<1500&&speed(car.body)<target;i++)tick(gas);
  assert(speed(car.body)>=target);
  let previous=yaw(car.body.rotation()),heading=0,peakSlip=0,arc=0;
  for(let i=0;i<270;i++){
   tick(i<90?turn:gas);
   const q=car.body.rotation(),next=yaw(q);
   heading+=Math.atan2(Math.sin(next-previous),Math.cos(next-previous));
   previous=next;
   peakSlip=Math.max(peakSlip,Math.abs(car.drivetrain.state.handling.slipAngle));
   if(i===89)arc=heading;
   assert(1-2*(q.x*q.x+q.z*q.z)>.95,'stays upright');
   assert(speed(car.body)>0,'continues moving forward');
   assert(Math.abs(heading)<2.15,'no spin under power');
  }
  assert(arc*(side==='left'?1:-1)>.12,'still turns into a bend');
  assert(peakSlip<.32,'ordinary steering does not cause a drift');
  assert(Math.abs(car.drivetrain.state.handling.slipAngle)<.05,'settles on release');
 }finally{car.sim.free();}
}
console.log('PASS Touring sedan under power, both directions at three speeds on wet and dry asphalt, gravel and dirt');
