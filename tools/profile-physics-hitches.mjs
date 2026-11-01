// Fixed-step driving probe using the real seeded world and Jolt vehicle.
// Reports CPU step durations in Node, not browser frame time or Mac GPU FPS.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';

const label=process.argv[2]||'candidate';
if(!/^[a-z0-9-]+$/.test(label))throw Error('Invalid profile label');
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const config=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig;
const world=Object.assign(Object.create(World.prototype),{seed:-379914100,size:64});
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
world.authoredRenderer=createAuthoredDiscoveryRenderer(Object.assign(world,{stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture}));
let car;
try{
 const site=world.authored().plan('keeper_pier'),edge=site.journey.edges.find(e=>e.id==='main');
 const first=sampleJourney(site,edge.id,0),next=sampleJourney(site,edge.id,6/edge.length),start=sitePoint(site,first.x,first.z),target=sitePoint(site,next.x,next.z);
 const yaw=Math.atan2(-(target.x-start.x),-(target.z-start.z));
 car=await createPhysics(world,start.x,start.z,config,{deferRecovery:true});
 car.body.setTranslation({x:start.x,y:first.y+1.2,z:start.z},true);car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
 for(let i=0;i<120;i++)car.step(1/60,new Set());
 car.collisionStreaming.maxSliceMs=0;
 let progress=0,maxError=0;const timings=[],spikes=[],forward=new THREE.Vector3(),quat=new THREE.Quaternion();
 for(let step=0;step<8000&&progress<400;step++){
  const pos=car.body.translation(),local=localPoint(site,pos.x,pos.z);let nearest=null,dist=Infinity;
  for(let i=1;i<edge.points.length;i++){
   const a=edge.points[i-1],b=edge.points[i];if(Math.abs(a.s-progress)>28)continue;
   const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((local.x-a.x)*dx+(local.z-a.z)*dz)/(dx*dx+dz*dz))),x=a.x+dx*t,z=a.z+dz*t,d=Math.hypot(local.x-x,local.z-z);
   if(d<dist){dist=d;nearest=a.s+(b.s-a.s)*t;}
  }
  if(nearest===null||dist>=edge.width/2||car.recovery.pending)throw Error(`Drive left the route: ${progress.toFixed(1)} m, ${dist.toFixed(2)} m`);
  progress=nearest;maxError=Math.max(maxError,dist);
  const aim=sampleJourney(site,edge.id,(progress+5.5)/edge.length),point=sitePoint(site,aim.x,aim.z),r=car.body.rotation();
  quat.set(r.x,r.y,r.z,r.w);forward.set(0,0,-1).applyQuaternion(quat);
  const actual=Math.atan2(-forward.x,-forward.z),desired=Math.atan2(-(point.x-pos.x),-(point.z-pos.z)),turn=Math.atan2(Math.sin(desired-actual),Math.cos(desired-actual));
  const keys=new Set(Math.abs(car.speed())<4.7?['gas']:['brake']);if(Math.abs(turn)>.012)keys.add(turn>0?'left':'right');
  const rebuilds=car.collisionStreaming.rebuilds,emergencies=car.collisionStreaming.emergencyBuilds,startTime=performance.now();
  car.step(1/60,keys);const duration=performance.now()-startTime;timings.push(duration);
  if(duration>8)spikes.push({step,progress,duration,rebuild:car.collisionStreaming.rebuilds!==rebuilds,emergency:car.collisionStreaming.emergencyBuilds!==emergencies});
 }
 if(progress<390)throw Error(`Drive stalled at ${progress.toFixed(1)} m`);
 timings.sort((a,b)=>a-b);const quantile=q=>timings[Math.min(timings.length-1,Math.floor(timings.length*q))];
 const report={label,scenario:'keeper pier main approach, 400 m, fixed 60 Hz simulation, Node CPU',steps:timings.length,progress,maxError,ms:{p50:quantile(.5),p95:quantile(.95),p99:quantile(.99),max:timings.at(-1)},spikes,collisions:car.collisionStreaming};
 mkdirSync('artifacts',{recursive:true});writeFileSync(`artifacts/physics-${label}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{car?.dispose();world.authoredRenderer.dispose();texture.dispose();}
