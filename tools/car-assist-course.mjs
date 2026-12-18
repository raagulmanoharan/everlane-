import fs from 'node:fs';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
const config=roadSedanConfig(JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
const speed=v=>{const q=v.body.rotation(),s=v.body.linvel();return -(s.x*2*(q.x*q.z+q.w*q.y)+s.y*2*(q.y*q.z-q.w*q.x)+s.z*(1-2*(q.x*q.x+q.y*q.y)));};
export async function assistCourse(enabled,kind){
 const v=await createJoltVehicle({...config,drivingAssists:enabled},0,1.2,0,{surfaceAt:()=>kind==='traction'?'mud':'asphalt',wetness:()=>1,snow:()=>kind==='braking'?.75:0});
 v.sim.createCollider(ColliderDesc.cuboid(1200,1,1200).setTranslation(0,-1,0).setMaterial('terrain'));
 const pedal={gas:0,reverse:0,brake:0,handbrake:0,steering:0},trace=[],times=[];
 let spinIntegral=0,lockedWheelSeconds=0,activeFrames=0,brakeStart=null,stop=null;
 try{
  for(let i=0;i<120;i++){v.input(1/60,speed(v),pedal);v.sim.step();}
  // A snowy launch can take 17 seconds. Allow time for the complete stop.
  for(let i=0;i<1200||(brakeStart&&!stop&&i<1800);i++){
   const t=i/60,pace=Math.abs(speed(v)),braking=kind==='braking'&&(brakeStart||pace>=20);pedal.gas=braking?0:1;pedal.brake=braking?1:0;
   if(pedal.brake&&!brakeStart)brakeStart={x:v.body.translation().x,z:v.body.translation().z,speed:pace,t};
   const start=performance.now();v.input(1/60,speed(v),pedal);v.sim.step();times.push(performance.now()-start);
   const wheels=v.wheelAudio(),a=v.drivetrain.state.handling.assists;
   for(let j=0;j<4;j++){if(!wheels[j].contact)continue;if(kind==='traction'&&j>=2)spinIntegral+=Math.max(0,wheels[j].spin-pace)/60;
    if(pedal.brake&&pace>3&&wheels[j].spin<pace*.2)lockedWheelSeconds+=1/60;}
   if(a.absActive||a.tractionActive)activeFrames++;
   if(brakeStart&&pace<.2&&!stop)stop={distance:Math.hypot(v.body.translation().x-brakeStart.x,v.body.translation().z-brakeStart.z),seconds:t-brakeStart.t};
   if(i%30===0)trace.push({t,speed:pace,cut:a.tractionCut,pressure:[...a.brakeScales]});
   if(!Object.values(v.body.translation()).every(Number.isFinite))throw Error('Non-finite native pose');
  }
  const sorted=times.slice(120).sort((a,b)=>a-b);
  return {enabled,kind,spinIntegral,lockedWheelSeconds,activeFrames,brakeStart,stop,finalSpeed:Math.abs(speed(v)),timing:{p50:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)]},trace};
 }finally{v.sim.free();}
}
if(process.argv[1]?.endsWith('/car-assist-course.mjs')||process.argv[1]==='tools/car-assist-course.mjs'){
 const results=[];for(const kind of ['traction','braking'])for(const on of [false,true])results.push(await assistCourse(on,kind));
 fs.mkdirSync('artifacts/patch-car',{recursive:true});fs.writeFileSync('artifacts/patch-car/assists.json',JSON.stringify({scope:'Native Jolt ordinary-input diagnostic drives; no rendering or hardware FPS claim',results},null,2));
 for(const r of results)console.log(JSON.stringify({...r,trace:undefined}));
}
