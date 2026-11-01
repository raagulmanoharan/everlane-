import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
import {sampleJourney,JOURNEY_VERSION} from '../src/authored-journeys.js';
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});globalThis.document={createElement:()=>({getContext:()=>ctx})};
const config=JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig;
const w=Object.assign(Object.create(World.prototype),{seed:-379914100,size:64}),texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
w.authoredRenderer=createAuthoredDiscoveryRenderer(Object.assign(w,{stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture}));
const results=[],ids=process.env.JOURNEY_ONLY?.split(','),edgeIds=process.env.JOURNEY_EDGES?.split(','),report={passed:false,seed:w.seed,requestedSites:ids||'all',requestedEdges:edgeIds||'all',results};
try{
 const plans=w.authored().all().filter(p=>!ids||ids.includes(p.id));assert(plans.length,'requested sites must exist');
 for(const p of plans)for(const edge of p.journey.edges.filter(e=>!edgeIds||edgeIds.includes(e.id))){
  assert.equal(p.journey.version,JOURNEY_VERSION);
  for(const reverse of [false,true]){
   const attempt={id:p.id,edge:edge.id,reverse,trace:[]};report.currentAttempt=attempt;
   const first=sampleJourney(p,edge.id,reverse?1:0),next=sampleJourney(p,edge.id,reverse?1-6/edge.length:6/edge.length),q=sitePoint(p,first.x,first.z),target=sitePoint(p,next.x,next.z),yaw=Math.atan2(-(target.x-q.x),-(target.z-q.z)),car=await createPhysics(w,q.x,q.z,config,{deferRecovery:true});
   car.body.setTranslation({x:q.x,y:first.y+1.2,z:q.z},true);car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
   for(let i=0;i<120;i++)car.step(1/60,new Set());
   let passed=false,maxError=0,steps=0,progress=reverse?edge.length:0;
   const maxSteps=Math.ceil(edge.length/3*60)+1800,forward=new THREE.Vector3(),quat=new THREE.Quaternion();
   for(;steps<maxSteps;steps++){
    const pos=car.body.translation(),l=localPoint(p,pos.x,pos.z);let best=null,dist=Infinity;
    for(let i=1;i<edge.points.length;i++){const a=edge.points[i-1],b=edge.points[i];if(Math.abs(a.s-progress)>28)continue;const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((l.x-a.x)*dx+(l.z-a.z)*dz)/(dx*dx+dz*dz))),x=a.x+dx*t,z=a.z+dz*t,d=Math.hypot(l.x-x,l.z-z);if(d<dist){dist=d;best=a.s+(b.s-a.s)*t;}}
    assert(best!==null,'tracking failed');progress=best;maxError=Math.max(maxError,dist);
    if(steps%30===0){attempt.trace.push({step:steps,s:progress,error:dist,speed:car.speed(),position:[pos.x,pos.y,pos.z]});if(attempt.trace.length>16)attempt.trace.shift();}
    if(reverse?progress<3:progress>edge.length-3){passed=true;break;}
    assert(dist<edge.width/2-1.02,`${p.id}/${edge.id} swept vehicle leaves pavement at ${progress.toFixed(1)}m (${dist.toFixed(2)}m centre error)`);
    const aim=sampleJourney(p,edge.id,(progress+(reverse?-1:1)*5.5)/edge.length),target=sitePoint(p,aim.x,aim.z),r=car.body.rotation();quat.set(r.x,r.y,r.z,r.w);forward.set(0,0,-1).applyQuaternion(quat);
    const actual=Math.atan2(-forward.x,-forward.z),desired=Math.atan2(-(target.x-pos.x),-(target.z-pos.z)),turn=Math.atan2(Math.sin(desired-actual),Math.cos(desired-actual));
    const keys=new Set(Math.abs(car.speed())<4.7?['gas']:['brake']);if(Math.abs(turn)>.012)keys.add(turn>0?'left':'right');car.step(1/60,keys);assert(!car.recovery.pending,`${p.id}/${edge.id} recovery: ${car.recovery.reason}`);
   }
   const result={id:p.id,edge:edge.id,reverse,passed,maxError,steps,length:edge.length,progress,collision:car.collisionStreaming};results.push(result);car.dispose();console.log(JSON.stringify(result));assert(passed,`${p.id}/${edge.id} stalled at ${progress}`);delete report.currentAttempt;
  }
 }
 assert(results.length,'requested route edges must exist');report.passed=true;
}catch(error){report.failure=error.message;throw error;
}finally{fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync('artifacts/discovery-detours.json',JSON.stringify(report,null,2));w.authoredRenderer.dispose();texture.dispose();}
