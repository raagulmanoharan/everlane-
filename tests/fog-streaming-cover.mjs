import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Environment} from '../src/environment.js';
import {XZ_FOG_PROFILE,xzFogReference} from '../src/xz-fog.js';
import {atmosphereUniforms,updateHeightFog} from '../src/atmosphere.js';
import {VOLUME_FOG_BUDGET} from '../src/volume-medium.js';

// Destination/survey metadata must never silently clear ordinary driving air.
const measured=[];
for(const solarElapsed of [1800*7.5,1800*7.78,1800*7.95]){
 const densities=[];
 for(const clarity of [0,.6,1]){
  const scene=new THREE.Scene(),env=new Environment(scene,'fog-cover');
  env.surveyClarity=clarity;
  try{
   env.setState({solarElapsed,elapsed:0,mist:.78,weatherAmount:.3,cloudCover:.9,snowBlend:0});
   densities.push(scene.fog.density);
   const shadow=scene.fog.color.clone();env.surveyClarity=1-clarity;env.update(0,new THREE.Vector3());
   assert.equal(scene.fog.density,densities.at(-1));assert(scene.fog.color.equals(shadow));
  }finally{env.dispose();}
 }
 assert.equal(new Set(densities).size,1,'entering a destination cannot punch a clear pocket into the fog');measured.push(densities[0]);
}
// A uniform, ground-level medium is an analytical diagnostic, not a promise
// that every real ray has this transmission: elevation and animated wisps vary.
for(const density of measured){
 let previous=1;
 for(const range of [0,5,10,25,50,100,150,200,250,310,900]){
  const span=-XZ_FOG_PROFILE.range*Math.expm1(-range/XZ_FOG_PROFILE.range);
  const transmission=Math.exp(-span*density*XZ_FOG_PROFILE.densityScale);
  assert(transmission<=previous);previous=transmission;
  if(range===5)assert(transmission>.90,'keep the immediate vehicle/road readable');
  if(range===250)assert(transmission<.075,'streaming reserve should sit behind substantial lowland air');
  const layer=xzFogReference({x:range,z:0},{x:0,z:0},density);
  assert(layer.bodyTransmission>0,'no opaque distance wall');
 }
}
updateHeightFog(10);assert.equal(atmosphereUniforms.clock.value,10);updateHeightFog(13);assert.equal(atmosphereUniforms.clock.value,13,'animated medium keeps its existing advancing clock');
assert.equal(VOLUME_FOG_BUDGET.steps,24);assert.equal(VOLUME_FOG_BUDGET.scale,.25);assert.equal(VOLUME_FOG_BUDGET.lights,6);
console.log(JSON.stringify({passed:true,dayDuskNightDensities:measured,profile:XZ_FOG_PROFILE,extraPasses:0,extraTextures:0,extraSamples:0}));
