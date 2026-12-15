import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve(process.env.HANDLING_ROOT||'.');
const {createJoltVehicle,ColliderDesc}=await import(pathToFileURL(process.env.VEHICLE_MODULE||path.join(root,'src/vehicle-jolt.js')));
const {roadSedanConfig}=await import(pathToFileURL(path.join(root,'src/vehicle-handling.js')));
const config=roadSedanConfig(JSON.parse(fs.readFileSync(path.join(root,'public/assets/uploaded-car-surfaces.json'))).vehicleConfig);
const output=process.env.HANDLING_OUTPUT||'artifacts/handling/course.json';
const axes=(gas=0,steering=0,handbrake=0)=>({gas,steering,handbrake,brake:0,reverse:0});
const forwardSpeed=v=>{const q=v.body.rotation(),s=v.body.linvel();return -(s.x*2*(q.x*q.z+q.w*q.y)+s.y*2*(q.y*q.z-q.w*q.x)+s.z*(1-2*(q.x*q.x+q.y*q.y)));};
const slipAngle=v=>{const q=v.body.rotation(),s=v.body.linvel();return Math.atan2(s.x*(1-2*(q.y*q.y+q.z*q.z))+s.y*2*(q.x*q.y+q.w*q.z)+s.z*2*(q.x*q.z-q.w*q.y),Math.max(2,Math.abs(forwardSpeed(v))));};
async function drive(name,{surface='asphalt',wetness=.85,seconds=16,input,setup,assists=true}={}){
 const v=await createJoltVehicle({...config,drivingAssists:assists},0,1.2,0,{surfaceAt:()=>surface,wetness:()=>wetness}),trace=[],timings=[];
 v.sim.createCollider(ColliderDesc.cuboid(600,1,1200).setTranslation(0,-1,-500).setMaterial('terrain'));
 setup?.(v);let timeTo50=null,maxSlip=0,airtime=0,flight=0,maxFlight=0,minUp=1,maxY=0,minSuspension=Infinity,maxSuspension=0,slidingSeconds=0,turnStart=null,manoeuvreStart=null,brakeStart=null,stop=null;
 try{
  for(let i=0;i<120;i++){v.input(1/60,forwardSpeed(v),axes());v.sim.step();}
  const start=v.body.translation();
  for(let i=0;i<seconds*60;i++){
   const t=i/60,speed=forwardSpeed(v),slip=slipAngle(v);
   const manoeuvre=name.startsWith('slide-')||name.startsWith('turn-');
   if(manoeuvre&&manoeuvreStart===null&&speed>=20)manoeuvreStart=t;
   const controlTime=manoeuvre?(manoeuvreStart===null?-1:t-manoeuvreStart):t;
   const controls=input?.(controlTime,{speed,slip,v})||axes(1),begin=performance.now();
   if(!brakeStart&&controls.brake>.9&&speed>5)brakeStart={...v.body.translation(),speed,t};
   if(brakeStart&&!stop&&Math.abs(speed)<.1){
     const p=v.body.translation();
     stop={distance:Math.hypot(p.x-brakeStart.x,p.z-brakeStart.z),seconds:t-brakeStart.t};
   }
   if(!turnStart&&Math.abs(controls.steering)>.01){const q=v.body.rotation();turnStart={...v.body.translation(),rightX:1-2*(q.y*q.y+q.z*q.z),rightZ:2*(q.x*q.z-q.w*q.y)};}
   v.input(1/60,speed,controls);v.sim.step();timings.push(performance.now()-begin);
   const p=v.body.translation(),q=v.body.rotation(),w=v.wheelState().wheels,contact=w.filter(w=>w.contact).length;
   if(timeTo50===null&&speed>=50/3.6)timeTo50=t;
   const deg=Math.abs(slip)*180/Math.PI;maxSlip=Math.max(maxSlip,deg);if(deg>8&&deg<55&&speed>6)slidingSeconds+=1/60;
   if(contact===0){airtime+=1/60;flight+=1/60;maxFlight=Math.max(maxFlight,flight);}else flight=0;
   minUp=Math.min(minUp,1-2*(q.x*q.x+q.z*q.z));maxY=Math.max(maxY,p.y);
   for(const a of w){minSuspension=Math.min(minSuspension,a.suspensionLength);maxSuspension=Math.max(maxSuspension,a.suspensionLength);}
   if(i%12===0)trace.push({t,speed,slipDegrees:slip*180/Math.PI,position:p,contact,upY:1-2*(q.x*q.x+q.z*q.z),suspension:w.map(w=>w.suspensionLength),controls,gear:v.drivetrain.state.gear});
   if(!Object.values(p).every(Number.isFinite))throw Error('Non-finite pose: '+name);
  }
  const end=v.body.translation(),speed=forwardSpeed(v),sorted=timings.slice(120).sort((a,b)=>a-b);
  return {name,surface,wetness,seconds,brakeStart,stop,manoeuvreStart,turnStart,turnLateral:turnStart?(end.x-turnStart.x)*turnStart.rightX+(end.z-turnStart.z)*turnStart.rightZ:null,timeTo50,maxSlipDegrees:maxSlip,slidingSeconds,airtime,maxFlight,minUp,maxY,suspension:{min:minSuspension,max:maxSuspension},end,speed,finalSlipDegrees:slipAngle(v)*180/Math.PI,distance:Math.hypot(end.x-start.x,end.z-start.z),contacts:v.wheelState().wheels.filter(w=>w.contact).length,handling:v.drivetrain.state.handling||null,timing:{scope:'Node/container raw Jolt input+step; no rendering or streamed collision construction',p50:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)],p99:sorted[Math.floor(sorted.length*.99)]},trace};
 }finally{v.sim.free();}
}
const cases=[
 ['acceleration',{seconds:24}],
 // Reach the same 80 km/h before applying service brakes. Once the test
 // begins, hold pressure through rest. Compare actual Jolt stopping distances.
 ...[0,1].map(wetness=>{
   let braking=false;
   return ['stop-'+(wetness?'wet':'dry'),{wetness,seconds:19,input:(t,{speed})=>{
     if(t===0)braking=false;
     if(speed>=80/3.6)braking=true;
     return braking?{...axes(),brake:1}:axes(1);
   }}];
 }),
 ['coast-brake',{seconds:20,input:t=>t<10?axes(1):t<15?axes():{...axes(),brake:1}}],
 // Isolate the underlying tyre/surface model here. Traction-control efficacy
 // has its own paired native drives; otherwise it confounds the grip check.
 ...['asphalt','gravel','grass','dirt'].map(surface=>['grip-'+surface,{surface,assists:false,seconds:12,input:t=>axes(t<5?1:.38,t<5?0:.42)}]),
 // A paired 72 km/h manoeuvre on the production sedan. The former six-second
 // launch entered at different speeds for the obsolete 750 kg asset tune.
 // Lift, steer/pull, release/countersteer, then stop using ordinary pedals.
 ...[0,1].flatMap(hand=>[-1,1].map(side=>[(hand?'slide-':'turn-')+side,{seconds:22,input:(t,{slip})=>t<0?axes(1):t<1.5?axes(0,side*.8,hand):t<3?axes(.55,Math.max(-1,Math.min(1,slip*2.3))):t<5?axes(.28,Math.max(-1,Math.min(1,slip*3))):{...axes(),brake:.65}}])),
 ['bump',{seconds:12,setup:v=>v.sim.createCollider(ColliderDesc.cuboid(4,.09,.35).setTranslation(0,.09,-35)),input:(t,{speed})=>axes(speed<12?.6:0)}],
 ['jump',{seconds:14,setup:v=>v.sim.createCollider(ColliderDesc.cuboid(5,.15,10).setTranslation(0,1.35,-40).setRotation({x:Math.sin(.14/2),y:0,z:0,w:Math.cos(.14/2)})),input:(t,{speed})=>axes(speed<18?1:0)}],
];
export async function runHandlingCourse({destination=output,selected,quiet=false}={}){
 const report={source:process.env.VEHICLE_MODULE||'src/vehicle-jolt.js',vehicleMass:config.mass,scope:'Actual native Jolt simulation with ordinary analogue inputs on diagnostic colliders; not rendered gameplay or calibrated vehicle data',results:[]};
 for(const [name,options]of cases){if(selected&&!selected.includes(name))continue;const r=await drive(name,options);report.results.push(r);if(!quiet)console.log(JSON.stringify({...r,trace:undefined}));}
 fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,JSON.stringify(report,null,2));return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await runHandlingCourse({selected:process.env.HANDLING_CASES?.split(',')});
