import assert from 'node:assert/strict';
import {canopyExposure} from '../src/canopy-exposure.js';
import {createFernGeometry} from '../src/fern-geometry.js';
import {createMeadowGrassGeometry} from '../src/meadow-grass.js';
import {generateBotanical} from '../src/botanical-geometry.js';
import {variation} from '../src/botanical-plan.js';
import {botanicalGeometry} from '../src/botanical-runtime.js';
import * as THREE from 'three';

const options=variation('Ash Medium',36330),a=generateBotanical(options,'both'),b=generateBotanical(options,'both');
for(const level of ['full','far']){
 assert.deepEqual(a[level].foliage.canopy,b[level].foliage.canopy,'sky visibility is deterministic across revisits');
 const d=a[level].foliage;
 assert.equal(d.canopy.length,d.position.length/3,'one byte per native vertex');
 assert.equal(d.canopy.byteLength,d.canopy.length);
 const g=botanicalGeometry(d);const canopy=g.attributes.canopy;assert.equal(canopy.normalized,false);assert(canopy.array instanceof Float32Array,'native scalar vertex inputs are decoded to a supported layout');for(let i=0;i<d.canopy.length;i++)assert(Math.abs(canopy.getX(i)-d.canopy[i]/255)<1e-7,'decoding must preserve every canonical exposure value');g.dispose();
 assert(Math.min(...d.canopy)<80&&Math.max(...d.canopy)>200,'crown interior and exposed tips retain different lighting');
}
assert(a.far.foliage.index.length<a.full.foliage.index.length,'native LOD reduction remains');
const full=a.full.bark,far=a.far.bark,ringUV=new Map();
const point=(d,i)=>Array.from(d.position.subarray(i*3,i*3+3),v=>v.toFixed(5)).join(',');
for(let i=0;i<full.position.length/3;i++){const key=point(full,i);if(!ringUV.has(key))ringUV.set(key,[]);ringUV.get(key).push(full.uv[i*2+1]);}
let shared=0;for(let i=0;i<far.position.length/3;i++){const values=ringUV.get(point(far,i));if(values){assert(values.some(v=>Math.abs(v-far.uv[i*2+1])<1e-5),'surviving bark rings retain their texture scale across LODs');shared++;}}
assert(shared>30);assert(Math.max(...full.uv)>5,'bark covers complete scans along the trunk, not a stretched fraction');
const empty=new THREE.BufferGeometry();empty.setAttribute('position',new THREE.Float32BufferAttribute([],3));assert.equal(canopyExposure(empty)(0,0,0),1);empty.dispose();
for(const high of [true,false]){
 const fern=createFernGeometry(73,high),again=createFernGeometry(73,high),different=createFernGeometry(92,high);
 assert.deepEqual(fern.attributes.position.array,again.attributes.position.array);assert.notDeepEqual(fern.attributes.position.array,different.attributes.position.array);
 assert.equal(fern.index.count/3,high?112:40);
 assert([...fern.attributes.normal.array].every(Number.isFinite));
 fern.computeBoundingBox();assert(fern.boundingBox.max.x-fern.boundingBox.min.x>1,'fronds spread in three dimensions');assert(fern.boundingBox.max.y>.4,'fronds arch above their root');
 fern.dispose();again.dispose();different.dispose();
}
const blades=createMeadowGrassGeometry({bladeCount:24,rootSpread:.42});assert.equal(blades.index.count/3,192);blades.dispose();
console.log('Foliage: deterministic canopy exposure, native LODs, byte-sized attributes, distinct folded ferns and bounded curved blades passed.');
