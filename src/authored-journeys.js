import {siteReceivingRoad} from './site-receiving-road.js';
import {JOURNEY_LAYOUTS} from './authored-journey-layouts.js';
import {CAMPUS_LAYOUTS} from './authored-campus-layouts.js';
import {connectRoadNetwork,indexRoadNetwork,ROAD_DECK_THICKNESS} from './destination-road-network.js';
import {markRoadEndings} from './road-endings.js';
import {addReturnAccess} from './return-crossing-access.js';
export {roadSurfaceCandidates as journeySurfaceCandidates,roadCells as journeyRoadCells} from './destination-road-network.js';

// Ten bounded authored road networks. Coordinates are local X/Z; Y is world height.
// Rendering, grading, navigation and physics all consume these same samples.
export const JOURNEY_VERSION=5;
export const JOURNEY_STYLES={
 sad_hill:{style:'cemetery-valley',label:'Sad Hill valley track',runs:[460,540,620],width:7.2,surface:'gravel',directions:'Leave the highway for the gravel valley track. Follow the open avenue between the grave rings to the central stone circle. Continue across the cemetery, then turn right onto the outer track and follow the separate return junction. Both directions remain open.'},
 hollow_grove:{style:'old-growth-forest',label:'Old-growth forest drive',runs:[400,480,560],width:7.2,surface:'asphalt',directions:'Leave the county road for the winding forest drive. Follow the bends beneath tall, closely grouped trees. A muddy stopping bay sits beneath the canopy; continue around the grove to the separate return junction.'},
 keeper_pier:{style:'shore-contour',label:'Harbour road',runs:[300,360,420],width:8,surface:'asphalt',directions:'Follow the paved harbour branch around the headland. Drive the broad quay street, stop on land before the pedestrian pier, and take the separate outbound road.'},
 north_observatory:{style:'meridian-axis',label:'North Meridian research road',runs:[340,400,460],width:8,surface:'asphalt',directions:'Follow the North Meridian highway branch over the crossing into the research sector. The service street passes through the instrumentation hall and instrument court. Follow the outbound road to the separate highway connection.'},
 last_mile_overlook:{style:'cliff-contour',label:'Old cliff road',runs:[220,280,340],width:8,surface:'asphalt',directions:'Take the paved old cliff road to the survey sanctuary. Drive through the open colonnade to the valley court, then take the separate outbound road.'},
 reservoir_steps:{style:'waterworks-fork',label:'Waterworks embankment',runs:[320,380,440],width:8,surface:'asphalt',directions:'Follow the waterworks road into the inspection sector. The broad service street passes through the pump maintenance bay; the separate outbound road returns to the highway.'},
 orchard_screen:{style:'rear-entry-circuit',label:'Orchard picture circuit',runs:[240,300,360],width:8,surface:'asphalt',directions:'Follow the paved orchard branch behind the screen, then drive the audience perimeter street. The separate outbound road reaches the highway beyond the entry.'},
 departure_court:{style:'town-bus-loop',label:'Old town bus route',runs:[280,340,400],width:8,surface:'asphalt',directions:'Follow the old bus route through the two blocks. Enter the canopy court and leave by the separate outbound street to a second county-road junction.'},
 relay_garden:{style:'utility-switchbacks',label:'Relay research sector',runs:[550,630,710],width:8,surface:'asphalt',directions:'Follow the utility road up the broad switchbacks. Drive the experimental sector through the assembly hall, around the dormant apparatus yard, and onto its separate outbound road.'},
 blue_hour_lido:{style:'municipal-descent',label:'Baths municipal road',runs:[220,280,340],width:8,surface:'asphalt',directions:'Take the paved municipal branch beside the wall. The vehicle street circles the upper bathing sector and continues to a separate highway junction; the pool and pedestrian terraces stay beyond the curb.'},
 echo_underpass:{style:'old-road-through',label:'Former county road',runs:[320,380,440],width:8,surface:'asphalt',directions:'Take the former county road through the RETURN booths. Continue around the back, pass beneath the highway, and rejoin it at the opposite-side junction. The route works in both directions.'},
 winter_conservatory:{style:'estate-perimeter',label:'Winter garden estate road',runs:[320,380,440],width:8,surface:'asphalt',directions:'Follow the paved estate branch past the nursery entrance. Drive the specimen streets around the glass wings and take the separate outbound road beyond the garden sector.'},
};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
// Long constant-grade middle with eased vertical transitions. Compared with a
// whole-ramp smoothstep this avoids concentrating 1.5× mean grade at its centre.
const gradeEase=t=>{t=clamp(t);const e=.15;return t<e?t*t/(2*e*(1-e)):t>1-e?1-(1-t)**2/(2*e*(1-e)):(t-e/2)/(1-e);};
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const interpolate=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)});
const point=(p,x,z)=>({x:p.x+x*p.c+z*p.s,z:p.z-x*p.s+z*p.c});
// Rounded polylines preserve junction positions and avoid Catmull-Rom overshoot
// into walls/water. Arc length, not local Z, determines all progress and grade.
function rounded(nodes,step,{trimLimit=28,circular=false}={}){
 const out=[nodes[0]],line=(a,b)=>{const n=Math.max(1,Math.ceil(length(a,b)/step));for(let i=1;i<=n;i++)out.push(interpolate(a,b,i/n));};
 let previous=nodes[0];
 for(let i=1;i<nodes.length-1;i++){
  const a=nodes[i-1],b=nodes[i],c=nodes[i+1],trim=Math.min(trimLimit,length(a,b)*.44,length(b,c)*.44),before=interpolate(b,a,trim/(length(a,b)||1)),after=interpolate(b,c,trim/(length(b,c)||1));
  line(previous,before);
  const ux=(b.x-a.x)/(length(a,b)||1),uz=(b.z-a.z)/(length(a,b)||1),vx=(c.x-b.x)/(length(b,c)||1),vz=(c.z-b.z)/(length(b,c)||1);
  const turn=Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz),radius=trim/Math.tan(Math.abs(turn)/2);
  if(circular&&Math.abs(turn)>.001&&Math.abs(turn)<Math.PI-.01){
    const sign=Math.sign(turn),cx=before.x-uz*radius*sign,cz=before.z+ux*radius*sign,angle=Math.atan2(before.z-cz,before.x-cx),n=Math.max(3,Math.ceil(radius*Math.abs(turn)/step));
    for(let j=1;j<=n;j++){const t=j/n,q=angle+turn*t;out.push({x:cx+radius*Math.cos(q),z:cz+radius*Math.sin(q),y:mix(before.y,after.y,t)});}
  }else{
    const n=Math.max(3,Math.ceil((length(before,b)+length(b,after))/step));
    for(let j=1;j<=n;j++){const t=j/n;out.push(interpolate(interpolate(before,b,t),interpolate(b,after,t),t));}
  }
  previous=after;
 }
 line(previous,nodes.at(-1));let s=0;return out.map((v,i)=>({...v,s:i?(s+=length(out[i-1],v)):0}));
}
function restation(edge){let s=0;for(let i=0;i<edge.points.length;i++){if(i)s+=length(edge.points[i-1],edge.points[i]);edge.points[i].s=s;}edge.length=s;}
function atStation(edge,s){
 const pts=edge.points;let i=1;while(i<pts.length-1&&pts[i].s<s)i++;
 const a=pts[i-1],b=pts[i],t=clamp((s-a.s)/(b.s-a.s||1));return{...interpolate(a,b,t),structure:a.structure==='deck'||b.structure==='deck'?'deck':'ground'};
}
// Round a route boundary as part of the designed centreline. Main/campus/exit
// remain separate semantic edges, but share an identical station and tangent
// midway through the bend, rather than meeting as two perpendicular ribbons.
function filletRoadSeam(a,b,step=3){
 const c=a.points.at(-1),first=b.points[0];if(length(c,first)>.1||Math.abs(c.y-first.y)>.1)return;
 const aa=a.points.at(-2),bb=b.points[1],la=length(aa,c),lb=length(first,bb);if(!la||!lb)return;
 const u={x:(c.x-aa.x)/la,z:(c.z-aa.z)/la},v={x:(bb.x-first.x)/lb,z:(bb.z-first.z)/lb},dot=u.x*v.x+u.z*v.z;
 if(dot>.9995||dot<-.85)return;
 let before=0,after=0;
 for(let i=a.points.length-2;i>=0;i--){const q=a.points[i],dx=c.x-q.x,dz=c.z-q.z;if(Math.abs(dx*u.z-dz*u.x)>.12)break;before=Math.hypot(dx,dz);}
 for(let i=1;i<b.points.length;i++){const q=b.points[i],dx=q.x-c.x,dz=q.z-c.z;if(Math.abs(dx*v.z-dz*v.x)>.12)break;after=Math.hypot(dx,dz);}
 const trim=Math.min(34,before*.98,after*.98);if(trim<10)return;
 const startS=a.length-trim,endS=trim,start=atStation(a,startS),end=atStation(b,endS),n=Math.max(8,Math.ceil(trim*2/step)/2|0)*2,curve=[];
 for(let i=0;i<=n;i++){
  const t=i/n,q=interpolate(interpolate(start,c,t),interpolate(c,end,t),t),dx=2*((1-t)*(c.x-start.x)+t*(end.x-c.x)),dz=2*((1-t)*(c.z-start.z)+t*(end.z-c.z)),run=Math.hypot(dx,dz)||1;
  curve.push({...q,structure:'ground',tx:dx/run,tz:dz/run});
 }
 const mid=n/2;
 a.points=[...a.points.filter(q=>q.s<startS-.001),...curve.slice(0,mid+1)];
 b.points=[...curve.slice(mid).map(q=>({...q})),...b.points.filter(q=>q.s>endS+.001)];
 restation(a);restation(b);
}
export function sampleJourney(p,id='main',fraction=0){
 const e=p.journey.edges.find(e=>e.id===id);if(!e)return null;const s=clamp(fraction)*e.length,pts=e.points;
 let lo=0,hi=pts.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(pts[m].s>s)hi=m;else lo=m;}
 const a=pts[lo],b=pts[hi],t=clamp((s-a.s)/(b.s-a.s||1)),d=length(a,b)||1;
 return {...interpolate(a,b,t),s,tx:(b.x-a.x)/d,tz:(b.z-a.z)/d,width:e.width,edge:e.id,structure:a.structure==='deck'||b.structure==='deck'?'deck':'ground',surface:e.surface,targetSpeed:e.targetSpeed};
}
export function createJourney(p,world,{coarse=false}={}){
 world=siteReceivingRoad(world,p);
 const spec=Object.hasOwn(JOURNEY_STYLES,p.id)?JOURNEY_STYLES[p.id]:null;
 const layout=Object.hasOwn(JOURNEY_LAYOUTS,p.id)?JOURNEY_LAYOUTS[p.id]:null;
 if(!spec||!layout)throw new Error(`No journey style or layout for authored discovery: ${p.id}`);
 const E=p.entryZ,B=-p.depth/2,R=p.approachRun,C=p.forecourt,baseCampus=p.pilotRevision?p.campus:CAMPUS_LAYOUTS[p.id],edges=[],stops=[],structures=[],junctions=[];
 // The harbour has land only in front of its quay. Mirror its roads when the
 // highway travel direction changes instead of crossing the approach to exit.
 const harbourMirror=p.id==='keeper_pier'&&p.side<0;
 const campus=harbourMirror?{...baseCampus,through:baseCampus.through.map(([x,z])=>[-x,z]),outbound:[-baseCampus.outbound[0],baseCampus.outbound[1]]}:baseCampus;
 const network={version:JOURNEY_VERSION,style:spec.style,label:spec.label,instructions:spec.directions,edges,junctions,stops,structures};
 // Non-serialized context for the shared final pavement/guardrail builder.
 Object.defineProperty(network,'world',{value:world});
 const roadLocal=lx=>p.side*(world.roadCenter(p.z-lx*p.side)-p.x);
 const roadYAtLocal=q=>{const v=point(p,q.x,q.z);return world.receivingHeightAt?.(v.x,v.z)??world.roadHeight(v.z);};
 const junction=(lx,side=p.side)=>{
  const z=p.z-lx*p.side,x=world.roadCenter(z)+side*world.roadHalfWidth(z),y=world.receivingHeightAt?.(x,z)??world.roadHeight(z),q={x,y,z,side,routeZ:z};junctions.push(q);return[lx,p.side*(x-p.x),y];
 };
 const add=(id,coords,{width=spec.width,surface=spec.surface,role=id==='main'?'main':id==='exit'?'exit':id==='campus'?'campus':'view',fromY=p.roadY,toY=p.y,crest=0,preset=null,targetSpeed=role==='campus'?5:role==='view'?4:8,trimLimit=85,levelPrefix=0}={})=>{
  let total=0;const ds=[0];for(let i=1;i<coords.length;i++){total+=Math.hypot(coords[i][0]-coords[i-1][0],coords[i][1]-coords[i-1][1]);ds.push(total);}
  const nodes=coords.map(([x,z,y],i)=>({x,z,y:y??(Math.abs(x)<p.width/2+8&&z>-p.depth/2-15&&z<p.depth/2+12?p.y:mix(fromY,toY,smooth(ds[i]/total))+crest*Math.sin(Math.PI*ds[i]/total)**2)}));
  const points=preset||rounded(nodes,coarse?18:3,{trimLimit,circular:role==='main'||role==='exit'});
  if(!preset&&!coords.some(v=>v.length>2)){
   const end=points.at(-1).s;
   const level=points.find(q=>q.s>end*.40&&(p.id==='keeper_pier'?q.z>-180:Math.abs(q.x)<p.width/2+80&&q.z>B-60)&&q.z<p.depth/2+3)?.s??end;
   const separated=q=>{const w=point(p,q.x,q.z);return Math.abs(w.x-world.roadCenter(w.z))>world.roadHalfWidth(w.z)+width/2+12;};
   if(role==='main'){
    const departure=points.find(q=>q.s>30&&separated(q))||points[0],departureY=roadYAtLocal(departure);
    for(const q of points){const t=clamp((q.s-departure.s)/(Math.max(departure.s+1,level)-departure.s));q.y=q.s<=departure.s?roadYAtLocal(q):mix(departureY,toY,gradeEase(t))+crest*Math.sin(Math.PI*t)**2;}
   }else if(role==='exit'){
    const merge=[...points].reverse().find(q=>separated(q))||points.at(-1),mergeY=roadYAtLocal(merge);
    const flatTarget=coords[Math.min(levelPrefix,coords.length-1)],flat=levelPrefix?points.reduce((best,q)=>Math.hypot(q.x-flatTarget[0],q.z-flatTarget[1])<Math.hypot(best.x-flatTarget[0],best.z-flatTarget[1])?q:best,points[0]).s:0;
    for(const q of points){const t=clamp((q.s-flat)/(merge.s-flat||1));q.y=q.s>=merge.s?roadYAtLocal(q):mix(fromY,mergeY,gradeEase(t));}
   }else for(const q of points){const t=clamp(q.s/end);q.y=mix(fromY,toY,smooth(t));}
  }
  for(const q of points)q.structure||='ground';
  const e={id,role,width,surface,points,length:points.at(-1).s,targetSpeed,structure:points.some(q=>q.structure==='deck')?'mixed':'ground',deckThickness:ROAD_DECK_THICKNESS};edges.push(e);return e;
 };
 let main=layout.main({E,B,R,C});
 // Final approach headings agree with the first campus street. These are
 // road-scale bends outside personnel stairs and the protected shoreline.
 if(harbourMirror)main=main.map(([x,z])=>[-x,z]);
 if(p.id==='last_mile_overlook')main=[...main.slice(0,-2),[0,B-40],[0,C.z]];
 if(p.id==='reservoir_steps')main=[...main.slice(0,-3),[100,-112],[-12,-100],[-12,-52]];
 if(p.id==='winter_conservatory')main=[[0,E],[0,E+30],[-130,E+65],[-150,B-100],[-80,B-70],[75,B-70],[90,-72],[0,-72]];
 if(p.id==='north_observatory'){
  // A useful directional highway branch: separate on the far side, climb,
  // cross the trunk once, and land at the research campus. The profile is
  // designed independently of raw terrain and shared by mesh/collision.
  const travel=p.side,entry=junction(-900*travel,-p.side),xy=[],startX=entry[0],endX=-180*travel,endZ=-270;
  const count=Math.ceil(Math.abs(endX-startX)/(coarse?18:3)),endOffset=endZ-roadLocal(endX);
  for(let i=0;i<=count;i++){
   const t=i/count,x=mix(startX,endX,t),zWorld=p.z-x*p.side,half=world.roadHalfWidth(zWorld);
   const offset=t<.30?-half-70*smooth(t/.30):mix(-half-70,endOffset,smooth((t-.30)/.70));
   xy.push({x,z:roadLocal(x)+offset,y:0});
  }
  const last=xy.at(-1),slope=(roadLocal(endX+1)-roadLocal(endX-1))/2;
  const a=last,b={x:-75*travel,z:last.z+105*travel*slope},c={x:0,z:-220},d={x:0,z:-130};
  const n=coarse?12:70;
  for(let i=1;i<=n;i++){const t=i/n,u=1-t;xy.push({x:u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,z:u*u*u*a.z+3*u*u*t*b.z+3*u*t*t*c.z+t*t*t*d.z,y:0});}
  const final=campus.through[0],tail=xy.at(-1),tailCount=Math.ceil(Math.hypot(final[0]-tail.x,final[1]-tail.z)/(coarse?18:3));
  for(let i=1;i<=tailCount;i++)xy.push({x:mix(tail.x,final[0],i/tailCount),z:mix(tail.z,final[1],i/tailCount),y:0});
  let s=0;for(let i=0;i<xy.length;i++){if(i)s+=length(xy[i-1],xy[i]);xy[i].s=s;}
  const crossing=xy.filter(q=>{const w=point(p,q.x,q.z);return q.s>180&&Math.abs(w.x-world.roadCenter(w.z))<world.roadHalfWidth(w.z)+spec.width/2+2;});
  const crossStart=crossing[0]?.s??s*.48,crossEnd=crossing.at(-1)?.s??s*.56;
  const crestY=(crossing.length?Math.max(...crossing.map(q=>world.roadHeight(point(p,q.x,q.z).z))):p.roadY)+9;
  const riseStart=80,plateauStart=Math.max(riseStart+140,crossStart-24),plateauEnd=crossEnd+24,landEnd=s-70;
  const initial=xy.find(q=>q.s>=riseStart)||xy[0],initialY=world.roadHeight(point(p,initial.x,initial.z).z);
  for(const q of xy){
   if(q.s<=riseStart)q.y=roadYAtLocal(q);
   else if(q.s<plateauStart)q.y=mix(initialY,crestY,gradeEase((q.s-riseStart)/(plateauStart-riseStart)));
   else if(q.s<plateauEnd)q.y=crestY;
   else q.y=mix(crestY,p.y,gradeEase((q.s-plateauEnd)/(landEnd-plateauEnd)));
   q.structure=q.s>riseStart&&q.s<landEnd?'deck':'ground';
  }
  const e=add('main',[],{preset:xy,targetSpeed:12});
  network.flyover={edge:e.id,crossStart,crossEnd,deckY:crestY,deckThickness:ROAD_DECK_THICKNESS,clearance:9-ROAD_DECK_THICKNESS};
  structures.push({kind:'flyover',edge:e.id,fromS:riseStart,toS:landEnd,deckThickness:ROAD_DECK_THICKNESS});
 }else{
  // Start on a tangent to the highway, rather than turning ninety degrees
  // directly into a driveway. Every primary branch retains full road width.
  // Reserve a forward run before the first inland control point on either
  // roadside. The old fixed lead could pass that point, then double back.
  const startX=p.side>0?Math.min(main[0][0],main[2][0]):Math.max(main[0][0],main[2][0]),entry=junction(startX-180*p.side),leadX=startX-85*p.side,leadZ=roadLocal(leadX)+world.roadHalfWidth(p.z-leadX*p.side)+8;
  const approach=[entry.slice(0,2),[leadX,leadZ],...main.slice(2)];
  add('main',approach,{fromY:entry[2],crest:layout.crest??0});
 }
 const samplePlan={...p,journey:network},sample=t=>sampleJourney(samplePlan,'main',t);
 const pocket=(id,t,dx,dz,label)=>{
  const mainEdge=edges.find(e=>e.id==='main'),desired=t*mainEdge.length;
  // A flat turnout needs a level junction across its full paved width. A
  // centerline-only join on a steep ramp left opposing lane edges at different
  // heights, even though both roads agreed at the single attachment point.
  let level=null,distance=Infinity;
  for(const q of mainEdge.points){const d=Math.abs(q.s-desired);if(d>=distance||q.s<=mainEdge.length*.2||q.s>=mainEdge.length*.9)continue;
   if(Math.abs(sample((q.s-10)/mainEdge.length).y-sample((q.s+10)/mainEdge.length).y)<.06){level=q;distance=d;}
  }
  const a=sample(level?level.s/mainEdge.length:t),end=[a.x+dx,a.z+dz,a.y];
  add(id,[[a.x,a.z,a.y],[a.x+dx*.7,a.z+dz*.7,a.y],end],{fromY:a.y,toY:a.y,width:7});stops.push({name:label,x:end[0],z:end[1],y:end[2]});
 };
 if(layout.pocket&&p.id!=='north_observatory'){const args=[...layout.pocket];if(harbourMirror)args[2]*=-1;pocket(...args);}
 if(campus.through.length>1)add('campus',campus.through,{fromY:p.y,toY:p.y,role:'campus',targetSpeed:5,trimLimit:28});
 if(p.id==='echo_underpass'){
  const t=p.side,out=junction(1000*t,-p.side),lz=280*t,z=p.z-lz*p.side,roadY=world.roadHeight(z),roadX=world.roadCenter(z),localZ=p.side*(roadX-p.x),floor=roadY-9,returnRoad=[];
  // The lower road needs a real landing length. Raising nine metres in the
  // former 76 m end bend exceeded the production-car grade limit.
  for(let station=390;station<1000;station+=40){
   const u=(station-390)/610,x=station*t,highwayZ=p.z-station,half=world.roadHalfWidth(highwayZ);
   // Reach the trunk elevation while still outside its whole paved shoulder.
   // Continuing the vertical blend until the endpoint left a floating taper.
   returnRoad.push([x,roadLocal(x)+mix(-155,-half,smooth(u)),mix(floor,world.roadHeight(highwayZ),gradeEase(u/.72))]);
  }
  const lowerExit=add('exit',[[0,90,p.y],[115*t,110,p.y],[200*t,35,p.y],[280*t,localZ+170,floor+7],[280*t,localZ+40,floor],[280*t,localZ-45,floor],...returnRoad,out],{fromY:p.y,toY:out[2],width:8});
  // The final overlapping portion uses the actual continuous highway profile,
  // not interpolation between remote stations. This only applies after the
  // lower crossing and its climb; the underpass floor stays independent.
  for(const q of lowerExit.points)if(q.s>lowerExit.length*.65){const w=point(p,q.x,q.z);if(Math.abs(w.x-world.roadCenter(w.z))<world.roadHalfWidth(w.z)+lowerExit.width/2+16)q.y=world.roadHeight(w.z);}
  network.underpass={x:roadX,z,y:roadY,floor,halfLength:9,halfSpan:world.roadHalfWidth(z)+8,localX:lz,localZ};
 }else{
  const end=campus.outbound,mainEdge=edges.find(e=>e.id==='main');
  let corridor=[],outX,levelPrefix=0;
  if(p.id==='north_observatory'&&p.side>0){
   outX=p.side*500;corridor=[end,[end[0],Math.min(end[1]-80,B-45)]];
  }else if(p.side>0){
   const outer=Math.max(p.width/2+70,...mainEdge.points.map(q=>q.x+80));outX=outer+180;
   corridor=[end,[outer,end[1]]];levelPrefix=1;
  }else{
   const outer=Math.min(-p.width/2-80,...mainEdge.points.map(q=>q.x-80));outX=outer-180;
   if(p.id==='keeper_pier'){
    // This is a land-supported coastal street. A rear perimeter would cross
    // the bay, so its level coastal junctions share the quay's real terrace.
    corridor=[end,[outer,end[1]]];levelPrefix=1;
   }else if(p.id==='reservoir_steps'){
    // The waterworks return joins the level inspection street in front of
    // the pump sector. It never crosses the reservoir behind the buildings.
    corridor=[end,[-12,-52],[outer,-52]];levelPrefix=2;
   }else{
    const outside=Math.max(p.width/2+70,end[0]+65),rear=p.depth/2+80;
    corridor=[end,[outside,end[1]],[outside,rear],[outer,rear]];levelPrefix=3;
   }
  }
  const out=junction(outX),beforeX=outX-90*p.side,beforeZ=roadLocal(beforeX)+world.roadHalfWidth(p.z-beforeX*p.side)+12;
  const last=corridor.at(-1);
  corridor.push([last[0],Math.min(out[1]+110,last[1]-90)],[beforeX,beforeZ],out.slice(0,2));
  add('exit',corridor,{fromY:p.y,toY:out[2],levelPrefix});
 }
 const principal=edges.find(e=>e.id==='main'),internal=edges.find(e=>e.id==='campus'),outbound=edges.find(e=>e.id==='exit');
 if(internal){filletRoadSeam(principal,internal,coarse?12:3);filletRoadSeam(internal,outbound,coarse?12:3);}else filletRoadSeam(principal,outbound,coarse?12:3);
 if(campus.serviceThrough){
  const service=add('service',campus.serviceThrough.map(([x,z])=>[x,z,p.y]),{role:'campus',targetSpeed:4.7,trimLimit:28});
  network.serviceReturn=service.points.at(-1);
  network.instructions=p.approach.arrival;
 }
 // Photo stops attach to the real campus street, without placing obstacles in
 // the through lane. Their spur is a small paved parking pocket, not the entry.
 if(campus.photo&&campus.through.length>1){
  const road=edges.find(e=>e.id==='campus');let best=null;
  for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],b=road.points[i],dx=b.x-a.x,dz=b.z-a.z,t=clamp(((campus.photo.x-a.x)*dx+(campus.photo.z-a.z)*dz)/(dx*dx+dz*dz||1)),x=mix(a.x,b.x,t),z=mix(a.z,b.z,t),distance=Math.hypot(x-campus.photo.x,z-campus.photo.z);
   if(!best||distance<best.distance)best={x,z,distance};
  }
  if(best?.distance>3)add('photo',[[best.x,best.z,p.y],[campus.photo.x,campus.photo.z,p.y]],{width:7,fromY:p.y,toY:p.y,targetSpeed:3});
  stops.push({...campus.photo,y:p.y});
 }
 stops.push({name:p.id==='echo_underpass'?'Booth photograph turnout':'Arrival viewpoint',x:C.x,z:C.z,y:p.y});
 if(p.id==='echo_underpass')addReturnAccess(network,p.y);
 const pts=edges.flatMap(e=>e.points),worldPoints=[...pts.map(q=>point(p,q.x,q.z)),...[-1,1].flatMap(x=>[-1,1].map(z=>point(p,x*p.width/2,z*p.depth/2)))];
 network.length=Math.round(edges.find(e=>e.id==='main').length);network.bounds={minX:Math.min(-p.width/2,...pts.map(q=>q.x))-24,maxX:Math.max(p.width/2,...pts.map(q=>q.x))+24,minZ:Math.min(-p.depth/2,...pts.map(q=>q.z))-24,maxZ:Math.max(p.depth/2,...pts.map(q=>q.z))+24};
 network.worldBounds={minX:Math.min(...worldPoints.map(q=>q.x))-40,maxX:Math.max(...worldPoints.map(q=>q.x))+40,minZ:Math.min(...worldPoints.map(q=>q.z))-40,maxZ:Math.max(...worldPoints.map(q=>q.z))+40};
 network.maxGrade=Math.max(...edges.flatMap(e=>e.points.slice(1).map((q,i)=>Math.abs(q.y-e.points[i].y)/(q.s-e.points[i].s||1))));
 connectRoadNetwork(p,network,{intersections:!coarse});
 if(campus.serviceThrough){
  const end=network.serviceReturn;let station=0,distance=Infinity;
  for(const q of outbound.points){const d=Math.hypot(q.x-end.x,q.z-end.z);if(d<distance){distance=d;station=q.s;}}
  network.optionalItineraries=[{id:'instrumentation',parts:[{edge:'main',direction:1},{edge:'service',direction:1},{edge:'exit',direction:1,startS:station}]}];
 }
 markRoadEndings(network);
 // Index segments once. Terrain queries touch a handful of nearby cells instead
 // of scanning every point of every destination for every grass/ground vertex.
 if(coarse)return network;
 return indexRoadNetwork(network);
}
export {nearestRoadSurface as nearestJourney} from './destination-road-network.js';
