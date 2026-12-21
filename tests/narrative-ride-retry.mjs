// ARC03 + ARC05. Real director, GLB decoding, rig, cabin, belt and weight hook.
// Replace the HTTP transport and image decoding only. No GPU or audio device.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Cache,Group,PerspectiveCamera,Scene} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {loadCharacter} from '../src/narrative/character.js';
import {createDirector} from '../src/narrative/director.js';
import {createPassenger} from '../src/narrative/passenger.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createPlaces} from '../src/narrative/places.js';
import {roadStation} from '../src/narrative/turnouts.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const raw=readFileSync('public/assets/uploaded-car.glb');
const {scene:cabin}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
const body=cabin.getObjectByName('Vehicle_Body').geometry;
const glass=cabin.getObjectByName('Weather_Glass').geometry;
const originalBody=body.index,originalGlass=glass.index;
const url='/assets/narrative/people/photographer.glb';
const data=readFileSync('public'+url);
const site={id:'greywater',x:-3,y:0,z:0,heading:0,roles:['photographer']};
const offer={id:'photographer',site,resume:true};
const originalFetch=globalThis.fetch;
const warn=console.warn;
const faults=[];
const blocked=()=>new Response(null,{status:503});
const available=()=>new Response(data);
let respond=blocked,requests=0;
globalThis.fetch=(path,init)=>{
  if(path!==url)return originalFetch(path,init);
  requests++;
  return respond(init.signal);
};
console.warn=(...args)=>{
  if(args[0]==='Passenger could not be prepared')faults.push(args[1].message);
  else warn(...args);
};
function storage(){
  const data=new Map();
  return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
}
function savedRide(){
  const store=storage();
  const visit=createDirector({storage:store});
  // Simulate leaving after B05, with part of the long driving silence completed.
  Object.assign(visit.state,{elapsed:470,ride:{id:'photographer',site},
    sequence:{key:'photographer',index:1,wait:24.5}});
  visit.save();
  return store;
}
function host(store,world={}){
  const scene=new Scene(),camera=new PerspectiveCamera(),car=new Group();
  scene.add(car);car.add(cabin);
  const loads=[],lines=[],fx=[];
  const sound={fx:id=>fx.push(id),say:cue=>lines.push(cue.id),cancel(){}};
  const passenger=createPassenger({scene,world,camera,cockpit:{cabin},sound,
    physics:{vehicle:{setPassengerLoad:kg=>loads.push(kg)}}});
  const director=createDirector({passenger,sound,storage:store});
  const frame={dt:.1,speed:12,input:true,active:true,mode:'cockpit',grounded:true,
    position:cabin.position,heading:0,places:{road:'coast',direction:1}};
  function advance(seconds,patch={}){
    for(let i=0;i<Math.round(seconds*10);i++)director.update({...frame,...patch});
  }
  function empty(){
    assert.equal(body.index,originalBody);
    assert.equal(glass.index,originalGlass);
    assert.equal(scene.getObjectByName('Passenger · photographer'),undefined);
    assert.equal(scene.getObjectByName('Nearside lap and shoulder belt'),undefined);
    assert.equal(scene.getObjectByName('West Reach · nearside hinge'),undefined);
    assert.equal(scene.children.length,1);
  }
  function seated(){
    assert.equal(passenger.status.phase,'riding');
    assert.equal(body.index,originalBody);
    assert.equal(glass.index,originalGlass);
    assert.equal(cabin.getObjectsByProperty('name','Passenger · photographer').length,1);
    assert.equal(cabin.getObjectsByProperty('name','Nearside lap and shoulder belt').length,1);
    assert.equal(cabin.getObjectByName('West Reach · nearside hinge'),undefined);
    assert.deepEqual(loads,[71]);
    assert.deepEqual(fx,[]);
  }
  function close(){director.dispose();passenger.dispose();empty();}
  return {director,passenger,advance,loads,lines,fx,empty,seated,close};
}

try{
  {
    const store=savedRide(),v=host(store);
    const initial=v.passenger.ready(v.director.resumeOffer);
    assert.equal(initial,v.passenger.ready(v.director.resumeOffer));
    await initial;
    assert.equal(v.passenger.status.phase,'retry');
    assert.equal(requests,1);
    v.empty();
    for(const patch of [{paused:true},{collision:true},{hazard:true},{unsafe:true},
      {active:false},{transitioning:true},{grounded:false}])v.advance(2,patch);
    assert.equal(requests,1,'no retry during an unsafe frame');
    v.advance(.9);
    assert.equal(v.passenger.status.phase,'retry');
    respond=available;
    v.advance(.2);
    assert.equal(v.passenger.status.phase,'loading');
    await v.passenger.ready(v.director.resumeOffer);
    assert.equal(requests,2);
    v.advance(2,{collision:true});
    v.empty();
    assert.deepEqual(v.loads,[]);
    assert.deepEqual(v.lines,[]);
    assert.deepEqual(v.director.state.sequence,{key:'photographer',index:1,wait:24.5});
    v.advance(.1);v.seated();
    v.advance(1.4);
    assert.deepEqual(v.lines,['B07'],'no repeated greeting');
    v.close();
    assert.deepEqual(v.loads,[71,0]);
    // Interrupt B07 on a normal reload. Only that phrase should resume.
    const reloaded=host(store);
    await reloaded.passenger.ready(reloaded.director.resumeOffer);
    reloaded.advance(.1);
    reloaded.seated();
    assert.deepEqual(reloaded.lines,['B07']);
    reloaded.close();
  }
  {
    const store=savedRide(),v=host(store);
    requests=0;
    respond=()=>new Response('malformed GLB');
    await v.passenger.ready(v.director.resumeOffer);
    respond=blocked;
    for(const delay of [1,4,15]){
      v.advance(delay-.2);
      assert.equal(v.passenger.status.phase,'retry');
      v.advance(.3);
      assert.equal(v.passenger.status.phase,'loading');
      await v.passenger.ready(v.director.resumeOffer);
    }
    v.advance(120);
    assert.equal(v.passenger.status.phase,'unavailable');
    await v.passenger.ready(v.director.resumeOffer);
    assert.equal(requests,4,'stop retrying after the bounded budget');
    assert.ok(v.director.state.distance>1000,'driving continues during outage');
    assert.equal(v.director.state.ride.id,'photographer');
    assert.deepEqual(v.lines,[]);
    v.close();
    const back=host(store);
    respond=available;
    await back.passenger.ready(back.director.resumeOffer);
    back.advance(1.5);back.seated();
    assert.deepEqual(back.lines,['B07']);
    back.close();
  }
  {
    // Respect the server's explicit timeout even if ready is called twice.
    // Resetting after decoding but before a safe frame releases the staged rig.
    const v=host(savedRide());
    const originalBitmap=globalThis.createImageBitmap;
    let closed=0;
    globalThis.createImageBitmap=async()=>({width:1,height:1,close(){closed++;}});
    respond=()=>new Response(null,{status:429,headers:{'Retry-After':'3'}});
    await v.passenger.ready(v.director.resumeOffer);
    respond=available;
    const prior=requests;
    await v.passenger.ready(v.director.resumeOffer);
    v.advance(2.9);
    assert.equal(requests,prior);
    assert.equal(v.passenger.status.phase,'retry');
    v.advance(.1);
    assert.equal(v.passenger.status.phase,'loading');
    await v.passenger.ready(v.director.resumeOffer);
    v.advance(.1,{transitioning:true});
    v.empty();
    v.close();
    assert.ok(closed>0,'detached character textures released');
    assert.deepEqual(v.loads,[]);
    globalThis.createImageBitmap=originalBitmap;
  }
  {
    // Force the real startup deadline while fetch is blocked. Its abort
    // must not cancel the immediately following request for the same URL.
    const v=host(savedRide());
    const started=Promise.withResolvers();
    respond=signal=>new Promise((resolve,reject)=>{
      signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
      started.resolve(signal);
    });
    const timer=globalThis.setTimeout;
    let expire;
    globalThis.setTimeout=(fn,ms,...args)=>{
      if(ms===4000){expire=fn;return;}
      return timer(fn,ms,...args);
    };
    const waiting=v.passenger.ready(v.director.resumeOffer);
    globalThis.setTimeout=timer;
    const signal=await started.promise;
    expire();
    await waiting;
    assert.ok(signal.aborted);
    assert.equal(v.passenger.status.phase,'retry');
    assert.match(v.passenger.status.error,/timeout/);
    respond=available;
    v.advance(1.2);
    await v.passenger.ready(v.director.resumeOffer);
    v.advance(.1);v.seated();
    v.close();
  }
  {
    // A late result must not steal the replacement rider's mass or belt.
    const v=host(savedRide());
    const started=Promise.withResolvers(),late=Promise.withResolvers();
    respond=signal=>{started.resolve(signal);return late.promise;};
    const waiting=v.passenger.ready(offer);
    const signal=await started.promise;
    respond=available;
    const sibling=loadCharacter('photographer');
    v.passenger.reset();
    assert.ok(signal.aborted);
    await waiting;
    const gallery=await sibling;
    assert.equal(gallery.man.name,'Passenger · photographer');
    gallery.dispose();
    Cache.enabled=true;
    Cache.add('file:'+url,data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
    const prior=requests;
    await v.passenger.ready(offer);
    Cache.remove('file:'+url);
    Cache.enabled=false;
    assert.equal(requests,prior,'respect a prewarmed model');
    const stale=Promise.withResolvers();
    late.resolve({ok:true,arrayBuffer(){stale.resolve();return Promise.resolve(data.buffer);}});
    await stale.promise;
    v.advance(.1);v.seated();
    v.close();
  }
  {
    // Only the fresh stranger may be skipped on a transfer failure.
    respond=blocked;
    const v=host(storage());
    v.advance(44.9);
    v.advance(.2,{places:{site,road:'coast',direction:1}});
    assert.equal(v.passenger.status.phase,'loading');
    await v.passenger.ready({id:'photographer',site});
    assert.equal(v.passenger.status.phase,'unavailable');
    v.advance(.2,{places:{site,road:'coast',direction:1}});
    assert.equal(v.passenger.status.phase,'idle');
    assert.deepEqual(v.director.state.offers,{});
    assert.deepEqual(v.director.state.rides,{});
    assert.deepEqual(v.lines,[]);
    v.close();
  }
  assert.equal(faults.length,8);
  console.log('ARC03 passed: failed and corrupt GLBs, stalled fetch, safe retry, bounded outage, reload, stale request, cabin and fresh offer.');

  // Real photographer, verge survey, rig and hinged panel. The voice adapter
  // records the requested captions but deliberately never decodes a take.
  const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
    county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
  });
  const places=createPlaces({world}),bay=places.site('narrows');
  const incoming=roadStation(county,bay.road,bay.index-35,1,1.8);
  const context={site:bay,road:bay.road,direction:1};
  respond=available;
  for(const interruption of ['pause','blur','switch','recovery','leave']){
    const v=host(storage(),world);
    v.advance(29.9);
    function pose(p){
      cabin.position.set(p.x,p.y,p.z);
      cabin.rotation.y=p.yaw;
      cabin.updateMatrixWorld(true);
    }
    pose(incoming);
    const approaching={places:context,heading:incoming.yaw};
    const start=requests;
    v.advance(.2,{...approaching,places:{...context,firstBay:bay}});
    await v.passenger.ready({id:'photographer',site:bay});
    v.advance(14.8,approaching);
    v.empty();
    assert.equal(v.director.roadsideHint,null);
    assert.equal(v.passenger.status.phase,'idle');
    assert.equal(requests,start+1);
    v.advance(.2,approaching);
    await v.passenger.ready({id:'photographer',site:bay});
    v.advance(.1,approaching);
    assert.equal(requests,start+1,'reuse the staged model');
    assert.deepEqual(v.director.roadsideHint,{x:bay.x,z:bay.z});
    assert.equal(v.passenger.status.phase,'waiting');
    pose(bay.stop);
    const stopped={places:context,heading:bay.heading,speed:0};
    for(let i=0;i<120&&!v.lines.length;i++)v.advance(.1,stopped);
    assert.equal(v.passenger.status.phase,'asking');
    assert.equal(v.director.state.line,'B03');
    v.advance(interruption==='blur'?3.8:.1,stopped);
    if(interruption==='pause')v.advance(9,{...stopped,paused:true});
    if(interruption==='blur'){v.director.interrupt();v.passenger.interrupt();}
    if(interruption==='recovery'){
      v.advance(2,{...stopped,active:false});
      pose(incoming);
    }
    if(interruption==='leave'||interruption==='recovery'){
      v.advance(.1,{...stopped,speed:interruption==='leave'?2:0});
      assert.equal(v.passenger.status.phase,'missed');
      v.advance(8,stopped);
      assert.deepEqual(v.lines,['B03']);
      assert.equal(v.director.state.line,null);
      assert.ok(!v.director.state.ride&&!v.director.state.rides.photographer);
      assert.equal(v.director.state.offers.photographer,1);
      assert.deepEqual(v.loads,[]);
      assert.ok(!v.fx.includes('hinge'));
    }else{
      if(interruption==='switch'){
        v.advance(3.8,{...stopped,transitioning:true,mode:'third-person'});
        assert.deepEqual(v.lines,['B03']);
      }else{
        assert.equal(v.director.state.line,null);
        v.advance(4.1,stopped);
        assert.deepEqual(v.lines,['B03','B03']);
      }
      // No hinge or mass on the last syllable, even for a late interruption.
      assert.equal(v.director.state.line,'B03');
      assert.equal(v.passenger.status.phase,'asking');
      assert.ok(!cabin.getObjectByName('West Reach · nearside hinge'));
      assert.deepEqual(v.loads,[]);
      v.advance(.6,stopped);
      assert.equal(v.passenger.status.phase,'entry');
      v.advance(10,stopped);
      assert.equal(v.passenger.status.phase,'riding');
      assert.equal(v.loads.at(-1),71);
      assert.deepEqual(v.lines,interruption==='switch'?['B03','B05']:['B03','B03','B05'],interruption);
      assert.equal(v.fx.filter(id=>id==='hinge').length,1);
      assert.equal(v.fx.filter(id=>id==='buckle').length,1);
    }
    v.close();
  }
  places.dispose();
  console.log('ARC05 passed at The Narrows with a pause at 0.1s, late blur, view switch, relocation and drive-away.');
}finally{
  globalThis.fetch=originalFetch;
  console.warn=warn;
}
