// Rehearse actual GLBs at the measured turnout without a GPU. The mirror
// renderer is inert, but its aperture and eye calculations are the live ones.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createDriver} from '../src/driver.js';
import {createDrivingCameras} from '../src/cameras.js';
import {fitVehicleMirrors} from '../src/vehicle-fit.js';
import {createCabinMirrors} from '../src/mirrors.js';
import {bindCharacter} from '../src/narrative/character.js';
import {createPassenger} from '../src/narrative/passenger.js';
import {createEncounter} from '../src/narrative/passenger-encounter.js';
import {passengerSight} from '../src/narrative/passenger-cabin.js';
import {createTurnouts} from '../src/narrative/turnouts.js';
import {safeDoorPath} from '../src/narrative/places.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
async function asset(name){
  const b=readFileSync('public/assets/'+name+'.glb');
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
}
const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const sites=createTurnouts(world,true),site=sites.entry('greywater'),stop=site.stop;
const V=(...a)=>new T.Vector3(...a);
const {scene:cabin}=await asset('uploaded-car');
const body=cabin.getObjectByName('Vehicle_Body'),glass=cabin.getObjectByName('Weather_Glass');
body.material.side=glass.material.side=T.DoubleSide;
const bodyIndex=body.geometry.index,glassIndex=glass.geometry.index;
const model=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json'));
fitVehicleMirrors(model);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(76,16/9,.095,48000);
scene.add(cabin);camera.coordinateSystem=T.WebGPUCoordinateSystem;
const driver=await createDriver({cabin,camera,steering:model.steering,asset:await asset('anonymous-driver/model')});
const drivingCameras=createDrivingCameras(camera,world,{driverEye:driver.eye});
const realMirrors=createCabinMirrors({surfaces:model.surfaces,cabin,camera,scene,
  renderer:{coordinateSystem:camera.coordinateSystem,autoClear:true,autoClearColor:true,
    autoClearDepth:true,autoClearStencil:true,getRenderTarget(){},setRenderTarget(){},render(){}},
  surface(def,geometry,material,offset){
    const mesh=new T.Mesh(geometry,material),mount=new T.Group();
    mount.position.fromArray(def.center).addScaledVector(V().fromArray(def.normal),offset);
    mount.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(
      V().fromArray(def.u),V().fromArray(def.v),V().fromArray(def.normal)));
    mount.add(mesh);cabin.add(mount);return {mesh};
  }
});
const children=scene.children.length;
function assertWindow({man,bone}){
  const mesh=man.getObjectByName('Details'),p=V(),crown=V(0,-Infinity,0);
  man.updateWorldMatrix(true,true);
  for(let i=0;i<mesh.geometry.attributes.position.count;i++){
    mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);
    if(p.y>crown.y)crown.copy(p);
  }
  for(const target of [crown,bone('LEyeBlinkTop'),bone('REyeBlinkTop')]){
    const ray=new T.Raycaster(camera.position,target.clone().sub(camera.position).normalize(),0,
      target.distanceTo(camera.position));
    const pane=ray.intersectObject(glass)[0];
    assert.ok(pane&&pane.faceIndex>=70&&pane.faceIndex<74,'roof rail cuts the face');
    assert.ok(!ray.intersectObject(body).length,'window frame occludes head');
  }
}
function assertRoof({man,bone},id){
  const head=cabin.worldToLocal(bone('Head'));
  const above=cabin.localToWorld(V(Math.max(-.632,head.x),1.72,head.z));
  const roof=new T.Raycaster(above,V(0,-1,0)).intersectObject(body)
    .find(hit=>hit.point.y>cabin.position.y+1.25);
  assert.ok(roof);
  man.updateWorldMatrix(true,true);
  for(const name of ['Mesh_1','Details']){
    const crown=new T.Box3().setFromObject(man.getObjectByName(name),true).max.y;
    assert.ok(crown<roof.point.y,id+' '+name+' above roof by '+(crown-roof.point.y));
  }
}
function assertGrip({bone}){
  const p=cabin.getObjectByName('Nearside lap and shoulder belt').geometry.attributes.position;
  const tongue=V();
  for(let j=p.count-8;j<p.count;j++)tongue.addScaledVector(V().fromBufferAttribute(p,j),.125);
  const finger=cabin.worldToLocal(bone('R_Finger21'));
  assert.ok(finger.distanceTo(tongue)<.039,'buckle moved outside the fingers');
}
function assertLatched(belt){
  const g=body.geometry,b=belt.geometry.attributes.position,p=V(),near=V();
  let gap=Infinity;
  for(const face of [5394,5395]){
    const tab=new T.Triangle(...[0,1,2].map(j=>cabin.worldToLocal(body.localToWorld(
      V().fromBufferAttribute(g.attributes.position,g.index.getX(face*3+j))))));
    for(let j=b.count-8;j<b.count;j++){
      p.fromBufferAttribute(b,j);
      gap=Math.min(gap,tab.closestPointToPoint(p,near).distanceTo(p));
    }
  }
  assert.ok(gap<.006,'belt tongue above the red receiver by '+gap);
}
function assertEnvelope({man,frame}){
  // Visit exactly the shapes used in the live mirror test. A single
  // uncovered shoe, clasp or bag corner invalidates this camera check.
  const bounds=[];
  const sight=passengerSight(cabin,camera,{seesVolume(shape){bounds.push(shape);return false;}});
  sight.seated(frame,.1);sight.seated(frame,.1);
  assert.ok(bounds.length,'default driving eye cannot lose sight');
  const inverse=cabin.matrixWorld.clone().invert(),p=V();
  for(const root of [man,cabin.getObjectByName('Nearside lap and shoulder belt')]){
    root.updateWorldMatrix(true,true);
    root.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      const matrix=new T.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld);
      for(let i=0;i<mesh.geometry.attributes.position.count;i++){
        mesh.getVertexPosition(i,p).applyMatrix4(matrix);
        if(!bounds.some(shape=>shape.containsPoint(p)))
          assert.fail(mesh.name+' outside sight check at '+p.toArray().join(', '));
      }
    });
  }
}
async function rehearsal({id='photographer',resume=false,force=true,hour=false}={}){
  const character=bindCharacter(id,await asset('narrative/people/'+id),hour);
  const head=character.man.getObjectByName('Bip01_Head');
  const inverseBind=head.getWorldQuaternion(new T.Quaternion()).invert();
  const status={id,phase:'loading'},offer={id,site,force,resume};
  const frame={dt:1/60,active:true,mode:'cockpit',speed:0,grounded:true,position:cabin.position,heading:site.heading};
  const foley=[],samples=[];
  const state={load:0,clear:true,reflection:false};
  const mirrors={left:realMirrors.left,seesVolume(shape){
    return state.reflection&&shape.isSphere||realMirrors.seesVolume(shape);
  }};
  const actor=createEncounter({flags:{v7:hour},world,scene,cockpit:{cabin,mirrors},camera,
    physics:{vehicle:{setPassengerLoad(kg){state.load=kg;}}},
    sound:{fx(name){foley.push(name);}},character,offer,status,
    safeDoorPath:(...args)=>state.clear&&safeDoorPath(...args)
  });
  const bone=name=>character.man.getObjectByName('Bip01_'+name).getWorldPosition(V());
  function gazeAngle(){
    const eye=bone('LEyeBlinkTop').lerp(bone('REyeBlinkTop'),.5);
    const face=V(0,0,-1).applyQuaternion(head.getWorldQuaternion(new T.Quaternion()).multiply(inverseBind));
    return face.angleTo(camera.position.clone().sub(eye));
  }
  const side=()=>view(1.5,-.29);
  function view(yaw=0,pitch=-.248,refresh=true){
    frame.mode='cockpit';
    drivingCameras.reset();
    drivingCameras.update(.016,cabin,cabin.position,yaw,pitch);
    if(refresh)realMirrors.update('cockpit');
  }
  function park(offset=0){
    cabin.position.set(stop.x,stop.y-.02,stop.z);
    cabin.rotation.set(0,site.heading,0);cabin.translateZ(offset);
    view();
  }
  function tick(){
    if(hour)frame.seconds=frame.dt;
    const eye=camera.position.clone(),car=cabin.position.clone();
    const start=performance.now();
    if(actor.retired)return actor.retire(frame);
    actor.update(frame);samples.push(performance.now()-start);
    assert.ok(eye.equals(camera.position)&&car.equals(cabin.position),'gameplay must own eye and car');
    if(status.visible)assert.ok(bone('Head').distanceTo(cabin.position)<520,'lost local coordinate frame');
    return false;
  }
  function run(seconds,changes={}){
    Object.assign(frame,changes);
    for(let i=0;i<Math.round(seconds/frame.dt);i++)if(tick())return true;
    return false;
  }
  function until(phase,age=0){
    for(let i=0;i<1800;i++){
      if(status.phase===phase&&status.age>=age)return;
      tick();
    }
    assert.fail('Expected '+phase+', got '+JSON.stringify(status));
  }
  function close(){
    actor.dispose();actor.dispose();
    assert.equal(state.load,0);
    assert.equal(scene.children.length,children);
    assert.equal(body.geometry.index,bodyIndex);assert.equal(glass.geometry.index,glassIndex);
    assert.equal(realMirrors.left.parent,cabin);
    assert.equal(cabin.getObjectByName('Nearside lap and shoulder belt'),undefined);
    assert.equal(cabin.getObjectByName('Warm breath on nearside glass'),undefined);
    assert.equal(cabin.getObjectByName('West Reach · nearside hinge'),undefined);
  }
  park();if(resume)actor.resume();
  return {status,frame,state,actor,foley,samples,man:character.man,bone,gazeAngle,view,side,park,tick,run,until,close};
}

// V7 has no automated approach. Only two continuous seconds in a
// clear parked pose may hold the brake. A spoken memory has no drop-off.
for(const [id,kg] of [['fisherman',79],['teacher',64]]){
  const r=await rehearsal({hour:true,id});
  r.run(2.2,{dt:.01,speed:2});
  assert.equal(r.status.phase,'waiting');
  assert.equal(r.status.pullIn,undefined);
  r.state.clear=false;
  r.run(2.1,{speed:0});
  assert.equal(r.status.phase,'waiting');
  r.run(.01,{collision:true});
  r.state.clear=true;
  r.run(1.99,{collision:false});
  assert.equal(r.status.phase,'waiting');
  r.tick();
  assert.equal(r.status.phase,'entry');
  r.run(7.9,{dt:.05});
  assert.equal(r.status.phase,'riding');
  assert.equal(r.state.load,kg);
  assert.ok(!r.man.getObjectByName('Case').visible);
  r.run(.25,{speed:8,mode:'third-person',presence:.5});
  assert.equal(r.state.load,kg/2);
  r.close();
  const resume=await rehearsal({hour:true,id,resume:true});
  assert.equal(resume.state.load,kg);
  resume.close();
}
{
  const rider=createPassenger({});
  const pending=rider.ready({id:'photographer',site});
  assert.equal(rider.status.phase,'loading');
  rider.reset();
  await pending;
  assert.equal(rider.status.phase,'idle','late import resurrected rider');
  rider.dispose();
}
{
  const p=await rehearsal({force:false});
  p.run(.2);
  assert.equal(p.status.phase,'missed','slow load must not appear at the door');
  p.close();
}
{
  const p=await rehearsal({force:false});
  p.park(165);p.run(.5,{speed:19});
  assert.equal(p.status.phase,'waiting');
  p.park(31);p.run(1.65,{speed:6});
  assert.ok(p.bone('R_Hand').y-site.y>1.45,'hand not raised');
  const palm=cabin.worldToLocal(p.bone('R_Finger22')),head=cabin.worldToLocal(p.bone('Head'));
  assert.ok(palm.y>1.62&&head.x-palm.x>.24,'hail hidden against the face');
  p.run(3);
  assert.ok(p.bone('R_Hand').y-site.y<1.1,'second wave');
  p.park(16);p.run(1.65,{speed:3});
  assert.ok(p.bone('R_Hand').y-site.y>1.45,'no second appeal as the driver draws near');
  p.park(-24);p.run(.2);
  assert.equal(p.status.phase,'missed');
  assert.ok(p.man.parent,'passing must not despawn somebody in view');
  assert.equal(p.foley.length,0);
  p.close();
}
{
  const p=await rehearsal();
  p.state.clear=false;p.run(3);
  assert.equal(p.status.phase,'waiting','blocked door');
  p.state.clear=true;p.run(3,{speed:1});
  p.run(1.9,{speed:0});assert.equal(p.status.phase,'waiting');
  p.run(1,{collision:true,unsafe:true});
  p.run(1.9,{collision:false,unsafe:false});
  assert.equal(p.status.phase,'waiting','stop after impact must be sustained');
  p.close();
}
for(const [phase,t] of [['approach',.85],['asking',1.2],['entry',1.1],['entry',3.04]]){
  const p=await rehearsal();p.until(phase,t);
  const before=p.bone('Head');
  p.run(.1,{speed:1.2,driving:true});
  assert.equal(p.status.phase,'missed');
  assert.ok(p.bone('Head').distanceTo(before)<.31);
  assert.equal(p.state.load,0);
  p.park(-6.5);p.side();p.run(8);
  assert.ok(p.bone('Head').distanceTo(V(site.x,site.y+1.5,site.z))<.3,'rider followed moving car');
  assert.ok(p.bone('R_Hand').y-site.y<1.1,'abort must not repeat the hail');
  assert.ok(!p.foley.includes('buckle'));
  assert.equal(body.geometry.index,bodyIndex);
  p.close();
}
{
  const p=await rehearsal();p.view(1.5,-.19);p.until('asking',1.28);
  const head=cabin.worldToLocal(p.bone('Head'));
  assert.ok(head.x<-.96&&head.y<1.31,'bend toward the nearside window');
  assertWindow(p);
  p.until('entry',2.42);
  assert.ok(p.status.angle>1&&p.status.angle<1.12);
  assert.equal(bodyIndex.count-body.geometry.index.count,1183*3);
  assert.equal(glassIndex.count-glass.geometry.index.count,12);
  assert.notEqual(realMirrors.left.parent,cabin);
  p.until('entry',3.9);
  assert.equal(p.state.load,71);
  // The sitter is committed. Finishing the pull must not freeze the driver.
  p.run(.7,{speed:2,driving:true});
  p.until('riding',.12);
  assert.equal(body.geometry.index,bodyIndex);assert.equal(glass.geometry.index,glassIndex);
  const belt=cabin.getObjectByName('Nearside lap and shoulder belt');
  assert.ok(belt.visible&&belt.geometry.attributes.position.array.every(Number.isFinite));
  assertLatched(belt);
  assert.ok(p.man.getObjectByName('Case').visible&&p.man.getObjectByName('Reflex').visible);
  assert.deepEqual(p.foley.filter(id=>['hinge','door','seat','buckle'].includes(id)),['hinge','seat','door','buckle']);
  for(const side of ['L','R']){
    const ankle=cabin.worldToLocal(p.bone(side+'_Foot'));
    assert.ok(ankle.y>.4&&ankle.y<.45&&ankle.z<-.55);
  }
  // Check the actual prop-fitted skeleton. A later bag/SLR override used
  // to erase all shoulder movement even when the pose input was correct.
  const heights=[];
  for(let i=0;i<102;i++){
    p.run(1/60,{speed:11,driving:false});
    heights.push(cabin.worldToLocal(p.bone('R_Clavicle')).y);
  }
  const excursion=Math.max(...heights)-Math.min(...heights);
  const peaks=heights.filter((h,i)=>h>heights[i-1]&&h>heights[i+1]).length;
  console.log('Seated shoulder, first 1.7s',{millimetres:Math.round(1000*excursion),peaks});
  assert.ok(peaks>=3&&excursion>.008&&excursion<.055,'check shivering after prop fitting');
  assertLatched(belt);
  p.run(7.3);
  p.side();p.run(1.55,{look:'driver',speaking:true});
  assert.ok(p.gazeAngle()<.155,'B10 misses the driver');
  p.run(5,{exit:true,look:'window',speaking:false});
  assert.equal(p.status.phase,'riding','watched left view');
  p.side();p.view(0,-.248,false);p.run(3);
  assert.equal(p.status.phase,'riding','a stale real mirror still contains the passenger');
  p.view();p.run(3,{mode:'third-person'});
  p.view();p.run(3,{transitioning:true});p.frame.transitioning=false;
  p.state.reflection=true;p.run(3);
  p.state.reflection=false;p.run(1.9);p.actor.interrupt();p.run(1);
  p.side();p.run(.1);p.view();p.run(1.8);p.run(.5,{unsafe:true});
  p.run(1.9,{unsafe:false});
  assert.equal(p.status.phase,'riding','brief hidden views cannot be accumulated');
  p.run(.5);
  assert.equal(p.status.phase,'departed');
  assert.equal(p.status.exitStyle,'unseen');
  assert.equal(p.foley.filter(x=>x==='shutter').length,1);
  assert.equal(p.foley.filter(x=>x==='door').length,1);
  assert.equal(belt.parent,null);assert.equal(p.man.parent,null);
  assert.ok(cabin.getObjectByName('Warm breath on nearside glass').visible);
  p.run(1.4);assert.equal(p.state.load,0);
  assert.equal(p.run(37),true);
  p.close();
}
{
  const p=await rehearsal({resume:true});
  p.side();p.run(48,{exit:true,speed:14,dt:.1});
  assert.equal(p.status.phase,'riding');assert.ok(p.status.requestingStop);
  p.state.clear=false;p.run(3,{speed:0});
  assert.equal(p.status.phase,'riding','refuse obstructed exit');
  p.state.clear=true;p.until('exiting',3);
  p.run(.1,{speed:2});p.until('riding');
  assert.equal(p.state.load,71,'drive away during attempted exit');
  p.run(.1,{speed:0});p.until('departed');
  assert.equal(p.status.exitStyle,'walk');assert.equal(p.state.load,0);
  assert.ok(!p.foley.includes('shutter'));
  assert.ok(p.man.parent,'visible on shoulder after exit');
  assert.ok(p.bone('Head').distanceTo(cabin.position)>2.6);
  p.park(-35);
  assert.equal(p.run(1.7,{mode:'third-person'}),true);
  p.close();
}
const cast=process.argv.includes('--all')?
  ['photographer','fisherman','teacher','reluctant','hitchhiker']:['photographer'];
for(const id of cast){
  const p=await rehearsal({id});
  for(const at of [3.33,3.53,3.81]){
    p.until('entry',at);assertRoof(p,id);
  }
  for(const at of [6.61,7.15,7.64]){
    p.until('entry',at);assertGrip(p);
  }
  p.until('riding');
  assertRoof(p,id);
  p.run(2,{speed:12});
  const start=p.samples.length;
  p.run(30,{speed:12,look:'window',speaking:true});
  const samples=p.samples.slice(start).sort((a,b)=>a-b);
  const q=f=>+samples[Math.floor(f*samples.length)].toFixed(3);
  console.log(id,'Node actor update without GPU in ms',{median:q(.5),p95:q(.95),p99:q(.99),max:q(.99999)});
  p.run(1.63,{exit:true,speaking:false});
  assertEnvelope(p);
  p.run(1.37);
  assert.equal(p.status.exitStyle,'unseen');
  assert.equal(p.foley.includes('shutter'),id==='photographer');
  p.close();
}
console.log('Turnout, pass, clearance, abort, actual rig, belt, mirrors, watched exit, shutter, disposal passed.');
