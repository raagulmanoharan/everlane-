// Start each run from rest on Jolt's actual road compound. Only pedal,
// steering and handbrake inputs change. Never inject a lateral velocity.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
import {createTyreSpray} from '../src/tyre-spray.js';

const config=roadSedanConfig(JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
const dt=1/60;
async function run(wetness,lockTicks,catchSlide=true,rainIntensity=0,turn=1){
  const car=await createJoltVehicle(config,0,1.2,0,{wetness:()=>wetness});
  const {body,sim}=car, wake=createTyreSpray(new Scene());
  sim.createCollider(ColliderDesc.cuboid(500,1,500).setTranslation(0,-1,0).setMaterial('asphalt'));
  function forward(){
    const v=body.linvel(),q=body.rotation();
    return -(v.x*2*(q.x*q.z+q.w*q.y)+v.y*2*(q.y*q.z-q.w*q.x)+v.z*(1-2*(q.x*q.x+q.y*q.y)));
  }
  const weather={wetness,rainIntensity,daylight:1,wind:.3};
  const contact={epoch:0,sampleTime:0,wheels:[]};
  let frames=0,peak=0,locked=0,peakSmoke=0,end=0;
  function step(gas=0,steering=0,handbrake=0){
    car.input(dt,forward(),{gas,brake:0,reverse:0,steering,handbrake});
    sim.step();
    const w=car.wheelAudio();
    if(++frames%2===0){
      contact.sampleTime=frames*dt;
      contact.speed=Math.abs(forward());
      contact.wheels=w.map(v=>({...v,...v.point,surface:v.material}));
    }
    wake.update(dt,contact,weather);
    peakSmoke=Math.max(peakSmoke,wake.state.smoke);
    return w;
  }
  try{
    for(let i=0;i<120;i++)step();
    for(let i=0;i<600&&forward()<17;i++)step(1);
    assert(forward()>=17);
    assert.equal(peakSmoke,0,'ordinary launch');
    for(let i=0;i<190;i++){
      const steering=i<(lockTicks||27)?turn:catchSlide&&i<lockTicks+22?-turn:0;
      const w=step(0,steering,+(i<lockTicks));
      end=Math.abs(car.drivetrain.state.handling.slipAngle*180/Math.PI);
      peak=Math.max(peak,end);
      if(w[2].spin<1&&w[3].spin<1&&forward()>3){
        locked++;
        assert(w[0].spin>2&&w[1].spin>2,'front tyres must keep rolling');
      }
    }
    if(catchSlide)assert.equal(wake.state.smoke,0,'trail clears on recovery');
    const result={wetness,lockTicks,catchSlide,turn,peak:+peak.toFixed(2),end:+end.toFixed(2),locked,exit:+forward().toFixed(2),peakSmoke};
    console.log(JSON.stringify(result));
    return result;
  }finally{wake.dispose();sim.free();}
}
const normal=await run(.86,0,false),caught=await run(.86,60),free=await run(.86,60,false);
const dry=await run(0,60),left=await run(0,60,true,0,-1),rain=await run(1,60,true,.65);
assert(normal.peak<4&&!normal.peakSmoke&&!normal.locked);
for(const s of [dry,left,caught]){
  assert(s.peak>12&&s.peak<40&&s.end<1&&s.exit>8);
  assert(s.locked>50&&s.peakSmoke>0);
}
assert(Math.abs(left.peak-dry.peak)<3);
assert(caught.peak>dry.peak+3);
assert(free.peak>caught.peak+25&&free.exit<caught.exit);
assert(rain.locked>30&&!rain.peakSmoke);

// One loaded wheel, three cold wheels. Use the existing instanced wake to
// check placement, low frame rate sampling, invalid contacts and recovery.
const scene=new Scene(),wake=createTyreSpray(scene);
try{
  const wheels=[0,1,2,3].map(i=>({contact:true,normalY:1,loadShare:.25,roll:16,
    scrub:16,slipPower:i===2?38000:0,surface:'asphalt',x:i%2?1:-1,y:0,z:0}));
  const contact={epoch:0,sampleTime:0,wheels,speed:16};
  const weather={daylight:1,wetness:.79,wind:.4};
  const tick=(dt=1/30)=>{
    for(const w of wheels)w.z-=16*dt;
    contact.sampleTime+=dt;
    wake.update(dt,contact,weather);
  };
  tick();
  tick(.1);
  assert.equal(wake.state.smoke,3);
  const batch=scene.getObjectByName('Loose road wake');
  const roots=batch.geometry.attributes.debrisRoot;
  for(let i=0;i<3;i++){
    assert.equal(roots.getX(i),-1);
    assert(Math.abs(roots.getZ(i)-wheels[2].z-16*i/30)<.001);
  }
  assert.equal(wake.state.drawCalls,1);
  wake.update(1/60,contact,weather);
  assert.equal(wake.state.smoke,3,'never repeat a stale physics sample');
  contact.suppressed=true;
  tick();
  assert.equal(wake.state.active,0);
  contact.suppressed=false;
  const w=wheels[2];
  for(const override of [{contact:false},{normalY:.4},{loadShare:.01},{surface:'grass'},{scrub:0}]){
    const saved={...w};
    Object.assign(w,override);
    for(let j=0;j<12;j++)tick();
    assert.equal(wake.state.smoke,0);
    Object.assign(w,saved);
    contact.epoch++;
  }
  tick();
  w.x+=80;
  tick(.1);
  assert.equal(wake.state.smoke,0,'teleport');
  tick(.1);
  assert(wake.state.smoke>0);
  contact.epoch++;
  tick();
  assert.equal(wake.state.smoke,0,'reset clears heat and visible trail');
}finally{wake.dispose();}
