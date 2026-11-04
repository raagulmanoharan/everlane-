// Reviewer-owned CPU contract checks. No browser, GL context or generated atlas.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {createReplayController} from '../src/qa-replay.js';
import {Environment} from '../src/environment.js';

const camera=new THREE.PerspectiveCamera(58,1.6,.1,4000),car=new THREE.Group();
const scene=new THREE.Scene(),environment=new Environment(scene,'replay-contract');
const body={position:new THREE.Vector3(),rotation:new THREE.Quaternion(),
 setTranslation(p){this.position.copy(p);},setRotation(q){this.rotation.copy(q);},
 setLinvel(){},setAngvel(){}};
let surfaces=[],highwayActive=true,highwayY=25,preloads=0,settles=0,cloudRefreshes=0;
const world={county:{surfacesNear:()=>surfaces,candidates:()=>surfaces},
 authored:()=>({near:()=>[]}),highwayActive:()=>highwayActive,highwaySurfaceAt:()=>highwayY,
 driveSurfaceAt:()=>({surfaceY:-20}),groundHeightAt:()=>-100,
 surfaceContext:()=>({climateAt:()=>({snowPotential:0})}),
 preload(){preloads++;},vegetation:{async settled(){settles++;}},
 countySilhouettes:{async settled(){settles++;}}};
environment.world=world;
const cockpit={bodyToModelY:-1.0315296498289077};
const replay=createReplayController({world,environment,camera,car,cockpit,
 physics:{body,drivetrain:{},resetDrivetrain(){}},renderer:{setAnimationLoop(){}},
 render(){replay.apply();environment.update(0,car.position);},setView(){},resetPose(){},
 refreshClouds(){cloudRefreshes++;},post:{resetMotion(){},async settleReflections(){settles++;}}});
const rotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(.12,.68,-.045));
const eyeRotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.18,.64,.015));
const base={id:'layered-road',address:{type:'county',roadId:'upper'},
 vehicle:{position:[10,31,40],quaternion:rotation.toArray(),speed:36,
  wheels:[{connection:{x:-.7,y:.3,z:1.2},radius:.31,suspensionLength:.24,contact:true},
    {connection:{x:.7,y:.3,z:1.2},radius:.31,suspensionLength:.24,contact:false}]},
 camera:{position:[12,35,47],quaternion:eyeRotation.toArray(),projection:camera.projectionMatrix.toArray(),fov:58},
 weather:{elapsed:13320,solarElapsed:13320,snowBlend:.87,weatherAmount:.8,wetness:.92,mist:.84,cloudCover:.96},
 baselineSurfaceY:30,elevationMode:'road-relative',weatherMode:'matched',settle:true};
const results=[];
const near=(a,b,epsilon=1e-8)=>assert(Math.abs(a-b)<=epsilon,`${a} != ${b}`);
const vector=(actual,expected)=>actual.forEach((v,i)=>near(v,expected[i]));
const test=async(name,run)=>{try{await run();results.push({name,passed:true});}catch(error){results.push({name,passed:false,error:error.message});}};
try{
 await test('Named upper layer beats a horizontally closer lower road; exact translated poses and wheel contacts survive',async()=>{
  surfaces=[{road:{id:'lower'},surfaceY:3,distance:0,structure:'ground'},
   {road:{id:'upper'},surfaceY:35,distance:2,structure:'deck'}];
  const original=structuredClone(base),state=await replay.prepare(base);
  assert.deepEqual(base,original,'replay may not mutate recorded evidence');
  assert.equal(state.selectedSurface.id,'upper');assert.equal(state.selectedSurface.structure,'deck');near(state.deltaY,5);
  vector(car.position.toArray(),[10,36,40]);vector(camera.position.toArray(),[12,40,47]);
  near(car.quaternion.angleTo(rotation),0,1e-6);near(camera.quaternion.angleTo(eyeRotation),0,1e-6);
  vector(camera.projectionMatrix.toArray(),original.camera.projection);
  vector(camera.position.clone().sub(car.position).toArray(),[2,4,7]);
  // Independent round-trip from the Jolt body coordinate system to the model.
  vector(new THREE.Vector3(0,cockpit.bodyToModelY,0).applyQuaternion(body.rotation).add(body.position).toArray(),car.position.toArray());
  const localContact=replay.vehicle.wheelContactPoint(0).clone().sub(body.position).applyQuaternion(body.rotation.clone().invert());
  vector(localContact.toArray(),[-.7,-.25,1.2]);assert.equal(replay.vehicle.wheelIsInContact(1),false);
  near(environment.state.snowBlend,.87);near(environment.state.snowOverride,.87);
  assert.equal(preloads,1);assert.equal(settles,3);assert.equal(cloudRefreshes,1);
 });
 await test('Leaving matched replay releases its snow override into real native environment state',async()=>{
  replay.clear();assert.equal(replay.active,false);assert.equal(replay.state,null);
  assert.equal(environment.state.snowOverride,null);assert.equal(environment.state.snowBlend,0);assert.equal(environment.state.snowTarget,0);
 });
 await test('Native replay explicitly discards captured snow but keeps recorded time and pose',async()=>{
  const state=await replay.prepare({...base,weatherMode:'native'});
  assert.equal(state.weather.snowOverride,null);assert.equal(state.weather.snowBlend,0);
  near(state.weather.elapsed,base.weather.elapsed);near(state.weather.solarElapsed,base.weather.solarElapsed);
  near(state.deltaY,5);replay.clear();
 });
 await test('Absolute replay does not silently shift either camera or vehicle',async()=>{
  const state=await replay.prepare({...base,elevationMode:'absolute',settle:false});
  near(state.deltaY,0);vector(state.vehicle.position,base.vehicle.position);vector(state.camera.position,base.camera.position);replay.clear();
 });
 await test('A parent road address retains its recorded deck child at a multi-level crossing',async()=>{
  surfaces=[{road:{id:'unrelated'},surfaceY:2,distance:0,structure:'ground'},
   {road:{id:'upper'},surfaceY:35,distance:17,structure:'deck'},
   {road:{id:'upper/part-2',parent:'upper'},surfaceY:35.006,distance:1.8,structure:'deck'},
   {road:{id:'upper/part-3',parent:'upper'},surfaceY:9,distance:.1,structure:'ground'}];
  const state=await replay.prepare({...base,baselineSurfaceDerivation:{selected:{id:'upper/part-2'}}});
  assert.equal(state.selectedSurface.id,'upper/part-2');assert.equal(state.selectedSurface.addressId,'upper');
  assert.equal(state.selectedSurface.parent,'upper');assert.equal(state.selectedSurface.structure,'deck');near(state.deltaY,5.006);replay.clear();
 });
 await test('Named authored site and edge remain distinct from other nearby surfaces',async()=>{
  surfaces=[{siteId:'keeper_pier',edge:'approach',surfaceY:4,distance:0},
   {siteId:'keeper_pier',id:'keeper_pier:campus',edge:'campus',surfaceY:36,distance:1}];
  const state=await replay.prepare({...base,address:{type:'site',siteId:'keeper_pier',edge:'campus'}});
  assert.equal(state.selectedSurface.edge,'campus');assert.equal(state.selectedSurface.siteId,'keeper_pier');near(state.deltaY,6);replay.clear();
 });
 for(const [name,input,configure,pattern] of [
  ['Missing named county road',{...base,address:{type:'county',roadId:'deleted'}},()=>{surfaces=[];},/county road surface is missing/],
  ['Missing named authored site',{...base,address:{type:'site',siteId:'absent',edge:'campus'}},()=>{surfaces=[];},/authored road surface is missing/],
  ['Inactive trunk',{...base,address:{type:'trunk'}},()=>{highwayActive=false;},/trunk surface is no longer active/],
  ['Nonfinite candidate grade',{...base,address:{type:'trunk'}},()=>{highwayActive=true;highwayY=NaN;},/finite recorded and candidate surface heights/],
  ['Missing recorded grade',{...base,baselineSurfaceY:undefined,address:{type:'trunk'}},()=>{highwayActive=true;highwayY=25;},/finite recorded and candidate surface heights/]
 ])await test(name+' rejects without activating a stale replay',async()=>{
  replay.clear();configure();const before=car.position.clone();await assert.rejects(()=>replay.prepare(input),pattern);
  assert.equal(replay.active,false,'failed preparation must not leave an active pose override');
  assert.equal(replay.state,null);vector(car.position.toArray(),before.toArray());
 });
 // When the audit evidence exists, also exercise the ten genuine baseline
 // transforms through the production controller, without loading any assets.
 const file=new URL('../artifacts/fidelity-execution-2026-11-04/replay-inputs.json',import.meta.url);
 if(fs.existsSync(file))await test('All ten recorded audit camera/car transforms replay with equal Y correction',async()=>{
  replay.clear();highwayActive=true;
  for(const original of JSON.parse(fs.readFileSync(file)).inputs){
   const input={...original,settle:false},target=input.baselineSurfaceY+3.125;
   highwayY=target;surfaces=[{road:{id:input.address.roadId},id:input.address.roadId,
    siteId:input.address.siteId,edge:input.address.edge,surfaceY:target,distance:0,structure:'ground'}];
   const state=await replay.prepare(input);
   near(state.deltaY,3.125,1e-8);
   vector(state.camera.position,input.camera.position.map((v,i)=>v+(i===1?3.125:0)));
   vector(state.vehicle.position,input.vehicle.position.map((v,i)=>v+(i===1?3.125:0)));
   vector(state.camera.projection,input.camera.projection);replay.clear();
  }
 });
}finally{replay.clear();environment.dispose();}
const result={passed:results.every(r=>r.passed),kind:'Production QA controller and real Environment, synthetic surface adapters, real Three.js transforms; CPU only, no visual/performance claim',results};
console.log(JSON.stringify(result,null,2));if(!result.passed)process.exitCode=1;
