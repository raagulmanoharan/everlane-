import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createVehicleFoley} from '../src/vehicle-foley.js';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {RoadSynth} from '../src/road-synthesis.js';
import {roadAudioValues} from '../src/road-audio.js';

const wheel=(length=.4,contact=true)=>({contact,suspensionLength:length,surface:'asphalt',slip:0,spin:12});
const sample=(sampleTime,length=.4,contact=true)=>({sampleTime,epoch:1,speed:12,verticalSpeed:-4,wheels:Array.from({length:4},()=>wheel(length,contact))});
const f=createVehicleFoley();
assert.equal(f.update(sample(0)).event,null);
assert.equal(f.update(sample(.05,.32)).event.kind,'suspension');
assert.equal(f.update(sample(.05,.32)).event,null,'duplicate render sample cannot repeat a sound');
assert.equal(f.update(sample(.10,.2)).event,null,'four wheels share one cooldown');
f.reset();f.update(sample(0));f.update(sample(.05,.55,false));
assert.equal(f.update(sample(.10)).event,null,'one missing contact sample is not a jump');
f.reset();f.update(sample(0));for(let i=1;i<=5;i++)f.update(sample(i*.05,.55,false));
assert.equal(f.update(sample(.3)).event.kind,'landing');
f.reset();f.update(sample(0));f.update(sample(.05,.55,false));
assert.equal(f.update(sample(3)).event,null,'long update gaps rebase rather than invent landings');
f.update({...sample(3.05,.1),suppressed:true});assert.equal(f.update({...sample(3.1,.1),epoch:2}).event,null,'recovery is silent');
f.reset();f.update(sample(0));assert.equal(f.update({...sample(.05,.2),speed:0}).event,null,'parked suspension settling stays silent');
const air=roadAudioValues(sample(1,.55,false));assert.equal(air.speed,0);assert(air.airflow>0,'airborne wheels are silent but chassis airflow continues');

const config=JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig;
const results=[];
for(const kind of ['flat','bump','jump']){
 const car=await createJoltVehicle(config,0,1.2,0,{surfaceAt:()=> 'asphalt',wetness:()=>.85});
 const tracker=createVehicleFoley(),trace=[],events=[];let maxFlex=0;
 try{
  car.sim.createCollider(ColliderDesc.cuboid(500,1,500).setTranslation(0,-1,-200).setMaterial('terrain'));
  if(kind==='bump')car.sim.createCollider(ColliderDesc.cuboid(4,.09,.35).setTranslation(0,.09,-35));
  if(kind==='jump')car.sim.createCollider(ColliderDesc.cuboid(5,.15,10).setTranslation(0,1.35,-40).setRotation({x:Math.sin(.14/2),y:0,z:0,w:Math.cos(.14/2)}));
  for(let frame=0;frame<14*60;frame++){
   const velocity=car.body.linvel(),pace=Math.hypot(velocity.x,velocity.z);
   car.input(1/60,pace,{gas:frame>120&&pace<18?1:0,reverse:0,brake:0,handbrake:0,steering:0});car.sim.step();
   if(frame%3)continue;
   const now=car.body.linvel(),contact={...car.contacts.state,sampleTime:car.contacts.state.time,speed:Math.hypot(now.x,now.y,now.z),verticalSpeed:now.y,impacts:car.contacts.drain(),wheels:car.wheelAudio().map(({contact,suspensionLength,slip,spin})=>({contact,suspensionLength,slip,spin,surface:'asphalt'}))};
   const result=tracker.update(contact);maxFlex=Math.max(maxFlex,result.flex);
   if(result.event)events.push({t:contact.sampleTime,...result.event});
   const values=roadAudioValues(contact,{wetness:.85},{cockpit:true});values.flex=result.flex;
   trace.push({t:contact.sampleTime,values,event:result.event?{...result.event}:null,rpm:car.drivetrain.state.rpm,load:car.drivetrain.state.load,shiftId:car.drivetrain.state.shiftId,contact});
  }
 }finally{car.sim.free();}
 results.push({kind,maxFlex,events,trace});
}
assert.equal(results[0].events.length,0,'a real flat Jolt drive must not produce repeating bump sounds');
assert(results[1].events.some(e=>e.kind==='suspension'),'actual bump compression must produce a body response');
assert(results[2].events.some(e=>e.kind==='landing'),'actual ramp flight must produce a landing response');
assert(results.every(r=>r.events.length<12),'body events remain sparse');

function render(s,seconds){const l=new Float32Array(Math.round(s.rate*seconds)),r=new Float32Array(l.length);for(let i=0;i<l.length;i+=128)s.process(l.subarray(i,i+128),r.subarray(i,i+128));return l;}
function stats(a){let sum=0,peak=0;for(const x of a){assert(Number.isFinite(x));sum+=x*x;peak=Math.max(peak,Math.abs(x));}return {rms:Math.sqrt(sum/a.length),peak};}
const levels=[];
for(const rate of [24000,48000]){
 const s=new RoadSynth(rate,157);s.set({inside:1});assert(s.foley({kind:'suspension',strength:.4,pan:0}));
 const body=stats(render(s,.8));assert(body.rms>0&&body.peak<.01,'new body thumps must stay very quiet');
 s.foley({kind:'landing',strength:.65});s.foley({kind:'suspension',strength:.4});assert.equal(s.foley({strength:1}),false,'foley is capped at two of six existing voices');
 render(s,1);s.reset();s.set({inside:1,flex:1});const strain=stats(render(s,1));assert(strain.rms>0&&strain.peak<.02);
 s.reset();s.set({inside:0,airflow:.25});render(s,1);const slow=stats(render(s,1));
 s.set({airflow:1});render(s,1);const fast=stats(render(s,1));assert(fast.rms>slow.rms*2);
 s.set({inside:1});render(s,1);const cabin=stats(render(s,1));assert(cabin.rms<fast.rms*.8);
 s.reset();render(s,3);assert(stats(render(s,.1)).peak<1e-6,'reset leaves no wind or body noise behind');
 levels.push({rate,body,strain,slow,fast,cabin});
}
fs.mkdirSync('artifacts/vehicle-foley',{recursive:true});fs.writeFileSync('artifacts/vehicle-foley/native-courses.json',JSON.stringify({passed:true,scope:'Actual Jolt drives on diagnostic colliders, ordinary controls; not rendered game journeys',results,levels},null,2));
console.log(JSON.stringify({passed:true,results:results.map(({trace,...r})=>r),levels}));
