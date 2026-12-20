// One Phase D save. Use real signed approaches, car, camera, passenger,
// director, window, variants and both map layers. Sample intervening journeys
// at their endpoints and fast-forward only uneventful time between drives.
// Physics contacts, mirrors, audio and textures are host adapters here.
// tests/narrative-trip.mjs covers continuous Jolt driving and mirror frusta.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as yieldLoop} from 'node:timers/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {createDrivingCameras,COCKPIT_VIEW} from '../src/cameras.js';
import {destinations} from '../src/map-destinations.js';
import {createRoutePlanner} from '../src/county-route-planner.js';
import {mapRoads} from '../src/map-roads.js';
import {openingCue} from '../src/narrative/opening.js';
import {createKnowledge} from '../src/narrative/knowledge.js';
import {createPlaces} from '../src/narrative/places.js';
import {roadStation} from '../src/narrative/turnouts.js';
import {createNarrative} from '../src/narrative/index.js';
import {readNarrativeState} from '../src/narrative/director.js';

assert.equal(openingCue(26).line.text,'Where were you going?');
assert.equal(openingCue(29).line.text,'I think I’d recognise it if I saw it.');
globalThis.self=globalThis;
globalThis.window=new EventTarget();
globalThis.document={hidden:false,createElement:()=>({
  style:{},firstElementChild:{addEventListener(){}},lastElementChild:{},remove(){}
})};
globalThis.ProgressEvent??=class extends Event {constructor(type,data){super(type);Object.assign(this,data);}};
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const bytes=readFileSync('public/assets/uploaded-car.glb');
const {scene:model}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
// Match cockpit.js's metre-space conversion of the compressed body and pane.
const cabin=new T.Group();
model.updateMatrixWorld(true);
for(const name of ['Vehicle_Body','Weather_Glass']){
  const part=model.getObjectByName(name),g=part.geometry;
  const a=g.attributes.position,points=new Float32Array(3*a.count);
  for(let i=0;i<a.count;i++)
    new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(part.matrixWorld).toArray(points,3*i);
  g.setAttribute('position',new T.BufferAttribute(points,3));
  const mesh=new T.Mesh(g,part.material);
  mesh.name=name;
  cabin.add(mesh);
}
const path='/assets/narrative/people/photographer.glb';
const url=URL.createObjectURL(new Blob([readFileSync('public'+path)],{type:'model/gltf-binary'}));
T.DefaultLoadingManager.setURLModifier(file=>file===path?url:file);

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(COCKPIT_VIEW.fov,16/9,.095,48000);
scene.add(cabin);
const cockpit={cabin,mirrors:{seesVolume:()=>false},driverEye:new T.Vector3(.32,1.17,.04),
  caretaker:{setDecline(){}}};
const views=createDrivingCameras(camera,world,cockpit);
const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
const flags={narrative:true,variants:true,memory:true,passenger:true,radio:true,ending:true};
const places=createPlaces({world,camera,flags});
const knowledge=createKnowledge({world,camera,storage,qa:true});
const sites=world.authored().all(),targets=destinations(county,sites);
const planner=createRoutePlanner(county,mapRoads(county,sites,true),knowledge);
const cues=[],sounds=[],phases=[],inputs=new Set(['gas']),parked=new Set();
const sound={say:line=>cues.push(line.id),cancel(){},mix(){},setSignal(){},dispose(){},update(){},
  foley:id=>sounds.push(id),fx:id=>sounds.push(id)};
let load=0;
const physics={vehicle:{hasGroundContact:()=>true,setPassengerLoad:kg=>{load=kg;}},drivetrain:{}};
const story=await createNarrative({world,camera,scene,flags,physics,car:cabin,cockpit,app:{append(){}},environment:{},
  places,knowledge,storage,sound,qa:true});
const weather={weather:'rain',wetness:.8,daylight:.6,rainIntensity:.45,mist:.4};
const state=()=>story.qa.inspect();
const moveTo=minutes=>{
  // Gaps never sweep undiscovered parts of the map. Do not advance an active line.
  assert.ok(!state().sequence&&!state().ride);
  if(minutes)story.qa.advance(minutes*60-state().elapsed);
  knowledge.interrupt();
  views.reset();
};

async function step(position,speed,dt=.1){
  cabin.position.set(position.x,position.y,position.z);
  cabin.rotation.y=position.yaw;
  const look=cues.at(-1)==='B11'?-.5:0;
  views.update(dt,cabin,cabin.position,look,COCKPIT_VIEW.pitch,speed);
  knowledge.update({position:cabin.position,heading:position.yaw,speed,weather,dt});
  const update=t=>story.update(t,cabin.position,speed,weather,'cockpit',speed?inputs:parked,
    true,false,true,false,true);
  update(dt);
  if(story.riderPhase==='loading'){
    const start=performance.now();
    while(story.riderPhase==='loading'){
      assert.ok(performance.now()-start<10000,'photographer failed to load');
      await yieldLoop();update(0);
    }
  }
  if(story.riderPhase!==phases.at(-1))phases.push(story.riderPhase);
}

async function baths(){
  const site=world.authored().plan('blue_hour_lido');
  const main=site.journey.edges.find(e=>e.id==='main');
  let pool=false;
  for(let i=0;i<=500;i++){
    const q=sampleJourney(site,'main',i/500);
    await step({...sitePoint(site,q.x,q.z),y:q.y+.055,yaw:site.angle+Math.atan2(-q.tx,-q.tz)},
      main.length/50);
    pool ||= story.qa.context().variants.pool>0;
  }
  return pool;
}

// Move along the actual atlas polyline, with a gradual pull onto the lay-by.
async function road(id,from,to,speed,stop){
  const direction=Math.sign(to-from);
  const at=i=>roadStation(county,id,i,direction,stop?
    T.MathUtils.lerp(1.8,county.roads.get(id).width*.5+.46,T.MathUtils.smoothstep(i,to-8,to)):1.8);
  let a=at(from);
  for(let i=from+direction; i!==to+direction; i+=direction){
    const b=at(i),distance=Math.hypot(b.x-a.x,b.z-a.z);
    const velocity=typeof speed==='function'?speed():speed;
    const n=Math.ceil(distance/velocity/.1);
    for(let j=1;j<=n;j++){
      const t=j/n;
      await step({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,
        yaw:Math.atan2(a.x-b.x,a.z-b.z)},velocity,distance/velocity/n);
    }
    a=b;
  }
}

try{
  const home=roadStation(county,'coast-feeder-88',776,-1);
  await step(home,0);
  assert.ok([...knowledge.roads()].length>0&&[...knowledge.roads()].length<10);
  assert.ok(targets.every(p=>!knowledge.level(p.id)&&!planner.nearest(p)));
  moveTo();
  assert.equal(await baths(),false);
  assert.equal(knowledge.visited('blue_hour_lido'),true);
  assert.ok(planner.nearest(targets.find(p=>p.id==='blue_hour_lido')));
  assert.deepEqual(cues,[]);

  moveTo();
  await road('coast-feeder-88',47,2,10);
  assert.deepEqual(cues,['W01','W02']);
  assert.ok(sounds.includes('window')&&state().memories.window);
  assert.equal(knowledge.hints().length,1);
  assert.equal(knowledge.level('keeper_pier'),0);
  assert.equal(planner.nearest(targets.find(p=>p.id==='keeper_pier')),undefined);

  moveTo(7);
  const bay=places.site('narrows');
  await road(bay.road,bay.index-90,bay.index,10,true);
  for(let i=0;i<230;i++)await step(bay.stop,0);
  assert.equal(story.riderPhase,'riding',JSON.stringify({phases,cues}));
  assert.equal(load,71);
  await road(bay.road,bay.index,bay.index+220,10);
  assert.deepEqual(phases,['idle','waiting','approach','asking','entry','riding','departed','idle']);
  assert.ok(state().rides.photographer&&state().variants.turnout===bay.id);
  assert.deepEqual(cues.slice(2),['B03','B05','B07','B08a','B08b','B09a','B09b','B10','B11']);

  moveTo(27);
  await road('regional-148',50,130,12);
  assert.ok(state().evidence.relationship,JSON.stringify(cues));
  moveTo(32);
  await road('mere-city:east:0',8,114,9);
  assert.ok(state().heard.bakery&&knowledge.recalled('orchard_screen'));
  moveTo(39);
  await road('dunwich:east:15',8,98,9);
  assert.ok(state().heard.R03);
  moveTo(51);
  await road('regional-148',132,225,()=>cues.at(-1)==='R05d'||state().line==='R05e'?7:13);
  assert.ok(state().evidence.observed,JSON.stringify(cues));
  moveTo(58);
  await road('regional-148',228,295,12);
  moveTo(68);
  await road('regional-148',310,385,12);
  moveTo(80);
  const quarry='detour-1--1';
  await road(quarry,12,110,13);
  assert.ok(knowledge.independent(quarry)&&state().evidence.independent,JSON.stringify(cues));
  assert.deepEqual(cues.slice(-4),['R06a','R06b','R06c','R06d']);
  moveTo(84.6);
  await road(quarry,120,168,12);
  assert.ok(state().heard.R07);
  moveTo(89);
  assert.ok(await baths(),'the same approach now shows the historical reflection');
  assert.equal(story.phase,'independence');
  assert.equal(sounds.filter(id=>id==='stroke').length,1);
  story.save();knowledge.save();
  assert.ok(readNarrativeState(storage,true).variants.pool);
  const back=createKnowledge({world,storage,qa:true});
  assert.ok(back.visited('blue_hour_lido')&&back.recalled('keeper_pier'));
  assert.ok(back.localRanges(quarry).some(([, ,strength])=>strength===1));
  console.log('Phase D station journey', {phases,cues,sites:targets.filter(p=>back.visited(p.id)).map(p=>p.id)});
} finally {
  window.dispatchEvent(new Event('pagehide'));
  T.DefaultLoadingManager.setURLModifier(undefined);
  URL.revokeObjectURL(url);
}
