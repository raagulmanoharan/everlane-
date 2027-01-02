// The production Open Drive tune against its Touring control on the same
// full-size Jolt collider. The only inputs are the pedals and steering rack.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';

const asset=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig;
const dt=1/60;
async function course(sport,wetness,manoeuvre='stop'){
  const car=await createJoltVehicle(roadSedanConfig(asset,sport),0,1.2,0,{wetness:()=>wetness});
  const {body,sim}=car,state=car.drivetrain.state;
  const speed=()=>{
    const v=body.linvel(),q=body.rotation();
    return -(v.x*2*(q.x*q.z+q.w*q.y)+v.y*2*(q.y*q.z-q.w*q.x)+v.z*(1-2*(q.x*q.x+q.y*q.y)));
  };
  function step(gas=0,brake=0,steering=0,handbrake=0){
    car.input(dt,speed(),{gas,brake,steering,handbrake,reverse:0});
    sim.step();
    assert(state.rpm<=5801&&Number.isFinite(speed()));
  }
  try{
    sim.createCollider(ColliderDesc.cuboid(500,1,1800).setTranslation(0,-1,0).setMaterial('asphalt'));
    for(let i=0;i<120;i++)step();
    let ticks=0,first50,spin=0,maxSlip=0;
    const gears=new Set();
    const target=manoeuvre==='drift'?17:manoeuvre==='pass'?110/3.6:100/3.6;
    while(speed()<target&&ticks<900){
      step(1);
      ticks++;
      if(!first50&&speed()>=50/3.6)first50=ticks*dt;
      const wheels=car.wheelAudio();
      if(speed()>4&&wheels.slice(2).some(w=>w.spin>w.roll*1.4))spin++;
      gears.add(state.gear);
      maxSlip=Math.max(maxSlip,Math.abs(state.handling.slipAngle));
    }
    assert(ticks<900&&spin<30&&maxSlip<.02,'launch should stay straight and hook up');
    assert.equal(state.tune,sport?'sport':'touring');
    if(manoeuvre==='pass'){
      for(let i=0;i<1800&&speed()>75/3.6;i++)step();
      const gear=state.gear;
      let passing=0,low=gear;
      while(speed()<110/3.6&&passing<600){
        step(1);
        low=Math.min(low,state.gear);
        passing++;
      }
      assert(low<gear&&passing<600,'kickdown on passing demand');
      return passing*dt;
    }
    if(manoeuvre==='drift'){
      let peak=0,locked=0;
      for(let i=0;i<190;i++){
        step(0,0,i<60?1:i<82?-1:0,+(i<60));
        peak=Math.max(peak,Math.abs(state.handling.slipAngle)*180/Math.PI);
        if(i<60&&car.wheelAudio().slice(2).every(w=>w.spin<1))locked++;
      }
      assert(locked>50&&peak>15&&peak<35&&speed()>8&&Math.abs(state.handling.slipAngle)<.02);
      return peak;
    }
    assert(gears.has(1)&&gears.has(2)&&Math.abs(body.translation().x)<2);
    const start=body.translation().z;
    for(let i=0;i<420&&speed()>.1;i++)step(0,1);
    assert(Math.abs(speed())<.11);
    return {first50,to100:ticks*dt,stop:start-body.translation().z,spin};
  }finally{sim.free();}
}
for(const wetness of [0,.86,1]){
  const touring=await course(false,wetness),sport=await course(true,wetness);
  const pass=await course(true,wetness,'pass'),oldPass=await course(false,wetness,'pass');
  const drift=await course(true,wetness,'drift');
  console.log(JSON.stringify({wetness,touring,sport,pass,oldPass,drift},(_,v)=>typeof v==='number'?+v.toFixed(2):v));
  assert(sport.first50>2&&sport.first50<3.5&&sport.to100>5&&sport.to100<7);
  assert(sport.to100<touring.to100*.72&&pass<oldPass*.66);
  assert(sport.stop>34&&sport.stop<touring.stop*1.08);
}
