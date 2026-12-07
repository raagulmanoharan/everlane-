import assert from 'node:assert/strict';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
const keys=(...controls)=>new Set(controls), dt=1/60;
const muOptions={dry:0,wet:1};
// Vehicle mount points and bounds from the released uploaded-car metadata.
const asset={"wheels":[{"x":-0.8140193361043929,"z":-1.5358984863758085,"radius":0.3315296424400968},{"x":0.8155707031488418,"z":-1.5358987307548522,"radius":0.3315296424400939},{"x":-0.8140189206600189,"z":1.376142578125,"radius":0.33152965721772304},{"x":0.8155711674690246,"z":1.3761423337459564,"radius":0.3315296572177172}],"chassisHalfExtents":[0.83,0.3,2.14],"connectionY":-0.2,"suspensionRest":0.5,"mass":750};
function mag(v){return Math.hypot(v.x,v.z);}
async function run(op,surface){
 const p=await createJoltVehicle(roadSedanConfig(asset),0,1.2,0,{wetness:()=>muOptions[surface]});
 try{
 const {sim,body,drivetrain,input}=p;
 sim.createCollider(ColliderDesc.cuboid(240,.5,1000).setTranslation(0,-.5,0).setMaterial('asphalt'));
 function step(controls){
  const v=body.linvel(), q=body.rotation();
  const pace=-(v.x*2*(q.x*q.z+q.w*q.y)+v.y*2*(q.y*q.z-q.w*q.x)+v.z*(1-2*(q.x*q.x+q.y*q.y)));
  input(dt,pace,controls);sim.timestep=dt;sim.step();
 }
 for(let i=0;i<240;i++)step(keys());
 let s100=null,at50=null, peakSpeed=0,shifts=0,gear=1;
 const trace=[];
 const switchTo=op==='stop'?25:op==='launch'?40:17;
 for(let i=0;i<25/dt;i++){
  step(keys('gas'));
  const speed=mag(body.linvel());
  if(speed>=50/3.6&&at50===null)at50=i*dt;
  if(gear!==drivetrain.state.gear){shifts++;gear=drivetrain.state.gear;}
  peakSpeed=Math.max(speed,peakSpeed);
  if(i%2===0)trace.push({t:i*dt,speed,...Object.fromEntries(['rpm','load','gear','shiftId','shifting'].map(k=>[k,drivetrain.state[k]]))});
  if(speed>=100/3.6&&s100===null)s100=i*dt;
  if(speed>=switchTo)break;
 }
 const start=body.translation(),startPace=mag(body.linvel());
 let peakSlip=0,stopAt=null,brakeTorque=false,surfaceSlip=0;
 for(let i=0;i<7/dt;i++){
  const ctrl=op==='drift'?(i<.45/dt?keys('right','handbrake'):i<1/dt?keys('left'):keys()):op==='bend'?i<.45/dt?keys('right'):keys():op==='stop'?keys('brake'):keys();
  step(ctrl);
  const h=drivetrain.state.handling;
  peakSlip=Math.max(peakSlip,Math.abs(h.slipAngle));
  if(op==='drift'&&i<.45/dt&&h.assists.absActive)brakeTorque=true;
  if(i%2===0)trace.push({t:trace.at(-1).t+1/30,speed:mag(body.linvel()),op,slip:Math.abs(h.slipAngle),wheels:p.wheelAudio().map(w=>({contact:w.contact,surface:w.material,slip:w.slip,roll:w.roll,scrub:w.scrub,sideSlip:w.sideSlip,loadShare:w.loadShare,normalY:w.normalY})),...Object.fromEntries(['rpm','load','gear','shiftId','shifting'].map(k=>[k,drivetrain.state[k]]))});
  for(const w of p.wheelAudio())surfaceSlip=Math.max(surfaceSlip,w.slip);
  if(mag(body.linvel())<.5&&stopAt===null){stopAt={metres:Math.hypot(body.translation().x-start.x,body.translation().z-start.z),s:i*dt};if(op==='stop')break;}
 }
 return {op,surface,shifts,at50,s100,peakSpeed,peakSlip,startPace,stopAt,brakeTorque,surfaceSlip,trace};
 }finally{p.sim.free();}
}
const runs=await Promise.all([run('launch','dry'),run('stop','dry'),run('stop','wet'),run('bend','wet'),run('drift','wet'),run('drift','dry')]);
const [launch,stopDry,stopWet,bend,drift]=runs;
if(process.env.DRIVE_DIAGNOSTICS)console.error(JSON.stringify(runs.map(({trace,...r})=>r),null,2));
assert(launch.shifts>1&&launch.s100>=10&&launch.s100<17);
assert(stopDry.stopAt&&stopWet.stopAt&&stopWet.stopAt.metres>stopDry.stopAt.metres);

assert(drift.peakSlip>bend.peakSlip+.035, JSON.stringify([bend.peakSlip,drift.peakSlip]));
if(process.env.DRIVE_TRACE)console.log(JSON.stringify(runs));
else console.log(JSON.stringify(runs.map(({trace,...report})=>report),null,2));
