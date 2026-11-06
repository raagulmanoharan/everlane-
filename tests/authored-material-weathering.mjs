import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import {usesReference,nodeTextures} from './helpers/node-graph.mjs';
import {configureSnowMaterial} from '../src/snow.js';
import {configureAuthoredWeathering} from '../src/authored-material-weathering.js';

// Native graph/binding/resource contracts; real shader and visual behavior are
// checked by the WebGPU material and gameplay capture gates.
const map=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const snow={value:.92},wetness={value:.7};
const materials=[];
try{
 for(const kind of ['concrete','plaster','steel','galvanized','copper','dark','paint','gravel']){
  const material=new THREE.MeshStandardNodeMaterial({map,bumpMap:map,roughness:.8});materials.push(material);
  configureSnowMaterial(material,snow);configureAuthoredWeathering(material,kind,wetness);
  const key=material.customProgramCacheKey(),graphs=[material.colorNode,material.normalNode,material.roughnessNode,material.metalnessNode];
  configureAuthoredWeathering(material,kind,wetness);assert.equal(material.customProgramCacheKey(),key);
  assert.deepEqual([material.colorNode,material.normalNode,material.roughnessNode,material.metalnessNode],graphs,'repeated setup cannot add graphs');
  assert(usesReference(material,wetness)&&usesReference(material,snow),'shared weather bindings survive layering');
  assert.equal(material.map,map);assert.equal(material.bumpMap,map);
  assert([...nodeTextures(material)].every(t=>t===map),'aging adds no private maps');
  assert(graphs.every(n=>n.isNode),'all channels have native graphs');
 }
 assert.equal(new Set(materials.map(material=>material.customProgramCacheKey())).size,8,'material profiles cannot alias different shader programs');
 wetness.value=1;snow.value=0;
 assert(materials.every(material=>usesReference(material,wetness)),'streamed templates retain live weather state');
 const standalone=new THREE.MeshStandardNodeMaterial();materials.push(standalone);
 configureAuthoredWeathering(standalone,'steel');assert(standalone.colorNode?.isNode,'unconfigured fixture has a valid native graph');
 assert.throws(()=>configureAuthoredWeathering(standalone,'paint'),/already configured/,'a shared material cannot silently change profile');
 console.log(JSON.stringify({passed:true,profiles:8,checks:['mapped material aging','snow binding preservation','shared live weather','explicit native graphs and existing maps','stable shader cache variants','no private texture allocation']}));
}finally{materials.forEach(material=>material.dispose());map.dispose();}
