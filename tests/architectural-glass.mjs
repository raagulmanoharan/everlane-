import assert from 'node:assert/strict';
import {DoubleSide} from 'three/webgpu';
import {createArchitecturalGlass,GLAZING_BUDGET} from '../src/architectural-glass.js';
import {usesReference,nodeTextures} from './helpers/node-graph.mjs';
const wetness={value:.8};
for(const backed of [true,false]){
 const m=createArchitecturalGlass({backed,wetness});
 assert(m.isMeshPhysicalNodeMaterial);assert.equal(m.metalness,0);assert.equal(m.ior,1.5);
 assert.equal(m.transparent,!backed);assert.equal(m.depthWrite,backed);assert.equal(m.transmission,0);assert.equal(m.transmissionNode,null);
 assert(m.userData.preserveUv);assert(usesReference(m,wetness));assert.equal(nodeTextures(m).size,0);
 assert.equal(m.clearcoat,backed?1:0);if(!backed){assert.equal(m.side,DoubleSide);assert(m.forceSinglePass);}
 const clone=m.clone();assert.equal(clone.glassCoating,m.glassCoating);assert(usesReference(clone,wetness));assert.equal(clone.userData.surfaceLayers.filter(x=>x==='architectural-glazing').length,1);
 const key=m.customProgramCacheKey();wetness.value=.1;assert.equal(m.customProgramCacheKey(),key,'weather updates do not rebuild programs');
 clone.dispose();m.dispose();
}
for(const value of Object.values(GLAZING_BUDGET))assert.equal(value,0,'no texture/probe/transmission allocations');
console.log('Glazing: dielectric IOR/metalness, opaque backing vs single-pass panes, UV preservation, shared weather, clone ownership and zero texture/pass allocation contracts passed.');
