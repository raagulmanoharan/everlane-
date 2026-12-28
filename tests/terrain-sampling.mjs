import assert from 'node:assert/strict';
import {Texture} from 'three';
import {positionWorld,normalWorldGeometry} from 'three/tsl';
import {rockProjector,terrainSampler,weatheredRock} from '../src/render/terrain-sampling.js';
import {materialNodes,nodeTextures} from './helpers/node-graph.mjs';

// Check the actual graph and resource budget. Comparing node identity catches
// independently shifted normals, even if their scale and tap count still match.
const albedo=new Texture(),details=new Texture();
const reads=(graph,map)=>materialNodes(graph).filter(n=>n.isTextureNode&&n.value===map);
const soil=terrainSampler(positionWorld.xz.mul(.5));
const earth={color:soil(albedo),normal:soil(details)};
assert.equal(earth.color.cNode,earth.normal.cNode,'both phases need the same blend');
const gradReads=map=>reads(earth,map).filter(n=>n.gradNode);
const color=gradReads(albedo),normal=gradReads(details);
assert.equal(color.length,2);
assert.equal(normal.length,2);
assert.notEqual(color[0].uvNode,color[1].uvNode);
for(let i=0;i<2;i++){
  assert.equal(normal[i].uvNode,color[i].uvNode);
  for(let axis=0;axis<2;axis++)assert.equal(normal[i].gradNode[axis],color[i].gradNode[axis]);
}

const bank=rockProjector(details,normalWorldGeometry,albedo)(positionWorld.mul(.27));
const hill=weatheredRock(details,positionWorld,normalWorldGeometry,albedo);
for(const [graph,taps] of [[bank,3],[hill,6]]){
  assert.deepEqual(nodeTextures(graph),new Set([albedo,details]));
  const uv=map=>reads(graph,map).map(n=>n.uvNode);
  const packed=uv(details),rgb=uv(albedo);
  assert.equal(packed.length,taps);
  assert.equal(rgb.length,taps);
  assert.equal(new Set(packed).size,taps);
  for(const projection of rgb)assert(packed.includes(projection),'colour must follow the packed rock scan');
}
albedo.dispose();
details.dispose();
console.log('Terrain graph passed shared soil gradients and blend, triplanar colour/relief alignment and sample budgets.');
