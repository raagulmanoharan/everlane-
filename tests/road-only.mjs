import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createPhysics} from '../src/physics.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
import {DRIVE_STARTS,driveStartPose} from '../src/drive-starts.js';
import {finishBuild} from '../src/cooperative.js';
import {collisionFootprint,buildCollisionHeights} from '../src/collision-heights.js';
import {ROAD_SHOULDER,withinShoulder,vergeWalls,roadOnly,needsGroundDetail} from '../src/road-corridor.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)
});
assert.ok(roadOnly(world));
assert.equal(collisionFootprint({county:{}},0,0),null);
const start=DRIVE_STARTS.find(s=>s.id==='pine-highway'),pose=driveStartPose(county,start);
const cell=county.cellsNear(pose.x,pose.z,20).find(c=>c.edge===start.road&&c.index===start.index);
const wall=vergeWalls(world,cell)[0];
assert.ok(wall,'test site must have a stone verge');
assert.deepEqual(vergeWalls(world,{...cell,edgePaint:[false,false]}),[]);
assert.deepEqual(vergeWalls(world,{...cell,structure:'deck'}),[]);
assert.deepEqual(vergeWalls(world,{...cell,accessTransition:true}),[]);
for(const site of DRIVE_STARTS){
  const p=driveStartPose(county,site);
  assert.ok(needsGroundDetail(world,p.x,p.z));
  assert.ok(withinShoulder(world,{...p,y:p.y+1}));
}
const config=roadSedanConfig(JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
const car=await createPhysics(world,cell.center.x,cell.center.z,config,{deferRecovery:true});
const {x,y,z}=cell.center;
const p=cell.points[wall.side],q=cell.points[wall.side+2];
const dx=(p[0]+q[0])/2-x,dz=(p[2]+q[2])/2-z,len=Math.hypot(dx,dz);
const nx=dx/len,nz=dz/len;
const lateral=d=>({x:x+nx*d,y:y+1.2,z:z+nz*d});
try{
  assert.ok(car.collisionStreaming.terrainTriangles<1024);
  car.body.setRotation({x:0,y:Math.sin(pose.yaw/2),z:0,w:Math.cos(pose.yaw/2)},true);
  for(let i=0;i<100;i++)car.step(1/60,new Set(['handbrake']));
  // A broadside skid must hit the rendered wall, without triggering a reset.
  car.body.setLinvel({x:nx*13,y:0,z:nz*13},true);
  let peak=0;
  for(let i=0;i<90;i++){
    car.step(1/60,new Set());
    const a=car.body.translation();
    peak=Math.max(peak,(a.x-x)*nx+(a.z-z)*nz);
  }
  assert.ok(peak>len&&peak<len+1.36,'car should hit the verge and stay in front of it, got '+peak);
  assert.equal(car.recovery.pending,false);
  assert.ok(withinShoulder(world,lateral(len+2.7)));
  const safe=car.recovery.lastSafe,builds=car.collisionStreaming.rebuilds;
  // Simulate a launch over the beam. No patch may be built at the landing.
  const field=lateral(len+38);
  field.y=world.heightAt(field.x,field.z)+3;
  assert.ok(!withinShoulder(world,field));
  car.body.setTranslation(field,true);
  car.step(1/60,new Set());
  assert.equal(car.recovery.pending,true);
  assert.equal(car.recovery.reason,'off-road');
  assert.equal(car.collisionStreaming.rebuilds,builds);
  car.completeRecovery();
  for(let i=0;i<65;i++)car.step(1/60,new Set(['handbrake']));
  const returned=car.body.translation();
  assert.equal(car.recovery.count,1);
  assert.equal(car.recovery.pending,false);
  assert.equal(world.driveSurfaceAt(returned.x,returned.z,returned.y)?.edge,cell.edge);
  assert.ok(Math.hypot(returned.x-safe.x,returned.z-safe.z)<.6);
  console.log({peak,halfWidth:len,recovery:car.recovery.reason});
}finally{car.dispose();}

// A continuous slide on the historic open gravel verge must be recoverable
// without a wall, without steering assistance and without a pose teleport.
const historic=county.roads.get(county.manifest.riverOfHills.roadId);
const open=driveStartPose(county,{road:historic.id,index:Math.floor(historic.count/2)},-1);
const slide=await createPhysics(world,open.x,open.z,config,{deferRecovery:true});
try{
  slide.body.setRotation({x:0,y:Math.sin(open.yaw/2),z:0,w:Math.cos(open.yaw/2)},true);
  for(let i=0;i<90;i++)slide.step(1/60,new Set(['handbrake']));
  assert.equal(slide.recovery.pending,false);
  const direction={x:-Math.cos(open.yaw),z:Math.sin(open.yaw)};
  slide.body.setLinvel({x:direction.x*15,y:0,z:direction.z*15},true);
  let shoulder=false;
  for(let i=0;i<90&&!slide.recovery.pending;i++){
    slide.step(1/60,new Set());
    const p=slide.body.translation(),q=county.nearest(p.x,p.z);
    if(q.distance>q.width/2+1&&q.distance<q.width/2+2.5){
      shoulder=true;
      assert.equal(slide.recovery.pending,false,'the gravel shoulder should remain playable');
    }
  }
  assert(shoulder);
  assert(slide.recovery.pending);
  assert.equal(slide.recovery.reason,'off-road');
  const p=slide.body.translation(),q=county.nearest(p.x,p.z);
  const beyond=q.distance-q.width/2;
  assert(beyond>ROAD_SHOULDER&&beyond<ROAD_SHOULDER+.3);
  slide.completeRecovery();
  const back=slide.body.translation(),rotation=slide.body.rotation();
  assert.equal(world.driveSurfaceAt(back.x,back.z,back.y)?.edge,historic.id);
  assert(Math.cos(2*Math.atan2(rotation.y,rotation.w)-open.yaw)>.99,'return facing the original direction');
  console.log({historic:historic.id,beyond,reason:slide.recovery.reason});
}finally{slide.dispose();}

// A sparse patch followed by an intersecting one must fill missing heights
// in their overlap. Compare with a cold build, including both outer columns.
const sample=Object.create(world);
sample.heightAt=(x,z)=>x*.001-z*.002;
const ox=Math.round(x/32)*32,oz=Math.round(z/32)*32;
function grid(cx,span,previous){
  const footprint=collisionFootprint(world,cx,oz);
  footprint.add({points:span.map(([u,v])=>[ox+u,0,oz+v])});
  assert.ok(!footprint.has(-1,0)&&!footprint.has(32,0));
  const vertices=[],faces=[];
  const result=finishBuild(buildCollisionHeights(sample,cx,oz,vertices,previous,footprint,faces));
  assert.ok(result.triangles<2048&&result.triangles>0);
  assert.ok(vertices.every(Number.isFinite)&&faces.every(i=>i>=0&&i<vertices.length/3));
  return {result,vertices,faces};
}
const old=grid(ox,[[-4,-64],[4,64]]);
const span=[[-32,-4],[96,4]];
const warm=grid(ox+32,span,old.result),fresh=grid(ox+32,span);
assert.ok(warm.result.samples<fresh.result.samples);
assert.deepEqual(warm.faces,fresh.faces);
assert.deepEqual(warm.result.heights,fresh.result.heights);
console.log('Passed road-only driving, physical skid, recovery and sparse patch transition.');
