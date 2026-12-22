// node tests/v3-mode-drive.mjs
// Fixed-step CPU drive through Old Crosstown Hill followed by a separate
// exhaustive Free Drive checkpoint survey. The survey is deliberately not
// part of the continuous drive. No app, rendering, audio device or network.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Scene,Group,Vector3,PerspectiveCamera,MathUtils} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {stats} from '../tools/narrative/bench-browser.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {COUNTY} from '../src/county-config.js';
import {createPhysics} from '../src/physics.js';
import {preloadVehiclePhysics} from '../src/vehicle-jolt.js';
import {prepareDrainage} from '../src/street-drainage.js';
import {createVehiclePose} from '../src/vehicle-pose.js';
import {positionVehicleModel} from '../src/vehicle-fit.js';
import {roadSedanConfig,HANDLING} from '../src/vehicle-handling.js';
import {createDrivingCameras,COCKPIT_VIEW} from '../src/cameras.js';
import {createJourneySession,journeyLink} from '../src/narrative/modes.js';
import {firstLaunch,narrativeFlags} from '../src/narrative/flags.js';
import {createKnowledge} from '../src/narrative/knowledge.js';
import {createDirector,readNarrativeState} from '../src/narrative/director.js';
import {createPlaces} from '../src/narrative/places.js';
import {createNarrative} from './legacy-session.mjs';
import {roadStation} from '../src/narrative/turnouts.js';
import {mapRoads} from '../src/map-roads.js';

let county=readAtlas();
const {sections,centres}=county.manifest.crosstown;
prepareDrainage(county);
const seed=county.manifest.seedNumber;
const weather=Object.freeze({weather:'rain',wetness:.8,daylight:.6,rainIntensity:.45,mist:.4});
const makeWorld=()=>Object.assign(Object.create(World.prototype),{
  county,seed,size:64,route:createCountyRoute(county),
  surfaceUniforms:{surfaceWetness:{value:weather.wetness}}
});
let world=makeWorld();
const meta=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json'));
const config=roadSedanConfig(meta.vehicleConfig),dt=1/60;
const wheelbase=Math.abs(config.wheels[0].z-config.wheels[2].z);
const yaw=({x,y,z,w})=>Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y));
const {clamp,lerp}=MathUtils;
const round=n=>+n.toFixed(4);
const controls=[],poses=[];

// Use the two approach sections beyond the 0 and 1000 m timing marks.
// These are lane positions for the test driver, never pose overrides.
const path=[];
for(const s of sections){
  const r=county.roads.get(s.road),points=county.points;
  for(let i=r.start*8;i<(r.start+r.count)*8;i+=8){
    const x=points[i]+points[i+5]*1.925,z=points[i+2]-points[i+4]*1.925;
    if(path.length&&Math.hypot(x-path.at(-1).x,z-path.at(-1).z)<.05)continue;
    assert(!path.length||x>path.at(-1).x);
    path.push({x,z,s:s.start+points[i+3],id:r.id});
  }
}
function pilot(){
  let index=1;
  return (p,q,speed)=>{
    while(path[index].x<p.x)index++;
    const a=path[index-1],b=path[index],f=(p.x-a.x)/(b.x-a.x);
    const s=lerp(a.s,b.s,f),error=Math.abs(lerp(a.z,b.z,f)-p.z);
    const look=5.5+speed*.4,aim=s+look;
    let i=index;
    while(path[i].s<aim)i++;
    const u=path[i-1],v=path[i],t=(aim-u.s)/(v.s-u.s);
    const target=Math.atan2(p.x-lerp(u.x,v.x,t),p.z-lerp(u.z,v.z,t));
    const max=Math.min(HANDLING.maxSteer,Math.atan(wheelbase*8.6/Math.max(1,speed*speed)));
    const demand=s>656&&s<847?10:14;
    const axes={
      steering:clamp(-Math.atan(2*wheelbase*Math.sin(target-yaw(q))/look)/max,-1,1),
      gas:clamp((demand-speed)*.8+.15,0,1),brake:clamp((speed-demand-.2)*.4,0,1),
      reverse:0,handbrake:0
    };
    return {axes,s,error,id:b.id};
  };
}

// Enforce isolation on every write, including intermediate scheduler saves.
// The original unprefixed slot has independent narrative and free addresses.
const forbiddenWrites=[];
const data=new Map([['everwild.interface.v1','{"sound":64,"sensitivity":1.1}']]);
const freeKey='elsewhere.free.position.v1',modeKey='elsewhere.mode.v1';
let freeWrites=0,watchFree=false;
const storage={
  getItem:k=>data.get(k)??null,
  setItem(k,v){
    if(watchFree&&k!==freeKey&&k!==modeKey)forbiddenWrites.push(k);
    if(k===freeKey)freeWrites++;
    data.set(k,v);
  },
  removeItem(k){if(watchFree)forbiddenWrites.push(k);data.delete(k);}
};
function start(mode){
  const href='https://example.test/?mood=night&weather=rain&time=night&route=keeper&view=cockpit';
  const params=new URL(journeyLink(href,mode)).searchParams;
  assert.deepEqual([...params.keys()].sort(),['entry','mode']);
  const session=createJourneySession(params,storage),flags={...narrativeFlags(params,session.mode),v6:false};
  assert.equal(session.mode,mode);
  assert.equal(flags.narrative,!session.free);
  if(session.free)assert(!Object.values(flags).some(Boolean));
  assert(session.begin());
  const launch=firstLaunch(flags,params,session.free?storage:session.storage);
  return {session,flags,launch};
}
const protectedData=()=>[...data].filter(([key])=>key!==freeKey&&key!==modeKey);

// Seed the same initial validated lane for each mode. The driver has already
// heard W02 on a previous trip. R01 will first become eligible during the run.
const at=roadStation(county,sections[0].road,14,1,1.8);
watchFree=true;
const freeStart=start('free');
assert(!freeStart.launch.play&&!freeStart.session.hasJourney);
freeStart.session.checkpoint(county,at,at.yaw,0,true,world);
watchFree=false;
const setup=start('elsewhere');
assert(setup.launch.play);
setup.launch.finish();
const seeded=createDirector({storage:setup.session.storage});
seeded.state.elapsed=528;
seeded.state.heard.window=true;
seeded.save();
setup.session.checkpoint(county,at,at.yaw,0,true,world);
const lane=setup.session.resume(county,world);
assert(lane&&lane.roadId===sections[0].road);
assert.deepEqual(freeStart.session.resume(county,world),lane);

// Local shell for the narrative host. The driver stays in the front view and
// does not pick up anyone. No fake history, world draws or audio credit.
await preloadVehiclePhysics();
globalThis.window=new EventTarget();
globalThis.document={hidden:false,createElement:()=>({
  style:{},firstElementChild:{addEventListener(){}},lastElementChild:{},remove(){}
})};
// Terrain collision jobs yield after 1–3 ms. Keep the scheduler identical
// on repeat (10 µs per yield check). CPU measurements use the real clock.
// Without a shared schedule the car drives over different mesh seams.
let quantum=0;
const clock=()=>++quantum*.01;
function simulate(target,inputs){
  performance.now=clock;
  try{target.step(dt,inputs);}
  finally{delete performance.now;}
}
async function drive(mode){
  quantum=0;
  const {session,flags,launch}=start(mode);
  assert(!launch.play);
  const pose=session.resume(county,world);
  assert.deepEqual(pose,lane);
  const recording=!controls.length;
  const car=new Group(),scene=new Scene(),camera=new PerspectiveCamera(COCKPIT_VIEW.fov,16/9,.095,48000);
  const cockpit={cabin:car,driverEye:new Vector3().fromArray(meta.driverEye),caretaker:{setDecline(){}}};
  const views=createDrivingCameras(camera,world,cockpit);
  const knowledge=flags.narrative?createKnowledge({world,camera,storage:session.storage,
    story:readNarrativeState(session.storage)}):null;
  const places=flags.narrative?createPlaces({world,camera,flags}):null;
  const physics=await createPhysics(world,pose.x,pose.z,config,{deferRecovery:true});
  const cues=[],times=[],elapsed=[],sectionsDriven=new Set();
  const sound={say:line=>cues.push(line.id),cancel(){},mix(){},setSignal(){},dispose(){},update(){}};
  try{
    const story=flags.narrative?await createNarrative({flags,storage:session.storage,places,knowledge,physics,
      cockpit,car,camera,world,scene,sound,app:{append(){}},environment:{}}):null;
    physics.body.setRotation({x:0,y:Math.sin(pose.yaw/2),z:0,w:Math.cos(pose.yaw/2)},true);
    const parking=new Set(['handbrake']);
    for(let n=0;n<120;n++)simulate(physics,parking);
    physics.audioState();
    physics.collisionStreaming.emergencyBuilds=0;
    const vehicle=createVehiclePose(physics),plan=pilot(),keys=new Set();
    const digest=createHash('sha256');
    let distance=0,maxError=0,peak=0,lastS=-Infinity,speed=0,contacts=4,minContacts=4;
    for(let tick=0;tick<120*60;tick++){
      const p=physics.body.translation(),q=physics.body.rotation();
      const {s,id,error,axes}=plan(p,q,Math.abs(speed));
      if(s>=1050)break;
      assert(s>lastS-.015,'wrong direction');
      lastS=s;
      sectionsDriven.add(id);
      maxError=Math.max(maxError,error);
      assert(error<.7,'missed lane at '+s+' by '+error);
      if(recording)controls.push(axes);
      const input=controls[tick];
      assert(input,'replay outlasted reference drive');
      const begin=performance.now();
      simulate(vehicle,input);
      const {position,rotation,wheels}=vehicle.sample(1);
      speed=-physics.speed();
      car.quaternion.copy(rotation);
      positionVehicleModel(car.position,position,rotation,meta.bodyToModelY);
      views.update(dt,car,car.position,0,COCKPIT_VIEW.pitch,-speed,wheels[0].steering,
        physics.body.linvel(),physics.drivetrain.handling);
      const impacts=physics.audioState().impacts;
      const heading=yaw(rotation),grounded=physics.vehicle.hasGroundContact();
      keys.clear();
      for(const k of ['gas','brake'])if(input[k])keys.add(k);
      const before=performance.now();
      knowledge?.update({position:car.position,heading,weather,dt,speed,grounded});
      if(grounded)session.checkpoint(county,car.position,heading,dt,false,world);
      story?.update(dt,car.position,speed,weather,views.mode,keys,true,views.transitioning,
        true,!!impacts.length,!!keys.size);
      const after=performance.now();
      times.push(after-before);
      elapsed.push(after-begin);
      assert.equal(impacts.length,0,'contact at '+s);
      assert(!physics.recovery.pending&&!physics.recovery.count&&!physics.damage.wrecked);
      contacts=wheels.filter(w=>w.contact).length;
      minContacts=Math.min(contacts,minContacts);
      assert(grounded&&contacts>0,'airborne at '+s);
      peak=Math.max(peak,speed);
      distance+=Math.hypot(position.x-p.x,position.z-p.z);
      const sample=[...position.toArray(),...rotation.toArray(),speed,...camera.position.toArray(),
        ...camera.quaternion.toArray(),...wheels.flatMap(w=>[w.suspensionLength,w.steering,w.contact])];
      assert(sample.every(x=>typeof x==='boolean'||Number.isFinite(x)));
      if(recording)poses.push(sample);
      else for(let i=0;i<sample.length;i++)assert.equal(sample[i],poses[tick][i],'diverged at tick '+tick+' near '+s+' field '+i);
      digest.update(JSON.stringify(sample));
    }
    assert(lastS>1049&&distance>1000);
    assert.equal(elapsed.length,controls.length);
    assert.equal(contacts,4);
    assert.equal(physics.collisionStreaming.emergencyBuilds,0);
    assert.deepEqual([...sectionsDriven],sections.map(s=>s.road));
    story?.save();
    if(knowledge){
      assert(knowledge.save());
      assert(knowledge.visited('crosstown'));
      assert(knowledge.recalled('keeper_pier'));
      assert.equal(knowledge.persistenceError,null);
      assert.deepEqual(cues,['R01a','R01b','R01c']);
      assert(sections.every(s=>knowledge.localRanges(s.road).some(([,,w])=>w===1)));
    }else assert.deepEqual(cues,[]);
    session.checkpoint(county,car.position,yaw(car.quaternion),0,true,world);
    const end=session.resume(county,world);
    assert.equal(end.roadId,sections.at(-1).road);
    assert(Math.hypot(end.x-car.position.x,end.z-car.position.z)<8);
    // Deliberately request recovery only AFTER the uninterrupted pass.
    const recoveries=physics.recovery.count,safe=physics.recovery.lastSafe;
    physics.requestRecovery('manual');
    assert(physics.recovery.pending);
    knowledge?.interrupt();
    physics.completeRecovery();
    views.reset();
    vehicle.reset();
    const recovered=vehicle.sample(0);
    assert(physics.recovery.count===1&&!physics.recovery.pending);
    assert.equal(physics.speed(),0);
    assert(recovered.position.distanceTo(safe)<.005);
    for(let n=0;n<120;n++)simulate(vehicle,parking);
    const settled=vehicle.sample(1);
    const displacementM=Math.hypot(settled.position.x-safe.x,settled.position.z-safe.z);
    assert(settled.wheels.every(w=>w.contact)&&displacementM<1);
    assert.equal(physics.recovery.count,1);
    assert.deepEqual(session.resume(county,world),end);
    return {mode,steps:elapsed.length,seconds:elapsed.length*dt,distance,sectionsDriven:sectionsDriven.size,
      maxLaneErrorM:maxError,maxSpeedMps:peak,minContacts,contacts,cues,finalLane:end,
      recoveries,manualRecoveryAfterDrive:{displacementM,settled:settled.position.toArray()},
      emergencyBuilds:physics.collisionStreaming.emergencyBuilds,
      trajectory:digest.digest('hex'),cpuStepMs:stats(elapsed),modeUpdateMs:stats(times)};
  }finally{
    window.dispatchEvent(new Event('pagehide'));
    physics.dispose();
  }
}
const storyRun=await drive('elsewhere');
const after=protectedData(),saved=readNarrativeState(storage);
assert(saved.elapsed>600&&saved.distance>1000&&saved.heard.R01&&saved.heard.window);
watchFree=true;
// A new page has cold terrain caches. Previous patch caches affect job timings.
county=readAtlas();
prepareDrainage(county);
world=makeWorld();
const freeRun=await drive('free');
assert.deepEqual(protectedData(),after);
assert.equal(storyRun.trajectory,freeRun.trajectory);
assert.deepEqual(storyRun.manualRecoveryAfterDrive,freeRun.manualRecoveryAfterDrive);

// Separately feed the real checkpoint scheduler each station, including
// main/exit and engineered spurs. Pause at the midpoint of even short links.
// No off-road jumps are simulated, no path between sample blocks inferred.
function sweep(){
  const {session,launch}=start('free');
  assert(!launch.play);
  assert.deepEqual(session.resume(county,world),freeRun.finalLane);
  const seen=new Set(),sites=new Set(),initial=freeWrites;
  let approachRoads=0,approachSamples=0,atlasSamples=0,trunkSamples=0;
  for(const {r,points:p} of mapRoads(county,world.authored().all())){
    const first=r.start*8,last=(r.start+r.count-1)*8,mid=first+Math.floor(r.count/2)*8;
    if(r.site){
      sites.add(r.site.id);
      approachRoads++;
      approachSamples+=r.count;
    }else{
      seen.add(r.id);
      atlasSamples+=r.count;
    }
    for(let i=first;i<=last;i+=8){
      const a=Math.max(first,i-8),b=Math.min(last,i+8);
      const heading=Math.atan2(p[a]-p[b],p[a+2]-p[b+2]);
      session.checkpoint(county,{x:p[i],y:p[i+1]+.65,z:p[i+2]},heading,
        (p[i+3]-p[a+3])/14,i===mid,world);
    }
  }
  assert.equal(seen.size,county.roads.size);
  assert.equal(sites.size,12);
  const {minZ,maxZ,step}=COUNTY.trunk;
  for(let z=minZ;z<=maxZ;z+=step){
    if(!county.trunkActive(z))continue;
    const lane=county.trunkAt(z);
    session.checkpoint(county,{x:lane.x+1.8,y:lane.y+.65,z},
      Math.atan2(-world.route.derivative(z),-1),step/14,false,world);
    trunkSamples++;
  }
  const writes=freeWrites-initial;
  assert.equal(session.error,null);
  assert(writes>0&&trunkSamples>0);
  const end=session.resume(county,world);
  assert.equal(end?.roadId,'trunk');
  assert(end.z>=maxZ-250);
  return {atlasRoads:seen.size,atlasSamples,approachRoads,approachSamples,
    sites:sites.size,trunkSamples,writes,end};
}
const survey=sweep();
assert.deepEqual(protectedData(),after);
assert.deepEqual(forbiddenWrites,[]);
watchFree=false;
const resumed=start('elsewhere');
assert(!resumed.launch.play);
assert.deepEqual(resumed.session.resume(county,world),storyRun.finalLane);
assert.deepEqual(readNarrativeState(resumed.session.storage),saved);
const history=createKnowledge({world,storage:resumed.session.storage,story:saved});
assert(history.visited('crosstown')&&history.recalled('keeper_pier'));
assert(sections.every(s=>history.localRanges(s.road).some(([,,w])=>w===1)));
assert.equal(history.persistenceError,null);
assert.deepEqual(protectedData(),after);
assert.deepEqual(start('free').session.resume(county,world),survey.end);
assert.deepEqual(protectedData(),after);

const report={
  command:'node tests/v3-mode-drive.mjs',
  scope:'CPU Touring Jolt, real atlas, cockpit camera transforms, control replay, story host, knowledge, in-memory storage. No renderer, audio output, browser UI or device FPS.',
  timing:'Fixed 60 Hz steps and 10 µs terrain job yield clock. CPU times measured with wall clock and include scheduled work bursts. Compare mode update independently.',
  surveyScope:'Separate station-by-station Free Drive checkpoint inputs, including an explicit pause on each link. No claim of a continuous drive across every road.',
  seed,weather,tune:config.drivingTune,lane,hz:60,settleFrames:120,junctions:centres.length,
  inputHash:createHash('sha256').update(JSON.stringify(controls)).digest('hex'),
  exactPoseParity:true,storyRun,freeRun,
  narrative:{initialSeconds:528,elapsed:saved.elapsed,distance:saved.distance,visited:'crosstown',
    recalled:'keeper_pier',R01:saved.heard.R01,window:saved.heard.window},
  survey,forbiddenWrites,protectedRecords:after.length,protectedBytes:Buffer.byteLength(JSON.stringify(after)),
  identicalAfterSweep:true,storyAndFreeLanesRestored:true
};
mkdirSync('artifacts/ch00',{recursive:true});
writeFileSync('artifacts/ch00/mode-drive.json',JSON.stringify(report,
  (k,v)=>typeof v==='number'?round(v):v,2)+'\n');
console.log('PASS',storyRun.steps,'paired ticks,',round(storyRun.distance),'metres,',
  survey.atlasRoads,'roads surveyed,',survey.writes,'separate Free Drive saves');
