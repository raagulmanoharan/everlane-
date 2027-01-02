import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {westReach,PORTAL_EAST,PORTAL_WEST} from '../src/west-reach.js';
import {westBore,releaseReach} from '../src/west-reach-scenery.js';
import {COCKPIT_VIEW,createDrivingCameras} from '../src/cameras.js';
import {createDriver} from '../src/driver.js';

const county=readAtlas(),route=westReach(county);
const world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64,
  stoneTexture:null,rockTexture:null,mossMap:null
});
const bore=westBore(world,route);
bore.updateMatrixWorld(true);
const solids=bore.children.filter(m=>!m.material.transparent);
const car=new T.Group(),camera=new T.PerspectiveCamera(70,21/9,.045,48000);
const rig=createDrivingCameras(camera,world,{}),ray=new T.Raycaster(),point=new T.Vector3();
let sightlines=0,maxStep=0;
function clear(p,label){
  ray.ray.origin.copy(camera.position);
  ray.ray.direction.subVectors(p,camera.position);
  ray.far=ray.ray.direction.length();
  ray.ray.direction.normalize();
  assert.equal(ray.intersectObjects(solids,false).length,0,label);
  sightlines++;
}
function frame(i,lane,direction,yaw,pitch,advance=0,snap=true){
  const p=route.station(i,lane,advance),q=route.station(i+direction,lane);
  car.position.set(p.x,p.y,p.z);
  car.rotation.set(Math.atan((q.y-p.y)/Math.abs(q.s-p.s)),p.yaw+(direction>0?Math.PI:0),0,'YXZ');
  if(snap)rig.setMode('third-person',{immediate:true});
  rig.update(1/60,car,car.position,yaw,pitch,15);
  const label=[i,lane,direction,yaw,pitch,advance].join(' ');
  clear(point.copy(car.position).setY(p.y+1.2),'Lining blocks cabin '+label);
  if(snap){
    assert.ok(camera.position.distanceTo(car.position)>2.6,'Camera collapsed onto car '+label);
    for(const x of [-1,1])for(const y of [-1,1])
      clear(point.set(x,y,-1).unproject(camera),'Near plane cuts arch '+label);
  }
  if(yaw===0&&pitch===.025){
    const radius=Math.hypot(camera.position.x-p.x,camera.position.z-p.z);
    const full=6-.10*T.MathUtils.smoothstep(15,4,37);
    assert(Math.abs(radius-full)<.001,'Tunnel must leave the full chase boom clear '+label);
  }
}
// Test against the rendered vault, ribs and service lamps, independently
// of the clearance model. Include the high orbit at both portals.
for(const i of [PORTAL_WEST,133,PORTAL_EAST]){
  for(const lane of [-2.35,2.35])for(const direction of [-1,1]){
    for(const yaw of [-1.57,-.82,0,.82,1.57])for(const pitch of [.025,-1.15])
      frame(i,lane,direction,yaw,pitch);
  }
}
for(const [i,dir] of [[PORTAL_WEST,1],[PORTAL_EAST,-1]]){
  const previous=new T.Vector3();
  for(let step=0;step<=112;step++){
    frame(i,2.35,dir,dir*1.57,.025,dir*(24-step*.25),step===0);
    point.subVectors(camera.position,car.position);
    if(step)maxStep=Math.max(maxStep,point.distanceTo(previous));
    previous.copy(point);
  }
}
assert.ok(maxStep<.3,'Sudden retraction at portal '+maxStep);
releaseReach(bore);

// Use the fitted driver's jacket, with the head hidden as it is in the car.
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const bytes=readFileSync('public/assets/anonymous-driver/model.glb');
const asset=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const {steering}=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json'));
const cabin=new T.Group(),eyeCam=new T.PerspectiveCamera(70,16/9,.045,48000);
const driver=await createDriver({camera:eyeCam,cabin,steering,asset});
const view=createDrivingCameras(eyeCam,world,{driverEye:driver.eye});
cabin.updateMatrixWorld(true);
const jacket=driver.root.getObjectByName('Mesh'),collar=[];
const {skinIndex}=jacket.geometry.attributes;
for(let i=0;i<skinIndex.count;i++){
  if(jacket.skeleton.bones[skinIndex.getX(i)].name!=='Bip01_Spine2')continue;
  jacket.getVertexPosition(i,point).applyMatrix4(jacket.matrixWorld);
  if(point.y>1.07&&Math.abs(point.x-driver.eye.x)<.11)collar.push(point.clone());
}
assert.ok(collar.length>100,'Missing collar mesh');
for(const yaw of [-1.75,-.82,0,.82,1.75])for(const pitch of [-.88,-1.05,-1.15]){
  view.update(0,cabin,cabin.position,yaw,pitch);
  for(const p of collar){
    point.copy(p).project(eyeCam);
    assert.ok(Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1,
      'Exposed neck opening '+[yaw,pitch]);
  }
  if(yaw===0){
    point.fromArray(steering.pivot).project(eyeCam);
    assert.ok(Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1,'Lost steering wheel');
  }
}
view.update(0,cabin,cabin.position,0,COCKPIT_VIEW.pitch);
assert.ok(eyeCam.position.equals(driver.eye),'Normal driving eye changed');
console.log({sightlines,maxStep,collarVertices:collar.length});
