import {siteReceivingRoad} from './site-receiving-road.js';
import {sampleJourney} from './authored-journeys.js';
import {sitePoint} from './authored-sites.js';
import {surveyEntrance,routeDistance,distanceLabel} from './survey-wayfinding.js';
import {roadSurfaceCandidates} from './destination-road-network.js';
import {headingToward,roadApproachHeading} from './sign-orientation.js';

const cache=new WeakMap();
const face=(title,subtitle,footer,arrow='↑')=>({title,subtitle,footer,arrow});

// The survey's stop names also describe photographs and the state of the
// abandoned grounds. These are the shorter names used when the roads were open.
const parkingNames={
 keeper_pier:'LANTERN QUAY',north_observatory:'INSTRUMENT COURT',
 last_mile_overlook:'VALLEY TERRACE',reservoir_steps:'GAUGE TERRACE',
 orchard_screen:'AUDIENCE ROWS',departure_court:'DROP-OFF BAY',
 relay_garden:'RELAY YARD',blue_hour_lido:'UPPER BATHS',echo_underpass:'BOOTH PARKING',
 winter_conservatory:'SPECIMEN COURT',hollow_grove:'CANOPY CLEARING',
};

// In the driver's frame, looking along -Z, +X is to the right.
const rightOf=(q,dx,dz)=>q.tx*dz-q.tz*dx;

// One bounded sign plan for the actual road graph. Highway return mouths must
// never advertise themselves as the primary entrance to the same destination.
export function journeyWayfinding(world,p){
 world=siteReceivingRoad(world,p);
 if(cache.has(p.journey))return cache.get(p.journey);
 const signs=[],entry=surveyEntrance(p),edges=p.journey.edges;
 const local=(edge,s,role,front,back,targetS=s,targetEdge=edge)=>{
  let chosen;
  const eyeAt=t=>{
   const q=sampleJourney(p,edge.id,t/edge.length),extra=t-q.s;
   return sitePoint(p,q.x+q.tx*extra,q.z+q.tz*extra);
  };
  for(const ds of [0,-8,8]){
   const station=Math.max(1,Math.min(edge.length-1,s+ds)),q=sampleJourney(p,edge.id,station/edge.length);
   const prior=eyeAt(station-24),next=eyeAt(station+24);
   for(const side of [1,-1])for(const gap of [2,3.5,5]){
    const x=q.x+side*q.tz*(edge.width/2+gap),z=q.z-side*q.tx*(edge.width/2+gap),v=sitePoint(p,x,z);
    if(roadSurfaceCandidates(p,x,z).some(r=>r.distance<r.width/2+1&&Math.abs(r.y-q.y)<1))continue;
    if(Math.abs(v.x-world.roadCenter(v.z))<world.roadHalfWidth(v.z)+1&&Math.abs(q.y-world.roadHeight(v.z))<1)continue;
    // On a tight bend the back of a board on the outer verge can be
    // edge-on. Try the other shoulder while keeping the same advance.
    const heading=headingToward(v,prior),alignment=-Math.cos(headingToward(v,next)-heading);
    if(!chosen||alignment>chosen.alignment+.01)chosen={q,v,station,heading,alignment};
    if(alignment>.75)break;
   }
   if(chosen)break;
  }
  if(!chosen)throw Error(`No clear wayfinding shoulder: ${p.id}/${edge.id}/${s}`);
  const {q,v,station,heading}=chosen;
  if(role==='junction-guide'){
   const aim=sampleJourney(p,edge.id,targetS/edge.length),dx=aim.x-q.x,dz=aim.z-q.z,turn=Math.atan2(rightOf(q,dx,dz),dx*q.tx+dz*q.tz);
   front={...front,arrow:turn>.38?'→':turn<-.38?'←':'↑'};
  }
  signs.push({id:`${p.id}:${role}:${edge.id}:${Math.round(s)}`,siteId:p.id,role,edge:edge.id,s:station,x:v.x,z:v.z,heading,faces:[front,back],target:{edge:targetEdge.id,s:targetS}});
 };
 for(const j of p.journey.junctions){
  const incoming=j.edge==='main',offsets=incoming?[8,120,-120]:[8];
  for(const offset of offsets){
   const z=j.z+offset,x=world.roadCenter(z)+j.side*(world.roadHalfWidth(z)+(incoming&&offset===8?3.45:6.5)),advance=Math.abs(offset)>20;
   const distance=distanceLabel(routeDistance(world,z,entry.routeZ));
   const faces=[-1,1].map(travel=>{
    const ahead=(entry.routeZ-z)*travel>0,turn=j.side*travel<0?'RIGHT':'LEFT';
    // The primary mouth sits ahead of the sign for only one of its faces.
    // Do not point sideways into the verge after that driver passed the turn.
    if(!incoming)return face('RETURN ACCESS',ahead?`MAIN ENTRANCE ${distance} AHEAD`:'MAIN ENTRANCE BEHIND',
     ahead?p.mapCode+' · STAY ON COUNTY ROAD':`${p.mapCode} · ${distance} BACK ALONG COUNTY ROAD`,ahead?'↑':'↓');
    if(!ahead)return face(p.name.toUpperCase(),'MAIN ENTRANCE BEHIND',`${p.mapCode} · ${distance} BACK ALONG COUNTY ROAD`,'↓');
    if(advance)return face(p.name.toUpperCase(),`MAIN ENTRANCE ${distance} AHEAD`,`TURN ${turn} AT ${p.mapCode}`,'↑');
    // Keep the plate close to the rail end. The large arrow sits on the turn side.
    return {...face(p.name.toUpperCase(),'MAIN ENTRANCE',p.mapCode+' · '+distanceLabel(p.approachLength),turn==='RIGHT'?'→':'←'),fingerpost:true};
   });
   signs.push({id:`${p.id}:${incoming?'entrance':'return-mouth'}:${offset}`,siteId:p.id,role:incoming?'entrance':'return-mouth',edge:j.edge,x,z,heading:roadApproachHeading(world,x,z),faces,target:{edge:'main',s:0}});
  }
 }
 const exit=edges.find(e=>e.id==='exit');
 if(p.pilotRevision==='north-reception-v1'){
  const main=edges.find(e=>e.id==='main'),service=edges.find(e=>e.id==='service');
  local(main,main.length-16,'visitor-arrival',face('RECEPTION','VISITOR PARKING RIGHT',p.mapCode+' · PUBLIC COURT','→'),face('COUNTY ROAD','RETURN VIA APPROACH',p.mapCode,'↓'),main.length);
  local(service,Math.min(44,service.length*.1),'hall-access',face('INSTRUMENTATION','OPTIONAL HALL DRIVE',p.mapCode+' · SERVICE CIRCUIT','←'),face('RECEPTION','PUBLIC COURT',p.mapCode,'→'),service.length);
 }
 if(p.id==='sad_hill'){
  const main=edges.find(e=>e.id==='main');
  // The shallow merge starts beside the highway; mark the actual point where
  // the gravel visibly peels away as well as the advance highway entrance.
  for(let s=24;s<main.length*.4;s+=4){
   const q=sampleJourney(p,'main',s/main.length),v=sitePoint(p,q.x,q.z);
   if(Math.abs(v.x-world.roadCenter(v.z))<world.roadHalfWidth(v.z)+5)continue;
   const aim=sampleJourney(p,'main',(s+28)/main.length),turn=rightOf(q,aim.x-q.x,aim.z-q.z);
   local(main,s,'peel-off',face('SAD HILL','GRAVEL ENTRANCE',p.mapCode,turn>=0?'↗':'↖'),face('COUNTY ROAD','FOLLOW GRAVEL TRACK',p.mapCode),s+28);break;
  }
 }
 const out=face('COUNTY ROAD','WAY OUT',p.receivingRoad?.name?.toUpperCase()||p.mapCode);
 const back=face('COUNTY ROAD','VIA MAIN ENTRANCE',p.mapCode);
 if(exit)for(const s of [Math.min(18,exit.length*.15),Math.max(20,exit.length-38)])local(exit,s,'way-out',out,face(p.name.toUpperCase(),'SITE ACCESS',p.mapCode+' · TWO-WAY ROAD'),exit.length);
 const turnouts=new Map(edges.filter(e=>e.role==='view'||e.role==='return-apron').map(e=>[e.from,e]));
 for(const e of edges){
  if(p.id==='sad_hill'&&e.id==='main'){
   // Keep the last plate on the approach, outside the open grave field.
   local(e,e.length-24,'view-guide',face('THE STONE CIRCLE','VALLEY TRACK',p.mapCode),face('COUNTY ROAD','VIA VALLEY TRACK',p.mapCode),e.length);
  }
  if(!['main','campus','exit'].includes(e.role))continue;
  const junctions=e.connections.filter(c=>{
   if(p.id==='sad_hill'){const q=sampleJourney(p,e.id,c.s/e.length);if(Math.hypot(q.x,q.z)<30)return false;}
   if(turnouts.has(c.node))return true;
   return c.s>25&&c.s<e.length-20&&p.journey.graph.edges.filter(a=>a.from===c.node||a.to===c.node).length>=3;
  });
  for(const c of junctions.slice(0,6)){
   const branch=turnouts.get(c.node);
   const onward=e.role==='main'?face(p.name.toUpperCase(),p.journey.label.toUpperCase(),p.mapCode):out;
   if(!branch){
    local(e,c.s-12,'junction-guide',onward,back,Math.min(e.length,c.s+25));
    continue;
   }
   // Straddle the actual junction with two boards. A board
   // halfway down a parking spur is edge-on until the driver has turned.
   // Each approach sees the bay first, then confirmation of the through road.
   const road=sampleJourney(p,e.id,c.s/e.length),spur=sampleJourney(p,branch.id,0);
   const right=rightOf(road,spur.tx,spur.tz)>0;
   const title=branch.id==='photo'?(p.pilotRevision?'RECEPTION':parkingNames[p.id]):
    p.id==='keeper_pier'?'HARBOUR LOOKOUT':'PUMP APRON';
   // A 5.1 m parking space must fit past the road edge. A shorter
   // spur in a legacy survey is a roadside stop.
   const subtitle=branch.length-e.width/2<5.1?'ROADSIDE STOP · DEAD END':
    branch.role==='return-apron'?'DEAD END':'PARKING · DEAD END';
   const bay=arrow=>face(title,subtitle,p.mapCode,arrow);
   const advance=Math.max(12,branch.width/2+5),beyond=Math.max(14,advance);
   local(e,c.s-advance,'optional',bay(right?'→':'←'),back,branch.length,branch);
   local(e,c.s+beyond,'junction-guide',onward,bay(right?'←':'→'),Math.min(e.length,c.s+beyond+25));
  }
 }
 cache.set(p.journey,signs);return signs;
}
