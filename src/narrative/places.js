import {Vector3} from 'three';
import {sitePoint,localPoint} from '../authored-sites.js';
import {coastDistance} from '../county-coast.js';
import {driveStartPose} from '../drive-starts.js';
import {receivingCell} from '../authored-road-surfaces.js';
import {vergeWalls,ROAD_SHOULDER} from '../road-corridor.js';
import {brakingDistance,createTurnouts,cottageAddress,roadStation,RESERVOIR_ROAD} from './turnouts.js';
import {V6_COAST,TOWN_ROAD,MERIDIAN,FIELD,cinemaParking,summerField,townAddresses,sampleBend,storySigns} from './v6-route.js';
import {createClues,streamField} from './v6-clues.js';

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
// The earlier script only used the narrow saddle shared by both directions.
// The southbound ridge stays between the forward view and the sea for 447 m.
const storyApproaches=new Map([
  [V6_COAST.road,[V6_COAST.direction,1,V6_COAST.index]],
  ['greywater-coast/part-85-1',[-1,1,56]],
]);
// A faster driver can reach the first two crests before the interview.
// These two joined atlas pieces are one continuous sheltered bend. The
// sightline stays clear of water across the join and as far as station 32.
const westBend='greywater-coast/part-83-1',westExit='greywater-coast/part-82-1';
const surveyedCoast=edge=>edge===westExit?westBend:edge;
function hiddenMetres(county,q,direction,v6){
  if(v6&&direction===-1&&q.structure==='ground'&&(q.edge===westBend||q.edge===westExit)){
    const exit=county.roads.get(westExit);
    const end=county.points[(exit.start+32)*8+3];
    return q.edge===westBend?q.s+exit.length-end:q.s-end;
  }
  const interval=(v6&&direction===-1&&storyApproaches.get(q.edge))||approaches.get(q.edge);
  if(!interval||(interval[0]&&direction!==interval[0])||q.structure!=='ground')return -1;
  const i=q.index-q.road.start;
  if(i<interval[1]||i>interval[2])return -1;
  const boundary=q.road.start+(direction>0?interval[2]+1:interval[1]);
  return (county.points[8*boundary+3]-q.s)*direction;
}

function windowApproach(county,q,direction,hidden){
  const road=q.edge,index=Math.min(q.road.count-2,Math.max(1,q.index-q.road.start));
  const {x,y,z,yaw}=roadStation(county,road,index,direction,1.8);
  return {road,index,direction,hidden,position:{x,y,z},heading:yaw};
}

function hiddenAtStation(county,road,index,direction){
  const r=county.roads.get(road),at=r.start+index;
  // Read the same deck bit as driveStartPose without building road panels
  // for all the intermediate stations during the blackout.
  if(county.points[8*at+6]&4)return -1;
  return hiddenMetres(county,{edge:road,road:r,index:at,s:county.points[8*at+3],structure:'ground'},direction,true);
}

// Only under full black. A creeping first pass or a deferred regulator can
// leave just a few metres to the sea. Keep the original mark and lane, but
// give the starter and glass room for a faster return. At 5 m/s², five
// seconds of acceleration and 3.25 seconds of headroom need about 144 m.
export function windowReturnPose(county,entry){
  if(!Number.isInteger(entry?.index)||![-1,1].includes(entry.direction))return null;
  const {road,index,direction}=entry,r=county.roads.get(road);
  if(!r)return null;
  let start;
  for(let i=index;i>0&&i<r.count-1;i-=direction){
    const hidden=hiddenAtStation(county,road,i,direction);
    if(hidden<0)break;
    start=i;
    if(hidden>=160)break;
  }
  if(start==null)return null;
  for(let i=start;(index-i)*direction>=0;i+=direction){
    const lane=driveStartPose(county,{road,index:i},direction);
    if(lane)return lane;
  }
  return null;
}

// A final restart must reproduce an existing surveyed lane and direction.
// Do this on save restore only. A live sample can be anywhere along the
// eight-metre segment, while the saved car pose is fixed at its start.
function validWindow(county,approach,coast){
  if(!approach?.position||!Number.isInteger(approach.index))return false;
  const {road,index,direction,heading,position,hidden}=approach;
  if((direction!==1&&direction!==-1)||surveyedCoast(road)!==coast)return false;
  const p=roadStation(county,road,index,direction,1.8);
  if(!p||![position.x,position.y,position.z,heading].every(Number.isFinite)||
    Math.hypot(p.x-position.x,p.y-position.y,p.z-position.z)>.02||Math.abs(p.yaw-heading)>.01)return false;
  const remaining=hiddenAtStation(county,road,index,direction);
  return remaining>=0&&(hidden==null||Number.isFinite(hidden)&&hidden>=0&&Math.abs(hidden-remaining)<12);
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
export function safeDoorPath(world,pose,target,reach=8.4){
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
  if(!Number.isFinite(side)||side<2.08||Math.hypot(dx,dz)>reach)return false;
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

// The same civil works carry both modes. Only the story gets a cottage,
// a lab, riders and the clues that point towards them.
function installGates(world,town,story){
  const house=story&&{s:town.house.s-3.46,width:1.62,landing:town.house,depth:6.25};
  const lab=story&&{s:town.meridian.s,width:2.38,landing:town.meridian,depth:.71,service:true};
  const origin=town.cinema;
  const field=world.storyField=summerField(origin);
  const landing={...origin,x:origin.x+FIELD.gateOffset*Math.cos(origin.yaw),
    z:origin.z-FIELD.gateOffset*Math.sin(origin.yaw)};
  const cinema={s:origin.s-FIELD.gateOffset,width:2.76,landing,depth:.2,timber:true};
  function gatePlan(cell,side){
    const gate=cell.edge===TOWN_ROAD?(side===0?house:cinema):
      cell.edge===MERIDIAN.road&&side===0?lab:null;
    if(gate&&cell.fromS<gate.s+gate.width/2&&cell.toS>gate.s-gate.width/2)return gate;
  }
  world.storyGate=gatePlan;
  return ()=>{
    if(world.storyGate===gatePlan)delete world.storyGate;
    if(world.storyField===field)delete world.storyField;
  };
}

export function createFreeField(world,scene){
  const county=world.county;
  if(!county.roads.has(TOWN_ROAD))return null;
  const town=townAddresses(county);
  const parking=world.pictureField=cinemaParking(county);
  const release=installGates(world,town,false);
  const bays=createTurnouts(world,false,true,null,parking);
  const field=streamField(world,scene,town.cinema);
  return {update:field.update,dispose(){
    field.dispose();bays.dispose();release();
    if(world.pictureField===parking)delete world.pictureField;
  }};
}

export function createPlaces({world,camera,scene,cockpit,flags={}}){
  const enabled=flags.narrative!==false,county=world.county;
  const v6=enabled&&(flags.v6===true||flags.v7===true);
  const town=v6?townAddresses(county):null;
  let signs;
  const signPlan=()=>signs??=storySigns(county);
  const greyhaven=flags.v6||flags.still;
  if(greyhaven&&v6)world.storySigns=signPlan;
  const release=v6&&installGates(world,town,greyhaven);
  const field=flags.v7&&!greyhaven&&scene?streamField(world,scene,town.cinema):null;
  const clues=v6&&greyhaven&&scene?createClues(world,scene,town,camera,cockpit):null;
  const turnouts=createTurnouts(world,enabled&&flags.passenger!==false,v6,flags.v7?null:town?.recruitment,
    v6?cinemaParking(county):null);
  const house=town?.house??cottageAddress(county);
  const plan=id=>world.authored().plan(id);
  const cinema=plan('orchard_screen'),baths=plan('blue_hour_lido');
  const dome=plan('north_observatory'),court=plan('departure_court');
  // Give the director evidence only when the corresponding view is
  // available. Passing the screening field establishes familiarity alone.
  const screenFace=sitePoint(cinema,0,81),puddle=sitePoint(dome,0,-64);
  const pool=sitePoint(baths,0,-39),shop=sitePoint(cinema,-46,-94);
  const site=v6&&{...town.cinema,c:Math.cos(town.cinema.yaw),s:Math.sin(town.cinema.yaw)};
  const screenCentre=v6&&sitePoint(site,FIELD.x,FIELD.z);
  function faces(position,heading,target,minimum=.57){
    const dx=target.x-position.x,dz=target.z-position.z;
    if(camera?.getWorldDirection)camera.getWorldDirection(look);
    else look.set(-Math.sin(heading),0,-Math.cos(heading));
    return dx*look.x+dz*look.z>minimum*Math.hypot(dx,dz);
  }
  // The low letterboard sits beside the screen. Its text alone
  // never starts the memory. Require a front view and a useful image size.
  function fieldVisible(position,heading,range=77){
    const eye=camera?.position??position;
    const dx=eye.x-screenCentre.x,dz=eye.z-screenCentre.z;
    const approach=dx*site.c-dz*site.s,cross=dx*site.s+dz*site.c;
    if(approach<1.15*Math.abs(cross)||approach>range||approach<=0)return false;
    if(camera?.isPerspectiveCamera){
      camera.updateWorldMatrix(true,false);
      look.set(screenCentre.x,site.y+FIELD.y,screenCentre.z).project(camera);
      return Math.abs(look.x)<.81&&Math.abs(look.y)<.88&&Math.abs(look.z)<1;
    }
    return faces(eye,heading,screenCentre);
  }
  const ready=plan=>!world.authoredSiteInstances||world.authoredSiteInstances.has(plan.id);
  let previous=null,x=Infinity,z=Infinity,until=0,lastHeading,lastSpeed,lastValid,pass;
  function interrupt(){previous=null;pass=null;}
  function update({position,heading,mode,dt=0,speed=0,wetness=0,grounded=true,collision=false,transitioning=false}){
    if(!enabled)return {};
    const valid=grounded&&!collision&&!transitioning&&dt>=0&&dt<=.25;
    if(valid!==lastValid)interrupt();
    until-=dt;
    if(previous&&until>0&&Math.hypot(position.x-x,position.z-z)<14&&
      Math.abs(heading-lastHeading)<.3&&(speed<0)===(lastSpeed<0)&&
      (!previous.seaApproach||Math.abs(speed-lastSpeed)<Math.min(.4,.03*speed)||speed===lastSpeed))return previous;
    const elapsed=.2-until;
    until=.2;x=position.x;z=position.z;
    field?.update(position);
    clues?.update(position,mode,transitioning);
    lastHeading=heading;lastSpeed=speed;lastValid=valid;
    const q=county.nearest(x,z,{radius:13});
    const onRoad=q&&(q.distance<=q.width*.5+ROAD_SHOULDER||world.narrativeBays?.parkingSurface?.(x,z))&&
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
    const strangerBay=v6&&forward&&site?.roles.includes('stranger')&&site.distance>=minimum?site:null;
    const upcomingBay=v6&&forward?turnouts.candidate(position,q.road,direction,heading,0,true):null;
    const hidden=forward?hiddenMetres(county,q,direction,v6):-1;
    // A sideways glance shouldn't confirm a bend beyond the windscreen.
    const turn=v6&&forward&&sampleBend(county,q,direction,speed);
    const bend=turn&&faces(position,heading,{x:x+direction*q.tx,z:z+direction*q.tz},.84)?turn:null;
    const inTown=v6&&forward&&q.edge===TOWN_ROAD&&q.structure==='ground';
    // Suspension creep, or looking at the screen after stopping across
    // the bay, need not match the uphill heading of the through lane.
    const frontage=v6&&valid&&onRoad&&q.edge===TOWN_ROAD&&q.structure==='ground'&&
      Math.abs(town.cinema.s-q.s)<92;
    const marquee=frontage&&forward&&faces(position,heading,town.cinema);
    const upper=v6&&valid&&surface?.arrivalId==='greyhaven_field'&&surface.stop;
    const viewingBay=Math.abs(speed)<.35&&(upper||frontage&&!!world.narrativeBays?.parkingSurface?.(x,z));
    const inField=(frontage&&forward&&direction===1||viewingBay||upper&&direction===1)&&
      fieldVisible(position,heading,upper?136:77);
    // This survey is for the roadside facility, not the distant dome.
    // The last few metres count as passing even with a sideways glance.
    const approaching=v6&&forward&&q.edge===MERIDIAN.road&&q.structure==='ground'?
      direction*(town.meridian.s-q.s):Infinity;
    const meridianApproach=approaching>=-9&&approaching<92&&
      (approaching<12||faces(position,heading,town.meridian));
    const remaining=forward&&direction===1&&q.edge===(v6?TOWN_ROAD:RESERVOIR_ROAD)&&
      q.structure==='ground'?house.s-q.s:Infinity;
    if(remaining>=455||remaining<=(v6?-640:-300))pass=null;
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
      seaApproach:hidden<0?null:v6?surveyedCoast(q.edge):q.edge,
      ...(v6?{seaHidden:hidden,approach:hidden>=0?windowApproach(county,q,direction,hidden):null,
        strangerBay,upcomingBay,meridianApproach,...bend,
        inTown,viewingBay,inField,coastalDrive:forward&&q.edge.startsWith('greywater-coast/')}:null),
      // V6 speaks for 14.6 seconds before the three-second regulator.
      // The earlier script takes 10 seconds before the same motion.
      seaCanStart:hidden>=(v6?18.5:13.75)*speed&&hidden>=0,
      seaCanOpen:hidden>=3.25*speed&&hidden>=0,
      cinema:screen<300||!!marquee||!!inField,
      bakeryFacing:!!cinemaPos&&distance(position,shop)<92&&faces(position,heading,shop),
      screenFacing:!!inField||!!cinemaPos&&cinemaPos.z<12&&cinemaPos.z>-146&&
        Math.abs(cinemaPos.x)<118&&ready(cinema)&&faces(position,heading,screenFace),
      baths:!!bathsPos&&Math.abs(bathsPos.x)<18&&bathsPos.z> -99&&bathsPos.z< -47&&
        ready(baths)&&faces(position,heading,pool),
      dome:!!domePos&&domePos.x> -12&&domePos.x<6&&domePos.z> -94&&domePos.z< -72&&
        Math.abs(speed)<.9&&wetness>.5&&ready(dome)&&faces(position,heading,puddle),
      summit:meridian<220&&ready(dome),
      signal:Math.min(1,Math.max(0,(1150-meridian)/970)),
      houseNear:distance(position,house)<320,
      houseFacing:distance(position,house)<95&&faces(position,heading,house),
      houseAhead:v6?remaining>120&&remaining<Math.min(240,146+speed*5)&&faces(position,heading,house):
        remaining>36&&remaining<455,
      housePassed:remaining< -14&&!!pass?.armed,
    };
    return previous;
  }
  return {update,interrupt,house,sites:turnouts.sites,site:turnouts.entry,
    validWindow:(approach,coast)=>v6&&validWindow(county,approach,coast),
    setStory(state){clues?.setStory(state);},
    dispose(){
      interrupt();turnouts.dispose();clues?.dispose();field?.dispose();nearby.delete(world);
      if(world.storySigns===signPlan)delete world.storySigns;
      if(release)release();
    }};
}
