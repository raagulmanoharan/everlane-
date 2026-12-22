// Drive the production Touring sedan and story adapter through two offers.
// Only the starting lane and story clock are set by the fixture. The driver
// keeps the accelerator down and follows the lane, with no parking logic.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate} from 'node:timers/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sampleCountyRoad} from '../src/county-interchanges.js';
import {createPhysics} from '../src/physics.js';
import {preloadVehiclePhysics} from '../src/vehicle-jolt.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
import {positionVehicleModel} from '../src/vehicle-fit.js';
import {roadStation} from '../src/narrative/turnouts.js';
import {createPlaces,safeDoorPath} from '../src/narrative/places.js';
import {createNarrative} from '../src/narrative/index.js';
import {boardingShot,boardingControls,createBoardingCamera} from '../src/narrative/boarding-shot.js';
import {pullInControls} from '../src/narrative/pull-in.js';

await preloadVehiclePhysics();
globalThis.self=globalThis;
globalThis.window=new EventTarget();
globalThis.document={hidden:false};
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const fetchAsset=globalThis.fetch;
globalThis.fetch=(url,...args)=>typeof url==='string'&&url.startsWith('/assets/')?
  Promise.resolve(new Response(readFileSync('public'+url))):fetchAsset(url,...args);
const asset=readFileSync('public/assets/uploaded-car.glb');
const {scene:cabin}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(asset.buffer.slice(asset.byteOffset,asset.byteOffset+asset.byteLength),'');
const {vehicleConfig,bodyToModelY}=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json'));
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const flags={v6:true,narrative:true,passenger:true};
const weather={wetness:.8,rainIntensity:.6};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(76,16/9,.095,48000);
scene.add(cabin);
const sound={update(){},mix(){},fx(){},dispose(){}};
const driver={gas:1,steering:0,has(name){return name==='gas';}};

{
  const places=createPlaces({world,flags}),site=places.site('afterglow');
  const at=left=>roadStation(county,site.road,site.index-3*site.direction,site.direction,left);
  const pose=at(1.8),frame={dt:.1,engineOn:true,speed:14,position:pose,heading:pose.yaw};
  const approach=(changes={},input=null)=>pullInControls(county,site,{...frame,...changes},25,input);
  const input=approach();
  assert(input&&input.has('brake'));
  assert.equal(approach({dt:0},input),input);
  assert.equal(approach({paused:true},input),input);
  assert.equal(approach({parking:true}),null);
  assert.equal(approach({position:site.stop}),null,'late arrival');
  assert.equal(approach({speed:.6}),null,'manual stop');
  for(const guard of [{speed:-3},{reversing:true},{engineOn:false},{hazard:true},{collision:true},
    {grounded:false},{unsafe:true},{transitioning:true},{heading:pose.yaw+Math.PI},
    {heading:pose.yaw+.56},{position:at(-1.8)}]){
    assert.equal(approach(guard),null);
    assert.equal(approach(guard,input),null);
  }
  assert.equal(boardingControls({phase:'waiting',id:'photographer',pullIn:input},driver),driver);
  assert.equal(boardingControls(null,driver),driver);
  // Parking-speed steering has more lock. Even on a tight downhill
  // approach it must stay below the sharp-turn hazard threshold.
  const bay=places.site('upland-cut');
  const near=roadStation(county,bay.road,bay.index-1,1,1.7);
  const slow=pullInControls(county,bay,{...frame,position:near,heading:near.yaw,speed:5},10);
  assert(slow&&Math.abs(slow.steering)<.15);
  places.dispose();
}

async function drive(id,name,steps,abort){
  const places=createPlaces({world,flags}),site=places.site(name),d=site.direction;
  const lane=county.roads.get(site.road).width*.25;
  const spawn=roadStation(county,site.road,site.index-d*23,d,lane);
  const physics=await createPhysics(world,spawn.x,spawn.z,roadSedanConfig(vehicleConfig),{deferRecovery:true});
  physics.body.setRotation({x:0,y:Math.sin(spawn.yaw/2),z:0,w:Math.cos(spawn.yaw/2)},true);
  const hold=new Set(['brake','handbrake']),step=1/60,dt=step*steps;
  for(let i=0;i<120;i++)physics.step(step,hold);
  physics.audioState();
  const story=await createNarrative({world,county,flags,physics,cockpit:{cabin},car:cabin,
    camera,scene,places,qa:true,sound});
  story.qa.jump(id);
  const update=(delta,controls,active=true,impact=false)=>story.update(delta,cabin.position,
    -physics.speed(),weather,'cockpit',controls,active,false,true,impact,true);
  let begin=0,restore=0;
  const host=createBoardingCamera({camera,cut(){},begin(){begin++;},restore(){restore++;}});
  const shots=[];
  let approachSpeed,tripod,paused=false,interrupted=false,departed=false;
  try{
    for(let time=0;time<40;time+=dt){
      const position=physics.body.translation(),rotation=physics.body.rotation();
      const q=county.nearest(position.x,position.z,{radius:10});
      assert.equal(q?.edge,site.road);
      const speed=-physics.speed();
      const yaw=Math.atan2(2*(rotation.x*rotation.z+rotation.w*rotation.y),
        1-2*(rotation.x**2+rotation.y**2));
      const aim=sampleCountyRoad(county,q.road,q.s+d*Math.max(10,speed*1.42));
      const x=aim.x+aim.tz*d*lane-position.x,z=aim.z-aim.tx*d*lane-position.z;
      driver.steering=T.MathUtils.clamp(2*(x*Math.cos(yaw)-z*Math.sin(yaw))*
        Math.max(speed*speed,104)/(9*(x*x+z*z)),-.85,.85);
      const shot=boardingShot(story.pickup);
      const controls=boardingControls(story.pickup,driver);
      host.update(story.pickup);
      assert.equal(host.shot,shot);
      if(shot){
        if(shots.at(-1)!==shot)shots.push(shot);
        assert.notEqual(controls,driver);
        assert.ok(q.lateral*d>.97&&q.lateral*d<q.width*.5+.5,
          JSON.stringify({name,time,left:q.lateral*d,shot,speed}));
        if(shot==='pull-in'){
          const target=cabin.worldToLocal(new T.Vector3(site.x,site.y+.021,site.z));
          assert.equal(story.pickup.approachX,target.x);
          assert.equal(story.pickup.approachZ,target.z);
          host.frame(cabin);
          if(id==='stranger'){
            tripod??=camera.position.clone();
            assert.ok(camera.position.distanceTo(tripod)<.001,'shoulder camera follows the car');
            assert.ok(camera.position.distanceTo(cabin.position)>3,'car reaches camera');
          }
          const eye=scene.getObjectByName('Bip01_LEyeBlinkTop').getWorldPosition(target);
          const ndc=eye.project(camera);
          assert.ok(Math.abs(ndc.x)<.9&&Math.abs(ndc.y)<.9&&Math.abs(ndc.z)<1,
            JSON.stringify({name,time,ndc}));
          approachSpeed??=speed;
          if(!paused){
            const age=story.pickup.pullIn.age;
            const saved=story.qa.inspect().waiting.site;
            assert.equal(saved.stop.s,site.s);
            assert.equal(saved.direction,d);
            update(0,controls);
            update(.1,controls,false);
            window.dispatchEvent(new Event('blur'));
            assert.equal(story.pickup,null);
            window.dispatchEvent(new Event('focus'));
            assert.equal(story.pickup.pullIn.age,age);
            paused=true;
          }
        }else{
          assert.ok(controls.has('brake')&&controls.has('handbrake')&&!controls.has('gas'));
          assert.ok(Math.abs(speed)<.13);
          assert.ok(Math.abs(site.s-q.s)<1.1);
          assert.ok(safeDoorPath(world,{...cabin.position,heading:yaw},site));
        }
      }else{
        assert.equal(controls,driver);
        if(story.riderPhase==='riding'&&speed>3){departed=true;break;}
        if(abort&&interrupted&&story.riderPhase==='missed')break;
      }
      for(let i=0;i<steps;i++)physics.step(step,controls);
      assert.ok(!physics.damage.wrecked&&!physics.recovery.pending);
      assert.equal(physics.recovery.count,Number(interrupted&&abort==='recovery'));
      assert.equal(physics.audioState().impacts.length,0);
      cabin.quaternion.copy(physics.body.rotation());
      positionVehicleModel(cabin.position,physics.body.translation(),cabin.quaternion,bodyToModelY);
      cabin.updateMatrixWorld(true);
      const hit=abort&&!interrupted&&shot==='pull-in';
      if(hit&&abort==='recovery'){
        physics.requestRecovery('manual');
        assert.equal(story.pickup,null);
        physics.completeRecovery();
        update(0,controls);
        assert.equal(story.pickup,null);
      }
      update(dt,controls,true,hit&&abort==='impact');
      if(hit){interrupted=true;assert.equal(story.pickup,null);}
      if(story.riderPhase==='loading')await setImmediate();
    }
    assert(approachSpeed>12,'the driver should still be accelerating at takeover');
    assert.equal(begin,1);
    assert.equal(restore,1);
    const expected=id==='stranger'?['pull-in','windscreen','glass','lamp','profile']:
      ['pull-in','windscreen','glass','dashboard','buckle'];
    assert.deepEqual(shots,abort?['pull-in']:expected);
    if(abort){
      assert(interrupted&&!departed);
      assert.equal(story.qa.inspect().completed[id],'missed');
    }else{
      assert(departed);
      assert.equal(story.qa.inspect().ride?.id,id);
    }
    console.log(name,(approachSpeed*3.6).toFixed(1),'km/h',abort?'aborted on '+abort:'boarded and driving');
  }finally{
    window.dispatchEvent(new Event('pagehide'));
    physics.dispose();
  }
}

await drive('photographer','afterglow',6);
await drive('stranger','upland-cut',1);
await drive('photographer','afterglow',6,'impact');
await drive('stranger','upland-cut',6,'recovery');
