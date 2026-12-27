import {traceDrive} from './arrival-trace.mjs';
// Take the real Touring sedan from the receiving lane through each visitor
// court and back. Only the initial yaw is set. Every later change of pose
// comes from Jolt, using the same pedals, steering and brake as normal play.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sampleCountyRoad} from '../src/county-interchanges.js';
import {preloadVehiclePhysics} from '../src/vehicle-jolt.js';
import {createPhysics} from '../src/physics.js';
import {clamp,HANDLING,roadSedanConfig} from '../src/vehicle-handling.js';
import {arrivalPlans,arrivalSurface} from '../src/site-arrivals.js';
import {createPlaces} from '../src/narrative/places.js';
import {createKnowledge} from '../src/narrative/knowledge.js';

await preloadVehiclePhysics();
const config=roadSedanConfig(JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
const wheelbase=Math.abs(config.wheels[0].z-config.wheels[2].z);
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,route:createCountyRoute(county),size:64,seed:county.manifest.seedNumber,
  surfaceUniforms:{surfaceWetness:{value:.8}}
});
const places=createPlaces({world,flags:{v6:true,passenger:false}});
const dt=1/60,brakes=new Set(['brake','handbrake']);

function itinerary(plan,direction){
  const road=county.roads.get(plan.road),points=[],lane=1.8*direction;
  function through(s){
    const p=sampleCountyRoad(county,road,s);
    points.push({x:p.x+lane*p.tz,z:p.z-lane*p.tx});
  }
  const entry=plan.stations[0].s,exit=plan.stations.at(-1).s;
  for(let d=56;d>=24;d-=4)through(entry-d);
  for(const p of plan.stations){
    // Keep both wheel tracks on pavement as the taper narrows. The last
    // cinema joint runs along the edge of the existing roadside parking bay.
    const centre=(p.inner+p.outer)/2;
    const inset=p.inner===p.apron?centre-Math.min(p.outer/2,p.outer-1.8):0;
    points.push({x:p.x-inset*p.nx,z:p.z-inset*p.nz,stop:p.stop,branch:true});
  }
  for(let d=24;d<=56;d+=4)through(exit+d);
  if(direction<0)points.reverse();
  let length=0;
  for(const [i,p] of points.entries()){
    if(i)length+=Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z);
    p.s=length;
  }
  const stop=(points.find(p=>p.stop).s+points.findLast(p=>p.stop).s)/2;
  const merge=points.findLast(p=>p.branch).s;
  function project({x,z}){
    let s,distance=Infinity;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
      const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
      const d=Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
      if(d<distance){distance=d;s=a.s+t*(b.s-a.s);}
    }
    return {s,distance};
  }
  function ahead(s){
    const i=points.findIndex(p=>p.s>=s);
    if(i<0)return points.at(-1);
    const a=points[i-1],b=points[i],t=(s-a.s)/(b.s-a.s);
    return {x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)};
  }
  return {points,project,ahead,length,stop,merge,lane};
}

async function drive(plan,direction){
  const track=itinerary(plan,direction),[start,next]=track.points;
  const yaw=Math.atan2(start.x-next.x,start.z-next.z);
  const memory=createKnowledge({world,story:{version:6}});
  const trace=traceDrive(plan.id,direction);
  const car=await createPhysics(world,start.x,start.z,config,{deferRecovery:true,yieldOpening:async()=>{}});
  const input={gas:0,brake:0,steering:0,handbrake:0,reverse:0};
  let held=0,departed=false,maxError=0,travelled=0;
  const name=plan.id+' '+direction;
  try{
    car.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true);
    for(let i=0;i<120;i++)car.step(dt,brakes);
    car.audioState();
    for(let tick=0;tick<(track.length/4+20)/dt;tick++){
      trace?.step(car,tick);
      const position=car.body.translation(),r=car.body.rotation(),speed=-car.speed();
      const heading=Math.atan2(2*(r.x*r.z+r.w*r.y),1-2*(r.x*r.x+r.y*r.y));
      const {s,distance}=track.project(position);
      const where=name+' at '+s.toFixed(2)+' m';
      maxError=Math.max(maxError,distance);
      assert(distance<1.5,where+' tracking error '+distance);
      const surface=world.driveSurfaceAt(position.x,position.z,position.y);
      // The first approach at The Narrows shares a junction fan with the
      // coast road. Both plates can support the same point there.
      assert(surface&&(surface.edge===plan.road||county.candidates(position.x,position.z)
        .some(q=>q.edge===plan.road&&Math.abs(q.surfaceY-surface.surfaceY)<.2)),where+' support');
      assert(position.y-surface.surfaceY>.25&&position.y-surface.surfaceY<2,where+' height');
      memory.update({position,heading,speed,grounded:car.vehicle.hasGroundContact(),dt});
      if(s>track.merge+48){
        assert.equal(held,180,where+' missed the stop');
        const q=county.candidates(position.x,position.z).find(q=>q.edge===plan.road);
        assert(q&&Math.abs(q.lateral-track.lane)<.5&&speed>5,where+' merge');
        departed=true;
        travelled=s;
        break;
      }
      const aim=track.ahead(s+5.2+.3*speed),dx=aim.x-position.x,dz=aim.z-position.z;
      const side=dx*Math.cos(heading)-dz*Math.sin(heading);
      const angle=Math.atan2(2*wheelbase*side,dx*dx+dz*dz);
      const authority=Math.min(HANDLING.maxSteer,Math.atan(wheelbase*10.55/Math.max(1,speed*speed)));
      input.steering=clamp(angle/authority,-1,1);
      const remaining=track.stop-s,holding=held<180&&remaining<=1.1;
      const target=held===180?7:Math.min(7,Math.sqrt(4*Math.max(0,remaining-.6)));
      input.gas=clamp((target-speed)*.45+.12,0,.82);
      input.brake=clamp((speed-target)*.32,0,.8);
      if(holding&&Math.abs(speed)<.12){
        const court=arrivalSurface(world,position.x,position.z);
        assert(court?.stop&&court.arrivalId===plan.id&&Math.abs(remaining)<2,where+' parking');
        assert(memory.visited(plan.id),where+' discovery');
        assert.equal(memory.atDetour(position),plan.id,where+' detour');
        held++;
      }else if(held>0&&held<180)assert.fail(where+' rolled during stop');
      car.step(dt,holding?brakes:input);
      assert(!car.damage.wrecked&&!car.recovery.pending&&!car.recovery.count,where+' recovery '+car.recovery.reason);
      const audio=car.audioState();
      assert.equal(audio.impacts.length,0,where+' impact '+JSON.stringify(audio.impacts));
      assert.equal(audio.scrape.speed,0,where+' scrape');
      assert(car.wheelState().wheels.every(w=>w.contact),where+' wheel lost contact');
      for(const wheel of audio.wheels){
        assert(wheel.surface==='asphalt'||plan.gravel&&wheel.surface==='gravel',where+' tyre on '+wheel.surface);
        if(held>0&&held<180)assert.equal(wheel.surface,plan.gravel?'gravel':'asphalt',where+' parking surface');
      }
    }
    assert(departed,name+' timed out');
    assert.equal(car.collisionStreaming.emergencyBuilds,0,name+' emergency collider rebuild');
    return {name,metres:+travelled.toFixed(1),maxError:+maxError.toFixed(3),heldSeconds:held*dt,
      recoveries:car.recovery.count,emergencyBuilds:car.collisionStreaming.emergencyBuilds};
  }finally{trace?.write();car.dispose();}
}

const results=[],errors=[];
try{
  for(const plan of arrivalPlans(world))for(const dir of [1,-1]){
    try{
      const result=await drive(plan,dir);
      results.push(result);
      console.log(JSON.stringify(result));
    }catch(error){errors.push(error);console.error(error.message);}
  }
  if(errors.length)throw new AggregateError(errors,'Incomplete arrival drives');
  assert.equal(results.length,10);
}finally{places.dispose();}
