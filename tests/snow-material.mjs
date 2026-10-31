import assert from 'node:assert/strict';
import * as THREE from 'three';
import {configureSnowMaterial} from '../src/snow.js';
import {updateSurfaceWeather} from '../src/surfaces.js';
const world={};updateSurfaceWeather(world,{seasonPhase:.5});const uniform=world.surfaceUniforms.surfaceSnow;assert.equal(uniform.value,0,'spring has no snow');
const material=new THREE.MeshStandardMaterial(),base=THREE.ShaderLib.standard,shader={uniforms:{},vertexShader:base.vertexShader,fragmentShader:base.fragmentShader};configureSnowMaterial(material,uniform);configureSnowMaterial(material,uniform);material.onBeforeCompile(shader);
assert.equal(shader.uniforms.settledSnow,uniform,'surfaces share the changing snow value');assert.match(shader.vertexShader,/vSettledNormal/);assert.match(shader.fragmentShader,/snowUp=smoothstep/);assert.match(shader.fragmentShader,/roughnessFactor=mix/);
updateSurfaceWeather(world,{seasonPhase:3.5});assert(uniform.value>.9,'snow accumulates at winter peak');updateSurfaceWeather(world,{seasonPhase:3.9});assert(uniform.value<.92&&uniform.value>0,'snow changes smoothly across winter');updateSurfaceWeather(world,{seasonPhase:.5});assert.equal(uniform.value,0,'snow melts again');material.dispose();console.log(JSON.stringify({passed:true,checks:['shared season uniform','upward-facing snow','roughness','gradual winter transition']}));
