import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {configureStructuralSampling} from '../src/structural-material-sampling.js';
import {configureMaterialRelief} from '../src/material-relief.js';
import {configureSnowMaterial} from '../src/snow.js';
import {usesReference,nodeTextures} from './helpers/node-graph.mjs';

// Layers are composed both ways in production: buildings install the shared
// sampler last; the world adds relief after creating shared concrete paving.
// Test native graph/resource contracts. Pixel/derivative correctness still
// requires the real WebGPU material gate, not a legacy GLSL hook invocation.
const maps=Array.from({length:4},()=>new THREE.DataTexture(new Uint8Array([128,128,255,255]),1,1));
const wet={value:.8},snow={value:.2};
for(const samplerFirst of [false,true]){
 const material=new THREE.MeshPhysicalNodeMaterial({map:maps[0],normalMap:maps[1],bumpMap:maps[2],roughnessMap:maps[3]});
 configureSnowMaterial(material,snow);
 if(samplerFirst)configureStructuralSampling(material);
 configureMaterialRelief(material,'masonry',wet);
 if(!samplerFirst)configureStructuralSampling(material);
 const key=material.customProgramCacheKey(),graphs=[material.colorNode,material.normalNode,material.roughnessNode];
 assert(graphs.every(n=>n?.isNode),'all surface channels must be native nodes');
 assert(usesReference(material,wet)&&usesReference(material,snow),'shared live weather survives either setup order');
 assert.deepEqual([material.map,material.normalMap,material.bumpMap,material.roughnessMap],maps,'the same mapped PBR resources remain owned by their original kit');
 const sampled=nodeTextures(material);for(const map of [maps[0],maps[1],maps[3]])assert(sampled.has(map),'mapped channels retain source textures');
 assert.equal(material.userData.structuralSampling.metresPerTile,3.2);
 for(const layer of ['snow','relief','structural-mapping'])assert.equal(material.userData.surfaceLayers.filter(k=>k===layer).length,1);
 configureStructuralSampling(material);assert.deepEqual([material.colorNode,material.normalNode,material.roughnessNode],graphs,'repeated configuration cannot grow graphs');
 wet.value=.2;snow.value=.8;assert.equal(material.customProgramCacheKey(),key,'weather changes do not recompile');
 const clone=material.clone();configureSnowMaterial(clone,snow);assert.equal(clone.userData.surfaceLayers.filter(k=>k==='snow').length,1);assert.equal(clone.map,maps[0]);clone.dispose();
 material.dispose();
}
maps.forEach(map=>map.dispose());
console.log('Structural sampling: native channels, shared PBR maps/weather, both setup orders, idempotence and clone ownership passed; GPU pixels validated separately.');
