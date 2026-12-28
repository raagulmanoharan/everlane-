import {cuttingHeight} from './meridian-cuttings.js';
import {engineerHeadland,headlandHeight,headlandBank} from './headland-routes.js';
import {siteReceivingRoad} from './site-receiving-road.js';
import {meadowRelief,meadowRise} from './meadow-relief.js';
import {sadHillRelief,sadHillFieldWeight,sadHillGraveAt,sadHillArenaEdge,sadHillArenaCell,sadHillFootpath,sadHillExposedEarth,SAD_HILL_LANDSCAPE_RADIUS} from './sad-hill-layout.js';
import {AUTHORED_DISCOVERIES,AUTHORED_DISCOVERY_BY_ID} from './authored-discovery-plans.js';
import {createJourney,JOURNEY_STYLES,JOURNEY_VERSION,nearestJourney} from './authored-journeys.js';
import {journeyFixtures} from './journey-fixtures.js';
import {sightlineContains,surveyEntrance} from './survey-wayfinding.js';
import {roadApproachHeading,mapBoardPose} from './sign-orientation.js';
import {nearestRoadSurface,indexRoadNetwork,connectRoadNetwork,vergeClearance} from './destination-road-network.js';
import {markRoadEndings} from './road-endings.js';
import {addReturnAccess} from './return-crossing-access.js';
import {addYardDrive} from './after-hours-access.js';
import {createClueRoadQuery,billboardRoadObstruction,clearBillboardRoads} from './clue-road-clearance.js';
import {returnCrossingPreview} from './return-crossing-clue.js';
import {COUNTY} from './county-config.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const localPoint=(p,x,z)=>{const dx=x-p.x,dz=z-p.z;return {x:p.c*dx-p.s*dz,z:p.s*dx+p.c*dz};};
export const sitePoint=(p,x,z)=>({x:p.x+x*p.c+z*p.s,z:p.z-x*p.s+z*p.c});

/** Ten finite addresses. Natural terrain sampling never calls the developed-site planner. */
export function createAuthoredSites(world){
 const entranceCuts=new Map();
 const cache=new Map(),nearCache=new Map(),clueNearCache=new Map(),accessCache=new Map();let clueCache;
 if(world.county)for(const stored of world.county.sites){
  const p=structuredClone(stored);engineerHeadland(p);
  if(p.id==='last_mile_overlook'||p.id==='sad_hill'){
   // The old atlas ends four metres from the centreline, leaving a
   // parked car in traffic. Sad Hill had only 39 cm to spare behind
   // the sedan. Both stops fit inside their existing level clearings.
   // Retain the stone surface at the cemetery and the slab at Last Mile.
   p.campus=AUTHORED_DISCOVERY_BY_ID[p.id].campus;
   const bay=p.campus.photo,edge=p.journey.edges.find(e=>e.id==='photo');
   const origin=edge.points[0],dx=bay.x-origin.x,dz=bay.z-origin.z,length=Math.hypot(dx,dz);
   const count=Math.ceil(length/2);
   edge.length=length;
   edge.points=Array.from({length:count+1},(_,i)=>{
    const s=length*i/count;
    return {...origin,x:origin.x+dx*i/count,z:origin.z+dz*i/count,s};
   });
   Object.assign(p.journey.stops.find(q=>q.name===bay.name),bay);
   connectRoadNetwork(p,p.journey);
   markRoadEndings(p.journey);
  }
  if(p.id==='echo_underpass'){
   // Retire the old outlying photo pad in the saved plan. The access and
   // markings now share the level, already supported booth apron.
   p.campus=AUTHORED_DISCOVERY_BY_ID[p.id].campus;
   p.foundations=p.gradedFoundations=p.campus.foundations;
   p.arrivalVolumes=p.campus.arrivalVolumes;
   addReturnAccess(p.journey,p.y);
   connectRoadNetwork(p,p.journey);
  }
  // On these crossfalls the 4 m terrain triangles bridge the lip of the
  // taper by up to 48 mm. The high edge is on +Z at the pier and +X at
  // the overlook. At the lido a shallow uniform cut already suffices.
  const cut={keeper_pier:.081,last_mile_overlook:.085,blue_hour_lido:.047}[p.id];
  if(cut){
   const {x,z}=p.journey.junctions.find(q=>q.edge==='main');
   const bed={x,z,cut,alongZ:p.id==='keeper_pier',flat:p.id==='blue_hour_lido'};
   for(let row=Math.floor((z-24)/32);row<=Math.floor((z+24)/32);row++)entranceCuts.set(row,bed);
  }
  if(addYardDrive(p))connectRoadNetwork(p,p.journey);
  p.journey.world=siteReceivingRoad(world,p);indexRoadNetwork(p.journey);cache.set(p.id,p);
 }
 function plan(id){
  if(cache.has(id))return cache.get(id);
  const spec=Object.hasOwn(AUTHORED_DISCOVERY_BY_ID,id)?AUTHORED_DISCOVERY_BY_ID[id]:null;if(!spec)return null;
  const index=AUTHORED_DISCOVERIES.indexOf(spec),previous=index>0?plan(AUTHORED_DISCOVERIES[index-1].id):null;
  let best=null;
  const shore=spec.placement.context==='shore';
  const style=JOURNEY_STYLES[id],candidates=[],shift=previous?.addressShift||0;
  const searchStart=Math.max(spec.routeWindow[0]+shift+48,previous?180-previous.journey.worldBounds.minZ+240:0);
  const searchEnd=Math.max(spec.routeWindow[1]+shift,searchStart+spec.routeWindow[1]-spec.routeWindow[0])+(id==='north_observatory'?8000:0);
  for(let distance=searchStart;distance<searchEnd;distance+=32){
   const z=180-distance;if(previous&&previous.routeZ-z<600)continue;if(world.bridgeAt(z)||world.bridgeAt(z-80)||world.bridgeAt(z+80))continue;
   const roadX=world.roadCenter(z),roadY=world.roadHeight(z),region=world.regionAt(z);
   for(const side of [-1,1])for(const run of style.runs){
    const siteZ=id==='north_observatory'?z-side*600:z,offset=world.roadHalfWidth(siteZ)+run+spec.depth/2,x=world.roadCenter(siteZ)+side*offset,entryZ=side*(roadX+side*world.roadHalfWidth(z)-x);
    if(entryZ>-spec.depth/2-65)continue;
    const candidate={...spec,x,z:siteZ,roadX,roadY,routeZ:z,side,angle:side*Math.PI/2,c:0,s:side,entryZ,approachRun:-spec.depth/2-entryZ,shore,approach:{...spec.approach,width:style.width}};
    let clear=true;const heights=[];
    for(let ix=0;ix<5;ix++)for(let iz=0;iz<5;iz++){
     const q=sitePoint(candidate,(ix/4-.5)*(spec.width+24),(iz/4-.5)*(spec.depth+24));
     if(side*(q.x-world.roadCenter(q.z))<world.roadHalfWidth(q.z)+35||world.landscape().lakeAt(q.x,q.z))clear=false;
     heights.push(world.heightAt(q.x,q.z,true));
    }
    if(!clear)continue;
    let change=clamp((Math.min(...heights)+Math.max(...heights))*.5-roadY,-run*.035,run*.035);
    if(id==='relay_garden')change=Math.max(run*.025,change);
    if(id==='blue_hour_lido'||id==='keeper_pier')change=Math.min(-4,change);
    const y=roadY+change;candidate.y=y;
    const worst=Math.max(...heights.map(h=>Math.abs(h-y))),sum=heights.reduce((n,h)=>n+Math.abs(h-y),0),mountain=region.weights?.mountain||0,village=region.weights?.village||0,context=spec.placement.context;
    let score=worst*4+sum*.025+village*5;
    if(context==='upland')score-=mountain*5;
    if(context==='open_field'||context==='park_edge'||context==='cemetery')score+=mountain*12-(region.grassland||0)*8;
    if(context==='settlement_edge'||context==='transport_edge')score-=village*12;
    score+=Math.sin(distance*.17+world.seed*.00013+side)*.15;
    candidates.push({...candidate,score,earthwork:worst,addressShift:Math.max(shift,distance-spec.routeWindow[1]+80)});
   }
  }
  // Evaluate complete alternative networks only for the best terrain candidates.
  // Do not allocate sampled geometry/spatial indexes for every rejected campus.
  candidates.sort((a,b)=>a.score-b.score);
  for(const candidate of candidates.slice(0,256)){
   const network=createJourney(candidate,world,{coarse:true});if(network.maxGrade>.08||previous&&network.worldBounds.maxZ>previous.journey.worldBounds.minZ-150)continue;let clear=true,worst=candidate.earthwork,sum=0;
   for(const j of network.junctions)if(world.bridgeAt(j.z)||world.bridgeAt(j.z-25)||world.bridgeAt(j.z+25))clear=false;
   if(network.underpass&&world.bridgeAt(network.underpass.z))clear=false;
   for(const edge of network.edges)for(const q of edge.points){
    const v=sitePoint(candidate,q.x,q.z),cut=Math.abs(world.heightAt(v.x,v.z,true)-q.y);worst=Math.max(worst,cut);sum+=cut;
    if(world.landscape().lakeAt(v.x,v.z))clear=false;
   }
   if(!clear)continue;
   const score=candidate.score+worst*2+sum/(network.edges.reduce((n,e)=>n+e.points.length,0))*2;
   if(!best||score<best.score){
    // New geology can change which candidate wins. Validate the final rounded
    // geometry too: coarse sampling can miss a short, overly steep approach.
    const journey=createJourney(candidate,world);
    const safeGrade=journey.edges.every(e=>e.points.every((q,i)=>!i||Math.abs(q.y-e.points[i-1].y)<=.084*Math.hypot(q.x-e.points[i-1].x,q.z-e.points[i-1].z)));
    if(safeGrade)best={...candidate,score,earthwork:worst,journey};
   }
  }
  if(!best)throw new Error(`No safe authored approach in ${id} route window`);
  // Only real foundations and paved footprints grade the campus. The old
  // generic forecourt rectangle no longer has a matching parking surface.
  best.gradedFoundations=[...(best.foundations||[{x:0,z:0,width:best.width,depth:best.depth}])];
  best.approachLength=best.journey.length;cache.set(id,best);return best;
 }
 function near(z,radius=0){
  // Grass/terrain call this thousands of times per tile. Reuse a conservative
  // tile-window list rather than allocating three arrays for every root.
  const cell=Math.floor(z/64),bucket=Math.ceil(radius/32),key=cell+':'+bucket;
  if(nearCache.has(key))return nearCache.get(key);
  const center=(cell+.5)*64,reach=bucket*32+32;
  const sites=AUTHORED_DISCOVERIES.map(s=>plan(s.id)).filter(p=>{const landscape=p.id==='sad_hill'?SAD_HILL_LANDSCAPE_RADIUS:p.landscapeRadius||0;return Math.min(p.journey.worldBounds.minZ,p.z-landscape)<=center+reach+100&&Math.max(p.journey.worldBounds.maxZ,p.z+landscape)>=center-reach-100;});
  if(nearCache.size>=256)nearCache.delete(nearCache.keys().next().value);nearCache.set(key,sites);return sites;
 }
 function influence(x,z,margin=0){
  for(const p of near(z,margin+40)){
   const l=localPoint(p,x,z),edge=Math.max(Math.abs(l.x)-p.width/2,Math.abs(l.z)-p.depth/2);
   const lane=nearestJourney(p,l.x,l.z),inLane=lane&&lane.distance<lane.width/2+3+margin;
   if(edge<margin||inLane)return p;
   for(const b of journeyFixtures(p).buildings){const dx=l.x-b.x,dz=l.z-b.z;if(Math.abs(b.c*dx-b.s*dz)<b.w/2+margin+1&&Math.abs(b.s*dx+b.c*dz)<b.d/2+margin+1)return p;}
  }
  for(const c of cluesNear(z,25))if(clueFootprintContains(c,x,z,margin))return c;return null;
 }
 function clueFootprintContains(c,x,z,margin){
  const map=c.kind==='map',width=map?13:AUTHORED_DISCOVERY_BY_ID[c.siteId].billboard.width+5,depth=map?24:8;
  const angle=map?0:c.angle,co=Math.cos(angle),si=Math.sin(angle),dx=x-c.x,dz=z-c.z;
  return Math.abs(co*dx-si*dz)<width/2+margin&&Math.abs(si*dx+co*dz)<depth/2+margin;
 }
 function fullClearance(p,l){
  const lane=nearestJourney(p,l.x,l.z);
  return lane?lane.distance-lane.width/2:Infinity;
 }
 function groundcoverExcludes(x,z,margin=.5,footprint){
  // Low grass reaches the actual pavement/foundation edge. Taller accent
  // plants keep the wider vehicle and door clearance; a grading shoulder is
  // not a maintained strip of bare soil in this abandoned landscape.
  const low=margin<.4;
  for(const p of near(z,margin+40)){
   const l=localPoint(p,x,z);
   const clearance=margin<6?vergeClearance(p,l.x,l.z):fullClearance(p,l);
   // The cemetery deliberately reclaims its own gravel lane. On ordinary
   // asphalt bound the entire wind-bent clump, not just the root position.
   if(footprint&&p.id!=='sad_hill')footprint.clearance=Math.min(footprint.clearance,clearance);
   if(p.id==='sad_hill'){
    const r=Math.hypot(l.x,l.z);
    if(r<13.75+margin||r<16+margin&&(r<sadHillArenaEdge(l.x,l.z)+.28+margin||sadHillArenaCell(l.x,l.z).stone))return true;
    const grave=r<148?sadHillGraveAt(l.x,l.z,margin):null;
    if(grave&&low&&sadHillExposedEarth(grave,l.x,l.z,margin*.3))return true;
    const footpath=sadHillFootpath(l.x,l.z);
    if(footpath.weight>.1&&footpath.distance<(low?footpath.halfWidth*.72:footpath.halfWidth+.4)+margin)return true;
    // A supported 7.2 m lane remains safe to drive. Low weeds can reclaim its
    // feathered edges, but never the central wheel tracks or the entrance gap.
    if(clearance<(low?-.68:1.15)+margin)return true;
   }
   if(p.id!=='sad_hill'&&clearance<(low?.1:1.15)+margin)return true;
   for(const f of p.gradedFoundations)if(Math.abs(l.x-f.x)<f.width/2+margin+(low?.2:1)&&Math.abs(l.z-f.z)<f.depth/2+margin+(low?.2:1))return true;
   const fixtures=journeyFixtures(p);
   fixtures.groundcoverBoxes||=fixtures.boxes.filter(b=>b.y-b.h/2<1).map(b=>({...b,c:Math.cos(b.angle),s:Math.sin(b.angle)}));
   for(const b of fixtures.groundcoverBoxes){
    const dx=l.x-b.x,dz=l.z-b.z;if(Math.abs(dx)>b.w+b.d+margin||Math.abs(dz)>b.w+b.d+margin)continue;
    if(low&&b.material==='gravel'&&!b.solid&&b.h<.15){if(Math.hypot((b.c*dx-b.s*dz)/(b.w*.375+margin),(b.s*dx+b.c*dz)/(b.d*.375+margin))<1)return true;continue;}
    if(Math.abs(b.c*dx-b.s*dz)<b.w/2+margin&&Math.abs(b.s*dx+b.c*dz)<b.d/2+margin)return true;
   }
   for(const stop of p.journey.stops){
    if(low){if(Math.hypot((l.x-stop.x)/(6.75+margin),(l.z-stop.z)/(4.875+margin))<1)return true;}
    else if(Math.abs(l.x-stop.x)<10+margin&&Math.abs(l.z-stop.z)<8+margin)return true;
   }
   const w=p.waterLayout;if(w&&l.z>w.shoreZ-4&&Math.hypot((l.x-w.basin.x)/w.basin.rx,(l.z-w.basin.z)/w.basin.rz)<1.1)return true;
  }
  for(const c of cluesNear(z,25)){
   if(c.kind==='map'&&low){if(Math.hypot((x-c.x)/(4.9+margin),(z-c.z)/(9+margin))<1)return true;continue;}
   if(clueFootprintContains(c,x,z,margin))return true;
  }
  return false;
 }
 function entranceGrade(x,z,base){
  const bed=entranceCuts.get(Math.floor(z/32));
  if(!bed||Math.abs(x-bed.x)>24)return base;
  // Maintain support under the lane. A full-depth flat recess leaves
  // the centreline suspended up to 85 mm above the terrain.
  const rise=bed.alongZ?z-bed.z:x-bed.x;
  const depth=bed.flat?bed.cut:Math.min(bed.cut,.028+.021*Math.max(0,rise));
  return base-depth*(1-smooth(12,24,Math.hypot(x-bed.x,z-bed.z)));
 }
 function groundRoadWeight(x,z){
  let weight=0;
  for(const p of near(z,40)){
   const l=localPoint(p,x,z),lane=nearestRoadSurface(p,l.x,l.z,{structure:'ground'});
   // Return Crossing's existing concrete apron is a vehicle surface too.
   // County-wide interchange cut/fill was applied after its foundation, leaving
   // a 2.7 m drop as soon as the car left the central lane. Protect this proven
   // footprint, with a feathered edge; other sites keep their existing policy
   // until their complete approach/parking journeys have been reviewed.
   if(p.id==='echo_underpass'){
    const f=p.gradedFoundations[0];
    const edge=Math.max(Math.abs(l.x-f.x)-f.width/2,Math.abs(l.z-f.z)-f.depth/2,0);
    weight=Math.max(weight,1-smooth(0,12,edge));
   }
   if(lane){
    // Regional terrain is graded to its baked roads after site grading. Keep
    // that receiving-road support through the merge: suppressing it with the
    // broad driveway mask resurrected raw hills/lake beds under the pavement.
    const road=siteReceivingRoad(world,p),distance=Math.abs(x-road.roadCenter(z)),half=road.roadHalfWidth(z);
    // Preserve the receiving road's own grading across its footprint. Outside
    // that footprint, the actual authored lane and its 4 m terrain support
    // shelf must own the ground; the wider verge still uses the old feather.
    // Applying the broad 12 m receiving-road fade to the lane itself depressed
    // entry/exit support by up to 13 cm after the lane had already been graded.
    const shelf=1-smooth(2,5,lane.distance-lane.width/2);
    const receiving=p.receivingRoad?Math.max(smooth(half+2,half+12,distance),shelf*smooth(half+1.5,half+3,distance)):1;
    weight=Math.max(weight,(1-smooth(6,18,lane.distance-lane.width/2))*receiving);
   }
  }
  return weight;
 }
 function treeExcludes(x,z,margin=0){
  if(influence(x,z,margin+5))return true;
  // NS-11 supplies its own native tree placements along the approach. Keep
  // ordinary random groves from growing through those same large trunks.
  for(const p of near(z,65))if(p.placement.context==='old_growth'){
   const l=localPoint(p,x,z),q=nearestJourney(p,l.x,l.z);
   if(q&&q.distance<32+margin)return true;
  }
  for(const p of near(z,140)){
   const clearing=p.headland==='keeper'?425:p.headland==='meridian'?217:p.placement.openRadius;
   if(clearing&&Math.hypot(x-p.x,z-p.z)<clearing)return true;
   if(p.id==='north_observatory'||p.id==='keeper_pier'||p.id==='last_mile_overlook'){
    const l=localPoint(p,x,z),q=nearestJourney(p,l.x,l.z);
    if(q&&q.distance<(p.id==='north_observatory'?105:55))return true;
   }
  }
  // Keep the crown, not only the trunk, out of the view from the road.
  for(const c of cluesNear(z,115)){
   const sign=c.kind==='map'?mapBoardPose(c):c;
   const width=c.kind==='map'?3.4:AUTHORED_DISCOVERY_BY_ID[c.siteId].billboard.width;
   for(const offset of c.kind==='map'?[-65,-35,0,35,65]:[-95,-50,0,50,95]){
    const eye=c.roadEye?{x:c.roadEye.x+c.roadDirection.x*offset,z:c.roadEye.z+c.roadDirection.z*offset}:{x:world.roadCenter(c.z+offset),z:c.z+offset};
    if(sightlineContains(x,z,sign,eye,width,margin+5))return true;
   }
  }
  for(const p of near(z,280))for(const j of p.journey.junctions)for(const advance of j.edge==='main'?[0,-120,120]:[0]){
   const receiving=siteReceivingRoad(world,p),signZ=j.z+(advance||8),sign={x:receiving.roadCenter(signZ)+j.side*(receiving.roadHalfWidth(signZ)+6.5),z:signZ};
   for(const offset of [-65,65])if(sightlineContains(x,z,sign,{x:receiving.roadCenter(signZ+offset),z:signZ+offset},2.4,margin+5))return true;
  }
  return false;
 }
 function height(x,z,natural){
  let height=natural,bestLane=null,cutting=null;
  for(const p of near(z,65)){
   if(p.headland&&Math.abs(x-p.x)>950&&
      (x<p.journey.worldBounds.minX-100||x>p.journey.worldBounds.maxX+100))continue;
   const receiving=siteReceivingRoad(world,p);
   const l=localPoint(p,x,z),roadDistance=Math.abs(x-receiving.roadCenter(z)),roadBlend=smooth(receiving.roadHalfWidth(z)+5,receiving.roadHalfWidth(z)+12,roadDistance),laneRoadBlend=smooth(receiving.roadHalfWidth(z)+.25,receiving.roadHalfWidth(z)+1.5,roadDistance);
   if(!laneRoadBlend&&!p.journey.underpass)continue;
   if(p.headland)height+=(headlandHeight(p,l.x,l.z,height)-height)*roadBlend;
   if(p.id==='sad_hill'){const blend=sadHillFieldWeight(l.x,l.z)*roadBlend;height+=(p.y+sadHillRelief(l.x,l.z)-height)*blend;}
   else if(p.placement.openRadius){const r=p.placement.openRadius,blend=(1-smooth(r*.48,r*1.35,Math.hypot(l.x,l.z)))*roadBlend;const field=p.y+meadowRise(x,z,world.seed)+meadowRelief(x,z,world.seed);height+=(field-height)*blend;}
   // Engineer individual foundations and vehicle courts. The reserved campus
   // rectangle is not a giant concrete-flat terrain platform.
   let foundationClearance=Infinity;
   for(const f of p.gradedFoundations){
    const edge=Math.max(Math.abs(l.x-f.x)-f.width/2-2,Math.abs(l.z-f.z)-f.depth/2-2,0),level=p.y+(f.level||0);
    foundationClearance=Math.min(foundationClearance,edge);
    const feather=Math.min(36,Math.max(12,Math.abs(height-level)*1.7));
    height+=(level-height)*(1-smooth(0,feather,edge))*roadBlend;
   }
   // Shore basins still grade as coherent geology, independent of the campus
   // foundations and the later dry-island/support contract.
   if(p.waterLayout){const b=p.waterLayout.basin,e=Math.hypot((l.x-b.x)/b.rx,(l.z-b.z)/b.rz),edge=Math.max(0,e-1)*Math.min(b.rx,b.rz);height+=(p.y-height)*(1-smooth(0,80,edge))*roadBlend;}
   if(p.id==='keeper_pier'){
    // A low maritime headland opens the sightline from the contour road to the
    // actual water, rather than leaving a forested berm around a hidden basin.
    const coastX=l.x*p.side,coast=smooth(-345,-310,coastX)*(1-smooth(-115,-80,coastX))*smooth(-120,-80,l.z)*(1-smooth(95,155,l.z));
    height+=(p.y-height)*coast;
   }
   const lanePoint=nearestRoadSurface(p,l.x,l.z,{structure:'ground'});
   // A flyover is an independent deck; never raise the lower road/terrain up
   // to its driving surface. Cut only obstructing earth outside the trunk.
   const deck=nearestRoadSurface(p,l.x,l.z,{structure:'deck'});
   if(deck&&deck.distance<deck.width/2+8){const weight=(1-smooth(deck.width/2+2,deck.width/2+8,deck.distance))*roadBlend;height+=(Math.min(height,deck.underY-.8)-height)*weight;}
   if(lanePoint){
    if(!bestLane||lanePoint.distance<bestLane.distance)bestLane={...lanePoint,roadBlend:laneRoadBlend,below:p.journey.underpass&&Math.abs(z-p.journey.underpass.z)<p.journey.underpass.halfLength+5};
    const laneEdge=lanePoint.distance-lanePoint.width/2-5;
    const lane=1-smooth(0,Math.min(55,Math.max(24,Math.abs(height-lanePoint.y)*2)),laneEdge);
    const u=p.journey.underpass,below=u&&Math.abs(z-u.z)<u.halfLength+5;
    height+=(lanePoint.y-height)*lane*(below?1:laneRoadBlend);
   }
   if(p.id==='last_mile_overlook'&&lanePoint&&lanePoint.edge==='main'){
    const cross=(l.x-lanePoint.x)*lanePoint.tz-(l.z-lanePoint.z)*lanePoint.tx,t=lanePoint.s/p.journey.length;
    const drop=smooth(.15,.30,t)*(1-smooth(.82,1,t))*smooth(10,36,cross)*(1-smooth(85,125,cross));
    height+=(lanePoint.y-24-height)*drop;
   }
   if(p.headland&&foundationClearance>2)height+=(headlandBank(p,l,lanePoint,height)-height)*roadBlend*smooth(2,14,foundationClearance);
   if(p.headland==='meridian'&&l.x< -245&&l.x> -790)cutting={p,l,lanePoint};
   // Shores cut the developed pad last. Dry islands and collision decks are
   // intentional structures in the basin, never a flat dirt island under water.
   const w=p.waterLayout;
   if(w){const b=w.basin,e=Math.hypot((l.x-b.x)/b.rx,(l.z-b.z)/b.rz);
    const shoreLine=w.shoreZ+(p.headland==='keeper'?smooth(60,125,Math.abs(l.x))*(6*Math.sin(l.x*.08)+2.2*Math.sin(l.x*.19)):0);
    const shore=smooth(shoreLine,shoreLine+w.shoreBlend,l.z)*(1-smooth(.82,1.03,e))*roadBlend;
    height+=(Math.min(height,p.y-w.bedDepth)-height)*shore;
    for(const island of w.islands){const r=Math.hypot((l.x-island.x)/island.rx,(l.z-island.z)/island.rz),blend=1-smooth(.72,1.18,r);height+=(p.y+island.top-height)*blend;}
   }
   // Break up the engineered earthwork outside the road support shelf and
   // actual foundations. Smooth masks leave no ring or chunk boundary; shore
   // basins and their islands retain their water/deck contract.
   const campusEdge=Math.max(Math.abs(l.x)-p.width/2,Math.abs(l.z)-p.depth/2,0);
   const laneClearance=lanePoint?lanePoint.distance-lanePoint.width/2:Infinity;
   const extent=Math.max(1-smooth(45,125,campusEdge),lanePoint?1-smooth(38,85,laneClearance):0);
   const coastMask=w?smooth(0,28,w.shoreZ-l.z):1;
   const reliefWeight=extent*smooth(2,16,foundationClearance)*smooth(8,24,laneClearance)*roadBlend*coastMask;
   if(reliefWeight>0)height+=meadowRelief(x,z,world.seed)*reliefWeight*(p.id==='sad_hill'?1-sadHillFieldWeight(l.x,l.z):1);
   if(p.kind==='last_mile_overlook'&&l.z>p.depth/2+4){const drop=smooth(p.depth/2+4,p.depth/2+30,l.z)*(1-smooth(p.depth/2+100,p.depth/2+180,l.z))*(1-smooth(p.width/2,p.width/2+55,Math.abs(l.x)))*roadBlend;height-=drop*22;}
  }
  if(bestLane){const b=bestLane,weight=(1-smooth(0,12,b.distance-b.width/2-5))*(b.below?1:b.roadBlend);height+=(b.y-height)*weight;}
  if(cutting){
   const {p,l,lanePoint}=cutting;
   height=cuttingHeight(p,l,lanePoint,height);
  }
  for(const c of cluesNear(z,40)){
   if(c.kind!=='map')continue;const edge=Math.max(Math.abs(x-c.x)-6.5,Math.abs(z-c.z)-12,0);
   const roadBlend=smooth(world.roadHalfWidth(z)+1,world.roadHalfWidth(z)+4,Math.abs(x-world.roadCenter(z)));
   height+=(c.y-height)*(1-smooth(0,14,edge))*roadBlend;
  }return height;
 }
 function waterAt(x,z){
  for(const p of near(z,280)){
   const w=p.waterLayout;if(!w)continue;const l=localPoint(p,x,z),b=w.basin;
   // Physical deck collision keeps the car above water; only the ground/pier
   // footprint is exempt here for foliage and reset queries at the surface.
   if(w.piers.some(d=>Math.abs(l.x-d.x)<d.width/2+.1&&Math.abs(l.z-d.z)<d.depth/2+.1))continue;
   const e=Math.hypot((l.x-b.x)/b.rx,(l.z-b.z)/b.rz);
   if(e<1&&height(x,z,world.heightAt(x,z,true))<p.y+w.level-.1)return {id:p.id+':water',level:p.y+w.level};
  }return null;
 }
 function clarityAt(x,z){
  let clarity=0;for(const p of near(z,160)){const l=localPoint(p,x,z),edge=Math.max(Math.abs(l.x)-p.width/2,Math.abs(l.z)-p.depth/2,0);clarity=Math.max(clarity,(1-smooth(0,95,edge))*(p.id==='sad_hill'?.60:1));}return clarity;
 }
 function detailAllowed(x,z,margin=0){
  for(const p of near(z,margin+120)){const l=localPoint(p,x,z);
   if(Math.abs(l.x)<p.width/2+60+margin&&Math.abs(l.z)<p.depth/2+60+margin)return true;
   const lane=nearestJourney(p,l.x,l.z);if(lane&&lane.distance<70+margin)return true;
  }return false;
 }
 function clues(){
  if(clueCache)return clueCache;
  clueCache=[];
  const plans=AUTHORED_DISCOVERIES.map(s=>plan(s.id)),roadAt=createClueRoadQuery(world,plans);
  if(world.county?.manifest.clues){
   const base=world.county.manifest.clues,heightAt=(x,z)=>world.heightAt(x,z,true);
   const validPoint=(x,z)=>world.county.inside(x,z)&&world.county.waterLevelAt(x,z)===null;
   const ns09=plans.find(p=>p.id==='echo_underpass');
   const local=ns09?base.map(c=>returnCrossingPreview(c,ns09,{world,roadAt,heightAt,validPoint,otherClues:base})):base;
   clueCache=clearBillboardRoads(local,{widthFor:c=>c.billboardWidth||plan(c.siteId).billboard.width,roadAt,heightAt,validPoint});return clueCache;
  }
  for(const [index,p]of plans.entries())for(const kind of ['billboard','map']){
   const entrance=surveyEntrance(p);
   let best=null;
   // Ads occupy a different stretch of county road, not the campus or its gate.
   // A seeded host search favors lower relief service corridors and excludes
   // bridges, existing driveways and the ten reserved entrance junctions.
   for(let n=0;n<160;n++){
    const distance=620+index*17+(n%80)*61+(kind==='map'?420:0),z=entrance.routeZ+(n<80?distance:-distance),side=n%2?1:-1;
    if(world.bridgeAt(z)||world.bridgeAt(z-20)||world.bridgeAt(z+20)||world.landscape().lakeAt(world.roadCenter(z),z)||clueCache.some(c=>Math.abs(c.z-z)<140)||AUTHORED_DISCOVERIES.some(s=>plan(s.id).journey.junctions.some(j=>Math.abs(j.z-z)<100)))continue;
    const width=p.billboard.width,x=world.roadCenter(z)+side*(world.roadHalfWidth(z)+(kind==='billboard'?width/2+20:10)),y=kind==='map'?world.roadHeight(z):world.heightAt(x,z,true);
    if(world.landscape().lakeAt(x,z)||Math.hypot(x-p.x,z-p.z)<650)continue;
    // The survey billboard's primary print faces local -Z; point it at the
    // incoming county-road lane, with its independent return print behind it.
    const angle=roadApproachHeading(world,x,z,70)+Math.PI,feet=[-width*.32,width*.32].map(dx=>world.heightAt(x+Math.cos(angle)*dx,z-Math.sin(angle)*dx,true)-y);
    const supportRelief=Math.max(...feet.map(Math.abs));if(kind==='billboard'&&supportRelief>4.5)continue;
    if(kind==='billboard'&&billboardRoadObstruction({x,z,angle},width,roadAt))continue;
    const uneven=Math.abs(world.heightAt(x-18,z,true)-y)+Math.abs(world.heightAt(x+18,z,true)-y);
    const region=world.regionAt(z),score=(kind==='billboard'?Math.max(0,supportRelief-1.5)*30:0)+uneven*2+Math.abs(y-world.roadHeight(z))+(region.weights?.mountain||0)*40-(region.weights?.village||0)*9+n*.04;
    if(!best||score<best.score)best={id:p.id+':'+kind,siteId:p.id,kind,x,y,z,side,angle,footHeights:feet,score};
   }
   if(best)clueCache.push(best);
  }return clueCache;
 }
 function cluesNear(z,radius=64){const cell=Math.floor(z/64),bucket=Math.ceil(radius/32),key=cell+':'+bucket;if(clueNearCache.has(key))return clueNearCache.get(key);const list=clues().filter(c=>Math.abs(c.z-(cell+.5)*64)<bucket*32+52);if(clueNearCache.size>=256)clueNearCache.delete(clueNearCache.keys().next().value);clueNearCache.set(key,list);return list;}

 function junctionsNear(z,radius=32){return near(z,radius).flatMap(p=>p.journey.junctions).filter(j=>Math.abs(j.z-z)<radius);}
 function highwayAccess(side,z){
  const key=`${side}:${z}`;if(accessCache.has(key))return accessCache.get(key);
  const x=world.roadCenter(z)+side*(world.roadHalfWidth(z)+1.05),y=world.roadHeight(z);
  const open=near(z,20).some(p=>{const q=nearestRoadSurface(p,x,z,{structure:'ground',worldSpace:true});return q&&q.distance<q.width/2+1.5&&Math.abs(q.y-y)<.5;});
  if(accessCache.size>=1024)accessCache.delete(accessCache.keys().next().value);accessCache.set(key,open);return open;
 }
 function underpassAt(z){for(const p of near(z,32)){const u=p.journey.underpass;if(u&&Math.abs(z-u.z)<u.halfLength+18)return u;}return null;}
 return {plan,near,influence,groundcoverExcludes,groundRoadWeight,entranceGrade,treeExcludes,height,waterAt,detailAllowed,clarityAt,clues,cluesNear,junctionsNear,highwayAccess,underpassAt,all:()=>AUTHORED_DISCOVERIES.map(s=>plan(s.id)),get size(){return cache.size;}};
}

export function discoveryDirections(plan,seed,origin){
 const url=new URL(origin);url.search='';url.hash='';if(plan.journey.world?.county){url.searchParams.set('world',COUNTY.id);url.searchParams.set('map',COUNTY.version);}else url.searchParams.set('seed',seed);url.searchParams.set('destination',plan.id);url.searchParams.set('survey',JOURNEY_VERSION);
 if(plan.receivingRoad)return {url:url.href,text:`${plan.name} · ${plan.mapCode}\n${plan.receivingRoad.regionName}, ${plan.receivingRoad.name}. Follow the signed ${plan.mapCode} entrance. ${plan.journey.instructions}\n${url.href}`};
 const entrance=surveyEntrance(plan),km=((180-entrance.routeZ)/1000).toFixed(2);
 return {url:url.href,text:`${plan.name} · ${plan.mapCode}\nMere County route ${km} km. ${entrance.side>0?'Right':'Left'} turn when travelling away from the start; ${plan.journey.instructions} ${Math.round(plan.approachLength)} m to the arrival along the ${plan.journey.label.toLowerCase()}.\n${url.href}`};
}
