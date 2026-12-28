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
// Native height fog belongs to the scene. It must not replace the global
// Three shader chunks or bind a previous county's fog after a new drive.
const oldVertex=THREE.ShaderChunk.fog_pars_vertex,oldFragment=THREE.ShaderChunk.fog_fragment;
const first=new THREE.Scene(),second=new THREE.Scene();
assert.throws(()=>installHeightFog(first),/weather/);
first.fog=new THREE.FogExp2(0x657e87,.008);
second.fog=new THREE.FogExp2(0x9fb8c1,.013);
installHeightFog(first);
const air=first.fogNode;
installHeightFog(second);
assert(air?.isNode&&second.fogNode?.isNode);
assert.equal(first.fogNode,air);
assert.notEqual(second.fogNode,air);
assert.equal(THREE.ShaderChunk.fog_pars_vertex,oldVertex);
assert.equal(THREE.ShaderChunk.fog_fragment,oldFragment);
console.log(JSON.stringify({passed:true,checks:['mountain flank','opposite valley','drop-sensitive guardrail','level road shelf','scene-local height fog','stock shader chunks preserved']}));
