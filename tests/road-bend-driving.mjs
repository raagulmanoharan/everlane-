import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {warmAuthoredRoads} from '../src/authored-road-surfaces.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {sitePoint} from '../src/authored-sites.js';
import {roadCurvature} from '../src/road-guardrails.js';

const context=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1),config=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),results=[];
for(const seed of [42,-379914100]){
 const world=Object.assign(Object.create(World.prototype),{seed,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
 const renderer=createAuthoredDiscoveryRenderer(world);world.authoredRenderer=renderer;await warmAuthoredRoads(world);
 try{for(const id of ['keeper_pier','orchard_screen','relay_garden','winter_conservatory']){
  const plan=world.authored().plan(id),edge=plan.journey.edges.find(e=>e.id==='main');let worst=0,station=0;
  for(let i=1;i<edge.points.length-1;i++){const p=edge.points[i];if(Math.abs(p.x)<plan.width/2+12&&p.z> -plan.depth/2-16&&p.z<plan.depth/2+16)continue;const k=roadCurvature(edge.points[i-1],p,edge.points[i+1]);if(k>worst){worst=k;station=p.s;}}
  for(const direction of [1,-1]){
   const lo=Math.max(0,station-95),hi=Math.min(edge.length,station+95),start=direction>0?lo:hi;
   const sample=s=>{const q=sampleJourney(plan,'main',s/edge.length),w=sitePoint(plan,q.x,q.z);return{...w,y:q.y+.055};};
   const p=sample(start),ahead=sample(start+direction),yaw=Math.atan2(-(ahead.x-p.x),-(ahead.z-p.z));
   const car=await createPhysics(world,p.x,p.z,config,{deferRecovery:true});
   const result={seed,id,direction,radius:1/worst,targetSpeed:9,maxTrackingError:0,minUp:1,minClearance:Infinity,maxClearance:0,passed:false};
   try{
    car.body.setTranslation({x:p.x,y:p.y+1.2,z:p.z},true);car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    for(let i=0;i<120;i++)car.step(1/60,new Set());let progress=start;
    for(let frame=0;frame<3600;frame++){
     const position=car.body.translation(),rotation=car.body.rotation();let nearest=null,distance=Infinity;
     for(let s=Math.max(lo,progress-7);s<=Math.min(hi,progress+7);s+=.4){const q=sample(s),d=Math.hypot(q.x-position.x,q.z-position.z);if(d<distance){distance=d;nearest={...q,s};}}
     progress=nearest.s;result.maxTrackingError=Math.max(result.maxTrackingError,distance);result.minUp=Math.min(result.minUp,1-2*(rotation.x**2+rotation.z**2));
     const clearance=position.y-nearest.y;result.minClearance=Math.min(result.minClearance,clearance);result.maxClearance=Math.max(result.maxClearance,clearance);
     assert(!car.recovery.pending&&car.recovery.count===0,`${id}: unexpected recovery`);assert(distance<edge.width/2-1,`${seed}/${id}/${direction}: left pavement (${distance})`);assert(clearance>.25&&clearance<1.8,`${id}: launched or fell through road`);
     if(direction>0?progress>hi-3:progress<lo+3){result.passed=true;break;}
     const speed=Math.abs(car.speed()),look=5.5+speed*.4,aim=sample(clamp(progress+direction*look,lo,hi));
     const actual=Math.atan2(2*(rotation.w*rotation.y+rotation.x*rotation.z),1-2*(rotation.x**2+rotation.y**2)),desired=Math.atan2(-(aim.x-position.x),-(aim.z-position.z)),turn=Math.atan2(Math.sin(desired-actual),Math.cos(desired-actual));
     const limit=Math.min(1,Math.atan(2.91*6.8/Math.max(1,speed*speed))/.58),wheelbase=Math.abs(config.wheels[0].z-config.wheels[2].z);
     car.step(1/60,{gas:clamp((9-speed)*.8+.15,0,1),brake:clamp((speed-9.2)*.4,0,1),reverse:0,handbrake:0,steering:clamp(-Math.atan(2*wheelbase*Math.sin(turn)/look)/(.58*limit),-1,1)});
    }
    assert(result.passed,`${seed}/${id}/${direction}: drive stalled`);assert(result.minUp>.85);results.push(result);console.log(JSON.stringify(result));
   }finally{car.dispose();}
  }
 }}finally{renderer.dispose();}
}
texture.dispose();mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/road-bend-driving.json',JSON.stringify({passed:true,results},null,2));
