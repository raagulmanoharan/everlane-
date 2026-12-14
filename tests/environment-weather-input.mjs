import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Environment} from '../src/environment.js';

const snapshot=Object.getOwnPropertyDescriptor(Environment.prototype,'state').get;
const world=()=>({seed:713,roadCenter:()=>0,roadHalfWidth:()=>8,roadSurfaceAt:()=>2,
 groundHeightAt:()=>1,ruralFieldAt:()=>({type:'barren'}),forestAt:()=>0});
let frames=0,dustCalls=0,maximumFront=0;
for(const scenario of [
 {state:{solarElapsed:900,weatherAmount:.30,wind:.2,snowBlend:0},target:.94,steps:320},
 {state:{solarElapsed:0,weatherAmount:.20,wind:.7,snowBlend:0},target:.20,steps:80},
 {state:{solarElapsed:900,weatherAmount:.94,wind:.5,snowBlend:1},target:.94,steps:80},
]){
 const a=new Environment(new THREE.Scene(),'weather-input',{world:world()}),
  b=new Environment(new THREE.Scene(),'weather-input',{world:world()}),anchor=new THREE.Vector3(0,40,180);
 let stateReads=0,inputIdentity;
 Object.defineProperty(a,'state',{get(){stateReads++;return snapshot.call(this);}});
 const actual=a.preRainDust.update,reference=b.preRainDust.update;
 a.preRainDust.update=function(time,position,input){
  assert.equal(stateReads,0,'updating weather must not build a public diagnostic snapshot');
  if(inputIdentity)assert.strictEqual(input,inputIdentity,'reuse only the private synchronous dust input');else inputIdentity=input;
  const expected=snapshot.call(a);
  assert.deepEqual(input,{wetness:expected.wetness,gustFront:expected.gustFront,wind:expected.wind,daylight:expected.daylight,snowBlend:expected.snowBlend,rainIntensity:expected.rainIntensity});
  maximumFront=Math.max(maximumFront,input.gustFront.intensity);dustCalls++;
  return actual.call(this,time,position,input);
 };
 // Reproduce the old consumer contract using the unchanged public getter.
 b.preRainDust.update=function(time,position){return reference.call(this,time,position,snapshot.call(b));};
 try{
  a.setState(scenario.state);b.setState(scenario.state);
  for(const env of [a,b])env.climate={sample:()=>({weatherAmount:scenario.target,mist:.8,cloudCover:.98,warmth:0,mood:.9,wind:.6})};
  for(let i=0;i<scenario.steps;i++){
   if(i%31===0)anchor.x+=6;
   stateReads=0;a.update(.1,anchor);assert.equal(stateReads,0);
   b.update(.1,anchor);
   const weather=a.state;assert.equal(stateReads,1,'one normal gameplay read produces one fresh snapshot');
   assert.deepEqual(weather,b.state);
   assert.deepEqual(a.preRainDust.texture.image.data,b.preRainDust.texture.image.data,'same terrain/dust texture bytes');
   assert.deepEqual(a.preRainDust.geometry.attributes.position.array,b.preRainDust.geometry.attributes.position.array,'same particle positions');
   for(const key of ['gustEnergy','gustDaylight','gustTime'])assert.equal(a.preRainDust.uniforms[key].value,b.preRainDust.uniforms[key].value);
   assert(a.preRainDust.uniforms.gustFlow.value.equals(b.preRainDust.uniforms.gustFlow.value));
   assert(a.scene.fog.color.equals(b.scene.fog.color));assert.equal(a.scene.fog.density,b.scene.fog.density);
   assert.equal(a.ambient.intensity,b.ambient.intensity);assert(a.sun.position.equals(b.sun.position));
   frames++;
  }
  const first=a.state,second=a.state;
  assert.notStrictEqual(first,second);assert.notStrictEqual(first.gustFront,second.gustFront);assert.notStrictEqual(first.climateTarget,second.climateTarget);
  first.gustFront.intensity=-99;first.climateTarget.wind=-99;
  assert.notEqual(a.gustFront.state.intensity,-99);assert.notEqual(a.state.climateTarget.wind,-99,'public snapshots remain independent');
 }finally{a.dispose();b.dispose();}
}
assert(maximumFront>.2,'exercise a real gust front, not just inactive inputs');
console.log(JSON.stringify({passed:true,frames,dustCalls,maximumFront,publicSnapshotsPerNormalUpdate:1,unchangedDustTextureAndParticles:true,scope:'functional/input-work evidence, not FPS'}));
