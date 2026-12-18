import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {localPoint,sitePoint} from '../src/authored-sites.js';
import {nearestJourney} from '../src/authored-journeys.js';
import {withinShoulder} from '../src/road-corridor.js';
import {createPhysics} from '../src/physics.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
import {createCaretakerCoast,caretakerStart,ferryCourse} from '../src/caretaker-coast.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county),
  authoredSiteInstances:new Map()
});
const p=world.authored().plan('keeper_pier');
const start=caretakerStart(world),q=nearestJourney(p,start.x,start.z,{worldSpace:true});
assert.equal(q.edge,'main');
assert.ok(Math.abs(q.surfaceY-start.y)<.01&&q.distance<2);
assert.ok(withinShoulder(world,start));
assert.equal(world.waterAt(start.x,start.z),false);
const config=roadSedanConfig(JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
const car=await createPhysics(world,start.x,start.z,config,{deferRecovery:true});
const brake=new Set(['handbrake']),gas=new Set(['gas']);
try{
  car.body.setRotation({x:0,y:Math.sin(start.yaw/2),z:0,w:Math.cos(start.yaw/2)},true);
  for(let i=0;i<180;i++)car.step(1/60,brake);
  assert.equal(car.recovery.pending,false);
  const rest=car.body.translation();
  assert.ok(Math.hypot(start.x-rest.x,start.z-rest.z)<.35);
  for(let i=0;i<110;i++)car.step(1/60,gas);
  assert.equal(car.recovery.pending,false);
  const pullAway=car.body.translation();
  assert.ok(nearestJourney(p,pullAway.x,pullAway.z,{worldSpace:true}).s>q.s+1);
}finally{car.dispose();}

// Shoulder to cottage, including all four corners of the parking space.
for(let z=-71.99;z<-65;z+=.25)for(const x of [26.4,29.7,33.57]){
  const point=sitePoint(p,x,z);
  assert.ok(withinShoulder(world,{...point,y:p.y+.5}));
  assert.ok(Math.abs(world.groundHeightAt(point.x,point.z)-p.y)<.05);
}

// Pull in from the through street at walking pace using regular steering,
// braking and wheel contact. No recovery or off-road exception for the bay.
world.placeModules();
const approach=sitePoint(p,58,-66.2);
const visitor=await createPhysics(world,approach.x,approach.z,config,{deferRecovery:true});
try{
  const {clamp,smoothstep}=THREE.MathUtils;
  visitor.body.setRotation({x:0,y:0,z:0,w:1},true);
  for(let i=0;i<120;i++)visitor.step(1/60,brake);
  for(let i=0;i<760;i++){
    const a=visitor.body.translation(),r=visitor.body.rotation(),look=5.1;
    const {x}=localPoint(p,a.x,a.z);
    if(x<30.5){visitor.step(1/60,brake);continue;}
    const target=sitePoint(p,x-look,-66.2-4.65*smoothstep(57-x+look,0,22));
    const yaw=Math.atan2(2*(r.w*r.y+r.x*r.z),1-2*(r.x*r.x+r.y*r.y));
    const turn=Math.atan2(a.x-target.x,a.z-target.z)-yaw;
    const speedError=Math.min(4,Math.sqrt(4*(x-30.5)))-Math.abs(visitor.speed());
    visitor.step(1/60,{gas:clamp(speedError*.6+.06,0,.6),brake:clamp(-speedError*.9,0,1),
      handbrake:0,reverse:0,steering:clamp(-Math.atan(5.4*Math.sin(turn)/look)/.51,-1,1)});
  }
  assert.equal(visitor.recovery.pending,false);
  const a=visitor.body.translation(),bay=localPoint(p,a.x,a.z);
  assert.ok(Math.hypot(bay.x-30,bay.z+70.7)<1.25,'parked at '+JSON.stringify(bay));
  assert.ok(Math.abs(visitor.speed())<.08);
}finally{visitor.dispose();}

// The whole vessel, not only its origin, stays in real water. No clipping
// into the lighthouse island or the far side of the basin.
for(let i=0;i<73;i+=.25){
  const {x,z,yaw,visibility}=ferryCourse(i);
  if(!visibility)break;
  for(const dx of [-3.65,3.65])for(const dz of [-11,12.5]){
    const w=sitePoint(p,x+dx*Math.cos(yaw)+dz*Math.sin(yaw),z-dx*Math.sin(yaw)+dz*Math.cos(yaw));
    assert.equal(world.waterLevelAt(w.x,w.z),p.y+p.waterLayout.level);
  }
}

const scene=new THREE.Scene(),coast=createCaretakerCoast({scene,world});
let garden,roots,released=false;
world.undergrowth={
  populateGarden(w,group,points){
    assert.equal(garden,undefined,'reuse the fixed garden on re-entry');
    assert.equal(w,world);
    garden=group;roots=points;
  },
  release(group){assert.equal(group,garden);released=true;}
};
coast.update(1,start,{});
assert.equal(scene.children.length,0);
const group=new THREE.Group();
world.authoredSiteInstances.set(p.id,{plan:p,group});
coast.update(0,start,{},0);
const castOff=coast.state.ferry;
coast.update(1,start,{},14);
assert.deepEqual(coast.state.ferry,castOff);
assert.equal(group.userData.practicalLights.length,2);
assert.equal(garden.parent,scene);
assert.equal(roots.filter(t=>t.kind==='shrub').length,11);
for(const point of roots){
  const {x,z}=localPoint(p,point.x,point.z);
  assert.ok(z<-73.5&&z>-80.65&&Math.abs(x-34)>1.26,'keep path and parking clear of planting');
}
let calls=0,triangles=0;
const transform=new THREE.Matrix4(),bounds=new THREE.Box3();
scene.traverse(o=>{
  if(!o.isMesh)return;
  calls++;
  triangles+=o.geometry.index.count/3*(o.isInstancedMesh?o.count:1);
  if(!o.isInstancedMesh)return;
  o.geometry.computeBoundingBox();
  for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,transform);bounds.copy(o.geometry.boundingBox).applyMatrix4(transform);
    const {min,max}=bounds;
    if(max.y<.17||min.y>2||max.z>-34||min.x>52)continue;
    // Even the corners of the sedan must miss pillars, signs and shrubs
    // when the car is at either limit of the existing drivable shoulder.
    const dx=Math.max(0,min.x-24,24-max.x),dz=Math.max(0,min.z+54,-54-max.z);
    assert.ok(Math.hypot(dx,dz)>6.75+2.57,'quay overhang at '+min.toArray());
    assert.ok(max.z<-72.25-2.57||min.z>-57.75+2.57,'street overhang at '+min.toArray());
  }
});
assert.ok(calls<=12&&triangles<14000);
const camera=new THREE.PerspectiveCamera(60,16/9,.045,48000);
const model=new THREE.Object3D();
model.position.set(start.x,start.y-.33,start.z);model.rotation.y=start.yaw;
for(const aspect of [4/3,16/9,21/9])for(const u of [0,.5,1]){
  camera.aspect=aspect;
  coast.update(0,start,{},14+u*3);
  coast.frame(camera,model,u);
  const ship=coast.state.ferry;
  const hull=new THREE.Vector3(ship.x,ship.y,ship.z).project(camera);
  const roof=model.localToWorld(new THREE.Vector3(0,1.56,0)).project(camera);
  const light=sitePoint(p,14,79);
  assert.ok(new THREE.Vector3(light.x,p.y+68,light.z).project(camera).y<.96);
  assert.ok(hull.x<roof.x-.29&&hull.x>-.88&&Math.abs(hull.y)<.7);
  for(const x of [-.97,.97])for(const z of [-2.4,2.4]){
    const wheel=model.localToWorld(new THREE.Vector3(x,.33,z)).project(camera);
    assert.ok(Math.abs(wheel.x)<.97&&Math.abs(wheel.y)<.71,'keep tyre clear of subtitles '+wheel.y);
  }
}
assert.notDeepEqual(coast.state.ferry,castOff);
coast.update(1,start,{},30);
const finish=coast.state.ferry;
coast.update(0,start,{});
assert.deepEqual(coast.state.ferry,finish);
for(let i=0;i<47;i++)coast.update(1,start,{});
assert.equal(coast.state.ferry,null);
world.authoredSiteInstances.clear();
coast.update(1,start,{});
assert.equal(scene.children.length,0);
world.authoredSiteInstances.set(p.id,{plan:p,group:new THREE.Group()});
coast.update(1,start,{});
assert.equal(coast.state.ferry,null);
coast.update(0,start,{},0);
assert.deepEqual(coast.state.ferry,castOff);
coast.dispose();
assert.equal(scene.children.length,0);
assert.ok(released);
console.log('Lantern Quay · launch, Jolt drive, parking, harbour stream, ferry and camera passed',{calls,triangles});
