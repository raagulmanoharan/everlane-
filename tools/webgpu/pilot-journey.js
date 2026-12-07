// QA-only ordinary pedal/steering driver. No body writes, recovery or teleports.
// The course builders mirror the existing passing physics pilot itineraries.
import * as THREE from 'three';
import {sitePoint} from '../../src/authored-sites.js';
import {siteReceivingRoad} from '../../src/site-receiving-road.js';
import {sampleJourney} from '../../src/authored-journeys.js';
import {civicWorld} from '../../src/civic-spaces.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function campusPoints(world,p){
  const receiving=siteReceivingRoad(world,p),path=[];
  const append=q=>{if(!path.length||Math.hypot(q.x-path.at(-1).x,q.z-path.at(-1).z)>.01)path.push(q);};
  for(const part of p.journey.primaryItinerary){
    const edge=p.journey.edges.find(e=>e.id===part.edge);
    if(!edge)throw Error('Through-campus itinerary references a missing road');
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

function civicPhases(world,plan,direction,service=false){
 const lane=plan.lanes.find(l=>l.id==='visitor');
 const xy=[{x:65,z:1.8},{x:58,z:1.8},...lane.points,{x:-58,z:1.8},{x:-72,z:1.8}];
 const raw=xy.map(q=>{const w=civicWorld(plan,q.x,q.z);return {...w,y:world.groundHeightAt(w.x,w.z)+.035,width:7,edge:Math.abs(q.z)<=3.5?'avenue':'visitor',targetSpeed:q.z<0?3.5:2.5};});
 const base=direction>0?raw:raw.reverse();
 const serviceLane=plan.lanes.find(l=>l.id==='service'),join=serviceLane.points[24];
 const start=civicWorld(plan,service?join.x:-7,service?join.z:25),end=civicWorld(plan,service?join.x:-7,service?join.z:32);
 let pivot=0,best=Infinity;for(let i=0;i<base.length;i++){const d=Math.hypot(base[i].x-start.x,base[i].z-start.z);if(d<best){best=d;pivot=i;}}
 const a=base[Math.max(1,pivot-8)],back=Math.max(1,pivot-24),b=base[Math.max(2,pivot-7)],l=Math.hypot(b.x-a.x,b.z-a.z),dx=(b.x-a.x)/l,dz=(b.z-a.z)/l;
 const pl=Math.hypot(end.x-start.x,end.z-start.z)||1,ex=service?0:(end.x-start.x)/pl,ez=service?Math.cos(plan.angle):(end.z-start.z)/pl;
 const curve=[];for(let i=0;i<=24;i++){const t=i/24,u=1-t;curve.push({x:u*u*u*a.x+3*u*u*t*(a.x+dx*9)+3*u*t*t*(end.x-ex*5)+t*t*t*end.x,z:u*u*u*a.z+3*u*u*t*(a.z+dz*9)+3*u*t*t*(end.z-ez*5)+t*t*t*end.z,y:world.groundHeightAt(end.x,end.z)+.035,width:7,edge:'photo-manoeuvre',targetSpeed:2});}
 const onward=service?serviceLane.points.slice(25).map(q=>{const w=civicWorld(plan,q.x,q.z);return {...w,y:world.groundHeightAt(w.x,w.z)+.035,width:6,edge:'service',targetSpeed:2};}):[];
 const inbound=[...base.slice(0,pivot-8),...curve,...onward],phases=[{name:'receiving-road-to-photo',reverse:false,photoStop:true,points:inbound},{name:'reverse-out-of-photo',reverse:true,points:inbound.slice(back).reverse()},{name:'continue-to-receiving-road',reverse:false,points:base.slice(back)}];
 return phases;
}
export function pilotCourse(world,{siteId='keeper_pier',direction=1,service=false,riverRange=null}={}){
 if(![1,-1].includes(direction))throw Error('Journey direction must be +1 or -1');
 let phases;
 if(siteId==='river-of-hills'){
  const atlas=world.county,road=atlas.roads.get(atlas.manifest.riverOfHills.roadId),points=[];
  if(!riverRange||riverRange.length!==2||riverRange[0]<0||riverRange[1]>road.length||riverRange[1]-riverRange[0]<100)throw Error('Specify a bounded River of Hills segment of at least 100 m');
  for(let i=road.start;i<road.start+road.count;i++){
   const k=i*8,s=atlas.points[k+3];if(s<riverRange[0]||s>riverRange[1])continue;
   // Use the playable entrance's lane offset, not the road centreline.
   const x=atlas.points[k]+atlas.points[k+5]*1.8*direction,z=atlas.points[k+2]-atlas.points[k+4]*1.8*direction;
   points.push({x,z,y:atlas.points[k+1]+.055,width:road.width-3.6,edge:road.id,targetSpeed:22});
  }
  if(direction<0)points.reverse();phases=[{name:'measured-crest-and-dip',reverse:false,points}];
 }else if(siteId==='mere-council-court'){
  const plan=world.county.manifest.civicSpaces.find(p=>p.id===siteId);
  if(!plan)throw Error('Missing civic pilot');phases=civicPhases(world,plan,direction,service);
 }else{
  const plan=world.authored().plan(siteId);if(!plan)throw Error('Missing authored pilot');
  const raw=campusPoints(world,plan),points=direction>0?raw:raw.reverse();
  let photo=plan.journey.edges.find(e=>e.id==='photo');
  if(!photo&&plan.id==='echo_underpass'){
   // The released Return Crossing has a wide existing forecourt, but no photo
   // graph edge. Exercise its right-hand stopping bay instead of stopping on
   // the through road. This adds only a QA manoeuvre, never world pavement.
   const court=plan.forecourt,apron=plan.campus.foundations[0];
   // Stay inside the built apron: the nominal forecourt extends beyond its
   // front support. The failed outer attempt is retained in evidence.
   const end={x:court.x+court.width*.32,z:apron.z-apron.depth/2+27,y:plan.y};
   const main=plan.journey.edges.find(e=>e.id==='main');let join=null,best=Infinity;
   for(const point of main.points){const d=Math.hypot(point.x-court.x,point.z-end.z);if(d<best){join=point;best=d;}}
   if(!join||best>4)throw Error('Booth forecourt is disconnected from the receiving itinerary');
   photo={points:[join,end]};
  }
  if(!photo)throw Error('Pilot requires an actual photo stopping spur or verified forecourt');
  const start=sitePoint(plan,photo.points[0].x,photo.points[0].z),end=sitePoint(plan,photo.points.at(-1).x,photo.points.at(-1).z);
  let pivot=0,best=Infinity;for(let i=0;i<points.length;i++){const d=Math.hypot(points[i].x-start.x,points[i].z-start.z);if(d<best){best=d;pivot=i;}}
  if(pivot<24||pivot+1>=points.length||best>8)throw Error('Photo spur is not connected to this itinerary');
  const a=points[pivot-8],b=points[pivot-7],back=pivot-24,l=Math.hypot(b.x-a.x,b.z-a.z),pl=Math.hypot(end.x-start.x,end.z-start.z);
  const dx=(b.x-a.x)/l,dz=(b.z-a.z)/l,ex=(end.x-start.x)/pl,ez=(end.z-start.z)/pl,curve=[];
  for(let i=0;i<=24;i++){const t=i/24,u=1-t;curve.push({x:u*u*u*a.x+3*u*u*t*(a.x+dx*9)+3*u*t*t*(end.x-ex*5)+t*t*t*end.x,z:u*u*u*a.z+3*u*u*t*(a.z+dz*9)+3*u*t*t*(end.z-ez*5)+t*t*t*end.z,y:photo.points.at(-1).y+.055,width:9,edge:'photo-manoeuvre',targetSpeed:2});}
  const inbound=[...points.slice(0,pivot-8),...curve];
  phases=[{name:'receiving-road-to-photo',reverse:false,photoStop:true,points:inbound},{name:'reverse-out-of-photo',reverse:true,points:inbound.slice(back).reverse()},{name:'continue-to-receiving-road',reverse:false,points:points.slice(back)}];
 }
 for(const p of phases){p.points=stationPath(p.points);if(p.points.length<2)throw Error('Incomplete journey phase');}
 return {siteId,direction,service,riverRange,scope:riverRange?'bounded road segment':'complete location journey',phases,length:phases.reduce((n,p)=>n+p.points.at(-1).s,0)};
}
const pedals=(gas=0,reverse=0,brake=1,steering=0)=>({gas,reverse,brake,handbrake:0,steering,has(name){return name==='horn'?false:Number(this[name])>0;}});
export function createPilotDriver(course,physics,config,{requirePhoto=false}={}){
 let index=0,progress=0,hold=0,elapsed=0,lastAdvance=0,farthest=0,started=false,failed=null,finished=false,awaitingPhoto=false,failureContext=null;const photographs=[];
 const results=course.phases.map(p=>({name:p.name,reverse:p.reverse,length:p.points.at(-1).s,progress:0,maxError:0,visitedEdges:[],stopped:false}));
 const initialRecovery=physics.recovery.count,forward=new THREE.Vector3(),rotation=new THREE.Quaternion();
 const wheelbase=Math.abs(config.wheels[0].z-config.wheels[2].z);
 function fail(message,context=null){failed=message;failureContext=context;return pedals();}
 function nextPhase(){index++;hold=0;progress=0;farthest=0;lastAdvance=elapsed;if(index===course.phases.length)finished=true;}
 return {
  start(){if(started)throw Error('Cannot restart a continuous journey');started=true;},
  get started(){return started;},
  completePhotoStop(receipt){
   if(!awaitingPhoto||!receipt?.saved||!Number.isFinite(receipt.width)||!Number.isFinite(receipt.height)||receipt.width<=0||receipt.height<=0)throw Error('A saved native photograph is required at this stop');
   if(physics.recovery.pending||physics.recovery.count!==initialRecovery)throw Error('Recovery invalidated photograph stop');
   const stop=course.phases[index].points.at(-1),position=physics.body.translation();
   if(Math.abs(physics.speed())>=.15||Math.hypot(position.x-stop.x,position.z-stop.z)>2)throw Error('Photograph requires the stationary car at its stopping place');
   photographs.push({...receipt});awaitingPhoto=false;nextPhase();
  },
  sample(dt){
   if(!started||failed||finished||awaitingPhoto)return pedals();
   elapsed+=dt;const phase=course.phases[index],points=phase.points,result=results[index],position=physics.body.translation(),near=nearestStation(points,position,progress);
   if(physics.recovery.pending||physics.recovery.count!==initialRecovery)return fail('Recovery invalidated continuous journey');
   if(!near)return fail('Lost path projection');
   progress=near.s;result.progress=progress;result.maxError=Math.max(result.maxError,near.distance);
   if(!result.visitedEdges.includes(near.edge))result.visitedEdges.push(near.edge);
   if(progress>farthest+.15){farthest=progress;lastAdvance=elapsed;}
   if(near.distance>=near.width/2-1)return fail('Left driving surface on '+phase.name+' at '+progress.toFixed(2)+' m');
   if(position.y-near.y<=.25||position.y-near.y>=2.1)return fail('Lost road support',{position:{...position},expectedRoadY:near.y,progress,edge:near.edge});
   if(elapsed-lastAdvance>30)return fail('Stalled on '+phase.name);
   const speed=Math.abs(physics.speed()),remaining=result.length-progress;
   if(remaining<.85||hold>0){
    if(speed<.15)hold+=dt;
    if(hold>=1.5){result.stopped=true;result.stoppedSpeed=speed;if(phase.photoStop&&requirePhoto)awaitingPhoto=true;else nextPhase();}
    return pedals();
   }
   const look=course.riverRange?5.5+speed*.4:3+speed*.35,aim=atStation(points,progress+look),r=physics.body.rotation();rotation.set(r.x,r.y,r.z,r.w);forward.set(0,0,-1).applyQuaternion(rotation);
   const actual=Math.atan2(-forward.x,-forward.z),desired=Math.atan2(-(aim.x-position.x),-(aim.z-position.z))+(phase.reverse?Math.PI:0),turn=Math.atan2(Math.sin(desired-actual),Math.cos(desired-actual));
   const steeringLimit=Math.min(1,Math.atan(2.91*6.8/Math.max(1,speed*speed))/.58),target=Math.min(phase.reverse?2:aim.targetSpeed,Math.sqrt(Math.max(.1,remaining-.6)*1.5)),pedal=clamp((target-speed)*.8+.15,0,1);
   return pedals(phase.reverse?0:pedal,phase.reverse?pedal:0,clamp((speed-target-.1)*.5,0,1),clamp((phase.reverse?1:-1)*Math.atan(2*wheelbase*Math.sin(turn)/look)/(.58*steeringLimit),-1,1));
  },
  get state(){return {started,finished,failed,failureContext,awaitingPhoto,photographs:[...photographs],phase:index,elapsed,course:{siteId:course.siteId,direction:course.direction,service:course.service,length:course.length,scope:course.scope,riverRange:course.riverRange},results:structuredClone(results),recoveryCount:physics.recovery.count};}
 };
}
