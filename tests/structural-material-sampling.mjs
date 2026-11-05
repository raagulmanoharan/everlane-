import assert from 'node:assert/strict';
import * as THREE from 'three';
import {configureStructuralSampling} from '../src/structural-material-sampling.js';
import {configureMaterialRelief} from '../src/material-relief.js';
import {configureSnowMaterial} from '../src/snow.js';

// Hooks are composed both ways in production: buildings install the shared
// sampler last; the world adds relief after creating shared concrete paving.
// Test the actual composed programs and texture ownership in both orders.
const maps=Array.from({length:4},()=>new THREE.DataTexture(new Uint8Array([128,128,255,255]),1,1));
const wet={value:.8},snow={value:.2};
const compile=material=>{const shader={uniforms:{},vertexShader:THREE.ShaderLib.physical.vertexShader,fragmentShader:THREE.ShaderLib.physical.fragmentShader};material.onBeforeCompile(shader);return shader;};
for(const samplerFirst of [false,true]){
 const material=new THREE.MeshPhysicalMaterial({map:maps[0],normalMap:maps[1],bumpMap:maps[2],roughnessMap:maps[3]});
 let earlier=0;material.onBeforeCompile=()=>earlier++;
 configureSnowMaterial(material,snow);
 if(samplerFirst)configureStructuralSampling(material);
 configureMaterialRelief(material,'masonry',wet);
 if(!samplerFirst)configureStructuralSampling(material);
 const key=material.customProgramCacheKey(),shader=compile(material),fragment=shader.fragmentShader;
 assert.equal(earlier,1,'previous material hooks are invoked once');
 assert.equal(shader.uniforms.reliefWetness,wet);assert.equal(shader.uniforms.settledSnow,snow);
 assert.deepEqual([material.map,material.normalMap,material.bumpMap,material.roughnessMap],maps,'the same mapped PBR resources remain owned by their original kit');
 for(const name of ['map','normalMap','roughnessMap','bumpMap'])assert(fragment.includes(`structuralRead( ${name},`),`${name} shares the same phase blend`);
 assert.equal((fragment.match(/textureGrad\(/g)||[]).length,2,'one helper with exactly two explicit-gradient texture reads, no triplanar six-read path');
 assert(!fragment.includes('texture2D( normalMap')&&!fragment.includes('texture2D( bumpMap'),'normal and height must never lag behind the albedo sampling phase');
 assert(fragment.indexOf('structuralPhaseA=')<fragment.indexOf('structuralRead( map,'),'shared phase initialized before all material texture evaluation');
 assert(fragment.includes('vec3 reliefN='),'relief normal perturbation survives either hook order');
 assert(fragment.indexOf('vec3 reliefN=')>fragment.indexOf('structuralRead( normalMap,'),'grain layers over the sampled mapped normal');
 assert(fragment.indexOf('roughnessFactor=clamp')<fragment.indexOf('roughnessFactor=mix(roughnessFactor,.96,settled)'),'snow retains final roughness authority');
 assert(shader.vertexShader.includes('instanceMatrix*structuralPosition'),'instanced geometry keeps world-metre detail');
 configureStructuralSampling(material);assert.equal(compile(material).fragmentShader,fragment,'repeated configuration must not expand duplicate sampling programs');
 wet.value=.2;snow.value=.8;assert.equal(material.customProgramCacheKey(),key,'weather changes do not recompile');
 material.dispose();
}
maps.forEach(map=>map.dispose());
console.log('Structural sampling: registered PBR phases, derivative filtering, resource reuse, both hook orders, live weather and final snow passed.');
