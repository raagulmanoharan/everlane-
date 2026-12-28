// Run from the repository root. One atlas, one car at a time. Pass site IDs
// for a subset, --stops for straight-line checks or --parking for local drives.
// --mainline checks both traffic lanes beside the three affected junctions.
// --record writes full evidence. ARRIVAL_TRACES selects an optional pose folder.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createPhysics} from '../src/physics.js';
import {HANDLING,roadSedanConfig} from '../src/vehicle-handling.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {CAMPUS_LAYOUTS} from '../src/authored-campus-layouts.js';
import {siteReceivingRoad} from '../src/site-receiving-road.js';
import {createCountyRoute} from '../src/county-route.js';
import {COUNTY} from '../src/county-config.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createScannedProps} from '../src/scanned-props.js';
import {traceDrive} from './arrival-trace.mjs';
import {driveReturn,verifyReturn} from './arrival-campus-return.mjs';
import {driveParking} from './arrival-campus-parking.mjs';
import {inspectStop} from './arrival-campus-stops.mjs';

const root='public'+COUNTY.assetRoot;
const county=readAtlas(root);
const config=roadSedanConfig(JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
const canvas=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>canvas})};
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const world=Object.assign(Object.create(World.prototype),{
  county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64,
  stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,scene:new THREE.Scene(),
  surfaceUniforms:{surfaceWetness:{value:.8},surfaceSnow:{value:0}}
});
world.authoredRenderer=createAuthoredDiscoveryRenderer(world);
// Physics uses the production placement and collider paths. Map decoding and
// real scan triangles belong to the separate visual comparison.
world.scannedProps=createScannedProps(world,{baseURL:'physics-fixture',load:async(id,spec)=>{
  const group=new THREE.Group(),material=new THREE.MeshStandardMaterial();
  for(let i=0;i<3;i++){
    const geometry=new THREE.BoxGeometry(...spec.dimensionsMetres);
    geometry.translate(0,spec.dimensionsMetres[1]/2,0);
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=id+'-lod'+i;
    group.add(mesh);
  }
  return group;
}});
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const round=n=>+n.toFixed(3);

// Use the same 60 m receiving-road extent, 2 m path samples and bounded
// projection as tests/connected-campus-driving.mjs.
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
  const receiving=siteReceivingRoad(world,p);
  const shortOpening=['coast','track'].includes(county.roads.get(p.receivingRoad?.id)?.kind);
  const lead=(end,other,before)=>{
    const dz=Math.sign(before?other.z-end.z:end.z-other.z)||-1,side=Math.sign(end.x-receiving.roadCenter(end.z))||1,offset=end.x-receiving.roadCenter(end.z),points=[];
    // On guarded coastal roads and narrow tracks, slow before the turn and
    // begin the merge on the last 14 m of approach. The old shoulder-hugging
    // target hit the first resumed rail. Only steering targets change.
    const centre=side*Math.min(1.8,.42*receiving.roadHalfWidth(end.z));
    const shift=shortOpening?side*Math.min(Math.abs(offset-centre)*.55,1.65):0;
    if(shortOpening)for(let i=0;i<7;i++){
      const q=before?path[i]:path.at(-1-i);
      q.x-=shift*(1-i/7);
      q.targetSpeed=4;
    }
    for(let i=0;i<=30;i++){
      const t=i/30,z=before?end.z-dz*60*(1-t):end.z+dz*60*t,u=before?t:1-t;
      const lane=shortOpening?centre+(offset-centre-shift)*Math.max(0,u*3-2)**4:side*1.8+(offset-side*1.8)*u**3;
      points.push({x:receiving.roadCenter(z)+lane,z,y:receiving.roadHeight(z)+.055,width:receiving.roadHalfWidth(z)*2,edge:'highway',targetSpeed:shortOpening&&u>.7?4:5.8});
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


// The adjacent regional road is below the water datum of the elevated
// inlet. Probe both shoulders as well as the centre at every metre, then
// take the same Jolt sedan through the entire cut in each direction.
function outerHarbour(){
  const road=county.roads.get('regional-1'),p=county.points;
  const points=[];
  for(let k=5;k<=88;k++){
    const i=(road.start+k)*8;
    const q={x:p[i],z:p[i+2],y:p[i+1],targetSpeed:8,width:road.width,edge:road.id};
    const a=points.at(-1);
    if(a){
      const dx=q.x-a.x,dz=q.z-a.z,len=Math.hypot(dx,dz);
      for(let u=0;u<=Math.ceil(len);u++)for(const v of [-1,0,1]){
        const x=a.x+dx*u/Math.ceil(len)+dz/len*(q.width/2+1)*v;
        const z=a.z+dz*u/Math.ceil(len)-dx/len*(q.width/2+1)*v;
        assert.equal(world.waterLevelAt(x,z),null,'Inundated regional road at '+k);
      }
    }
    points.push(q);
  }
  return points;
}

// Through-campus routes can completely miss collisions that only affect
// passing traffic. Probe each lane at the former rail, plinth and pole.
const receivingRuns={keeper_pier:415,reservoir_steps:110,relay_garden:201};
function mainlineItinerary(plan,direction){
  const road=county.roads.get(plan.receivingRoad.id),p=county.points;
  const middle=receivingRuns[plan.id],lane=Math.min(1.8,road.width*.25)*direction;
  const points=[];
  for(let k=middle-12;k<=middle+12;k++){
    const i=8*(road.start+k);
    points.push({x:p[i]+p[i+5]*lane,z:p[i+2]-p[i+4]*lane,y:p[i+1],
      width:road.width-2*Math.abs(lane),targetSpeed:8,edge:road.id});
  }
  return points;
}

async function drive(plan,base,direction,expected){
  const points=stationPath(direction===1?base:[...base].reverse());
  const [first,next]=points, length=points.at(-1).s;
  const yaw=Math.atan2(-(next.x-first.x),-(next.z-first.z));
  const trace=expected?null:traceDrive(plan.id,direction);
  const car=await createPhysics(world,first.x,first.z,config,{deferRecovery:true});
  const result={direction,length:round(length),passed:false};
  const visited=new Set(),hall=expected?null:CAMPUS_LAYOUTS[plan.id].hall;
  const wheelbase=Math.abs(config.wheels[0].z-config.wheels[2].z);
  let progress=0,farthest=0,lastAdvance=0,maxError=0,insideHall=false;
  let impacts=0,scrapes=0,airborne=0,steps=0,maxSpeed=0;
  try{
    car.body.setTranslation({x:first.x,y:first.y+1.2,z:first.z},true);
    car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    for(let i=0;i<120;i++)car.step(1/60,new Set(['handbrake']));
    for(;steps<length/4.7*108+2400;steps++){
      trace?.step(car,steps);
      const pos=car.body.translation(),near=nearestStation(points,pos,progress);
      assert(near,'lost progress');
      progress=near.s;
      if(progress>farthest+.25){farthest=progress;lastAdvance=steps;}
      visited.add(near.edge);
      maxError=Math.max(maxError,near.distance);
      assert(!car.recovery.pending&&!car.recovery.count,'recovery '+car.recovery.reason);
      assert(near.distance<near.width/2-1,'left pavement on '+near.edge);
      assert(pos.y-near.y>.25&&pos.y-near.y<2.1,'wrong height on '+near.edge);
      assert(steps-lastAdvance<1200,'stalled on '+near.edge);
      if(hall&&near.edge==='campus'){
        const q=localPoint(plan,pos.x,pos.z);
        if(Math.abs(q.x-hall.laneX)<hall.laneWidth/2-1&&q.z>hall.front+8&&q.z<hall.back-8)insideHall=true;
      }
      const contacts=car.audioState();
      impacts+=contacts.impacts.length;
      if(contacts.scrape.speed>0)scrapes++;
      if(!car.wheelState().wheels.some(w=>w.contact))airborne++;
      if(progress>length-3)break;
      const speed=Math.abs(car.speed()),look=5.5+speed*.4,aim=atStation(points,progress+look);
      maxSpeed=Math.max(maxSpeed,speed);
      const q=car.body.rotation();
      const actual=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y));
      const desired=Math.atan2(-(aim.x-pos.x),-(aim.z-pos.z));
      const steeringAngle=Math.min(HANDLING.maxSteer,Math.atan(wheelbase*8.6/Math.max(1,speed*speed)));
      car.step(1/60,{
        gas:clamp((aim.targetSpeed-speed)*.8+.15,0,1),
        brake:clamp((speed-aim.targetSpeed-.2)*.4,0,1),reverse:0,handbrake:0,
        steering:clamp(-Math.atan(2*wheelbase*Math.sin(desired-actual)/look)/steeringAngle,-1,1)
      });
    }
    assert(progress>length-3,'incomplete');
    if(hall)assert(insideHall,'missed drive-through hall');
    for(const id of expected??['highway',...plan.journey.primaryItinerary.map(q=>q.edge)])assert(visited.has(id),'skipped '+id);
    assert(!impacts&&!scrapes,'collision');
    result.passed=true;
    trace?.write();
  }catch(error){
    result.failure=error.message;
    result.position=car.body.translation();
  }finally{
    Object.assign(result,{progress:round(progress),maxError:round(maxError),seconds:round(steps/60),
      maxSpeed:round(maxSpeed),edges:[...visited],impacts,scrapes,airborne,
      recoveries:car.recovery.count,emergencyBuilds:car.collisionStreaming.emergencyBuilds});
    if(hall)result.insideHall=insideHall;
    car.dispose();
  }
  return result;
}

const stops=process.argv.includes('--stops');
const parking=process.argv.includes('--parking');
assert(!(stops&&parking),'Choose either --parking or --stops');
const coast=process.argv.includes('--harbour-road');
const mainline=process.argv.includes('--mainline');
if(mainline)assert(process.argv.length===3,'Run --mainline separately');
if(coast)assert(process.argv.length===3,'Run --harbour-road separately');
const ids=mainline?Object.keys(receivingRuns):coast?['keeper_pier']:process.argv.slice(2).filter(id=>!['--record','--stops','--parking'].includes(id));
const record=process.argv.includes('--record');
assert(!record||(!ids.length&&!stops),'Only a complete run updates the evidence');
const plans=world.authored().all();
assert.equal(plans.length,12);
assert.equal(county.sites.length,plans.length);
for(const id of ids)assert(plans.find(p=>p.id===id));
const summary={atlas:COUNTY.assetRoot,seed:world.seed,tune:config.drivingTune,wetness:.8,sites:[]};
try{
  for(const p of plans){
    if(ids.length&&!ids.includes(p.id))continue;
    if((stops||parking)&&p.id==='echo_underpass')continue;
    const fixed=county.sites.find(r=>r.id===p.id);
    assert.equal(fixed.x,p.x);
    assert.equal(fixed.z,p.z);
    assert(p.id==='echo_underpass'?p.journey.underpass&&world.highwayActive(p.journey.underpass.z):
      county.roads.get(p.receivingRoad.id));
    await world.scannedProps.prepare(p);
    assert.equal(world.scannedProps.state.errors.length,0);
    if(stops){
      const result=await inspectStop(world,p,config);
      console.log(p.id,JSON.stringify(result));
      if(!result.passed)process.exitCode=1;
      continue;
    }
    const stop=p.id==='echo_underpass';
    if(stop)verifyReturn(world,p,fixed);
    const base=coast?outerHarbour():stop||parking||mainline?null:itineraryPoints(p);
    const site={id:p.id,receiving:p.receivingRoad?.id||'trunk',routes:[]};
    summary.sites.push(site);
    for(const direction of [1,-1]){
      console.log('Starting',p.id,direction);
      const result=mainline?await drive(p,mainlineItinerary(p,direction),direction,[p.receivingRoad.id]):
        parking?await driveParking(world,p,config,direction):
        stop?await driveReturn(world,p,config,direction):await drive(p,base,direction,coast?['regional-1']:null);
      site.routes.push(result);
      console.log(p.id,JSON.stringify(result));
      if(!result.passed)process.exitCode=1;
    }
  }
  if(record)writeFileSync('docs/art-direction/site-design/'+(parking?'parking':'arrival-campus')+'.json',JSON.stringify(summary,null,2)+'\n');
}finally{
  world.scannedProps.dispose();
  world.authoredRenderer.dispose();
  texture.dispose();
}
