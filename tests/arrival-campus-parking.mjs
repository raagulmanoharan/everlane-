// Local parking drives for the eleven campus spurs. Return Crossing has its own
// road-to-road parking drive in arrival-campus-return.mjs.
import assert from 'node:assert/strict';
import {createPhysics} from '../src/physics.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {nearestRoadSurface,roadSurfaceCandidates,ROAD_SURFACE_OFFSET} from '../src/destination-road-network.js';
import {atSurveyArrival} from '../src/survey-wayfinding.js';
import {traceDrive} from './arrival-trace.mjs';
import {createPilotDriver} from '../tools/webgpu/pilot-journey.js';

const round=v=>+v.toFixed(3);

function parkingCourse(p,direction){
  const campus=p.journey.edges.find(e=>e.id==='campus');
  const photo=p.journey.edges.find(e=>e.id==='photo');
  const join=campus.connections.find(c=>c.node===photo.from);
  assert(photo.bidirectional&&join,'parking spur must connect to campus');
  const point=(edge,s)=>{
    const q=sampleJourney(p,edge.id,s/edge.length);
    return {...q,...sitePoint(p,q.x,q.z),y:q.y+ROAD_SURFACE_OFFSET,targetSpeed:2};
  };
  const onLane=s=>point(campus,join.s+s*direction);
  const onSpur=s=>point(photo,s);
  const range=(start,end,at)=>{
    const count=Math.ceil((end-start)*2);
    return Array.from({length:count+1},(_,i)=>at(start+i/count*(end-start)));
  };
  const before=Math.min(32,direction===1?join.s:campus.length-join.s);
  const after=Math.min(32,direction===1?campus.length-join.s:join.s);
  assert(Math.min(before,after)>16,'need a clear approach and departure');
  // The driver brakes with 0.85 m remaining. Leave an extra metre so
  // the front contacts finish on the spur, including at the stone circle.
  const short=photo.length<12;
  const distance=photo.length-1;
  const unit=onSpur(1),origin=onSpur(0);
  const turn=(radius,offset,start=15)=>{
    assert(distance>=radius,'insufficient space for a parked car');
    const approach=s=>{
      const q=onLane(s),shift=offset*Math.min(1,Math.max(0,(s+start)/10));
      q.x-=shift*(unit.x-origin.x);
      q.z-=shift*(unit.z-origin.z);
      return q;
    };
    const a=approach(-radius),b=approach(0),c=onSpur(radius-offset);
    const bend=Array.from({length:21},(_,i)=>{
      const angle=i*Math.PI/40;
      const sample=k=>b[k]+(1-Math.sin(angle))*(a[k]-b[k])+(1-Math.cos(angle))*(c[k]-b[k]);
      return {...c,x:sample('x'),z:sample('z')};
    });
    return [...range(-start,-radius,approach).slice(0,-1),...bend,...range(radius-offset,distance,onSpur).slice(1)];
  };
  // For short pockets use the far side of the street for the swing in.
  // Reverse towards the lane centre in all cases so the tail stays clear.
  const out=turn(5.55,0);
  const inbound=short?turn(4.6,2,22):out;
  const phase=(name,path,reverse=false)=>{
    let s=0;
    const points=path.map((q,i)=>{
      if(i)s+=Math.hypot(q.x-path[i-1].x,q.z-path[i-1].z);
      return {...q,s};
    });
    return {name,points,reverse};
  };
  const phases=[phase('park',[...range(-before,short?-22:-15,onLane).slice(0,-1),...inbound]),
    phase('back out',[...out].reverse(),true),phase('depart',range(-15,after,onLane))];
  return {phases,siteId:p.id,direction,length:phases.reduce((total,v)=>total+v.points.at(-1).s,0)};
}

function parkedPose(p,config,position,yaw,grounded,speed){
  const local=localPoint(p,position.x,position.z),q=sampleJourney(p,'photo',1);
  const heading=yaw-p.angle,tx=-Math.sin(heading),tz=-Math.cos(heading);
  const [w,,h]=config.chassisHalfExtents;
  let margin=Infinity;
  for(const side of [-w,w])for(const along of [-h,h]){
    const x=local.x+tx*along+tz*side,z=local.z+tz*along-tx*side;
    for(const v of roadSurfaceCandidates(p,x,z))if(p.journey.primaryItinerary.some(t=>t.edge===v.edge))
      margin=Math.min(margin,v.distance-v.width/2);
  }
  return {x:round(local.x),z:round(local.z),offset:round(Math.abs((q.x-local.x)*q.tz-(q.z-local.z)*q.tx)),
    short:round((q.x-local.x)*q.tx+(q.z-local.z)*q.tz),
    bearingError:round(Math.acos(Math.min(1,tx*q.tx+tz*q.tz))*180/Math.PI),
    margin:round(margin),grounded,speed:round(speed),registered:atSurveyArrival(p,position)};
}

export async function driveParking(world,p,config,direction){
  const course=parkingCourse(p,direction);
  const end=sampleJourney(p,'photo',1);
  const trace=traceDrive(p.id,direction,{seconds:90});
  const [first,next]=course.phases[0].points;
  const car=await createPhysics(world,first.x,first.z,config,{deferRecovery:true});
  const driver=createPilotDriver(course,car,config),result={direction,length:round(course.length),passed:false};
  let impacts=0,scrapes=0,airborne=0,maxSpeed=0,reverseMetres=0,steps=0,tyreMargin=Infinity,endMargin=Infinity;
  try{
    const yaw=Math.atan2(first.x-next.x,first.z-next.z);
    car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    for(let i=0;i<120;i++)car.step(1/60,new Set(['handbrake']));
    driver.start();
    for(;steps<course.length*60;steps++){
      trace?.step(car,steps);
      car.step(1/60,driver.sample(1/60));
      const contacts=car.audioState(),pos=car.body.translation(),speed=car.speed();
      impacts+=contacts.impacts.length;
      if(contacts.scrape.speed>0)scrapes++;
      let grounded=0;
      maxSpeed=Math.max(maxSpeed,Math.abs(speed));
      const surface=world.driveSurfaceAt(pos.x,pos.z,pos.y);
      assert(surface?.siteId===p.id&&surface.distance<=surface.width/2-1,'left active road');
      for(let k=0;k<4;k++)if(car.vehicle.wheelIsInContact(k)){
        grounded++;
        const wheel=car.vehicle.wheelContactPoint(k);
        const {x,z}=localPoint(p,wheel.x,wheel.z);
        const v=nearestRoadSurface(p,x,z);
        tyreMargin=Math.min(tyreMargin,v.width/2-v.distance);
        // Radial distance alone treats an unpaved strip past the last
        // sample as road. Also test against the actual end cross-section.
        if(v.edge==='photo')endMargin=Math.min(endMargin,(end.x-x)*end.tx+(end.z-z)*end.tz);
      }
      if(!grounded)airborne++;
      // Jolt's body Z axis points back. Positive longitudinal velocity
      // is genuine reverse travel, independent of the sampled course.
      if(speed>0&&result.parked&&!result.rejoined)reverseMetres+=speed/60;
      if(steps%5&&Math.abs(speed)>.15)continue;
      const state=driver.state;
      assert(!state.failed,state.failed);
      if(state.phase===1&&!result.parked){
        const q=car.body.rotation(),yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y));
        const parked=result.parked=parkedPose(p,config,pos,yaw,grounded,speed);
        assert.equal(surface.edge,'photo');
        assert(parked.registered,'parking did not register');
        assert(grounded===4&&Math.abs(speed)<.15&&state.results[0].stopped,'did not settle');
        assert(parked.short>0&&parked.short<2,'stopped short of bay');
        assert(parked.margin>0&&parked.offset<.5&&parked.bearingError<10,'missed parking space');
      }
      if(state.phase===2&&!result.rejoined){
        assert(state.results[1].stopped&&surface.edge==='campus'&&reverseMetres>10,'did not back into lane');
        result.rejoined=round(surface.s);
      }
      if(state.finished){
        assert.equal(surface.edge,'campus');
        result.departed=round(surface.s);
        assert((surface.s-result.rejoined)*direction>30,'incomplete departure');
        break;
      }
    }
    const {finished,results}=driver.state;
    assert(finished&&result.parked&&results.every(r=>r.stopped),'incomplete manoeuvre');
    assert(!impacts&&!scrapes&&!airborne,'contact or airborne');
    assert(!car.recovery.pending&&!car.recovery.count,'recovery');
    assert(tyreMargin>=0&&endMargin>=0,'tyre left road');
    trace?.write();
    result.passed=true;
  }catch(error){
    result.failure=error.message;
    result.position=car.body.translation();
  }finally{
    const {results}=driver.state;
    Object.assign(result,{progress:round(results.reduce((sum,r)=>sum+r.progress,0)),reverseMetres:round(reverseMetres),
      maxError:round(Math.max(...results.map(r=>r.maxError))),seconds:round(steps/60),tyreMargin:round(tyreMargin),endMargin:round(endMargin),
      maxSpeed:round(maxSpeed),impacts,scrapes,airborne,recoveries:car.recovery.count,emergencyBuilds:car.collisionStreaming.emergencyBuilds});
    car.dispose();
  }
  return result;
}
