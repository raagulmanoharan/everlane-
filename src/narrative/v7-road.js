import {Vector3} from 'three';
import {sitePoint} from '../authored-sites.js';
import {coastDistance} from '../county-coast.js';
import {PASSES} from '../upland-passes.js';
import {REACH,westReach} from '../west-reach.js';
import {FIELD_ID,TOWN_ROAD,FIELD} from './v6-route.js';

// Both the measurement and the film use atlas metres. No destinations,
// routes, exploration marks or user recordings are created here.
const group={
  relay_garden:'station', keeper_pier:'port', north_observatory:'hill',
  blue_hour_lido:'town', orchard_screen:'town', winter_conservatory:'garden',
  reservoir_steps:'west', hollow_grove:'west', echo_underpass:'hill',
  [FIELD_ID]:'town', sound:'west', crescent:'west', 'high-pass':'hill', 'west-reach':'hill'
};
const valid=(f)=>!f.collision&&!f.unsafe&&!f.transitioning&&f.grounded!==false&&
  !f.paused&&f.active!==false&&!f.recovery&&!f.forced;

export function createRoadSampler({world,camera,places}){
  const county=world.county,reach=westReach(county);
  const station=world.authored().plan('relay_garden');
  const gate=sitePoint(station,0,3-station.depth/2);
  const gaze=new Vector3(),projected=new Vector3();
  const bays=new Map();
  for(const site of places?.sites?.values()||[]){
    if(!bays.has(site.road))bays.set(site.road,[]);
    bays.get(site.road).push(site);
  }
  function visible(x,y,z){
    if(!camera?.isPerspectiveCamera)return false;
    projected.set(x,y,z).project(camera);
    return Math.abs(projected.x)<.85&&Math.abs(projected.y)<.8&&Math.abs(projected.z)<1;
  }
  // Survey only in the vicinity of the station or the western shoreline.
  // Test the low bank close to the car more densely than distant headlands.
  function clear(eye,x,y,z){
    const dx=x-eye.x,dz=z-eye.z,d=Math.hypot(dx,dz);
    for(let m=5;m<d;m+=m<38?6:18){
      const t=m/d,u=eye.x+dx*t,v=eye.z+dz*t,h=eye.y+(y-eye.y)*t;
      if(world.groundHeightAt(u,v)>=h)return false;
    }
    return true;
  }
  function seaRay(eye,x,z){
    return coastDistance(x,z)<-20&&world.waterLevelAt(x,z)===0&&clear(eye,x,0,z);
  }
  function seaView(eye,heading){
    // A glimpse ahead or out of either side window, from the front seat
    // even when using the higher chase camera. Never count a pond or lake.
    for(const delta of [1.37,-1.37,.57,-.57,0]){
      const a=heading+delta;
      if(seaRay(eye,eye.x-295*Math.sin(a),eye.z-295*Math.cos(a)))return true;
    }
    return false;
  }
  function crossing(heading,bearing,mode){
    // A3 is stricter than a glimpse. The entire course including bow and
    // stern must be on clear sea in the *current* camera. Save its midpoint
    // in world space. Once chosen, the ship is independent of the camera.
    const eye=camera.position;
    // A fixed 280 m crossing was almost lost in the rain at the Narrows.
    // Search near to far on the visible side of the road. Reject an
    // occluded waterline or course that clips the edge of the windscreen.
    for(const distance of [135,165,202,245,280]){
      for(const delta of [0,.19,-.19,.39,-.39,.56,-.56]){
        const a=bearing+delta,c=Math.cos(a),s=Math.sin(a);
        if(Math.cos(a-heading)<.57)continue;
        // The interior mirror covers the left quarter of the horizon.
        // In the outside view the same sector remains usable.
        if(mode!=='third-person'&&Math.sin(a-heading)>.57)continue;
        const x=eye.x-distance*s,z=eye.z-distance*c;
        if(!visible(x,5,z)||!seaRay(eye,x,z))continue;
        if([-56,56].every(u=>visible(x+c*u,5,z-s*u)&&seaRay(eye,x+c*u,z-s*u)))
          return {x,z,yaw:Math.atan2(c,-s)};
      }
    }
    return null;
  }
  let snapshot,lastX,lastZ,lastBearing,lastFerry,lastMode,ttl=0;
  function interrupt(){snapshot=null;}
  function sample(f){
    const {position,heading,daylight,storyTime,places:where={}}=f;
    const {x,y,z}=position;
    if(!valid(f)){interrupt();return {};}
    const stopped=Math.abs(f.speed)<.15;
    const ferry=f.canCross!==false&&(storyTime==null||storyTime>=465&&storyTime<=510);
    camera?.getWorldDirection?.(gaze);
    const bearing=camera?Math.atan2(-gaze.x,-gaze.z):heading;
    ttl-=f.dt||0;
    if(snapshot&&ttl>0&&Math.hypot(x-lastX,z-lastZ)<4&&Math.abs(bearing-lastBearing)<.05&&
      lastFerry===ferry&&lastMode===f.mode&&snapshot.stopped===stopped&&snapshot.light===(daylight>.2))return snapshot;
    ttl=.15;
    lastX=x;lastZ=z;lastBearing=bearing;lastFerry=ferry;lastMode=f.mode;

    const hit=world.driveSurfaceAt(x,z,y);
    const q=hit&&Math.abs(hit.surfaceY-y)<2.2?hit:null;
    const road=q?.id||where.road||'';
    const id=q?.siteId||q?.arrivalId||road.split(':')[0];
    const aligned=q&&-Math.sin(heading)*q.tx-Math.cos(heading)*q.tz;
    const direction=aligned<0?-1:1;
    const mapped=q&&Math.abs(aligned)>.7&&q.distance<=q.width/2+.6;
    const metre=q?.arc??q?.s??(road==='highway'?z:null);
    const point=mapped&&Number.isFinite(metre)?(q.arrivalId?'arrival:'+q.arrivalId:road):null;
    const field=id===FIELD_ID||road===TOWN_ROAD&&Math.abs(q?.index-q?.road?.start-FIELD.index)<=25;
    const coastal=coastDistance(x,z)<480;
    const westRoad=road.startsWith('greywater-coast/')||road==='peninsula-sound';
    const portal=point===REACH&&reach?(metre>=reach.east.s?'east':metre<=reach.west.s?'west':'inside'):null;
    const pass=road===REACH&&reach&&metre>=reach.west.s-200&&metre<=reach.east.s+200||
      PASSES.some(p=>p.road===road&&Math.abs(q?.index-q?.road?.start-p.index)<p.radius/8);
    const town=field||q?.road?.urban||road.startsWith('dunwich:')||road.startsWith('crosstown');
    const district=group[id]||(town?'town':pass?'hill':
      coastal||westRoad||q?.structure==='deck'?'west':null);
    const affinity=district==='town'||district==='garden'?'Clara':
      district==='port'||district==='west'&&(coastal||westRoad)?'Arthur':null;
    const stationView=road==='relay_garden:main'&&Math.hypot(x-gate.x,z-gate.z)<82&&
      world.authoredSiteInstances?.has(station.id)&&visible(gate.x,station.y+1.5,gate.z)&&
      clear(camera.position,gate.x,station.y+1.5,gate.z);
    const west=coastal&&westRoad&&!!q&&daylight>.2&&seaView({x,y:q.surfaceY+1.32,z},heading);
    const sea=coastal&&ferry&&camera?.isPerspectiveCamera&&Math.abs(gaze.y)<.55&&
      Math.cos(bearing-heading)>.72?crossing(heading,bearing,f.mode):null;

    // The main lane beside a widening is not a legal stop. Check its
    // actual 2.68 m apron, or the designated flat part of an arrival bay.
    let quiet=!!(q?.stop&&q.arrivalId||where.viewingBay);
    if(stopped&&!quiet){
      const verge=county.nearest(x,z,{radius:10});
      if(verge?.structure==='ground'&&Math.abs(verge.surfaceY-y)<1.8){
        const out=verge.distance-verge.width/2;
        quiet=out>.1&&out<2.55&&!!bays.get(verge.edge)?.some(site=>
          site.direction*verge.lateral>0&&Math.abs(site.s-verge.s)<10);
      }
    }
    snapshot={district,affinity,road,point,metre,direction,portal,quiet,west,gate:!!stationView,sea,
      field,screen:!!where.inField&&stopped,station:id==='relay_garden',summit:id==='north_observatory',
      stopped,light:daylight>.2};
    return snapshot;
  }
  return {sample,interrupt};
}

export function cut(state){state.progress={};}

// Keep sparse, bounded crossing witnesses, not a per-frame journey. A mark
// is the *actual* first surveyed metre in each 80 m interval. Merely arriving
// somewhere in the same interval never proves an opposite-direction return.
function revisit(p,r,mark){
  const {point,metre,direction}=r;
  if(!point||!Number.isFinite(metre)){p.point=null;return;}
  const key=s=>point+'@'+Math.floor(s/80);
  const marks=p.marks??={};
  const here=key(metre);
  if(point===p.point&&(metre-p.metre)*direction>0){
    for(const k of [key(p.metre),here]){
      const old=marks[k];
      if(!old||old[2]===direction||(metre-old[0])*(p.metre-old[0])>0)continue;
      const t=(old[0]-p.metre)/(metre-p.metre);
      const distance=p.at+(p.travel-p.at)*t-old[1];
      if(distance>=400)mark('return',{distance,road:point,metre:old[0]});
    }
  }
  if(!marks[here]&&(p.count||0)<1024){
    marks[here]=[metre,p.travel,direction];p.count=(p.count||0)+1;
  }
  if(point!==p.point||metre!==p.metre)p.at=p.travel;
  p.metre=metre;p.point=point;
}

export function collect(state,r,f,seconds){
  const {position,speed}=f;
  if(!valid(f)||f.reversing||speed<-.15||!(seconds>0)||!Number.isFinite(speed)||
    !Number.isFinite(position?.x)||!Number.isFinite(position?.z))return cut(state);
  const p=state.progress,seen=state.facts;
  const mark=(key,data)=>{seen[key]??={at:state.elapsed,...data};};
  const {x,z}=position;
  const first=p.x==null;
  const distance=first?0:Math.hypot(x-p.x,z-p.z);
  // The elapsed clock can run faster than the capped simulation on a slow
  // device. Never substitute speed × time for real progress, or count a warp.
  if(distance>1+seconds*(Math.max(p.speed||0,Math.abs(speed))*1.5+1))return cut(state);
  p.x=x;p.z=z;p.speed=Math.abs(speed);
  const rolling=speed>.15&&distance>0;
  if(rolling||first&&speed>.15){
    p.travel=(p.travel||0)+distance;
    p.drive=(p.drive||0)+distance;
    if(p.drive>=100)mark('drive',{distance:p.drive});
    if(!seen.return)revisit(p,r,mark);
    if(r.gate&&p.travel>=100)mark('gate',{distance:p.travel});
  }else if(Math.abs(speed)<.15)p.drive=0;
  if(!seen.stop){
    if(p.travel>=150&&r.quiet&&Math.abs(speed)<.15&&!f.driving&&!f.hazard){
      if(!p.rest||Math.hypot(p.rest.x-x,p.rest.z-z)>.4)p.rest={x,z,seconds:0};
      p.rest.seconds+=seconds;
    }else if(p.rest){
      if(p.rest.seconds<20-1e-8||f.hazard)p.rest=null;
      else if(rolling&&Math.hypot(p.rest.x-x,p.rest.z-z)>2)
        mark('stop',{seconds:p.rest.seconds,distance:p.travel});
    }
  }
  if(!r.west||!(f.daylight>.2)||speed<=.15)p.west=0;
  else if(rolling){
    p.west=(p.west||0)+distance;
    if(p.west>=200)mark('west',{distance:p.west});
  }
  if(!r.portal)p.entered=null;
  else if(r.portal!=='inside'){
    if(p.portal==='inside'&&p.entered&&p.entered!==r.portal&&rolling)
      mark('tunnel',{entry:p.entered,exit:r.portal});
    p.entered=null;
  }else if(p.portal&&p.portal!=='inside'&&rolling)p.entered=p.portal;
  p.portal=r.portal||null;
}
