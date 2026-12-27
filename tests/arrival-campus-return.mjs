import {traceDrive} from './arrival-trace.mjs';
// Used by arrival-campus.mjs on the same installed release and Touring sedan.
import assert from 'node:assert/strict';
import {createPhysics} from '../src/physics.js';
import {localPoint,sitePoint} from '../src/authored-sites.js';
import {secondBellAnchors} from '../src/second-bell-story.js';
import {withinShoulder} from '../src/road-corridor.js';
import {atSurveyArrival} from '../src/survey-wayfinding.js';
import {mapRoads} from '../src/map-roads.js';
import {createRoutePlanner} from '../src/county-route-planner.js';
import {pilotCourse,createPilotDriver} from '../tools/webgpu/pilot-journey.js';

const round=n=>+n.toFixed(3);

export function verifyReturn(world,p,fixed){
  const {bay}=secondBellAnchors(fixed),j=p.journey;
  assert.deepEqual(j.primaryItinerary,fixed.journey.primaryItinerary);
  assert.deepEqual(j.junctions,fixed.journey.junctions);
  assert.deepEqual(j.underpass,fixed.journey.underpass);
  for(const id of ['main','exit']){
    assert.deepEqual(j.edges.find(e=>e.id===id).points,fixed.journey.edges.find(e=>e.id===id).points);
  }
  const photo=j.edges.find(e=>e.id==='photo');
  assert.equal(photo.points.at(-1).x,bay.local.x);
  assert.equal(photo.points.at(-1).z,bay.local.z);
  assert(atSurveyArrival(p,bay),'parking counts as arriving');
  assert(!atSurveyArrival(p,{...sitePoint(p,0,bay.local.z),y:p.y}),'passing the bays is outside the stop');
  assert(atSurveyArrival(p,{...sitePoint(p,0,12),y:p.y}),'the booths remain a valid visit');
  const furniture=world.authoredRenderer.collidersFor(p).filter(b=>
    b.center[0]>bay.local.x&&b.center[0]<bay.local.x+10&&Math.abs(b.center[2]-bay.local.z)<6);
  assert.equal(furniture.length,2,'lamp and bench need collision');
  for(const {center,halfExtents} of furniture)
    assert(center[0]-halfExtents[0]>bay.local.x+4,'keep at least 1.45 m beyond each stall');
  for(const dz of [-2.8,0,2.8])for(let dx=-2.5;dx<=2.5;dx+=.5){
    const {x,z}=sitePoint(p,bay.local.x+dx,bay.local.z+dz);
    assert.equal(world.driveSurfaceAt(x,z,p.y+.9)?.edge,'photo');
    assert(withinShoulder(world,{x,z,y:p.y+.9}));
    assert(Math.abs(world.groundHeightAt(x,z)-p.y)<.05,'unsupported stall');
  }
  // Routing to a stall takes the spur. Drivers bound for the booths stay on
  // the same primary street, without a shortcut through the crossing below.
  const route=createRoutePlanner(world.county,mapRoads(world.county,[p]));
  const at=z=>({...sitePoint(p,0,z),y:p.y});
  for(const d of [-1,1]){
    const from=at(-50+d*32),through=at(-50-d*32);
    const ids=goal=>route(from,goal,8).legs.map(leg=>leg.arc.section.id);
    const along=ids(through);
    assert(along.length&&along.every(id=>id===p.id+'/main'));
    assert(ids(bay).includes(p.id+'/photo'));
  }
}

export async function driveReturn(world,p,config,direction){
  const {bay}=secondBellAnchors(p),course=pilotCourse(world,{siteId:p.id,direction});
  const [first,next]=course.phases[0].points;
  const yaw=Math.atan2(-(next.x-first.x),-(next.z-first.z));
  // Include the centre stall and the departure for optional replay.
  const trace=traceDrive(p.id,direction,{seconds:240});
  const car=await createPhysics(world,first.x,first.z,config,{deferRecovery:true});
  const result={direction,length:round(course.length),passed:false};
  let steps=0,impacts=0,scrapes=0,airborne=0,maxSpeed=0;
  const driver=createPilotDriver(course,car,config);
  try{
    car.body.setTranslation({x:first.x,y:first.y+1.2,z:first.z},true);
    car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    for(let i=0;i<120;i++)car.step(1/60,new Set(['handbrake']));
    driver.start();
    for(;steps<course.length*32;steps++){
      trace?.step(car,steps);
      car.step(1/60,driver.sample(1/60));
      const contacts=car.audioState(),speed=Math.abs(car.speed());
      impacts+=contacts.impacts.length;
      if(contacts.scrape.speed>0)scrapes++;
      const grounded=car.wheelState().wheels.filter(w=>w.contact).length;
      if(!grounded)airborne++;
      maxSpeed=Math.max(maxSpeed,speed);
      if(steps%5)continue;
      const state=driver.state;
      assert(!state.failed,state.failed);
      if(state.phase===1&&!result.parked){
        const pos=car.body.translation(),local=localPoint(p,pos.x,pos.z);
        assert(bay.inApron(pos)&&Math.abs(local.z-bay.local.z)<.5,'missed centre stall');
        assert.equal(world.driveSurfaceAt(pos.x,pos.z,pos.y)?.edge,'photo');
        assert(grounded===4&&speed<.15&&state.results[0].stopped,'did not settle');
        result.parked={localX:round(local.x),localZ:round(local.z),speed:round(speed),grounded};
      }
      if(state.finished)break;
    }
    const {finished,results}=driver.state;
    assert(finished&&result.parked&&results.every(r=>r.stopped),'incomplete manoeuvre');
    const visited=results.flatMap(r=>r.visitedEdges);
    for(const edge of ['highway','main','photo-manoeuvre','exit'])assert(visited.includes(edge),'skipped '+edge);
    assert(results[1].reverse,'did not back out');
    assert(!impacts&&!scrapes,'collision');
    assert(!car.recovery.pending&&!car.recovery.count,'recovery');
    result.passed=true;
    trace?.write();
  }catch(error){
    result.failure=error.message;
    result.position=car.body.translation();
  }finally{
    const {results}=driver.state;
    Object.assign(result,{progress:round(results.reduce((sum,r)=>sum+r.progress,0)),
      maxError:round(Math.max(...results.map(r=>r.maxError))),seconds:round(steps/60),
      maxSpeed:round(maxSpeed),edges:[...new Set(results.flatMap(r=>r.visitedEdges))],
      impacts,scrapes,airborne,recoveries:car.recovery.count,emergencyBuilds:car.collisionStreaming.emergencyBuilds});
    car.dispose();
  }
  return result;
}
