import assert from 'node:assert/strict';
import {MeshStandardNodeMaterial} from 'three/webgpu';
import {normalWorldGeometry} from 'three/tsl';
import {configureSnowMaterial} from '../src/snow.js';
import {updateSurfaceWeather} from '../src/surfaces.js';

const world={};
updateSurfaceWeather(world,{seasonPhase:.5});
const uniform=world.surfaceUniforms.surfaceSnow;
assert.equal(uniform.value,0,'spring has no snow');

const material=new MeshStandardNodeMaterial();
configureSnowMaterial(material,uniform);
const original=material.colorNode;
configureSnowMaterial(material,uniform);
assert.equal(material.colorNode,original,'reconfiguration must not accumulate snow layers');
assert.deepEqual(material.userData.surfaceLayers,['snow']);

// The native WebGPU implementation builds a TSL graph, with one shared
// coverage factor for pigment and roughness. Check the real graph inputs.
const nodesOf=root=>{
  const nodes=new Set();
  root.traverse(n=>nodes.add(n));
  return [...nodes];
};
const rough=material.roughnessNode;
assert.equal(rough.method,'mix');
assert.equal(rough.bNode.value,.96);
assert(nodesOf(material.colorNode).includes(rough.cNode),'colour and roughness share snow coverage');
const mask=nodesOf(rough.cNode);
assert(mask.some(n=>n.object===uniform&&n.property==='value'),'surfaces share the changing snow value');
const up=mask.find(n=>n.method==='smoothstep'&&n.cNode.components==='y');
assert(up&&nodesOf(up.cNode).includes(normalWorldGeometry),'snow follows the upward world normal');
assert(up.aNode.value>0&&up.bNode.value>up.aNode.value&&up.bNode.value<1);

updateSurfaceWeather(world,{seasonPhase:3.5});
assert(uniform.value>.9,'snow accumulates at winter peak');
updateSurfaceWeather(world,{seasonPhase:3.9});
assert(uniform.value<.92&&uniform.value>0,'snow changes smoothly across winter');
updateSurfaceWeather(world,{seasonPhase:.5});
assert.equal(uniform.value,0,'snow melts again');
material.dispose();
console.log('Shared seasonal snow, upward coverage, roughness and winter transition passed.');
