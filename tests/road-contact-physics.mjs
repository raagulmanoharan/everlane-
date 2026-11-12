import assert from 'node:assert/strict';
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {createPhysics} from '../src/physics.js';
import {contactMaterialId} from '../src/driving-surfaces.js';

const report=[];
for(const material of ['metal','rock','concrete']){
  const p=await createJoltVehicle({},0,1.2,0),hits=[];
  try{
    p.sim.createCollider(ColliderDesc.cuboid(50,.2,50).setTranslation(0,-.2,0).setMaterial('asphalt'));
    // Use a tagged mesh for the rail: this exercises the real streamed geometry path.
    const obstacle=material==='metal'?ColliderDesc.trimesh(new Float32Array([-10,0,-14,10,0,-14,-10,4,-14,10,4,-14]),new Uint32Array([0,1,2,1,3,2]),new Uint32Array([contactMaterialId('metal'),contactMaterialId('metal')])):ColliderDesc.cuboid(10,2,.2).setTranslation(0,2,-14).setMaterial(material);
    p.sim.createCollider(obstacle);
    for(let i=0;i<480;i++){p.input(1/60,0,new Set(i>100?['gas']:[]));p.sim.step();hits.push(...p.contacts.drain());}
    assert.equal(hits.length,1,'one strike, no repeated crash while pushing against the wall');assert.equal(hits[0].material,material);assert(hits[0].strength>.3);
    p.body.setTranslation({x:0,y:1.2,z:0});p.body.setLinvel({x:0,y:0,z:0});p.drivetrain.reset();p.sim.step();assert.equal(p.contacts.drain().length,0);
    report.push({material,hits:hits.length,strength:hits[0].strength});
  }finally{p.sim.free();}
}
// Glancing rail contact produces friction while preserving forward motion.
const slide=await createJoltVehicle({},1.25,1.2,0);
try{
  slide.sim.createCollider(ColliderDesc.cuboid(80,.2,80).setTranslation(0,-.2,0).setMaterial('asphalt'));
  slide.sim.createCollider(ColliderDesc.cuboid(.15,2,65).setTranslation(2.4,2,0).setMaterial('metal'));
  for(let i=0;i<120;i++)slide.sim.step();slide.body.setLinvel({x:4,y:0,z:-12});let maxScrape=0;
  for(let i=0;i<120;i++){slide.sim.step();maxScrape=Math.max(maxScrape,slide.contacts.state.scrape.speed);}
  assert(maxScrape>4,'actual tangential chassis contact drives scraping');
}finally{slide.sim.free();}
const flat={heightAt:()=>0,roadCenter:()=>0,roadHalfWidth:()=>8,roadHeight:()=>0};
const guarded={...flat,barrierAt:side=>({kind:side>0?'guardrail':'none',offset:9.05,height:.86,bottom:.5})};
const rail=await createPhysics(guarded,7.9,0);
try{
  for(let i=0;i<120;i++)rail.step(1/60,new Set());rail.body.setLinvel({x:6,y:0,z:-8});const hits=[];
  for(let i=0;i<90;i++){rail.step(1/60,new Set());hits.push(...rail.audioState().impacts);}
  assert(hits.some(h=>h.material==='metal'),'the real shared barrier mesh retains its metal triangle tags');
  assert(hits.some(h=>h.kind==='tyre'),'wheel strikes must reach the quieter tyre-impact channel');
}finally{rail.dispose();}
for(const [x,surface]of [[0,'asphalt'],[8,'mixed'],[20,'grass']]){
  const p=await createPhysics(flat,x,0);
  try{
    for(let i=0;i<240;i++)p.step(1/60,new Set(i>100?['reverse']:[]));
    const a=p.audioState();assert(a.speed>1);assert(a.wheels.every(w=>w.contact));
    assert(a.sampleTime>0&&Number.isFinite(a.verticalSpeed),'audio carries a timestamped physical sample');
    assert(a.wheels.every(w=>Number.isFinite(w.suspensionLength)),'native suspension lengths reach the production audio bus');
    if(surface==='mixed')assert(new Set(a.wheels.map(w=>w.surface)).size>1);else assert(a.wheels.every(w=>w.surface===surface));
    assert.equal(a.impacts.length,0,'ordinary tyre contact must not be interpreted as a crash');
    p.body.setTranslation({x,y:12,z:0});p.body.setLinvel({x:0,y:0,z:0});for(let i=0;i<45;i++)p.step(1/60,new Set());assert(p.audioState().wheels.every(w=>!w.contact),'airborne tyres report no contact');
  }finally{p.dispose();}
}
console.log(JSON.stringify({passed:true,report}));
