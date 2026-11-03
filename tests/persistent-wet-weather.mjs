import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createClimate,WET_CLIMATE} from '../src/climate.js';
import {Environment} from '../src/environment.js';
import {updateSurfaceWeather} from '../src/surfaces.js';

let minimum=1,maximumStep=0;
for(const seed of ['evergreen','damp-valley','another-road']){
 const climate=createClimate(seed);
 for(let z=-100000;z<=100000;z+=311)for(const t of [0,3600,86400]){
  const sample=climate.sample(z,t,Math.abs(z)%1200);
  assert(sample.wetness>=WET_CLIMATE.minimum&&sample.wetness<=1);
  assert(sample.cloudCover>=.9);assert.equal(sample.warmth,0);
 }
}
for(const options of [{},{night:true},{fogTown:true}]){
 const scene=new THREE.Scene(),env=new Environment(scene,'wet-default',options),anchor=new THREE.Vector3(0,40,180),world={};
 try{
  assert.equal(env.state.wetness,WET_CLIMATE.initial,'every launch mood starts wet');
  const particles=env.streakGeometry.attributes.position.array,objects=scene.children.length;
  // Worst case: half an hour with no precipitation, including seasonal travel.
  // Even a forecast without a wetness channel must retain the saturated floor.
  env.climate={sample:()=>({weatherAmount:.08,mist:.8,cloudCover:.96,warmth:0,mood:.88,wind:.3})};
  let last=env.state.wetness;
  for(let i=0;i<18000;i++){
   anchor.z=180-i*2.4;env.update(.1,anchor);const state=env.state;
   minimum=Math.min(minimum,state.wetness);maximumStep=Math.max(maximumStep,Math.abs(state.wetness-last));last=state.wetness;
   assert(state.wetness>=WET_CLIMATE.minimum);updateSurfaceWeather(world,state);
   assert.equal(world.surfaceUniforms.surfaceWetness.value,state.wetness,'roads and terrain receive persistent wetness');
  }
  assert(env.state.rainIntensity<.0001,'wet surfaces must not force constant rain');
  assert.equal(env.streakGeometry.attributes.position.array,particles);assert.equal(scene.children.length,objects,'weather adds no particle buffers or lights');
  assert(maximumStep<.001,'wetness changes without jumps');
  assert(env.ambient.intensity>0,'dark weather retains readable sky fill');
 }finally{env.dispose();assert.equal(scene.children.length,0);}
}
console.log(JSON.stringify({passed:true,minimumWetness:minimum,maximumWetnessStep:maximumStep,quietMinutesPerMood:30,launchMoods:3,climateSeeds:3}));
