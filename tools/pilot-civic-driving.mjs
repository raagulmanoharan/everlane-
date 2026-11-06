import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {readAtlas} from './world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
const atlas=readAtlas();
import {createPhysics} from '../src/physics.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {civicWorld} from '../src/civic-spaces.js';
import {CAMPUS_LAYOUTS} from '../src/authored-campus-layouts.js';

// One continuous production-car drive through every transition. A new car is
// spawned only at the highway start of each travel direction; no edge teleports.
const context=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const seed=atlas.manifest.seedNumber,siteId='mere-council-court',config=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig;
const world=Object.assign(Object.create(World.prototype),{county:atlas,route:createCountyRoute(atlas),seed,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
const renderer=createAuthoredDiscoveryRenderer(world);world.authoredRenderer=renderer;
const service=process.env.PILOT_CIVIC_ROUTE==='service';
const direction=Number(process.env.DRIVE_DIRECTION||1);assert(direction===1||direction===-1);
const results=[],report={passed:false,direction,seed,siteId,atlasRoot:process.env.COUNTY_ATLAS_ROOT||'public/world/mere-v2',evidenceKind:'Continuous production physics and ordinary analogue controls; not native browser visual acceptance',results};
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));

function itineraryPoints(p){
  const path=[];
  const append=q=>{if(!path.length||Math.hypot(q.x-path.at(-1).x,q.z-path.at(-1).z)>.01)path.push(q);};
  for(const part of p.journey.primaryItinerary){
    const edge=p.journey.edges.find(e=>e.id===part.edge);
    assert(edge,'through-campus itinerary references a missing road');
    const count=Math.ceil(edge.length/2);
    for(let i=0;i<=count;i++){
      const q=sampleJourney(p,edge.id,part.direction<0?1-i/count:i/count),v=sitePoint(p,q.x,q.z);
      append({...v,y:q.y+.055,width:edge.width,edge:edge.id,targetSpeed:edge.id==='campus'?4.7:5.8});
    }
  }
  // Enter from an actual highway lane and finish fully merged into the highway.
  // This catches guardrails, pavement discontinuities and bad merge tangents that
  // spawning directly on each separate road cannot reveal.
  const lead=(end,other,before)=>{
    const dz=Math.sign(before?other.z-end.z:end.z-other.z)||-1,side=Math.sign(end.x-world.roadCenter(end.z))||1,offset=end.x-world.roadCenter(end.z),points=[];
    for(let i=0;i<=30;i++){
      const t=i/30,z=before?end.z-dz*60*(1-t):end.z+dz*60*t,u=before?t:1-t,ease=u*u*(3-2*u),lane=side*1.8+(offset-side*1.8)*ease;
      points.push({x:world.roadCenter(z)+lane,z,y:world.roadHeight(z)+.055,width:world.roadHalfWidth(z)*2,edge:'highway',targetSpeed:5.8});
    }
    return points;
  };
  const combined=[...lead(path[0],path[1],true).slice(0,-1),...path,...lead(path.at(-1),path.at(-2),false).slice(1)];
  return combined;
}

function stationPath(points){
  let s=0;return points.map((p,i)=>({...p,s:i?(s+=Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z)):0}));
}
function atStation(points,s){
  s=Math.max(0,Math.min(points.at(-1).s,s));let lo=0,hi=points.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(points[mid].s>s)hi=mid;else lo=mid;}
  const a=points[lo],b=points[hi],t=(s-a.s)/(b.s-a.s||1);
  return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,width:Math.min(a.width,b.width),edge:t<.5?a.edge:b.edge,targetSpeed:Math.min(a.targetSpeed,b.targetSpeed)};
}
function nearestStation(points,position,progress){
  let closest=null,distance=Infinity;
  // Restrict projection to nearby progress. Otherwise an X/Z crossing could
  // silently skip from the elevated route to a later road below it.
  let lo=1,hi=points.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(points[mid].s<progress-9)lo=mid+1;else hi=mid;}
  for(let i=lo;i<points.length;i++){
    const a=points[i-1],b=points[i];if(a.s>progress+30)break;
    const dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((position.x-a.x)*dx+(position.z-a.z)*dz)/(den||1))),x=a.x+dx*t,z=a.z+dz*t,d=Math.hypot(position.x-x,position.z-z);
    if(d<distance){distance=d;closest={s:a.s+(b.s-a.s)*t,distance:d,y:a.y+(b.y-a.y)*t,width:Math.min(a.width,b.width),edge:t<.5?a.edge:b.edge};}
  }
  return closest;
}

// Complete receiving-road trip with an actual photo-pocket stop and reverse-out.
try {
 const plan=atlas.manifest.civicSpaces.find(p=>p.id===siteId);assert(plan,'Missing civic pilot');
 const lane=plan.lanes.find(l=>l.id==='visitor');
 const xy=[{x:65,z:1.8},{x:58,z:1.8},...lane.points,{x:-58,z:1.8},{x:-72,z:1.8}];
 const raw=xy.map(q=>{const w=civicWorld(plan,q.x,q.z);return {...w,y:world.groundHeightAt(w.x,w.z)+.035,width:7,edge:q.z<0?'avenue':'visitor',targetSpeed:q.z<0?3.5:2.5};});
 const base=direction>0?raw:raw.reverse();
 const serviceLane=plan.lanes.find(l=>l.id==='service'),join=serviceLane.points[24];
 const start=civicWorld(plan,service?join.x:-7,service?join.z:25),end=civicWorld(plan,service?join.x:-7,service?join.z:32);
 let pivot=0,best=Infinity;for(let i=0;i<base.length;i++){const d=Math.hypot(base[i].x-start.x,base[i].z-start.z);if(d<best){best=d;pivot=i;}}
 const a=base[Math.max(1,pivot-8)],back=Math.max(1,pivot-24),b=base[Math.max(2,pivot-7)],l=Math.hypot(b.x-a.x,b.z-a.z),dx=(b.x-a.x)/l,dz=(b.z-a.z)/l;
 const pl=Math.hypot(end.x-start.x,end.z-start.z)||1,ex=service?0:(end.x-start.x)/pl,ez=service?Math.cos(plan.angle):(end.z-start.z)/pl;
 const curve=[];for(let i=0;i<=24;i++){const t=i/24,u=1-t;curve.push({x:u*u*u*a.x+3*u*u*t*(a.x+dx*9)+3*u*t*t*(end.x-ex*5)+t*t*t*end.x,z:u*u*u*a.z+3*u*u*t*(a.z+dz*9)+3*u*t*t*(end.z-ez*5)+t*t*t*end.z,y:world.groundHeightAt(end.x,end.z)+.035,width:7,edge:'photo-manoeuvre',targetSpeed:2});}
 const onward=service?serviceLane.points.slice(25).map(q=>{const w=civicWorld(plan,q.x,q.z);return {...w,y:world.groundHeightAt(w.x,w.z)+.035,width:6,edge:'service',targetSpeed:2};}):[];
 const inbound=[...base.slice(0,pivot-8),...curve,...onward],phases=[{name:'receiving-road-to-photo',reverse:false,points:inbound},{name:'reverse-out-of-photo',reverse:true,points:inbound.slice(back).reverse()},{name:'continue-to-receiving-road',reverse:false,points:base.slice(back)}];
 for(const phase of phases)phase.points=stationPath(phase.points);
 const first=base[0],next=base[1],yaw=Math.atan2(-(next.x-first.x),-(next.z-first.z)),car=await createPhysics(world,first.x,first.z,config,{deferRecovery:true});
 try{
  car.body.setTranslation({x:first.x,y:first.y+1.2,z:first.z},true);car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);for(let i=0;i<120;i++)car.step(1/60,new Set());
  report.startupCollision={...car.collisionStreaming};
  for(const phase of phases){
   const points=phase.points,total=points.at(-1).s,result={phase:phase.name,reverse:phase.reverse,length:total,passed:false,maxError:0,trace:[]};results.push(result);
   let progress=0,farthest=0,lastAdvance=0,recorded=-Infinity;
   for(let step=0;step<Math.ceil(total/2*60*2)+2400;step++){
    const position=car.body.translation(),near=nearestStation(points,position,progress);progress=near.s;if(progress>farthest+.15){farthest=progress;lastAdvance=step;}
    result.maxError=Math.max(result.maxError,near.distance);result.progress=progress;
    assert(!car.recovery.pending&&car.recovery.count===0,'Continuous photo journey recovered');
    assert(near.distance<near.width/2-1,`${phase.name} tracking error ${near.distance.toFixed(2)} at ${progress.toFixed(1)}`);
    assert(position.y-near.y>.25&&position.y-near.y<2.1,'Photo journey lost road support');
    assert(step-lastAdvance<1800,`${phase.name} stalled at ${progress.toFixed(1)}`);
    if(progress-recorded>=15){recorded=progress;result.trace.push({s:progress,x:position.x,y:position.y,z:position.z,speed:car.speed()});}
    const speed=Math.abs(car.speed()),remaining=total-progress;
    if(remaining<.85){for(let i=0;i<240;i++)car.step(1/60,{gas:0,reverse:0,brake:1,steering:0,handbrake:0});result.stoppedSpeed=Math.abs(car.speed());assert(result.stoppedSpeed<.15,'Must genuinely stop at phase boundary');result.passed=true;break;}
    const look=3+speed*.35,aim=atStation(points,progress+look),r=car.body.rotation(),forward=new THREE.Vector3(0,0,-1).applyQuaternion(new THREE.Quaternion(r.x,r.y,r.z,r.w)),actual=Math.atan2(-forward.x,-forward.z),desired=Math.atan2(-(aim.x-position.x),-(aim.z-position.z))+(phase.reverse?Math.PI:0),turn=Math.atan2(Math.sin(desired-actual),Math.cos(desired-actual));
    const steeringLimit=Math.min(1,Math.atan(2.91*6.8/Math.max(1,speed*speed))/.58),wheelbase=Math.abs(config.wheels[0].z-config.wheels[2].z),target=Math.min(phase.reverse?2:aim.targetSpeed,Math.sqrt(Math.max(.1,remaining-.6)*1.5)),pedal=clamp((target-speed)*.8+.15,0,1);
    car.step(1/60,{gas:phase.reverse?0:pedal,reverse:phase.reverse?pedal:0,brake:clamp((speed-target-.1)*.5,0,1),handbrake:0,steering:clamp((phase.reverse?1:-1)*Math.atan(2*wheelbase*Math.sin(turn)/look)/(.58*steeringLimit),-1,1)});
   }
   assert(result.passed,'Did not finish '+phase.name);console.log(JSON.stringify({...result,trace:undefined}));
  }
  report.collision={...car.collisionStreaming};report.passed=true;
 }finally{car.dispose();}
}catch(e){report.failure=e.message;throw e;}finally{const output=process.env.PILOT_DRIVE_OUTPUT||'artifacts/pattern-language-pilots-2026-11-05';mkdirSync(output,{recursive:true});writeFileSync(`${output}/${siteId}-${service?'service':'photo'}-drive-${direction}.json`,JSON.stringify(report,null,2));renderer.dispose();texture.dispose();}
