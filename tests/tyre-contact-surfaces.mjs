import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {contactMaterialId} from '../src/driving-surfaces.js';
import {tyreRecordingMix} from '../src/recorded-car-audio.js';

// One streamed collision mesh has multiple neighbouring surfaces, including
// a stripe directly between the left and right wheels.
function layout(){
 const v=[],i=[],tags=[];
 function lane(left,right,start,end,fromY,toY,name){
  const k=v.length/3;v.push(left,fromY,start,right,fromY,start,left,toY,end,right,toY,end);
  i.push(k,k+2,k+1,k+1,k+2,k+3);tags.push(contactMaterialId(name),contactMaterialId(name));
 }
 lane(-40,0,-30,50,0,0,'asphalt');lane(0,40,-30,50,0,0,'gravel');
 lane(-40,0,-68,-30,1.95,0,'gravel');lane(0,40,-68,-30,1.95,0,'grass');
 lane(-40,40,-130,-68,1.95,1.95,'dirt');
 return ColliderDesc.trimesh(new Float32Array(v),new Uint32Array(i),new Uint32Array(tags));
}
const fromNative=w=>({contact:w.contact,normalY:w.normalY,loadShare:w.loadShare,roll:w.roll,scrub:w.scrub,sideSlip:w.sideSlip,surface:w.material});
async function run(wetness=0) {
 const p=await createJoltVehicle({mass:1350},0,1.2,0,{wetness:()=>wetness}),frames=[];
 try {
  p.sim.createCollider(layout());
  const idle=new Set(), gas=new Set(['gas']);
  const tick=controls=>{p.input(1/60,-p.body.linvel().z,controls);p.sim.timestep=1/60;p.sim.step();};
  for(let i=0;i<100;i++)tick(idle);
  let clearance=0,peakQuaternionError=0,slopeContacts=0;
  for(let i=0;i<650;i++){
   tick(gas);
   const contact=p.wheelAudio(),poses=p.wheelState().wheels;
   const bodyPos=p.body.translation(),q=p.body.rotation(),rot=new Quaternion(q.x,q.y,q.z,q.w);
   for(const [j,w] of poses.entries()){
    assert([w.axle.x,w.axle.y,w.axle.z,w.orientation.x,w.orientation.y,w.orientation.z,w.orientation.w].every(Number.isFinite));
    peakQuaternionError=Math.max(peakQuaternionError,Math.abs(Math.hypot(w.orientation.x,w.orientation.y,w.orientation.z,w.orientation.w)-1));
    if(w.contact&&contact[j].contact){
     const world=new Vector3(w.axle.x,w.axle.y,w.axle.z).applyQuaternion(rot).add(new Vector3(bodyPos.x,bodyPos.y,bodyPos.z));
     const gap=Math.abs(world.distanceTo(contact[j].point)-w.radius);
     clearance=Math.max(clearance,gap);
     if(bodyPos.z<-34&&bodyPos.z>-62)slopeContacts++;
    }
   }
   const wheels=contact.map(fromNative);
   frames.push({i,z:bodyPos.z,roll:Math.abs(p.body.linvel().z),wheels,mix:{...tyreRecordingMix({wheels},{wetness})},rpm:p.drivetrain.state.rpm,load:p.drivetrain.state.load,gear:p.drivetrain.state.gear,shiftId:p.drivetrain.state.shiftId});
   if(bodyPos.z<-95)break;
  }
  assert(peakQuaternionError<.001);
  assert(slopeContacts>60);
  assert(clearance<.07,`Jolt axle/patch clearance ${clearance}`);
  const mid=frames.find(f=>f.z<-10&&f.roll>8&&f.wheels.every(w=>w.contact));
  assert.deepEqual(mid.wheels.map(w=>w.surface),['asphalt','gravel','asphalt','gravel']);
  const crossing=frames.find(f=>f.z<-38&&f.z>-45&&f.wheels.every(w=>w.contact));
  assert.deepEqual(crossing.wheels.map(w=>w.surface),['gravel','grass','gravel','grass']);
  assert(mid.mix.gravel>.005);
  if(wetness){assert(mid.mix.wetRoad>.005&&mid.mix.road===0);}else{assert(mid.mix.road>.005&&mid.mix.wetRoad===0);}
  assert.equal(crossing.mix.squeal,0);
  // With the same body spinning above the pavement, no patch can emit a tyre sound.
  p.body.setTranslation({x:0,y:8,z:8},true);p.body.setLinvel({x:0,y:0,z:-18},true);tick(idle);
  const air=p.wheelAudio().map(fromNative);
  assert(air.every(w=>!w.contact&&w.loadShare===0));
  assert.deepEqual(tyreRecordingMix({wheels:air},{wetness}),{road:0,wetRoad:0,gravel:0,squeal:0,pan:0});
  return {wetness,clearance,peakQuaternionError,slopeContacts,frames};
 }finally{p.sim.free();}
}
const wheel=(surface,sideSlip,scrub,roll=15)=>({contact:true,surface,roll,sideSlip,scrub,loadShare:.25});
const mix=(surface,sideSlip,scrub,wetness)=>tyreRecordingMix({wheels:Array(4).fill(wheel(surface,sideSlip,scrub))},{wetness});
const dry=mix('asphalt',5,5,0),wet=mix('asphalt',5,5,1),straightStop=mix('asphalt',.05,5,0),dirt=mix('dirt',5,5,.7);
assert.equal(mix('asphalt',.05,1.2,0).squeal,0,'light braking should not squeal');
assert(straightStop.squeal>0);
assert(dry.squeal>straightStop.squeal*3);
assert(wet.squeal<dry.squeal*.35&&wet.wetRoad>wet.squeal);
assert(dirt.squeal===0&&dirt.gravel>0);
const runs=await Promise.all([run(0),run(1)]);
console.log(JSON.stringify(process.env.TYRE_TRACE?runs:{runs:runs.map(({frames,...r})=>r),dry,wet,straightStop,dirt},null,2));
