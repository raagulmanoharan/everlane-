import {Vector3} from 'three';
import {sitePoint,localPoint} from '../authored-sites.js';
import {coastDistance} from '../county-coast.js';
import {receivingCell} from '../authored-road-surfaces.js';
import {vergeWalls,ROAD_SHOULDER} from '../road-corridor.js';
import {brakingDistance,createTurnouts,cottageAddress,RESERVOIR_ROAD} from './turnouts.js';

// Station intervals where the coast is still on the far side of a crest,
// cut or headland. The heading is part of the address: an inland departure
// does not get the window. The return journey has its own approaches.
const approaches=new Map([
  ['coast-feeder-88',[-1,1,42]],
  ['coast-feeder-8',[-1,1,37]],
  ['coast-feeder-48',[-1,1,25]],
  ['coast-feeder-68',[-1,22,55]],
  ['coast-feeder-108',[-1,1,40]],
  ['coast-feeder-128',[-1,1,33]],
  // Cross the following saddles in either direction. There is open sea
  // on both sides of each sheltered section of Greywater Coast Road.
  ['greywater-coast/part-83-1',[0,11,20]],
  ['greywater-coast/part-85-1',[0,22,51]],
  ['greywater-coast/part-102-1',[0,31,44]],
  ['peninsula-sound',[1,1,23]],
]);

// Distance to the unrevealed side of the last segment, along the atlas
// curve. In particular the two directions across a saddle have different
// budgets at the same position.
function hiddenMetres(county,q,direction){
  const interval=approaches.get(q.edge);
  if(!interval||(interval[0]&&direction!==interval[0])||q.structure!=='ground')return -1;
  const i=q.index-q.road.start;
  if(i<interval[1]||i>interval[2])return -1;
  const boundary=q.road.start+(direction>0?interval[2]+1:interval[1]);
  return (county.points[8*boundary+3]-q.s)*direction;
}

function nearLine(x,z,a,b,radius){
  const dx=b[0]-a[0],dz=b[2]-a[2];
  const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1)));
  return (x-a[0]-t*dx)**2+(z-a[2]-t*dz)**2<radius*radius;
}

// A stop is rare. Keep one local fixture set through repeated door checks,
// retiring it on relocation or publication of different scenery.
const nearby=new WeakMap();
function obstructions(world,x,z){
  const previous=nearby.get(world);
  const same=previous&&Math.hypot(x-previous.x,z-previous.z)<3;
  if(same&&previous.revision===world.streamRevision)return previous.items;
  // Fixed colliders come from the same deterministic plans as the ground
  // patch. A new tile only invalidates the live vegetation/building list.
  const fixtures=same?previous.fixtures:[];
  if(!same)for(const box of world.placeCollidersNear?.(z,15)||[]){
    const [w,,d]=box.halfExtents;
    if(Math.hypot(box.x-x,box.z-z)>15+Math.hypot(w,d))continue;
    const c=Math.cos(box.rotationY||0),s=Math.sin(box.rotationY||0);
    fixtures.push((u,v)=>Math.abs((u-box.x)*c-(v-box.z)*s)<w+.43&&
      Math.abs((u-box.x)*s+(v-box.z)*c)<d+.43);
  }
  const items=fixtures.slice(),size=world.size||64;
  for(let i=Math.round((x-15)/size);i<=Math.round((x+15)/size);i++)
    for(let j=Math.round((z-15)/size);j<=Math.round((z+15)/size);j++){
      const data=world.chunks?.get(i+','+j)?.group?.userData;
      for(const tree of data?.trees||[])if(Math.hypot(tree.wx-x,tree.wz-z)<14)
        items.push((u,v)=>Math.hypot(u-tree.wx,v-tree.wz)<.65+.25*tree.scale);
      for(const lot of data?.buildings||[]){
        const radius=Math.hypot(lot.width,lot.depth)*.5+.5;
        if(Math.hypot(lot.x-x,lot.z-z)<14+radius)
          items.push((u,v)=>Math.hypot(u-lot.x,v-lot.z)<radius);
      }
    }
  nearby.set(world,{items,fixtures,x:same?previous.x:x,z:same?previous.z:z,revision:world.streamRevision});
  return items;
}

// Passenger-side path in metres. Use the same receiving panels, including
// closed beams and stone walls, as the collision builder. Fail closed on
// bridges, crossroads and through-lane exits. Do not move the vehicle.
export function safeDoorPath(world,pose,target){
  const {x,y,z,heading}=pose;
  if(![x,z,heading].every(Number.isFinite))return false;
  const c=Math.cos(heading),s=Math.sin(heading),county=world.county;
  const q=county.nearest(x,z,{radius:12});
  if(!q||q.structure!=='ground'||q.distance>q.width*.5+ROAD_SHOULDER||
    Number.isFinite(y)&&Math.abs(q.surfaceY-y)>1.8)return false;
  const alignment=-s*q.tx-c*q.tz,dir=Math.sign(alignment);
  if(Math.abs(alignment)<.94||dir*q.lateral<.97)return false;
  const end=target??{x:x-3*c,z:z+3*s};
  const dx=end.x-x,dz=end.z-z,side=-c*dx+s*dz;
  if(!Number.isFinite(side)||side<2.08||Math.hypot(dx,dz)>8.4)return false;
  const foot=county.nearest(end.x,end.z,{radius:15});
  if(foot?.edge!==q.edge||foot.structure!=='ground'||foot.lateral*dir<q.width*.5+.28||
    foot.distance>foot.width*.5+5.5||
    world.driveSurfaceAt?.(end.x,end.z))return false;
  const k=dir===1?0:1,barriers=[];
  const first=Math.min(q.index,foot.index)-q.road.start,last=Math.max(q.index,foot.index)-q.road.start;
  if(last-first>4)return false;
  for(let j=first-1;j<=last+1;j++){
    const raw=county.roadCell(q.edge,j);
    if(!raw)return false;
    const panel=receivingCell(world,raw);
    if(panel.junctionApproach||panel.junctionArm||panel.accessTransition||panel.markingPoints||
      panel.crossing||panel.structure!=='ground'||!panel.edgePaint[k])return false;
    if(panel.rails[k]){
      const line=panel.railPoints??panel.points;
      barriers.push([line[k],line[k+2]]);
    }else{
      const wall=vergeWalls(world,panel).find(w=>w.side===k);
      if(wall)barriers.push([wall.face[0],wall.face[2]]);
    }
  }
  const obstacles=obstructions(world,x,z);
  function free(u,v){
    return !barriers.some(([a,b])=>nearLine(u,v,a,b,.46))&&
      !obstacles.some(blocked=>blocked(u,v))&&!world.waterAt(u,v);
  }
  // Test the swept door and standing clearance, then the full approach
  // segment. Inclines are fine, a kerb, bank or sudden drop is not.
  for(const left of [1.24,1.7,2.05])for(const back of [-.64,-.18,.28,.73]){
    const u=x-left*c+back*s,v=z+left*s+back*c;
    if(!free(u,v)||Math.abs(world.groundHeightAt(u,v)-q.surfaceY)>.52)return false;
  }
  const u=x-1.28*c+.62*s,v=z+1.28*s+.62*c;
  const steps=Math.ceil(Math.hypot(end.x-u,end.z-v)/.32);
  let height=world.groundHeightAt(u,v);
  for(let j=1;j<=steps;j++){
    const a=u+(end.x-u)*j/steps,b=v+(end.z-v)*j/steps,h=world.groundHeightAt(a,b);
    if(Math.abs(h-height)>.16||!free(a,b))return false;
    height=h;
  }
  return true;
}

const look=new Vector3();
// Conservative view evidence for R08, only while stopped. A nearby sea
// behind the camera or over a ridge is not evidence for "the water".
function viewFrom(world,camera){
  if(!camera?.getWorldDirection)return null;
  camera.getWorldDirection(look);
  if(Math.abs(look.y)>.6)return null;
  const {x,y,z}=camera.position;
  let horizon=-Infinity;
  for(const d of [12,26,42,68,95,135,185,245,330,440]){
    const u=x+look.x*d,v=z+look.z*d;
    const water=world.waterLevelAt(u,v);
    if(water!=null&&(water-y)/d>horizon&&Math.abs((water-y)/d-look.y)<.34)return 'water';
    horizon=Math.max(horizon,(world.groundHeightAt(u,v)-y)/d);
  }
  for(const d of [600,1000,1600]){
    const rise=world.county.terrainAt(x+look.x*d,z+look.z*d)-y;
    if(rise>118&&rise/d>horizon&&Math.abs(rise/d-look.y)<.36)return 'mountains';
  }
  return null;
}

const distance=(a,b)=>b?Math.hypot(a.x-b.x,a.z-b.z):Infinity;

export function createPlaces({world,camera,flags={}}){
  const enabled=flags.narrative!==false,county=world.county;
  const turnouts=createTurnouts(world,enabled&&flags.passenger!==false);
  const house=cottageAddress(county);
  const plan=id=>world.authored().plan(id);
  const cinema=plan('orchard_screen'),baths=plan('blue_hour_lido');
  const dome=plan('north_observatory'),court=plan('departure_court');
  // Give the director evidence only when the corresponding view is
  // available. Passing the screening field establishes familiarity alone.
  const screenFace=sitePoint(cinema,0,81),puddle=sitePoint(dome,0,-64);
  const pool=sitePoint(baths,0,-39),shop=sitePoint(cinema,-46,-94);
  function faces(position,heading,target){
    const dx=target.x-position.x,dz=target.z-position.z;
    if(camera?.getWorldDirection)camera.getWorldDirection(look);
    else look.set(-Math.sin(heading),0,-Math.cos(heading));
    return dx*look.x+dz*look.z>.57*Math.hypot(dx,dz);
  }
  const ready=plan=>!world.authoredSiteInstances||world.authoredSiteInstances.has(plan.id);
  let previous=null,x=Infinity,z=Infinity,until=0,lastHeading,lastSpeed,lastValid,pass;
  function interrupt(){previous=null;pass=null;}
  function update({position,heading,dt=0,speed=0,wetness=0,grounded=true,collision=false,transitioning=false}){
    if(!enabled)return {};
    const valid=grounded&&!collision&&!transitioning&&dt>=0&&dt<=.25;
    if(valid!==lastValid)interrupt();
    until-=dt;
    if(previous&&until>0&&Math.hypot(position.x-x,position.z-z)<14&&
      Math.abs(heading-lastHeading)<.3&&(speed<0)===(lastSpeed<0)&&
      (!previous.seaApproach||Math.abs(speed-lastSpeed)<Math.min(.4,.03*speed)||speed===lastSpeed))return previous;
    const elapsed=.2-until;
    until=.2;x=position.x;z=position.z;
    lastHeading=heading;lastSpeed=speed;lastValid=valid;
    const q=county.nearest(x,z,{radius:13});
    const onRoad=q&&q.distance<=q.width*.5+ROAD_SHOULDER&&
      (!Number.isFinite(position.y)||Math.abs(q.surfaceY-position.y)<2.2);
    const surface=onRoad?q:world.driveSurfaceAt(x,z,position.y);
    const alignment=surface&&(-Math.sin(heading)*surface.tx-Math.cos(heading)*surface.tz);
    const direction=alignment<0?-1:1;
    const site=onRoad&&speed>=0?turnouts.candidate(position,q.road,direction,heading):null;
    // When the driving clock expires beside a bay, look past it in this
    // same survey. Keep the nearest site for stops and later passengers.
    const minimum=brakingDistance(speed)+speed*.65;
    const firstBay=site&&(site.distance<minimum||!site.roles.includes('photographer')?
      turnouts.candidate(position,q.road,direction,heading,minimum):site);
    const meridian=distance(position,dome),screen=distance(position,cinema);
    const lido=distance(position,baths),exit=distance(position,court);
    const cinemaPos=screen<225&&localPoint(cinema,x,z);
    const bathsPos=lido<145&&localPoint(baths,x,z);
    const domePos=meridian<110&&localPoint(dome,x,z);
    const forward=valid&&onRoad&&speed>=0&&Math.abs(alignment)>.7;
    const hidden=forward?hiddenMetres(county,q,direction):-1;
    // Stillwater's pickup faces increasing stations. An uninterrupted
    // approach from that side must cross the cottage before F04 or F06.
    const remaining=forward&&direction===1&&q.edge===RESERVOIR_ROAD&&
      q.structure==='ground'?house.s-q.s:Infinity;
    if(remaining>=455||remaining<=-300)pass=null;
    else{
      const continuous=pass&&q.s>=pass.s-.2&&
        q.s-pass.s<=.25+1.25*Math.max(pass.speed,speed)*elapsed;
      pass={s:q.s,speed,armed:remaining>5||!!(continuous&&pass.armed)};
    }
    previous={
      site,firstBay,road:surface?.id||'',parent:surface?.road?.parent,direction,
      community:!!surface?.road?.urban||exit<570||screen<420||lido<340,
      view:Math.abs(speed)<.65?viewFrom(world,camera):null,
      coast:coastDistance(x,z)<480,
      seaApproach:hidden>=0?q.edge:null,
      // W01, pause, W02 take 10 s. The regulator takes another 2.87 s.
      // Leave slack for the survey cadence and the sequence handoff.
      seaCanStart:hidden>=13.75*speed&&hidden>=0,
      seaCanOpen:hidden>=3.25*speed&&hidden>=0,
      cinema:screen<300,
      bakeryFacing:!!cinemaPos&&distance(position,shop)<92&&faces(position,heading,shop),
      screenFacing:!!cinemaPos&&cinemaPos.z<12&&cinemaPos.z>-146&&
        Math.abs(cinemaPos.x)<118&&ready(cinema)&&faces(position,heading,screenFace),
      baths:!!bathsPos&&Math.abs(bathsPos.x)<18&&bathsPos.z> -99&&bathsPos.z< -47&&
        ready(baths)&&faces(position,heading,pool),
      dome:!!domePos&&domePos.x> -12&&domePos.x<6&&domePos.z> -94&&domePos.z< -72&&
        Math.abs(speed)<.9&&wetness>.5&&ready(dome)&&faces(position,heading,puddle),
      summit:meridian<220&&ready(dome),
      signal:Math.min(1,Math.max(0,(1150-meridian)/970)),
      houseNear:distance(position,house)<320,
      houseFacing:distance(position,house)<95&&faces(position,heading,house),
      houseAhead:remaining>36&&remaining<455,
      housePassed:remaining< -14&&!!pass?.armed,
    };
    return previous;
  }
  return {update,interrupt,house,sites:turnouts.sites,site:turnouts.entry,
    dispose(){interrupt();turnouts.dispose();nearby.delete(world);}};
}
