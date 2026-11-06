import {siteReceivingRoad} from '../src/site-receiving-road.js';
import {atSurveyArrival} from '../src/survey-wayfinding.js';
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
import {CAMPUS_LAYOUTS} from '../src/authored-campus-layouts.js';

// One continuous production-car drive through every transition. A new car is
// spawned only at the highway start of each travel direction; no edge teleports.
const context=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>context})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const seed=atlas.manifest.seedNumber,siteId=process.env.DESTINATION_SITE||'north_observatory',config=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig;
const world=Object.assign(Object.create(World.prototype),{county:atlas,route:createCountyRoute(atlas),seed,size:64,stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
const renderer=createAuthoredDiscoveryRenderer(world);world.authoredRenderer=renderer;
const results=[],report={passed:false,seed,siteId,atlasRoot:process.env.COUNTY_ATLAS_ROOT||'public/world/mere-v2',evidenceKind:'Continuous production physics and ordinary analogue controls; not native browser visual acceptance',results};
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));

function itineraryPoints(p){
  const receiving=siteReceivingRoad(world,p);
  const path=[];
  const append=q=>{if(!path.length||Math.hypot(q.x-path.at(-1).x,q.z-path.at(-1).z)>.01)path.push(q);};
  for(const part of (process.env.PILOT_ITINERARY?p.journey.optionalItineraries.find(v=>v.id===process.env.PILOT_ITINERARY).parts:p.journey.primaryItinerary)){
    const edge=p.journey.edges.find(e=>e.id===part.edge);
    assert(edge,'through-campus itinerary references a missing road');
    const startS=part.startS||0,run=edge.length-startS,count=Math.ceil(run/2);
    for(let i=0;i<=count;i++){
      const q=sampleJourney(p,edge.id,(startS+(part.direction<0?1-i/count:i/count)*run)/edge.length),v=sitePoint(p,q.x,q.z);
      append({...v,y:q.y+.055,width:edge.width,edge:edge.id,targetSpeed:edge.id==='campus'?4.7:5.8});
    }
  }
  // Enter from an actual highway lane and finish fully merged into the highway.
  // This catches guardrails, pavement discontinuities and bad merge tangents that
  // spawning directly on each separate road cannot reveal.
  const lead=(end,other,before)=>{
    const dz=Math.sign(before?other.z-end.z:end.z-other.z)||-1,side=Math.sign(end.x-receiving.roadCenter(end.z))||1,offset=end.x-receiving.roadCenter(end.z),points=[];
    for(let i=0;i<=30;i++){
      const t=i/30,z=before?end.z-dz*60*(1-t):end.z+dz*60*t,u=before?t:1-t,ease=u*u*(3-2*u),lane=side*1.8+(offset-side*1.8)*ease;
      points.push({x:receiving.roadCenter(z)+lane,z,y:receiving.roadHeight(z)+.055,width:receiving.roadHalfWidth(z)*2,edge:'highway',targetSpeed:5.8});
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

async function hallRecovery(plan,hall){
  // This isolated manual-recovery scenario follows the completed uninterrupted
  // journeys above. It checks an interior road pose without using recovery to
  // make either journey pass.
  const start=sitePoint(plan,hall.laneX,(hall.front+hall.back)/2),ahead=sitePoint(plan,hall.laneX,(hall.front+hall.back)/2+5),yaw=Math.atan2(-(ahead.x-start.x),-(ahead.z-start.z));
  const car=await createPhysics(world,start.x,start.z,config,{deferRecovery:true});
  try{
    car.body.setTranslation({x:start.x,y:plan.y+1.255,z:start.z},true);car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    for(let i=0;i<120;i++)car.step(1/60,new Set());
    for(let i=0;i<120;i++)car.step(1/60,{gas:.3,brake:0,reverse:0,handbrake:0,steering:0});
    assert(!car.recovery.pending&&car.recovery.count===0,'hall recovery setup must drive without recovery');
    const safe={...car.recovery.lastSafe};
    assert.equal(safe.siteId,plan.id);assert.equal(safe.edge,plan.pilotRevision?'service':'campus');assert.equal(safe.structure,'ground');
    assert(Number.isFinite(safe.s),'interior recovery must retain road arc length');
    car.requestRecovery('acceptance-manual');assert(car.recovery.pending);car.completeRecovery();
    const returned=car.body.translation();
    assert(Math.hypot(returned.x-safe.x,returned.z-safe.z)<.01&&Math.abs(returned.y-safe.y)<.01,'hall reset must restore its saved interior road pose');
    for(let i=0;i<120;i++)car.step(1/60,new Set());
    const position=car.body.translation(),surface=world.driveSurfaceAt(position.x,position.z,position.y),local=localPoint(plan,position.x,position.z);
    assert.equal(surface?.siteId,plan.id);assert.equal(surface?.edge,plan.pilotRevision?'service':'campus');assert.equal(surface?.structure,'ground');
    assert(Math.abs(local.x-hall.laneX)<hall.laneWidth/2-1&&local.z>hall.front&&local.z<hall.back,'manual recovery must remain inside the hall');
    assert.equal(car.recovery.count,1,'only the deliberate manual hall recovery is allowed');
    return{siteId:surface.siteId,edge:surface.edge,structure:surface.structure,insideHall:true,manualResetCount:car.recovery.count};
  }finally{car.dispose();}
}

try{
  const plan=world.authored().plan(siteId),hall=(!plan.pilotRevision||process.env.PILOT_ITINERARY)?CAMPUS_LAYOUTS[siteId].hall:null;
  if(CAMPUS_LAYOUTS[siteId].through.length>1)assert(plan.journey.primaryItinerary.some(p=>p.edge==='campus'),'through route must pass through the campus');
  const base=itineraryPoints(plan),directions=process.env.DESTINATION_TRAVEL?.split(',').map(Number)||[1,-1];
  for(const direction of directions){
    const points=stationPath(direction>0?base:[...base].reverse()),first=points[0],next=points[1],total=points.at(-1).s;
    const yaw=Math.atan2(-(next.x-first.x),-(next.z-first.z)),car=await createPhysics(world,first.x,first.z,config,{deferRecovery:true});
    const result={direction,passed:false,length:total,progress:0,maxTrackingError:0,minimumRoadClearance:Infinity,maximumRoadClearance:-Infinity,visitedEdges:[],insideHall:false,steps:0,trace:[]};results.push(result);
    try{
      car.body.setTranslation({x:first.x,y:first.y+1.2,z:first.z},true);car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
      for(let i=0;i<120;i++)car.step(1/60,new Set());
      // Keep cold construction separate from streamed driving. This only resets
      // the reported high-water mark; it changes no simulation or scheduler state.
      result.startupCollision={...car.collisionStreaming};car.collisionStreaming.maxSliceMs=0;
      const forward=new THREE.Vector3(),quat=new THREE.Quaternion(),visited=new Set();let progress=0,farthest=0,lastAdvance=0,recorded=-Infinity;
      const maxSteps=Math.ceil(total/4.7*60*1.8)+2400;
      for(let step=0;step<maxSteps;step++){
        const position=car.body.translation(),near=nearestStation(points,position,progress);assert(near,'lost route progress');
        progress=near.s;if(progress>farthest+.25){farthest=progress;lastAdvance=step;}
        result.progress=progress;result.steps=step;result.maxTrackingError=Math.max(result.maxTrackingError,near.distance);visited.add(near.edge);
        const clearance=position.y-near.y;result.minimumRoadClearance=Math.min(result.minimumRoadClearance,clearance);result.maximumRoadClearance=Math.max(result.maximumRoadClearance,clearance);
        if(progress-recorded>=20){recorded=progress;result.trace.push({s:progress,x:position.x,y:position.y,z:position.z,edge:near.edge,speed:car.speed(),error:near.distance});}
        assert(!car.recovery.pending&&car.recovery.count===0,`travel ${direction} recovered at ${progress.toFixed(1)}m: ${car.recovery.reason}`);
        assert(near.distance<near.width/2-1,`travel ${direction} left pavement at ${progress.toFixed(1)}m: ${near.distance.toFixed(2)}m from ${near.edge}`);
        assert(clearance>.25&&clearance<2.1,`travel ${direction} lost designed road level at ${progress.toFixed(1)}m: chassis ${clearance.toFixed(2)}m above ${near.edge}`);
        assert(step-lastAdvance<1200,`travel ${direction} stalled at ${progress.toFixed(1)}m on ${near.edge}`);
        if(process.env.DESTINATION_STOP==='arrival'&&!result.arrivalStop&&atSurveyArrival(plan,position)){
          let braking=0;
          while(Math.abs(car.speed())>.15&&braking++<600)car.step(1/60,{gas:0,reverse:0,brake:1,handbrake:0,steering:0});
          for(let hold=0;hold<90;hold++)car.step(1/60,{gas:0,reverse:0,brake:1,handbrake:0,steering:0});
          const stopped=car.body.translation();
          assert(Math.abs(car.speed())<.15&&atSurveyArrival(plan,stopped),'stop must remain inside the real arrival/photo area');
          result.arrivalStop={position:{...stopped},speed:Math.abs(car.speed()),heldSeconds:1.5};
          continue;
        }
        const local=localPoint(plan,position.x,position.z);
        if(hall&&['campus','service'].includes(near.edge)&&Math.abs(local.x-hall.laneX)<hall.laneWidth/2-1&&local.z>hall.front+8&&local.z<hall.back-8)result.insideHall=true;
        if(progress>total-3){result.passed=true;break;}
        const speed=Math.abs(car.speed()),look=5.5+speed*.4,aim=atStation(points,progress+look),r=car.body.rotation();quat.set(r.x,r.y,r.z,r.w);forward.set(0,0,-1).applyQuaternion(quat);
        const actual=Math.atan2(-forward.x,-forward.z),desired=Math.atan2(-(aim.x-position.x),-(aim.z-position.z)),turn=Math.atan2(Math.sin(desired-actual),Math.cos(desired-actual));
        // Analogue pure pursuit supplies ordinary pedal/steering inputs. It
        // compensates the production vehicle's speed-sensitive steering limit;
        // it never changes the body pose or forces the car onto the path.
        const steeringLimit=Math.min(1,Math.atan(2.91*6.8/Math.max(1,speed*speed))/.58),wheelbase=Math.abs(config.wheels[0].z-config.wheels[2].z);
        car.step(1/60,{gas:clamp((aim.targetSpeed-speed)*.8+.15,0,1),brake:clamp((speed-aim.targetSpeed-.2)*.4,0,1),reverse:0,handbrake:0,steering:clamp(-Math.atan(2*wheelbase*Math.sin(turn)/look)/(.58*steeringLimit),-1,1)});
      }
      result.visitedEdges=[...visited];result.collision={...car.collisionStreaming};
      assert(result.passed,`travel ${direction} did not complete the uninterrupted itinerary`);
      if(process.env.DESTINATION_STOP==='arrival')assert(result.arrivalStop,'trip must include a real arrival/photo stop');
      if(hall)assert(result.insideHall,`travel ${direction} never physically drove inside the research hall`);
      for(const edge of ['highway',...(process.env.PILOT_ITINERARY?plan.journey.optionalItineraries.find(v=>v.id===process.env.PILOT_ITINERARY).parts:plan.journey.primaryItinerary).map(p=>p.edge)])assert(visited.has(edge),`travel ${direction} skipped ${edge}`);
      console.log(JSON.stringify({...result,trace:undefined}));
    }finally{result.lastPosition={...car.body.translation()};result.lastRotation={...car.body.rotation()};result.lastSpeed=car.speed();car.dispose();}
  }
  if(hall)report.manualHallRecovery=await hallRecovery(plan,hall);
  report.passed=true;
}catch(error){
  report.failure=error.message;
  throw error;
}finally{
  const suffix=process.env.PILOT_ITINERARY?'-'+process.env.PILOT_ITINERARY:'';
  const name=siteId==='north_observatory'?'connected-campus-driving':`connected-campus-driving-${siteId}-${seed}`;
  const output=process.env.PILOT_DRIVE_OUTPUT||'artifacts/pattern-language-pilots-2026-11-05/drives-baseline';mkdirSync(output,{recursive:true});writeFileSync(`${output}/${name}${suffix}.json`,JSON.stringify(report,null,2));
  renderer.dispose();texture.dispose();
}
