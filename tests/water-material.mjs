import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createWaterMaterial,createWaterUniforms,bindWaterSky,updateWaterWeather,createBasinWaterGeometry,sampleWaterWaves,WATER_BUDGET,disposeWaterUniforms} from '../src/water-material.js';

const uniforms=createWaterUniforms(),water=createWaterMaterial(uniforms,{persistent:true});
assert.equal(water.metalness,0,'water must not inherit the metal response of the old landmark pool');
assert.equal(water.ior,1.333);assert.equal(water.transparent,false);assert.equal(water.depthWrite,true);
assert.equal(WATER_BUDGET.additionalPasses,0);assert.equal(WATER_BUDGET.textures,1);assert(WATER_BUDGET.textureBytesWithMips<90000);
assert.equal(WATER_BUDGET.waves,5);assert(WATER_BUDGET.maximumHeight<.23);
// Cache rotation and night weather must reach every water consumer through
// the same objects, without allocating a separate reflection environment.
const sky={previousCloud:{value:new THREE.Texture()},currentCloud:{value:new THREE.Texture()},cloudBlend:{value:.2},sun:{value:new THREE.Vector3(0,-1,0)},fogColor:{value:new THREE.Color(.02,.03,.04)},weather:{value:.4},mist:{value:.8},lightning:{value:0},lightningDirection:{value:new THREE.Vector3(0,1,0)}};
let skyDisposals=0;sky.previousCloud.value.addEventListener('dispose',()=>skyDisposals++);sky.currentCloud.value.addEventListener('dispose',()=>skyDisposals++);
bindWaterSky(uniforms,sky);assert.equal(uniforms.waterSkyEnabled.value,1);assert.equal(WATER_BUDGET.sharedSkyCacheReads,2);
assert.equal(uniforms.waterSkyCurrent,sky.currentCloud);assert.equal(uniforms.waterSkyFogColor,sky.fogColor);assert.equal(uniforms.waterSkySun,sky.sun);
sky.cloudBlend.value=.75;sky.fogColor.value.setRGB(.01,.015,.02);assert.equal(uniforms.waterSkyBlend.value,.75);assert.equal(uniforms.waterSkyFogColor.value.r,.01);
let maxSlope=0,maxHeight=0,maxFrameChange=0;
for(const wind of [0,.3,.7,1])for(let i=0;i<600;i++){
 const x=Math.sin(i*1.37)*64000,z=Math.cos(i*2.31)*85000,t=13320+i*.73;
 const a=sampleWaterWaves(x,z,t,wind),b=sampleWaterWaves(x,z,t+1/60,wind);
 for(const v of Object.values(a))assert(Number.isFinite(v));
 maxSlope=Math.max(maxSlope,Math.hypot(a.dx,a.dz));maxHeight=Math.max(maxHeight,Math.abs(a.height));maxFrameChange=Math.max(maxFrameChange,Math.abs(a.height-b.height));
 assert(Math.abs(a.height)<=WATER_BUDGET.maximumHeight+1e-8);
 assert(Math.abs(a.height-b.height)<.004,'normal spectrum must advect without per-frame jumps');
}
assert(maxSlope<.28,'subdued estuary waves, not storm surf');assert(maxHeight>.08,'independent waves have useful surface variation');
updateWaterWeather(uniforms,{elapsed:13320,wind:.7,rainIntensity:.4});assert.equal(uniforms.waterClock.value,13320);assert.equal(uniforms.waterRain.value,.4);
updateWaterWeather(uniforms,{elapsed:13320.1,wind:.2,rainIntensity:.1});assert.equal(uniforms.waterClock.value,13320.1,'wind strength never rescales time/phase');
for(const [rx,rz,segments] of [[70,130,48],[1500,900,96]]){
 const geometry=createBasinWaterGeometry(rx,rz,segments),p=geometry.attributes.position,d=geometry.attributes.waterDepth,n=geometry.attributes.normal,ix=geometry.index.array;
 assert.equal(p.count,1+segments*4);assert.equal(d.count,p.count);
 let area=0;
 for(let i=0;i<p.count;i++){
  assert.equal(p.getY(i),0,'water surface remains the physical recovery/query level');assert(n.getY(i)>.999,'visible top face normal');
  assert(d.getX(i)>=0&&d.getX(i)<=8);
 }
 for(let i=0;i<ix.length;i+=3){const a=ix[i],b=ix[i+1],c=ix[i+2],cross=(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a));assert(cross>0,'no reversed or degenerate shore triangles');area+=cross/2;}
 assert(Math.abs(area/(Math.PI*rx*rz)-1)<.004,'ring stations preserve the authored water footprint');
 geometry.dispose();
}
water.dispose();disposeWaterUniforms(uniforms);assert.equal(skyDisposals,0,'water must not dispose the cloud cache it borrows');sky.previousCloud.value.dispose();sky.currentCloud.value.dispose();console.log(JSON.stringify({passed:true,waveSamples:2400,maxHeight,maxSlope,maxFrameChange,...WATER_BUDGET}));
