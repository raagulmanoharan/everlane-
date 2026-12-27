// Rehearse the production adapter, sedan, rig and camera at a surveyed
// lay-by. Real geometry and timings, no rasterizer or decoded textures.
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
import {createJoltVehicle,ColliderDesc} from '../src/vehicle-jolt.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
import {createTurnouts,roadStation} from '../src/narrative/turnouts.js';
import {safeDoorPath} from '../src/narrative/places.js';
import {createPassenger} from '../src/narrative/passenger.js';
import {passengerSight} from '../src/narrative/passenger-cabin.js';
import {boardingControls,createBoardingCamera} from '../src/narrative/boarding-shot.js';
import {createDirector} from '../src/narrative/v6-director.js';
import {createEnding} from '../src/narrative/ending.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const fetchAsset=globalThis.fetch;
globalThis.fetch=(url,...args)=>typeof url==='string'&&url.startsWith('/assets/')?
  Promise.resolve(new Response(readFileSync('public'+url))):fetchAsset(url,...args);
function glb(name){
  const b=readFileSync('public/assets/'+name+'.glb');
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
}
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const sites=createTurnouts(world,true,true);
const {scene:cabin}=await glb('uploaded-car'),scene=new T.Scene();
scene.add(cabin);
const body=cabin.getObjectByName('Vehicle_Body'),glass=cabin.getObjectByName('Weather_Glass');
body.material.side=glass.material.side=T.DoubleSide;
const bodyIndex=body.geometry.index,glassIndex=glass.geometry.index;
const camera=new T.PerspectiveCamera(76,16/9,.095,48000);
camera.coordinateSystem=T.WebGPUCoordinateSystem;
const {steering,vehicleConfig}=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json'));
const driver=await createDriver({cabin,camera,steering,asset:await glb('anonymous-driver/model')});
const eyes=createDrivingCameras(camera,world,{driverEye:driver.eye});
const belt=()=>cabin.getObjectByName('Nearside lap and shoulder belt');
const V=(...xyz)=>new T.Vector3(...xyz);
const input=new Set(['gas']);
const updateTimes={photographer:[],stranger:[]};

async function rehearse({id='photographer',mobile=false,resume=false,approach=false,preload=false}={}){
  const site=sites.entry(id==='stranger'?'upland-cut':'afterglow'),{stop}=site;
  const frame={dt:1/30,active:true,mode:'cockpit',speed:0,grounded:true,position:cabin.position,heading:site.heading,
    offer:{site,id,resume,force:!approach}};
  camera.aspect=mobile?9/19.5:16/9;
  const state={kg:0,reflection:false,cuts:[],fx:[],restores:0};
  world.mobile=mobile;
  const passenger=createPassenger({flags:{v6:true},world,camera,scene,cockpit:{cabin,driverEye:driver.eye,mirrors:{seesVolume:()=>state.reflection}},
    physics:{vehicle:{setPassengerLoad(kg){state.kg=kg;}}},sound:{fx(cue){state.fx.push(cue);}}});
  const host=createBoardingCamera({camera,begin:()=>frame.mode,restore:mode=>{state.restores++;frame.mode=mode;},
    cut:mode=>{state.cuts.push(mode);frame.mode=mode;}});
  function park(offset=0){
    cabin.position.set(stop.x,stop.y-.02,stop.z);
    cabin.rotation.set(0,site.heading,0);cabin.translateZ(offset);
    cabin.updateMatrixWorld(true);
  }
  function road(road,index,d,left){
    const {x,y,z,yaw}=roadStation(county,road,index,d,left);
    cabin.position.set(x,y-.02,z);
    frame.heading=yaw;
    cabin.rotation.set(0,yaw,0);cabin.updateMatrixWorld(true);
    return {x,y,z,heading:yaw};
  }
  function tick(){
    const controls=boardingControls(passenger.status,input);
    if(host.shot)assert.ok(controls.has('brake')&&controls.has('handbrake')&&!controls.has('gas'));
    else assert.equal(controls,input);
    if(state.director)state.director.update(frame);
    else{
      const start=performance.now();
      passenger.update(frame);
      updateTimes[id].push(performance.now()-start);
    }
    const status=passenger.status;
    const gaze=host.update(status);
    if(frame.mode==='cockpit'){
      eyes.reset();
      eyes.update(frame.dt,cabin,cabin.position,gaze?.yaw??frame.yaw??0,gaze?.pitch??-.248);
    }
    host.frame(cabin);
    if(id==='photographer'&&status.phase==='entry'&&status.entry>=.99&&status.entry<4.6)
      checkCase(man,status.entry);
    if(host.shot==='profile'){
      const eye=man.getObjectByName('Bip01_LEyeBlinkTop').getWorldPosition(V()).project(camera);
      assert.ok(Math.abs(eye.x)<.86&&Math.abs(eye.y)<.79,'Stranger cropped during '+status.phase);
    }
    // Both tapes must follow the moving metal tongue, including the
    // frames when the passenger pulls the webbing off the jacket.
    const fastening=host.shot==='buckle'||host.shot==='profile'&&status.phase==='entry';
    if(fastening){
      const a=belt().geometry.attributes.position;
      const mean=(i,j)=>V().fromBufferAttribute(a,i).lerp(V().fromBufferAttribute(a,j),.5);
      const clasp=mean(a.count-8,a.count-1);
      if(status.age>=5.98&&status.age<=6.97)checkGrip(man,clasp);
      if(status.age>6.78&&status.age<7.12&&!mobile)checkConsole(man);
      if(host.shot==='buckle'){
        const tip=cabin.localToWorld(clasp.clone()).project(camera);
        assert.ok(Math.abs(tip.y)<.68&&Math.abs(tip.x)<.91,'receiver cropped at '+status.age+' '+tip.toArray());
      }
      for(const end of [24*6,a.count-22]){
        assert.ok(mean(end,end+5).distanceTo(clasp)<.021,'belt detached from clasp');
      }
    }
    if(fastening&&status.age>=6.99&&!state.checkedBelt){
      checkShoulderBelt(man);
      state.checkedBelt=true;
    }
    return status.phase;
  }
  function run(seconds,changes={}){
    Object.assign(frame,changes);
    for(let i=0;i<Math.round(seconds/frame.dt);i++){
      if(tick()==='departed'&&frame.offer)break;
    }
  }
  function close(){
    passenger.dispose();passenger.dispose();
    assert.equal(state.kg,0);assert.equal(belt(),undefined);
    assert.equal(body.geometry.index,bodyIndex);assert.equal(glass.geometry.index,glassIndex);
    assert.equal(scene.getObjectByName('Rider contact frame'),undefined);
  }
  park(approach?160:0);
  if(preload){
    const staged=passenger.preload(id);
    assert.equal(passenger.status.phase,'idle');
    if(preload==='pending')assert.equal(tick(),'loading','an invitation must expose an unfinished preload');
    await staged;
    assert.equal(state.kg,0);
    assert.equal(scene.getObjectByName('Rider contact frame'),undefined);
    tick();
  }else await passenger.ready(frame.offer);
  const man=scene.getObjectByName('Passenger · '+id);
  assert.ok(man);
  return {passenger,frame,state,host,tick,run,park,road,close,man};
}

// Use the same seated motion loop across revisions. Per-tick thread
// timings can quantise to zero, so time whole blocks after warmup.
if(process.argv.includes('--bench')){
  for(const id of ['photographer','stranger']){
    const p=await rehearse({id,resume:true});
    const samples=[];
    const {frame,passenger}=p;
    frame.speed=15;
    frame.dt=1/60;
    for(let block=0;block<12;block++){
      const start=process.threadCpuUsage();
      for(let i=0;i<600;i++){
        frame.look=i<180?'window':i<346?'driver':'down';
        frame.speaking=i>=160&&i<264;
        frame.smile=id==='photographer'&&frame.speaking?1:0;
        frame.pageAge=id==='stranger'?i/60-1.8:-1;
        frame.shutterAge=id==='photographer'?i/60-6.5:-1;
        passenger.update(frame);
      }
      const cpu=process.threadCpuUsage(start);
      if(block>=2)samples.push((cpu.user+cpu.system)/600000);
      assert.equal(passenger.status.phase,'riding');
    }
    p.close();
    samples.sort((a,b)=>a-b);
    console.log(JSON.stringify({id,frames:6000,ms:(samples[4]+samples[5])/2,blocks:samples}));
  }
  process.exit(0);
}

// The upholstered console is higher than the original slot. Check the
// skinned fingers against both the pad and the extended receiver, even
// on the first few frames after the hand lets go.
function checkConsole(man){
  man.updateWorldMatrix(true,true);
  const mesh=man.getObjectByName('Mesh');
  const mat=cabin.matrixWorld.clone().invert();
  const faces=[];
  function append(part,start,end){
    const {index,attributes:{position}}=part.geometry;
    const local=mat.clone().multiply(part.matrixWorld);
    const vertex=i=>V().fromBufferAttribute(position,index.getX(i)).applyMatrix4(local);
    for(let i=start;i<end;i+=3)faces.push([vertex(i),vertex(i+1),vertex(i+2)]);
  }
  append(body,5290*3,5396*3);
  const end=belt().geometry.index.count;
  append(belt(),end-72,end-36);
  const {skinIndex}=mesh.geometry.attributes,point=V(),hit=V();
  const ray=new T.Ray(V(),V(0,-1,0));
  mat.multiply(mesh.matrixWorld);
  for(let i=0;i<skinIndex.count;i++){
    if(!/^Bip01_R_(Finger|Hand)/.test(mesh.skeleton.bones[skinIndex.getX(i)].name))continue;
    mesh.getVertexPosition(i,point).applyMatrix4(mat);
    ray.origin.set(point.x,.85,point.z);
    for(const [a,b,c] of faces){
      if(ray.intersectTriangle(a,b,c,false,hit))assert.ok(point.y>=hit.y-.003,'finger through console');
    }
  }
}

function checkCase(man,t){
  const bag=man.getObjectByName('Case');
  man.updateWorldMatrix(true,true);
  if(t>=3.69){
    const rest=cabin.worldToLocal(bag.getWorldPosition(V()));
    assert.ok(rest.distanceTo(V(-.665,.3955,-.59))<.002,'case missed the footwell');
    if(t===Infinity){
      // Test the actual underside and upholstered floor, independently
      // of the authored case translation. A matching marker can float.
      const a=bag.geometry.attributes.position;
      let contacts=0;
      for(let i=0;i<a.count;i++)if(a.getY(i)<-.068){
        const base=bag.localToWorld(V().fromBufferAttribute(a,i));
        const ray=new T.Raycaster(base.clone().add(V(0,.04,0)),V(0,-1,0));
        const floor=ray.intersectObject(body,false)[0];
        assert.ok(floor&&Math.abs(floor.distance-.04)<.002,'unplanted case base');
        contacts++;
      }
      assert.ok(contacts>=4,'missing case geometry');
    }
  }
  if(t>=1.84&&t<=3.7){
    const bone=name=>bag.worldToLocal(man.getObjectByName('Bip01_R_'+name).getWorldPosition(V()));
    const wrist=bone('Hand'),tip=bone('Finger22'),middle=bone('Finger21');
    assert.ok(middle.z<-.008&&bone('Finger02').z>.008,'thumb on wrong side of case grip at '+t);
    const bend=wrist.clone().sub(bone('Forearm')).angleTo(bone('Finger2').sub(wrist));
    assert.ok(bend<Math.PI/4,'case wrist folded at '+t);
    // The handle lies along local X at y=.098 above a .070 m lid.
    assert.ok(Math.abs(tip.x)<.052&&Math.abs(tip.z)<.023&&tip.y>.072&&tip.y<.098&&
      middle.y>.098&&middle.y<.12,'hand left handle at '+t);
  }
  // The joint centres alone miss the loose thumb and the outer edge
  // of the boot sweeping through the case after the wrist has moved on.
  const mesh=man.getObjectByName('Mesh'),{skinIndex}=mesh.geometry.attributes;
  const intoBag=bag.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  const v=V(),contacts=Array(5).fill(Infinity);
  let left=Infinity;
  for(let i=0;i<skinIndex.count;i++){
    const name=mesh.skeleton.bones[skinIndex.getX(i)].name;
    if(name.startsWith('Bip01_R_Finger')||name.startsWith('Bip01_L_Finger')){
      mesh.getVertexPosition(i,v).applyMatrix4(intoBag);
      const digit=Number(name[14]);
      const dx=Math.max(0,Math.abs(v.x)-.052),dz=Math.max(0,Math.abs(v.z)-.008);
      const dy=Math.max(0,Math.abs(v.y-.098)-.003);
      const gap=Math.hypot(dx,dy,dz);
      if(name.startsWith('Bip01_L_'))left=Math.min(left,gap);
      else contacts[digit]=Math.min(contacts[digit],gap);
      if(Math.abs(v.x)<.071&&Math.abs(v.z)<.037)assert.ok(v.y>.07,'finger through case lid at '+t);
    }else if(/_(Foot|Calf)$/.test(name)){
      mesh.getVertexPosition(i,v).applyMatrix4(intoBag);
      assert.ok(Math.abs(v.x)>.083||Math.abs(v.y)>.07||Math.abs(v.z)>.043,'boot in case at '+t);
    }
  }
  // Both hands share the handle briefly. Test each side through the
  // overlap so an early drop cannot hide in a test of the right alone.
  if(t<=1.71)assert.ok(left<.004,'left hand dropped case at '+t);
  if(t>=1.64&&t<=3.7)assert.ok(Math.min(...contacts)<.004,'right hand missed case at '+t);
  if(t>=1.84&&t<=3.7)assert.ok(contacts.every(gap=>gap<.005),'loose case grip at '+t+' '+contacts);
  if(t>=3.95)assert.ok(contacts.every(gap=>gap>.018),'case still held after release');
}

function checkGrip(man,clasp){
  const bone=name=>cabin.worldToLocal(man.getObjectByName('Bip01_R_'+name).getWorldPosition(V()));
  const wrist=bone('Hand');
  const bend=wrist.clone().sub(bone('Forearm')).angleTo(bone('Finger2').sub(wrist));
  assert.ok(bend<Math.PI/3,'wrist folded back over the belt');
  const thumb=bone('Finger02'),index=bone('Finger12');
  assert.ok(thumb.distanceTo(clasp)<.034&&index.distanceTo(clasp)<.034,'loose belt grip');
  assert.ok(thumb.sub(clasp).dot(index.sub(clasp))<0,'tab outside the pinch');
}

// Signed gaps to the trousers, measured vertically in the cabin. A heel
// on the lap can still leave all four fingertips suspended or embedded.
function checkRestingHands(man,clearance=.007){
  man.updateWorldMatrix(true,true);
  const mesh=man.getObjectByName('Mesh'),{index,attributes:{skinIndex}}=mesh.geometry;
  const toCar=cabin.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  const names=Array.from({length:skinIndex.count},(_,i)=>mesh.skeleton.bones[skinIndex.getX(i)].name);
  const vertex=i=>mesh.getVertexPosition(i,V()).applyMatrix4(toCar);
  const ray=new T.Ray(V(),V(0,-1,0)),hit=V();
  for(const side of ['Bip01_L_','Bip01_R_']){
    const gaps=new Map(['Hand','Finger12','Finger22','Finger32','Finger42'].map(n=>[side+n,Infinity]));
    const points=[];
    for(const [i,name] of names.entries())if(gaps.has(name))points.push([name,vertex(i)]);
    for(let i=0;i<index.count;i+=3){
      const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
      if(!ids.every(j=>names[j]===side+'Thigh'||names[j]===side+'Calf'))continue;
      const [a,b,c]=ids.map(vertex);
      for(const [name,p] of points){
        ray.origin.set(p.x,1.1,p.z);
        if(ray.intersectTriangle(a,b,c,false,hit))gaps.set(name,Math.min(gaps.get(name),p.y-hit.y));
      }
    }
    for(const [name,gap] of gaps)assert.ok(gap>-.005&&gap<clearance,name+' gap to lap '+gap);
    // The lower edge of each resting hand should lose some sky light
    // without washing out its knuckles or darkening the entire skin.
    let low=1,high=0;
    const color=mesh.geometry.attributes.color;
    for(const [i,name] of names.entries())if(gaps.has(name)){
      const light=color.getX(i);
      assert.ok(light>=.17&&light<=1,'bad hand shade at '+name);
      low=Math.min(low,light);high=Math.max(high,light);
    }
    assert.ok(low<.4&&high>.86,'missing palm contact gradient on '+side);
  }
}

function checkCollar(man){
  // A corner of the inner lapel can still poke through the jaw even
  // when the knitted trim clears it. Check the deformed triangle edges.
  man.updateWorldMatrix(true,true);
  function faces(part,match,low,high){
    const mesh=man.getObjectByName(part),{index,attributes:{skinIndex,position}}=mesh.geometry;
    const points=[],result=[];
    for(let i=0;i<position.count;i++){
      if(position.getY(i)<low||position.getY(i)>high)continue;
      if(match.test(mesh.skeleton.bones[skinIndex.getX(i)].name))
        points[i]=mesh.getVertexPosition(i,V()).applyMatrix4(mesh.matrixWorld);
    }
    for(let i=0;i<index.count;i+=3){
      const a=points[index.getX(i)],b=points[index.getX(i+1)],c=points[index.getX(i+2)];
      if(a&&b&&c)result.push([a,b,c]);
    }
    assert.ok(result.length,'missing collar test geometry '+part);
    return result;
  }
  const jaw=faces('Mesh_1',/Jaw|Head|Masseter/,1.44,1.55);
  const bounds=new T.Box3().setFromPoints(jaw.flat()),ray=new T.Ray(),hit=V();
  for(const part of ['Mesh','Details'])for(const triangle of faces(part,/Spine2|Clavicle|Neck/,1.33,1.5)){
    // A hem sewn to the back instead of the front of the neck can
    // miss the jaw entirely while leaving a visible strip across it.
    if(part==='Details')for(let i=0;i<3;i++)
      assert.ok(triangle[i].distanceTo(triangle[(i+1)%3])<.10,'knit stitched through throat');
    if(!bounds.intersectsBox(new T.Box3().setFromPoints(triangle)))continue;
    for(let i=0;i<3;i++){
      const a=triangle[i],b=triangle[(i+1)%3];
      ray.set(a,b.clone().sub(a).normalize());
      for(const [d,e,f] of jaw)if(ray.intersectTriangle(d,e,f,false,hit))
        assert.ok(a.distanceTo(hit)>a.distanceTo(b),'collar through jaw '+part);
    }
  }
}

// Compare the optical axes of both deformed eyes with the actual
// driver's position. The dashboard camera may look somewhere else.
function checkDriverFocus(man){
  const {skeleton}=man.getObjectByName('Mesh_1');
  for(const side of ['L','R']){
    const eye=man.getObjectByName('Bip01_'+side+'Eye');
    const axis=skeleton.boneInverses[skeleton.bones.indexOf(eye)];
    const ray=V(0,0,-1).transformDirection(axis).applyQuaternion(eye.getWorldQuaternion(new T.Quaternion()));
    const target=cabin.localToWorld(driver.eye.clone()).sub(eye.getWorldPosition(V()));
    const miss=ray.angleTo(target);
    assert.ok(miss<.08,side+' eye missed the driver by '+miss+' rad');
  }
}

function checkShutterActing(p){
  const bone=name=>p.man.getObjectByName('Bip01_'+name);
  const eyes=[bone('LEye'),bone('REye')],index=bone('R_Finger11'),thumb=bone('R_Finger0');
  const tracked=[...eyes,index,thumb],rest=tracked.map(b=>b.quaternion.clone());
  const lids=()=>bone('LEyeBlinkTop').getWorldPosition(V()).distanceTo(bone('LEyeBlinkBottom').getWorldPosition(V()));
  const camera=p.man.getObjectByName('Reflex'),mesh=p.man.getObjectByName('Mesh');
  const {skinIndex}=mesh.geometry.attributes;
  const finger=[];
  for(let i=0;i<skinIndex.count;i++)if(mesh.skeleton.bones[skinIndex.getX(i)]===index)finger.push(i);
  // Measure the skinned finger against the physical shutter in equipment.py.
  function releaseGap(){
    p.man.updateWorldMatrix(true,true);
    const local=camera.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    const button=V(.058,.042,-.008);
    return Math.min(...finger.map(i=>mesh.getVertexPosition(i,V()).applyMatrix4(local).distanceTo(button)));
  }
  for(const look of ['light','down','driver']){
    p.run(.1,{look});
    assert.ok(eyes.every((eye,j)=>rest[j].angleTo(eye.quaternion)>.15),'no eye lead to '+look);
    if(look==='driver'){
      p.run(1.5);
      checkDriverFocus(p.man);
      checkSeat(p.man);
      continue;
    }
    p.run(.85);
    assert.ok(eyes.every((eye,j)=>rest[j].angleTo(eye.quaternion)<.01),'eyes kept turning after '+look);
  }
  p.run(2,{look:'window'});
  assert.ok(releaseGap()>.003,'finger already on shutter');
  let opened=0;
  for(let i=0;i<=45;i++){
    p.frame.shutterAge=i*p.frame.dt;
    p.tick();
    if(i===3){
      assert.ok(releaseGap()<.002,'index missed release');
      opened=lids();
    }
    if(i===10)assert.ok(opened-lids()>.006,'missing blink after shutter');
    if(i===18)assert.ok(thumb.quaternion.angleTo(rest[3])>.1,'thumb failed to lift off lever');
  }
  assert.ok(tracked.every((node,i)=>node.quaternion.angleTo(rest[i])<.01),'residual SLR pose or squint');
  checkSeat(p.man);
}

function checkPageActing(p){
  // Observe the actual skinned rig with the cue clock advanced in sync.
  // Looking only at a frame after the turn misses a simultaneous snap.
  const bone=name=>p.man.getObjectByName('Bip01_'+name);
  const head=()=>bone('Head').getWorldQuaternion(new T.Quaternion());
  const hand=()=>bone('R_Hand').getWorldPosition(V());
  const lidGap=()=>bone('REyeBlinkTop').getWorldPosition(V()).distanceTo(bone('REyeBlinkBottom').getWorldPosition(V()));
  const eyes=[bone('LEye'),bone('REye')];
  p.run(2.2,{look:'window',passengerLine:'stranger16',speaking:false});
  checkRestingHands(p.man);
  const face=head(),palm=hand(),original=eyes.map(eye=>eye.quaternion.clone());
  const knuckles=['L_Finger21','R_Finger41'].map(bone);
  const rest=knuckles.map(node=>node.quaternion.clone());
  let blink=0;
  for(let i=0;i<130;i++){
    p.frame.pageAge=i*p.frame.dt;
    p.frame.passengerLine=i>37?'stranger17':null;
    p.tick();
    if(i===5){
      assert.ok(eyes.every((eye,j)=>original[j].angleTo(eye.quaternion)>.15),'eyes missed the paper');
      assert.ok(head().angleTo(face)<.1,'head moved before fixation');
    }
    if(i===22)blink=lidGap();
    if(i===28)assert.ok(blink-lidGap()>.006,'no listening blink');
    if(i===36){
      assert.ok(head().angleTo(face)>.5,'no head follow-through');
      assert.ok(hand().distanceTo(palm)>.02,'palm stuck through turn');
      assert.ok(knuckles.every((node,j)=>node.quaternion.angleTo(rest[j])>.09),'fingers stayed rigid through turn');
      checkRestingHands(p.man,.004);
      checkSeat(p.man);
      checkCollar(p.man);
    }
  }
  assert.ok(eyes.every((eye,j)=>original[j].angleTo(eye.quaternion)<.01),'eye drift');
  p.run(1.5,{passengerLine:'stranger19',speaking:true});
  checkDriverFocus(p.man);
  checkRestingHands(p.man,.004);
  checkSeat(p.man);
  checkCollar(p.man);
  Object.assign(p.frame,{passengerLine:null,pageAge:-1});
}

function checkSeat(man){
  // Cast from inside the cabin against the actual upholstered faces.
  // The underside of the fabric may press into the cushion by a few mm.
  const cloth=man.getObjectByName('Mesh'),point=V(),ray=new T.Raycaster();
  man.updateWorldMatrix(true,true);
  let back=Infinity,base=Infinity,contactShade=1;
  for(let i=0;i<cloth.geometry.attributes.position.count;i++){
    const {x,y,z}=cabin.worldToLocal(cloth.getVertexPosition(i,point).applyMatrix4(cloth.matrixWorld));
    if(Math.abs(x+.405)>.145)continue;
    if(y>.84&&y<.94&&z>0){
      ray.set(cabin.localToWorld(V(x,y,0)),V(0,0,1).applyQuaternion(cabin.quaternion));
      const hit=ray.intersectObject(body)[0];
      if(hit)back=Math.min(back,hit.distance-z);
    }
    if(y<.58&&z>-.18&&z<.13){
      ray.set(cabin.localToWorld(V(x,.64,z)),V(0,-1,0).applyQuaternion(cabin.quaternion));
      const hit=ray.intersectObject(body)[0];
      if(hit){
        const gap=hit.distance-.64+y;
        base=Math.min(base,gap);
        if(gap<.015)contactShade=Math.min(contactShade,cloth.geometry.attributes.color.getX(i));
      }
    }
  }
  assert.ok(back>-.01&&back<.017,'jacket to backrest '+back);
  assert.ok(base>-.013&&base<.003,'trousers to cushion '+base);
  assert.ok(contactShade<.6,'missing contact shade on the fabric');
}

// A reclined head can extend beyond the mirror test even when the lap
// and shoes are safely out of view. Check the actual skinned silhouette.
function checkExitPose({man,frame}){
  const bounds=[];
  const sight=passengerSight(cabin,camera,{seesVolume:shape=>{bounds.push(shape);return false;}});
  sight.seated(frame,.1);sight.seated(frame,.1);
  assert.ok(bounds.length);
  man.updateWorldMatrix(true,true);
  for(const name of ['Details','Mesh_1']){
    const part=man.getObjectByName(name);
    const local=cabin.matrixWorld.clone().invert().multiply(part.matrixWorld),point=V();
    for(let i=0;i<part.geometry.attributes.position.count;i++){
      part.getVertexPosition(i,point).applyMatrix4(local);
      assert.ok(bounds.some(shape=>shape.containsPoint(point)),'head outside the unseen-exit check');
    }
  }
}

function checkShoulderBelt(man){
  // Once the tongue clicks home, the tape must remain visible across
  // the coat at the driver's actual eye. Measure across, not along, it.
  man.updateWorldMatrix(true,true);
  const coat=man.getObjectByName('Mesh'),a=belt().geometry.attributes.position;
  coat.computeBoundingSphere();
  const edge=(row,j)=>cabin.localToWorld(V().fromBufferAttribute(a,6*row+j));
  const middle=row=>edge(row,0).lerp(edge(row,5),.5);
  const screen=pt=>{
    pt.project(camera);
    return new T.Vector2(pt.x*camera.aspect,pt.y).multiplyScalar(195);
  };
  for(const i of [11,13,15]){
    const ray=middle(i).sub(camera.position);
    const view=new T.Raycaster(camera.position,ray.clone().normalize(),0,ray.length());
    assert.equal(view.intersectObject(coat,false).length,0,'shoulder belt hidden in coat');
    const along=screen(middle(i+1)).sub(screen(middle(i-1))).normalize();
    const across=screen(edge(i,0)).sub(screen(edge(i,5)));
    assert.ok(Math.abs(along.cross(across))>4,'shoulder belt edge-on at 390px height');
  }
}

function checkFraming(man,photographer=true){
  man.updateWorldMatrix(true,true);
  const slr=man.getObjectByName('Reflex');
  assert.equal(!!slr,photographer);
  const targets=[man.getObjectByName('Bip01_LEyeBlinkTop').getWorldPosition(V())];
  if(slr)targets.push(new T.Box3().setFromObject(slr,true).getCenter(V()));
  for(const point of targets){
    const xy=point.clone().project(camera);
    assert.ok(Math.abs(xy.x)<.8&&Math.abs(xy.y)<.8,'face or camera cropped');
    const direction=point.clone().sub(camera.position);
    const ray=new T.Raycaster(camera.position,direction.clone().normalize(),0,direction.length());
    const pane=ray.intersectObject(glass)[0];
    assert.ok(pane&&pane.faceIndex>=70&&pane.faceIndex<74,'sightline misses wet nearside pane');
    assert.equal(ray.intersectObject(body).length,0,'face or SLR obscured by door frame');
  }
}

function approachGesture(p,kph){
  // Sample the hand at the distance used by the browser verge capture,
  // along a braking approach approximated on the bay tangent.
  const initial=p.frame.dt;p.frame.dt=.1;
  let left=150;
  while(left>18){
    p.frame.speed=Math.min(kph/3.6,Math.sqrt(4.7*left)+.7);
    left-=p.frame.speed*p.frame.dt;
    p.park(left);p.tick();
  }
  p.frame.dt=initial;
  const hand=p.man.getObjectByName('Bip01_R_Hand').getWorldPosition(V());
  assert.ok(hand.y>p.frame.offer.site.y+1.38,'palm dropped on approach at '+kph);
}

{
  const p=await rehearse({approach:true});
  approachGesture(p,55);
  p.park(-34);assert.equal(p.tick(),'missed');
  assert.deepEqual(p.state.cuts,[]);assert.deepEqual(p.state.fx,[]);p.close();
}
for(const mobile of [false,true]){
  const p=await rehearse({mobile});
  p.run(2.6,{speed:.41});p.run(1.9,{speed:0});
  assert.equal(p.host.shot,null);
  p.run(.1,{collision:true});p.run(1.9,{collision:false});
  assert.equal(p.host.shot,null);
  p.run(.2,{transitioning:true});p.run(1.9,{transitioning:false});
  assert.equal(p.host.shot,null);
  p.run(.15);assert.equal(p.host.shot,'glass');
  p.frame.speaking=true;
  let duration=0,opened=false,buckled=false,releaseSamples=0,sharedSamples=0,heel;
  while(p.host.shot&&duration<9){
    if(p.host.shot==='glass'){
      if(Math.round(duration*30)%8===0)checkFraming(p.man);
      assert.equal(p.state.kg,0);
    }else if(p.host.shot==='buckle'){
      assert.ok(belt()&&p.passenger.status.angle<.01);
      assert.equal(p.state.kg,71);buckled=true;
    }else{
      assert.equal(p.host.shot,'dashboard');p.frame.speaking=false;
      if(p.passenger.status.angle>.2)opened=true;
    }
    const t=p.passenger.status.entry;
    p.frame.dt=t>=1&&t<2.07||t>=3.25&&t<4.55?1/240:1/30;
    if(t>=1.64&&t<=1.71){
      sharedSamples++;
      const knuckle=side=>p.man.getObjectByName('Bip01_'+side+'_Finger2').getWorldPosition(V()).project(camera);
      const a=knuckle('L'),b=knuckle('R');
      assert.ok(Math.abs(a.x-b.x)*camera.aspect>.07,'case handoff hidden from the dashboard at '+t);
    }
    if(t>=2.1&&t<=3.25){
      const joint=name=>p.man.getObjectByName('Bip01_'+name).getWorldPosition(V());
      const foot=cabin.worldToLocal(joint('L_Foot'));
      heel??=foot;
      assert.ok(heel.distanceTo(foot)<.001,'supporting foot slid during step');
      if(t>=2.24&&t<=2.8){
        const a=joint('L_Finger2').project(camera),b=joint('R_Finger2').project(camera);
        assert.ok(Math.abs(a.x-b.x)*camera.aspect*195>35,'case hand obscures door hand at '+t);
        const ankle=cabin.localToWorld(foot.clone()).project(camera);
        assert.ok(Math.abs(ankle.x)<1&&Math.abs(ankle.y)<.85,'planted foot cropped at '+t);
      }
    }
    if(t>=3.64&&t<=3.92)releaseSamples++;
    duration+=p.frame.dt;p.tick();
  }
  assert.ok(sharedSamples>=7&&releaseSamples>=20,'insufficient transfer or release coverage');
  assert.ok(opened&&buckled&&p.state.checkedBelt&&duration>5&&duration<=8);
  assert.equal(p.passenger.status.phase,'riding');
  assert.equal(p.state.restores,1);assert.equal(p.state.kg,71);assert.ok(belt());
  assert.equal(body.geometry.index,bodyIndex);assert.equal(glass.geometry.index,glassIndex);
  assert.deepEqual(p.state.fx,['hinge','seat','door','buckle']);
  p.run(5);checkSeat(p.man);checkCase(p.man,Infinity);
  checkShutterActing(p);
  p.run(3,{exit:true,driving:true});
  checkExitPose(p);
  p.run(1.9,{driving:false});assert.equal(p.host.shot,null);
  p.run(.2);assert.equal(p.host.shot,'parked');assert.ok(belt());
  p.run(1.4);assert.equal(p.host.shot,'empty');assert.equal(belt(),undefined);
  assert.equal(p.passenger.status.visible,false);
  p.run(1.8);assert.equal(p.host.shot,null);assert.equal(p.state.restores,2);
  assert.equal(p.passenger.status.phase,'departed');assert.equal(p.passenger.status.exitStyle,'cut');
  assert.deepEqual(p.state.fx,['hinge','seat','door','buckle']);p.close();
}
{
  const p=await rehearse({resume:true});
  assert.ok(belt());assert.equal(p.state.kg,71);
  p.run(3,{exit:true,mode:'third-person',speed:15});
  p.run(3,{mode:'cockpit',yaw:1.5});
  p.state.reflection=true;p.run(3,{yaw:0});
  p.state.reflection=false;p.run(2);p.passenger.interrupt();p.run(2);
  assert.equal(p.passenger.status.phase,'riding');
  p.run(.3);
  assert.equal(p.passenger.status.exitStyle,'unseen');
  assert.equal(p.passenger.status.phase,'departed');
  p.frame.offer=null;p.run(1.4);assert.equal(p.state.kg,0);
  assert.deepEqual(p.state.cuts,[]);assert.deepEqual(p.state.fx,[]);p.close();
}
for(const [id,road,index,d,left] of [
  ['photographer','greywater-coast/part-73-1',35,-1,2.25],
  ['stranger','belt--24-3/part-12-2',30,1,2.32]
]){
  const p=await rehearse({id,resume:true});
  const kg=p.state.kg;
  function seated(){
    p.run(2.4,{exit:true});
    assert.equal(p.passenger.status.phase,'riding');
    assert.equal(p.state.kg,kg);assert.ok(belt());
    assert.equal(p.host.shot,null);
    assert.equal(boardingControls(p.passenger.status,input),input);
    p.passenger.interrupt();
  }
  p.road(road,index,d,3.37);seated(); // too close to the wall
  p.road(road,index,d,.8);seated(); // across the centre line
  p.road(road,1,d,left);seated(); // junction approach
  const pose=p.road(road,index,d,left);
  for(const step of [3.1,2.44]){
    assert.equal(safeDoorPath(world,pose,cabin.localToWorld(V(-step,0,.86))),false);
  }
  // A live tree in the strip must veto even the targeted exit.
  const q=cabin.localToWorld(V(-2.68,0,.86));
  const key=Math.round(q.x/world.size)+','+Math.round(q.z/world.size);
  world.chunks=new Map([[key,{group:{userData:{trees:[{wx:q.x,wz:q.z,scale:1}]}}}]]);
  world.streamRevision=1;seated();
  delete world.chunks;delete world.streamRevision;
  p.run(1.9);assert.equal(p.host.shot,null);
  const stranger=id==='stranger';
  p.run(.2);assert.equal(p.host.shot,stranger?'profile':'parked');assert.ok(belt());
  p.run(1.4);
  if(stranger){
    assert.equal(p.host.shot,'road');assert.ok(belt());
    p.run(.7);
  }
  assert.equal(p.host.shot,stranger?'vacant':'empty');assert.equal(belt(),undefined);
  p.run(1.8);
  assert.equal(p.passenger.status.phase,'departed');assert.equal(p.state.kg,0);
  assert.equal(p.host.shot,null);assert.equal(p.state.restores,1);
  assert.equal(boardingControls(p.passenger.status,input),input);
  assert.deepEqual(p.state.fx,[]);p.close();
}
{
  const p=await rehearse();
  p.run(3);assert.equal(p.host.shot,'glass');
  p.frame.speed=1.6;assert.equal(p.tick(),'missed');
  assert.equal(p.host.shot,null);assert.equal(p.state.restores,1);p.close();
}
{
  // With a renderer delivering only four frames per second, the secure
  // stop still needs two simulated seconds. The edit follows real audio.
  const p=await rehearse(),lines=[],shutters=[];
  const director=p.state.director=createDirector({flags:{v6:true},passenger:p.passenger,
    previewOffer:p.frame.offer,sound:{
      say(line){lines.push(line.id);},
      foley(id){if(id==='shutter')shutters.push(director.state.elapsed);}
    }});
  Object.assign(p.frame,{dt:.1,elapsed:.25,places:{}});
  p.run(1.9);assert.equal(p.host.shot,null);
  assert.equal(p.tick(),'entry');
  let duration=0;
  while(p.host.shot&&duration<9){p.tick();duration+=p.frame.elapsed;}
  assert.ok(duration>=7.4&&duration<=7.65);
  p.run(18,{elapsed:.1,speed:12,yaw:1.5});
  assert.deepEqual(lines,['photographer01','photographer02']);
  let pressed=false;
  for(let i=0;i<1800;i++){
    p.tick();
    if(p.frame.shutterAge>=0&&p.frame.shutterAge<=.13)pressed=true;
  }
  assert.ok(pressed,'director did not time a shutter pose');
  assert.deepEqual(lines,Array.from({length:14},(_,i)=>'photographer'+String(i+1).padStart(2,'0')));
  assert.equal(shutters.length,1);assert.equal(p.passenger.status.phase,'riding');
  p.run(6,{speed:0});
  assert.equal(p.passenger.status.exitStyle,'cut');
  const departed=director.state.rides.photographer;
  p.run(122,{speed:12});
  assert.equal(shutters.length,2);assert.ok(shutters[1]-departed>=120);
  director.dispose();p.close();
}
for(const mobile of [false,true]){
  const p=await rehearse({id:'stranger',mobile,preload:mobile?'pending':true,approach:true});
  approachGesture(p,mobile?51:55);
  p.park();p.run(2.1,{speed:0});assert.equal(p.host.shot,'glass');
  checkFraming(p.man,false);
  p.run(2,{expired:true});checkFraming(p.man,false);
  p.run(1);assert.equal(p.host.shot,'lamp');
  p.run(5);assert.equal(p.passenger.status.phase,'riding');
  assert.ok(p.state.checkedBelt);
  assert.equal(p.state.kg,76);assert.ok(belt());
  p.run(4,{speed:13,look:'driver',speaking:true,yaw:1.5});
  checkPageActing(p);
  p.run(3,{speaking:false,exit:true});assert.equal(p.passenger.status.phase,'riding');
  p.run(6,{speed:0,driving:false});assert.equal(p.passenger.status.exitStyle,'cut');
  assert.deepEqual(p.state.fx,['hinge','seat','door','buckle']);p.close();
}
{
  const p=await rehearse({id:'stranger'});
  p.run(.2);p.frame.expired=true;
  assert.equal(p.tick(),'missed');p.frame.offer=null;p.run(.3);
  assert.ok(scene.getObjectByName('Passenger · stranger'),'visible actor popped away on expiry');
  assert.deepEqual(p.state.cuts,[]);p.close();
}
{
  const passenger=createPassenger({flags:{v6:true},world,scene,camera,cockpit:{cabin}});
  const localFetch=globalThis.fetch;
  let attempts=0;
  globalThis.fetch=(...args)=>String(args[0]).endsWith('.glb')&&++attempts===1?
    Promise.resolve(new Response(null,{status:503})):localFetch(...args);
  try{
    const offer={id:'photographer',site:sites.entry('afterglow')};
    const stage=passenger.preload(offer.id);
    assert.equal(passenger.update({offer,dt:.1}).phase,'loading');
    await stage;
    assert.equal(passenger.update({offer,dt:.1}).phase,'loading');
    await passenger.ready(offer);
    assert.equal(attempts,2,'a failed preload must allow a normal request');
    passenger.reset();
    await passenger.preload(offer.id);
    for(let i=0;i<451;i++)passenger.update({dt:.1});
    await passenger.preload('stranger');
    assert.equal(attempts,4,'unclaimed off-scene staging should expire after 45 seconds');
  }finally{passenger.dispose();globalThis.fetch=localFetch;}
}
{
  const p=await rehearse({id:'stranger'}),heard=[];
  p.state.director=createDirector({flags:{v6:true},passenger:p.passenger,previewOffer:p.frame.offer,sound:{
    say(line){heard.push(line.id);},foley(id){heard.push(id);}
  }});
  Object.assign(p.frame,{dt:.1,elapsed:.1,places:{}});
  const head=()=>p.man.getObjectByName('Bip01_Head').getWorldQuaternion(new T.Quaternion());
  p.run(10);p.run(5.4,{speed:14,yaw:1.5});
  const windowLook=head();
  checkSeat(p.man);
  checkRestingHands(p.man);
  p.run(7);
  const lap=head();
  checkRestingHands(p.man);
  p.run(6);
  const glance=head();
  p.run(10.6);
  assert.ok(windowLook.angleTo(lap)>.5&&lap.angleTo(glance)>.4,'repeated pose in the silence');
  assert.equal(heard.length,0,'no early dialogue or remembered sound');
  let before,after;
  for(let i=0;i<2000;i++){
    p.tick();
    if(!before&&p.frame.pageAge>=0)before=head();
    if(!after&&p.frame.pageAge>1.1){after=head();checkRestingHands(p.man);}
  }
  assert.ok(before&&after&&before.angleTo(after)>.5,'no listening turn after page');
  assert.equal(p.passenger.status.phase,'riding');
  const expected=Array.from({length:19},(_,i)=>'stranger'+String(i+1).padStart(2,'0'));
  expected.splice(16,0,'page');
  assert.deepEqual(heard,expected);
  p.run(.2,{yaw:0});checkExitPose(p);
  p.run(2.8);assert.equal(p.passenger.status.exitStyle,'unseen');
  p.state.director.dispose();p.close();
}
{
  // Accelerate only the narrative clock while a chase camera keeps the
  // photographer in view. A retained rider cannot block the interview.
  const p=await rehearse({resume:true}),lines=[],fx=[],flags={v6:true};
  const sound={say(cue){lines.push(cue.id);},foley(id){fx.push(id);},fade(){},stop(){}};
  const director=p.state.director=createDirector({flags,passenger:p.passenger,
    previewOffer:p.frame.offer,sound,qa:true});
  Object.assign(p.frame,{dt:.1,elapsed:.1,speed:13,mode:'third-person',places:{},engineOn:true});
  director.qa.speed(5);p.run(50);
  assert.ok(director.state.ride?.exit);assert.ok(belt());
  assert.equal(fx.filter(id=>id==='shutter').length,1);
  director.qa.advance(2820-director.state.elapsed);
  director.qa.speed(20);
  for(let i=0;i<550&&director.state.phase!=='disconnection';i++)p.tick();
  assert.equal(director.state.phase,'disconnection');
  assert.ok(lines.includes('destination01')&&lines.includes('reveal01')&&lines.includes('loss08'));
  assert.equal(p.state.kg,71);assert.ok(belt());
  director.qa.speed(1);p.frame.speed=0;
  // Observe the same fade and blackout callback as the game. The small
  // stand-in for the DOM records CSS only, with no GPU or browser paint.
  const layer={style:{},firstElementChild:{addEventListener(){}},lastElementChild:{},remove(){}};
  let ending,rests=0,anchor;
  globalThis.document={createElement:()=>layer};
  try{
    ending=createEnding({flags,sound,app:{append(){}},blackout:()=>director.blackout(),rest(at){rests++;anchor=at;}});
  }finally{delete globalThis.document;}
  const tick=()=>{p.tick();ending.update(p.frame,director.state);};
  const count=fx.length;
  for(let i=0;i<40;i++){
    tick();
    assert.equal(p.passenger.status.phase,'riding');assert.ok(belt());
    assert.equal(p.frame.exit,false);
    assert.equal(p.host.shot,null);assert.equal(rests,0);
  }
  assert.equal(layer.style.backgroundColor,'rgba(0,0,0,1)');
  assert.equal(director.restart(),false);
  tick();
  assert.equal(rests,1);assert.deepEqual(director.blackout(),anchor);
  assert.equal(director.state.ride,null);
  assert.equal(director.state.echoAt,null);assert.equal(director.state.completed.echo,'cancelled');
  assert.equal(p.passenger.status.phase,'idle');
  assert.equal(p.state.kg,0);assert.equal(belt(),undefined);
  assert.equal(scene.getObjectByName('Passenger · photographer'),undefined);
  for(let i=0;i<79;i++)tick();
  assert.equal(fx.length,count);assert.deepEqual(p.state.fx,[]);
  tick();tick();assert.deepEqual(fx.slice(count),['key']);
  assert.equal(ending.focus,1);assert.equal(ending.grip(-1),1);
  assert.ok(ending.ready&&director.restart());assert.equal(director.state.reversed,true);
  ending.restore();
  assert.equal(ending.grip(1.08),1);
  assert.ok(Math.abs(ending.grip(1.29)-.5)<1e-6);
  assert.equal(ending.grip(1.5),0);
  assert.equal(director.restart(),false);
  ending.dispose();director.dispose();p.close();
}
{
  // Exercise the real weight hook on level wet asphalt with the same
  // service and parking brake inputs that the cut holds.
  const v=await createJoltVehicle(roadSedanConfig(vehicleConfig),0,1.2,0,
    {surfaceAt:()=> 'asphalt',wetness:()=>1});
  try{
    v.sim.createCollider(ColliderDesc.cuboid(30,1,30).setTranslation(0,-1,0).setMaterial('terrain'));
    const hold={gas:0,brake:1,reverse:0,handbrake:1,steering:0};
    function settle(kg){
      v.vehicle.setPassengerLoad(kg);
      for(let i=0;i<156;i++){v.input(1/60,0,hold);v.sim.step();}
      assert.ok(v.wheelState().wheels.every(w=>w.contact));
      return v.body.translation().y;
    }
    const empty=settle(0);
    for(const kg of [71,76]){
      const mm=(empty-settle(kg))*1000;
      assert.ok(mm>5&&mm<18);assert.ok(Math.abs(settle(0)-empty)<.001);
      console.log(kg+' kg passenger settled '+mm.toFixed(2)+' mm');
    }
  }finally{v.sim.free();}
}
for(const [id,raw] of Object.entries(updateTimes)){
  const samples=raw.slice(60).sort((a,b)=>a-b);
  const ms=q=>Number(samples[Math.floor(samples.length*q)].toFixed(3));
  console.log(id,'adapter CPU ms, no rendering',{n:samples.length,p50:ms(.5),p95:ms(.95),p99:ms(.99)});
}
console.log('V6 rides passed. Seated contacts, grip, bay, stop, abort, both camera sequences, silent acting, page response, resume and exits.');
