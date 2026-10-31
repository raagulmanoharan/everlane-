import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {configureGround} from '../src/surfaces.js';
import {ecologyAt,ecologyUniform,ecologyGLSL} from '../src/ground-ecology.js';
const world={seed:12345,surfaceUniforms:{surfaceSnow:{value:0},surfaceAutumn:{value:0},surfaceSummer:{value:0},surfaceWetness:{value:0}},grass:{material:new THREE.MeshLambertMaterial()},terrainMaterial:new THREE.MeshStandardMaterial()};
const ground={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};configureGround(world,world.terrainMaterial);world.terrainMaterial.onBeforeCompile(ground);
World.prototype.configureGrass.call(world);const grass={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};world.grass.material.onBeforeCompile(grass);
assert.equal(ground.uniforms.ecologySeed,ecologyUniform(world),'ground uses the seeded world field');assert(ground.fragmentShader.includes(ecologyGLSL));assert.match(ground.fragmentShader,/ecologyWeights\(p\)/);assert.match(grass.fragmentShader,/vColor\.r/);assert.match(grass.fragmentShader,/strawColor/);assert.match(grass.fragmentShader,/heathColor/);assert(!grass.vertexShader.includes('ecologyNoise'),'grass does not reevaluate field noise per blade vertex');
const seed=ecologyUniform(world).value,samples=[];for(let x=-500;x<=500;x+=25)for(let z=-500;z<=500;z+=25){let a=ecologyAt(x,z,seed);assert.deepEqual(a,ecologyAt(x,z,seed),'field must be stable');assert(a.every(v=>Number.isFinite(v)&&v>=0&&v<=1));samples.push(a);}
for(let i=0;i<3;i++)assert(samples.some(v=>v[i]>.25),`variant ${i} should occur`);assert.notDeepEqual(ecologyAt(100,200,ecologyUniform({seed:9}).value),ecologyAt(100,200,ecologyUniform({seed:10}).value));
world.terrainMaterial.dispose();world.grass.material.dispose();console.log(JSON.stringify({passed:true,samples:samples.length,checks:['shared seeded field','instance weights computed once','meadow, straw, heath and lush blending','stable per-seed output']}));
