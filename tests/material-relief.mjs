import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {usesReference} from './helpers/node-graph.mjs';
import {configureMaterialRelief,MATERIAL_RELIEF_KINDS} from '../src/material-relief.js';
import {configureSnowMaterial} from '../src/snow.js';
const wetness={value:.8},snow={value:.3},map=new THREE.Texture(),normal=new THREE.Texture();
for(const kind of MATERIAL_RELIEF_KINDS){
 const material=new THREE.MeshStandardNodeMaterial({map,normalMap:normal});configureSnowMaterial(material,snow);configureMaterialRelief(material,kind,wetness);
 const key=material.customProgramCacheKey(),graphs=[material.colorNode,material.normalNode,material.roughnessNode];
 assert.equal(material.map,map);assert.equal(material.normalMap,normal);assert.equal(material.bumpMap,null,'relief must not allocate private textures');
 assert(usesReference(material,wetness)&&usesReference(material,snow),'snow and wetness must retain shared live bindings');
 assert(material.normalNode.isNode&&material.roughnessNode.isNode&&material.colorNode.isNode);
 configureMaterialRelief(material,kind,wetness);assert.deepEqual([material.colorNode,material.normalNode,material.roughnessNode],graphs,'idempotent setup must not replace graphs');
 wetness.value=.2;assert.equal(material.customProgramCacheKey(),key,'weather must not require a new program');
 const clone=material.clone();configureSnowMaterial(clone,snow);assert.equal(clone.userData.surfaceLayers.filter(k=>k==='snow').length,1,'streamed clone must not accumulate snow layers');clone.dispose();material.dispose();
}
map.dispose();normal.dispose();console.log('Material relief: shared maps, live weather bindings, native channels, idempotence and stable program keys passed.');
