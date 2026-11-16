import assert from 'node:assert/strict';
import * as THREE from 'three';
import {XZ_FOG_PROFILE as profile,xzFogReference} from '../src/xz-fog.js';
import {atmosphereUniforms,installHeightFog,setFogPlayerPosition} from '../src/atmosphere.js';
import {VolumetricFogPass} from '../src/volumetric-fog.js';

const origin={x:0,z:0};
for(const density of [0,.002,.011,.025]){
 let previous=1;
 for(const range of [0,.01,1,12,18,30,50,65,75,100,150,310,900,12000]){
  const point={x:range*.6,y:0,z:range*.8},sample=xzFogReference(point,origin,density);
  assert.equal(sample.bodyTransmission,xzFogReference({...point,y:2400},origin,density).bodyTransmission,'height must not change horizontal visibility');
  const shifted=xzFogReference({x:point.x+64000,y:3000,z:point.z-49000},{x:64000,z:-49000},density);
  assert(Math.abs(sample.bodyTransmission-shifted.bodyTransmission)<1e-12,'translation/revisits preserve horizontal visibility');
  const t=sample.bodyTransmission*sample.hazeTransmission;assert(t<=previous+1e-12&&t>=0&&t<=1);previous=t;
  if(range===0)assert.equal(t,1);
  else {assert(t<1,'no clear-radius plateau');const a=xzFogReference({x:range-.0001,z:0},origin,density),b=xzFogReference({x:range+.0001,z:0},origin,density);assert(Math.abs(a.bodyTransmission-b.bodyTransmission)<=.0002*density*profile.densityScale*profile.share+1e-12,'no discontinuity beyond the analytic extinction derivative bound');}
  // At ground level in a uniform medium, split extinction must conserve the
  // former optical depth rather than applying two complete fog layers.
  const span=-profile.range*Math.expm1(-range/profile.range),total=Math.exp(-span*density*profile.densityScale);
  const rest=Math.exp(-span*density*profile.densityScale*(1-profile.share));
  assert(Math.abs(sample.bodyTransmission*rest-total)<1e-12);
 }
}
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x647181,.011);
const material=new THREE.MeshStandardMaterial(),mesh=new THREE.Mesh(new THREE.BoxGeometry(),material);scene.add(mesh);
const stockFog=THREE.ShaderChunk.fog_fragment;installHeightFog(scene);
assert(scene.fogNode?.isNode);assert.equal(mesh.material,material,'installation must not clone shared materials');assert.equal(THREE.ShaderChunk.fog_fragment,stockFog);
const anchor=atmosphereUniforms.horizontalAnchor.value;setFogPlayerPosition(64000,-49000);assert.equal(atmosphereUniforms.horizontalAnchor.value,anchor);assert.deepEqual(anchor.toArray(),[64000,-49000]);setFogPlayerPosition(NaN,12);assert.deepEqual(anchor.toArray(),[64000,-49000]);setFogPlayerPosition(0,0);
const camera=new THREE.PerspectiveCamera(70,1.6,.045,48000),pass=new VolumetricFogPass(camera,{depthTexture:new THREE.DepthTexture(1,1,THREE.FloatType)});
pass.update({},scene.fog);assert.equal(pass.material.uniforms.fogDensity.value,scene.fog.density*profile.densityScale*(1-profile.share));
pass.setSize(3840,2160);assert.deepEqual(pass.state.resolution,[480,270]);assert.equal(pass.state.steps,24);assert.equal(pass.state.extraShadowMaps,0);assert.equal(pass.state.nearClearRadius,0);pass.dispose();mesh.geometry.dispose();material.dispose();
console.log(JSON.stringify({passed:true,profile,scope:'XZ height/translation invariance, continuity, extinction split, shared-material ownership and unchanged pass budgets'}));
