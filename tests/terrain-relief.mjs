import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {installHeightFog} from '../src/atmosphere.js';
let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
const world=Object.assign(Object.create(World.prototype),{seed:seed|0});
for(const z of [-2500,-2700,-2900]){
 const region=world.regionAt(z),center=world.roadCenter(z),height=world.roadHeight(z),side=Math.sign(region.mountainSide);
 assert(region.weights.mountain>.95);assert(world.heightAt(center+side*60,z)-height>16,'mountain flank rises beside the road');
 assert(world.heightAt(center-side*60,z)-height< -20,'opposite side falls into a valley');
 assert.equal(world.barrierAt(-side,z).kind,'guardrail','the exposed valley has a safety barrier');
 for(const x of [center-6,center,center+6])assert(Math.abs(world.heightAt(x,z)-height)<.03,'the drivable road shelf remains level');
}
installHeightFog();const vertex=THREE.ShaderChunk.fog_pars_vertex,fragment=THREE.ShaderChunk.fog_fragment;
assert.match(fragment,/heightIntegral/);assert.match(fragment,/atmosphericFog/);assert.match(fragment,/lowIntegral/);installHeightFog();assert.equal(THREE.ShaderChunk.fog_pars_vertex,vertex,'fog installation is idempotent');
console.log(JSON.stringify({passed:true,checks:['mountain flank','opposite valley','drop-sensitive guardrail','level road shelf','altitude and color fog','idempotent shader setup']}));
