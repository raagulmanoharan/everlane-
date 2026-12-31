// Replay a standing start, lift, emergency stop and mid-corner braking
// on the shipped sedan, with a real Jolt contact patch on all four tyres.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {roadSedanConfig,handlingFor,createHandlingInput} from '../src/vehicle-handling.js';

const config=roadSedanConfig(JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
const dt=1/60;
const controls=(gas=0,brake=0,steering=0,reverse=0)=>({gas,brake,steering,reverse,handbrake:0});

async function run(wetness,test){
 const car=await createJoltVehicle(config,0,1.2,0,{wetness:()=>wetness});
 try{
  car.sim.createCollider(ColliderDesc.cuboid(200,1,1800).setTranslation(0,-1,0).setMaterial('asphalt'));
  car.sim.timestep=dt;
  const speed=()=>{
   const v=car.body.linvel(),q=car.body.rotation();
   return -2*(q.w*q.y+q.x*q.z)*v.x+(2*(q.x*q.x+q.y*q.y)-1)*v.z;
  };
  function tick(...axes){car.input(dt,speed(),controls(...axes));car.sim.step();}
  for(let i=0;i<120;i++)tick();
  let ticks=0,peakSpin=0;
  const target=test==='bend'?65:100;
  while(speed()*3.6<target&&ticks<1000){
   tick(1);
   if(speed()>4)for(const w of car.wheelAudio().slice(2)){
    peakSpin=Math.max(peakSpin,w.spin/Math.max(.01,w.roll)-1);
   }
   ticks++;
  }
  assert(ticks<1000);
  if(test==='lift'){
   for(let i=0;i<300;i++)tick();
   return {speedAfter5sKmh:speed()*3.6};
  }
  if(test==='bend'){
   let slip=0,roll=0;
   for(let i=0;i<240;i++){
    tick(0,+(i>32&&i<95),i<95?.55:0);
    const q=car.body.rotation();
    slip=Math.max(slip,Math.abs(car.drivetrain.state.handling.slipAngle)*180/Math.PI);
    roll=Math.max(roll,Math.abs(Math.atan2(2*(q.w*q.z+q.x*q.y),1-2*(q.x*q.x+q.z*q.z)))*180/Math.PI);
   }
   return {peakSlipDeg:slip,peakRollDeg:roll,lateralM:Math.abs(car.body.translation().x)};
  }
  const entry=speed()*3.6,z=car.body.translation().z;
  let loss=0,count=0,peakLoss=0,i=0;
  for(;i<420&&speed()>.1;i++){
   tick(0,1);
   if(speed()<=4)continue;
   for(const w of car.wheelAudio()){
    const slip=1-w.spin/Math.max(.01,w.roll);
    peakLoss=Math.max(peakLoss,slip);
    if(i>=10){loss+=slip;count++;}
   }
  }
  assert(i<420&&count>0);
  return {to100s:ticks*dt,peakSpin,entryKmh:entry,stopM:z-car.body.translation().z,
   stopS:i*dt,meanBrakeSlip:loss/count,peakBrakeSlip:peakLoss};
 }finally{car.sim.free();}
}

const result={};
for(const wetness of [0,1]){
 const road=result[wetness?'wet':'dry']={};
 for(const test of ['stop','lift','bend'])road[test]=await run(wetness,test);
}
console.log(JSON.stringify(result,(_,x)=>typeof x==='number'?+x.toFixed(4):x,2));
for(const road of Object.values(result)){
 assert(road.stop.peakSpin<.45&&road.stop.to100s>9.9&&road.stop.to100s<11);
 assert(road.stop.meanBrakeSlip>.05&&road.stop.meanBrakeSlip<.17&&road.stop.peakBrakeSlip<.5);
 assert(road.lift.speedAfter5sKmh>84&&road.lift.speedAfter5sKmh<91);
 assert(road.bend.peakSlipDeg<4&&road.bend.peakRollDeg<4&&road.bend.lateralM>5);
}
assert(result.dry.stop.stopM>35&&result.dry.stop.stopM<40);
assert(result.wet.stop.stopM>45&&result.wet.stop.stopM<51);
const input=createHandlingInput(2.7,handlingFor(config));
for(const sign of [1,-1]){
 input.reset();
 for(let i=0;i<60;i++){
  const state=input.update(dt,sign===1?controls(0,0,0,.05):controls(.05),sign*3);
  assert(state.directionBrake&&state.throttle===0&&state.brake>0&&state.brake<=.2);
 }
}
