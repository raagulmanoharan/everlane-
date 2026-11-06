import assert from 'node:assert/strict';
import * as THREE from 'three';
import {volumeTransmission,volumeResolution,VOLUME_FOG_BUDGET} from '../src/volume-medium.js';
import {VolumetricFogPass} from '../src/volumetric-fog.js';

// Splitting a ray or crossing the old 12/18/30/65/75 m gates must never
// introduce a discontinuity. Extinction starts at zero distance, continuously.
for(const density of [0,.002,.008,.02]){
  assert.equal(volumeTransmission(density,0),1);
  for(const distance of [.1,1,12,18,30,42,65,75,150,260,900]){
    assert(Math.abs(volumeTransmission(density,distance)-volumeTransmission(density,distance/3)*volumeTransmission(density,distance*2/3))<1e-12);
    assert(Math.abs(volumeTransmission(density,distance+.001)-volumeTransmission(density,distance-.001))<.00005);
    if(density>0)assert(volumeTransmission(density,distance)<1);
  }
}
for(const size of [[1,1],[800,500],[1920,1080],[3840,2880],[7680,4320]]){
  const [w,h]=volumeResolution(...size);
  assert(w<=480&&h<=270,'4K photos and high DPI must not expand the fog budget');
  assert(w>=1&&h>=1);
}
assert.deepEqual(volumeResolution(1920,1080),[480,270]);
const noise=new THREE.Data3DTexture(new Uint8Array(128),4,4,4);
const camera=new THREE.PerspectiveCamera(70,1.6,.045,48000),pass=new VolumetricFogPass(camera,{densityMap:noise,depthTexture:new THREE.DepthTexture(1,1,THREE.FloatType)});
assert.equal(pass.needsSwap,false,'preserve scene depth for AO, motion and photo optics');
pass.setSize(3840,2880);assert.deepEqual(pass.state.resolution,[360,270]);
assert.equal(pass.state.sharedNoise,true);assert.equal(pass.state.steps,VOLUME_FOG_BUDGET.steps);
let targetDisposed=0,noiseDisposed=0;
for(const target of [pass.targetBuffer,pass.filtered])target.addEventListener('dispose',()=>targetDisposed++);noise.addEventListener('dispose',()=>noiseDisposed++);
pass.dispose();assert.equal(targetDisposed,2);assert.equal(noiseDisposed,0,'cloud field owns the shared texture');
noise.dispose();
console.log('Volumetric atmosphere: continuous extinction, bounded resolution, depth preservation and shared texture ownership passed.');
