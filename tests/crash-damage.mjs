import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {HIT_CLIPS} from '../src/impact-audio.js';
import {driftIntensity} from '../src/recorded-car-audio.js';
import credits from '../public/assets/impacts/credits.json' with {type:'json'};
import {crashScenario} from '../tools/crash-scenario.js';
import {createPhysics} from '../src/physics.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
import {createCrashDamage} from '../src/crash-damage.js';
import {createHeadlamps} from '../src/headlamps.js';
import {createCrumple} from '../src/vehicle-crumple.js';
import {fracture} from '../src/crash-visuals.js';
import {MAX_FRAGMENTS} from '../src/crash-debris.js';
import {readGLBGeometry} from './helpers/glb-geometry.mjs';
import info from '../public/assets/uploaded-car-surfaces.json' with {type:'json'};

assert.deepEqual(credits.files.map(f=>f.file).sort(),HIT_CLIPS.map(f=>f+'.ogg').sort());
let bytes=0;
for(const clip of credits.files){
 const data=readFileSync(new URL('../public/assets/impacts/'+clip.file,import.meta.url));
 assert.equal(createHash('sha256').update(data).digest('hex'),clip.sha256);
 assert.equal(clip.license,'CC0-1.0');bytes+=data.byteLength;
}
assert(bytes<=120000);
const tyre={surface:'asphalt',contact:true,roll:18,sideSlip:6,loadShare:.25};
const slip=(wheel,wetness=0)=>driftIntensity({wheels:Array(4).fill(wheel)},{wetness});
assert(slip(tyre)>.9&&slip(tyre,1)<.5);
for(const change of [{contact:false},{surface:'grass'},{normalY:0},{roll:0},{sideSlip:.8}])assert.equal(slip({...tyre,...change}),0);

const config=info.vehicleConfig;
const dt=1/60;
const strikes=[];
async function drive(options){
 const car=await crashScenario(config,options),hits=[];
 let peak=0;
 try{
  for(let i=0;i<300;i++){
   car.sim.step();hits.push(...car.contacts.drain());
   peak=Math.max(peak,car.debris.pieces.length);
  }
  const {state}=car.damage;
  assert(peak<=MAX_FRAGMENTS);
  assert.equal(hits.filter(h=>h.kind==='body').length,1,'one hit while in contact');
  if(state.wrecked){
    car.input(dt,0,new Set(['gas']));car.sim.step();
    assert.equal(car.drivetrain.state.throttle,0);
    assert.equal(car.drivetrain.state.clutch,0);
  }
  if(peak){
    assert(car.debris.pieces.every(({body})=>Math.abs(body.GetPosition().GetY())<.4),'pieces should settle on the road');
    if(options.rear){
      for(let i=0;i<1130;i++)car.sim.step();
      assert.equal(car.debris.pieces.length,0,'expired fragments retire');
    }
    car.body.setTranslation({x:0,y:1.1,z:0});assert.equal(car.debris.pieces.length,0);
  }
  strikes.push({options,face:state.last?.face,depth:state.last?.depth,lamps:state.lamps,engine:state.engine,peak});
  return state;
 }finally{car.sim.free();}
}
const parking=await drive({speed:1});
assert.equal(parking.revision,0);
const tap=await drive({speed:5});
assert(tap.panels[0].depth<.22&&!tap.lamps&&!tap.glass&&!tap.wrecked);
const corner=await drive({speed:18,side:-1});
const rotated=await drive({speed:18,side:-1,yaw:1.3});
for(const hit of [corner,rotated]){
 assert.equal(hit.panels[0].face,'front');assert.equal(hit.lamps,1);assert.equal(hit.glass,1);
 assert(hit.last.x<-.55&&hit.engine>.3&&!hit.wrecked);
}
assert(Math.abs(corner.engine-rotated.engine)<.02,'heading-independent damage');
const rear=await drive({speed:19,rear:true,side:1});
assert.equal(rear.engine,0);assert.equal(rear.lamps,8);assert.equal(rear.glass,0);
const slide=await drive({glance:true,speed:18,material:'metal'});
assert(slide.panels.some(p=>p.scuffed&&p.face==='left'));
assert(slide.absorbedKJ<corner.absorbedKJ*.12);
const wreck=await drive({speed:27,side:0});
assert(wreck.wrecked&&wreck.lamps===3&&wreck.glass===3);

// Real uploaded mesh, including its split vertices and both fitted lenses.
const path=new URL('../public/assets/uploaded-car.glb',import.meta.url);
const shell=await readGLBGeometry(path,'Vehicle_Body'),glass=await readGLBGeometry(path,'Weather_Glass');
const cabin=new THREE.Group();
const rig=createHeadlamps(cabin,shell,new THREE.Texture());
rig.setLevel(.8);
for(const name of ['Vehicle_Body','Rear running lenses','Reverse lenses','Registration plate']){
 const mesh=new THREE.Mesh(name==='Vehicle_Body'?shell:new THREE.PlaneGeometry(.3,.1));
 mesh.name=name;cabin.add(mesh);
}
const apply=createCrumple(cabin,rig),positions=shell.attributes.position,pre=positions.array.slice(),normals=shell.attributes.normal.array.slice();
apply(corner);rig.updateWorld();
assert.equal(rig.lights[0].intensity,0);assert(rig.lights[1].intensity>0);
assert.equal(rig.beams[0].direction.length(),0);
let bent=0;
for(let i=0;i<positions.count;i++){
 const j=i*3;
 if(pre[j+2]>0)assert.equal(positions.getZ(i),pre[j+2]);
 if(Math.abs(pre[j+2]-positions.getZ(i))>.08)bent++;
}
assert(bent>100);
const version=positions.version;apply(corner);assert.equal(positions.version,version,'no vertex upload while cruising');
for(const side of [-1,1]){
 const cracks=fracture(glass,side);
 assert(cracks.geometry.attributes.position.count>110);
 assert(cracks.geometry.attributes.position.array.every(Number.isFinite));
}
const clean=createCrashDamage(1350,config.chassisHalfExtents);
clean.repair();clean.repair();apply(clean.state);
assert.deepEqual(positions.array,pre);assert.deepEqual(shell.attributes.normal.array,normals);
assert(rig.lights.every(l=>l.intensity>0));rig.dispose();

const world={heightAt:()=>0,roadCenter:()=>0,placeCollidersNear:()=>[
 {x:0,y:1,z:-7,halfExtents:[6,1,.3],material:'concrete'}]};
const p=await createPhysics(world,0,0,roadSedanConfig(config));
try{
 const idle=new Set();
 for(let i=0;i<110;i++)p.step(dt,idle);
 p.body.setLinvel({x:0,y:0,z:-27});
 for(let i=0;i<55;i++)p.step(dt,idle);
 assert(p.damage.wrecked,'damage persists even without reading audio');
 p.requestRecovery('rollover');assert(p.damage.wrecked,'automatic recovery must preserve damage');
 p.requestRecovery('manual');assert(!p.damage.wrecked&&!p.damage.lamps&&!p.damage.panels.length);
 assert.equal(p.debris.pieces.length,0);
}finally{p.dispose();}
console.log(JSON.stringify({strikes,bent}));
