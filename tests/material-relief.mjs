import assert from 'node:assert/strict';
import * as THREE from 'three';
import {configureMaterialRelief,MATERIAL_RELIEF_KINDS} from '../src/material-relief.js';
import {configureSnowMaterial} from '../src/snow.js';
const wetness={value:.8},snow={value:.3},map=new THREE.Texture(),normal=new THREE.Texture();
for(const kind of MATERIAL_RELIEF_KINDS){
 const material=new THREE.MeshStandardMaterial({map,normalMap:normal});configureSnowMaterial(material,snow);configureMaterialRelief(material,kind,wetness);
 const key=material.customProgramCacheKey(),compile=()=>{const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};material.onBeforeCompile(shader);return shader;};
 const shader=compile();assert.equal(material.map,map);assert.equal(material.normalMap,normal);assert.equal(material.bumpMap,null,'no per-material texture allocation');assert.equal(shader.uniforms.reliefWetness,wetness);assert.equal(shader.uniforms.settledSnow,snow);
 assert(shader.fragmentShader.indexOf('reliefHeight')<shader.fragmentShader.indexOf('float settled='),'snow covers weathered albedo');
 assert(shader.fragmentShader.indexOf('roughnessFactor=clamp')<shader.fragmentShader.indexOf('roughnessFactor=mix(roughnessFactor,.96,settled)'),'snow keeps final roughness authority');
 assert(!shader.fragmentShader.includes('texture2D'),'relief adds no texture fetches');
 assert(shader.vertexShader.includes('instanceMatrix*reliefPosition'),'world scales work on instanced fixtures too');
 configureMaterialRelief(material,kind,wetness);assert.equal(compile().fragmentShader,shader.fragmentShader,'idempotent configuration');wetness.value=.2;assert.equal(material.customProgramCacheKey(),key,'weather does not recompile');material.dispose();
}
map.dispose();normal.dispose();console.log('Material relief: shared maps, live weather, snow layering, instance coordinates and stable program keys passed.');
