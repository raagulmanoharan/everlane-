import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createCountySurfaceContext, roadIntersectsVegetation, COUNTY_SURFACE_BUDGET } from '../src/county-surface-context.js';
import { createClimate, countySnowPotential, COUNTY_SNOWLINE, WET_CLIMATE } from '../src/climate.js';
import { Environment } from '../src/environment.js';
import { readAtlas } from '../tools/world/read-atlas.mjs';

// Crossing in which insertion order favours the upper deck. Selecting by
// horizontal nearest distance alone gives the wrong road to the ground car.
const roads=[
  {id:'upper',surface:'asphalt',structure:'deck',width:10,a:[-100,12,0],b:[100,12,0]},
  {id:'lower',surface:'asphalt',structure:'ground',width:8,a:[0,0,-100],b:[0,0,100]},
  {id:'track',surface:'dirt',structure:'ground',width:5,a:[60,0,-100],b:[60,0,100]},
];
const points=new Float32Array(roads.length*16);
roads.forEach((r,i)=>{r.start=i*2;const dx=r.b[0]-r.a[0],dz=r.b[2]-r.a[2],run=Math.hypot(dx,dz);for(const [j,p]of [r.a,r.b].entries())points.set([p[0],p[1],p[2],j*run,dx/run,dz/run,r.structure==='deck'?4:0,0],(i*2+j)*8);});
function query(x,z,radius){return roads.flatMap(r=>{
  const dx=r.b[0]-r.a[0],dz=r.b[2]-r.a[2],run=Math.hypot(dx,dz),t=Math.max(0,Math.min(1,((x-r.a[0])*dx+(z-r.a[2])*dz)/(run*run)));
  const wx=r.a[0]+dx*t,wz=r.a[2]+dz*t,distance=Math.hypot(x-wx,z-wz);if(distance>radius)return[];
  return[{id:r.id,index:r.start,road:r,distance,width:r.width,y:r.a[1],surfaceY:r.a[1]+.055,underY:r.a[1]+.055-1.2,worldX:wx,worldZ:wz,x:wx,z:wz,tx:dx/run,tz:dz/run,s:t*run,structure:r.structure}];
});}
const fixture={points,manifest:{bridges:[]},terrainAt:()=>0,grade:()=>0,
  surfacesNear:query,candidates:(x,z)=>query(x,z,24).filter(q=>q.distance<=q.width/2+.6),
  districts:{at:(x,z)=>x>1000?{id:'basin',name:'Wet basin',kind:'desert',weight:1}:null},
  regionAt:()=>({type:'mountain',biome:'escarpment',weights:{mountain:1,countryside:0,village:0}}),
  supportsNear:()=>[{x:16,z:0,y:5,height:10,rotationY:0,halfExtents:[1,5,1]}],
  cellsNear:()=>[],
};
const context=createCountySurfaceContext(fixture);
assert.equal(context.sample(0,0,{y:.055}).road.id,'lower','ground receiver selects lower road despite deck insertion order');
assert.equal(context.sample(0,0,{y:12.055}).road.id,'upper','deck receiver selects upper roadway');
assert(context.sample(0,0,{y:12.055}).onSurface);
assert(!context.sample(0,0,{y:6}).onSurface,'empty air between crossing levels is not an eligible road reflection');
assert(!context.sample(4.3,30,{y:.055}).onSurface,'wheel-contact tolerance must not paint road reflections onto adjacent soil');
assert.equal(context.sample(60,30,{y:.055}).road.surface,'dirt');
assert.equal(context.sample(60,30,{y:.055}).road.reflective,false,'dirt is not polished asphalt');
assert(context.clearance(30,0,{height:1,groundY:0})>1,'low ground cover survives beneath a high deck');
assert(context.excludes(30,0,{height:18,groundY:0}),'a full-height tree cannot grow through the same deck');
assert(context.excludes(16,0,{height:1,groundY:0}),'ground cover does not pass through a pier footing');
assert(context.excludes(0,20,{height:.3,groundY:0}),'ground roads remain clear');
assert(!roadIntersectsVegetation({structure:'deck',surfaceY:12,underY:10.8},0,1));
assert(roadIntersectsVegetation({structure:'deck',surfaceY:12,underY:10.8},0,12));
assert(roadIntersectsVegetation({structure:'ground'},0,.1));
assert.throws(()=>context.sample(NaN,0),RangeError);
for(let i=0;i<400;i++)context.clearance(i*100+1000,200,{height:1});
assert(context.state.buckets<=COUNTY_SURFACE_BUDGET.buckets);
assert(context.state.supportBuckets<=COUNTY_SURFACE_BUDGET.supportBuckets);
context.clear();assert.equal(context.state.buckets,0);assert.equal(context.state.supportBuckets,0);

// Climate is now two-dimensional but keeps smooth fronts and persistent wetness.
const climate=createClimate('county-weather');
assert.notDeepEqual(climate.sample(-8000,13320,70,-23000),climate.sample(-8000,13320,70,23000));
let maximumSpatialStep=0;
for(let x=-44000;x<32000;x+=113){
  const a=climate.sample(-8000,13320,70,x),b=climate.sample(-8000,13320,70,x+1);
  for(const key of ['weatherAmount','mist','cloudCover','wind'])maximumSpatialStep=Math.max(maximumSpatialStep,Math.abs(a[key]-b[key]));
  assert(a.wetness>=WET_CLIMATE.minimum&&a.cloudCover>=.9&&a.warmth===0);
}
assert(maximumSpatialStep<.006,'moving east/west cannot step climate');
for(const y of [0,70,250,650,899])assert.equal(countySnowPotential(y),0,'ordinary wet routes do not acquire snow from longitude');
assert.equal(countySnowPotential(COUNTY_SNOWLINE.full),1);
assert.equal(countySnowPotential(1600,{kind:'desert',weight:1}),0,'authored wet badland region is not an arbitrary winter band');
assert.equal(countySnowPotential(1600,{kind:'village',weight:1}),0);
assert(Math.abs(countySnowPotential(1100.001)-countySnowPotential(1099.999))<.00002);

const env=new Environment(new THREE.Scene(),'county-climate');
env.world={county:fixture,surfaceContext:()=>context};
try{
  for(const z of [-74000,-62000,-30000,-8000,0]){
    env.update(0,new THREE.Vector3(0,70,z));env.setState({elapsed:13320,snowBlend:null});
    assert.equal(env.state.snowBlend,0);assert.equal(env.state.seasonSource,'county-altitude');
  }
  env.update(1/60,new THREE.Vector3(0,1600,0));
  assert(env.state.snowBlend>0&&env.state.snowBlend<.002,'entering alpine air begins a continuous snow transition');
  let previous=env.state.snowBlend,maximumSnowStep=0;
  for(let i=0;i<7200;i++){env.update(1/60,new THREE.Vector3(0,1600,0));maximumSnowStep=Math.max(maximumSnowStep,Math.abs(env.state.snowBlend-previous));previous=env.state.snowBlend;}
  assert(env.state.snowBlend>.99);assert(maximumSnowStep<.002);
  env.update(0,new THREE.Vector3(0,70,0));const before=env.state.snowBlend;env.update(1/60,new THREE.Vector3(0,70,0));
  assert(before-env.state.snowBlend<.002,'leaving alpine ground also blends');
  env.setState({snowBlend:.88666});assert.equal(env.state.snowBlend,.88666,'explicit audit state can reproduce baseline snow without changing native climate');
  env.update(.1,new THREE.Vector3(0,70,0));assert.equal(env.state.snowBlend,.88666);
  env.setState({snowBlend:null});assert.equal(env.state.snowBlend,0,'native climate resumes when audit override is cleared');
}finally{env.dispose();}

// Actual county integration: find exposed ground below a production deck,
// away from the crossing's lower road and the concrete pier footprints.
const county=readAtlas(),real=createCountySurfaceContext(county),examples=[];
for(const r of county.manifest.roads){
  if(examples.length>=3)break;
  for(let i=r.start;i<r.start+r.count-1;i++){
    const a=i*8,b=a+8;if(!(county.points[a+6]&4))continue;
    const x=(county.points[a]+county.points[b])/2,z=(county.points[a+2]+county.points[b+2])/2;
    const ground=county.grade(x,z,county.terrainAt(x,z)),top=(county.points[a+1]+county.points[b+1])/2+.055;
    if(top-ground<6)continue;
    const d=real.clearance(x,z,{height:1,groundY:ground});
    if(d>1&&county.excludes(x,z,.1)){
      assert(real.excludes(x,z,{height:top-ground+2,groundY:ground}));
      examples.push({road:r.id,x,z,ground,deck:top,grassClearance:d});break;
    }
  }
}
assert(examples.length>=3,'actual county contains verified ground-cover gaps beneath at least three deck segments');
const result={passed:true,checks:['ground/deck surface selection','plant-height clearance','pier footing preservation','material classes','bounded caches','smooth 2D climate','authored highland snow','QA climate replay','actual county bridge gaps'],maximumSpatialStep,examples,contextBudget:COUNTY_SURFACE_BUDGET};
fs.mkdirSync('artifacts/fidelity-execution-2026-11-04',{recursive:true});
fs.writeFileSync('artifacts/fidelity-execution-2026-11-04/agent-02-tests.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
