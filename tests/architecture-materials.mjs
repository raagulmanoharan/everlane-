import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as THREE from 'three/webgpu';
import {loadArchitectureMaterials,ARCHITECTURE_SURFACES} from '../src/architecture-materials.js';
import {configureSnowMaterial} from '../src/snow.js';
import {configureAuthoredWeathering} from '../src/authored-material-weathering.js';
import {usesReference,nodeTextures} from './helpers/node-graph.mjs';

const root=new URL('../public/assets/architecture-pbr/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',root)));
assert.deepEqual(fs.readdirSync(root).sort(),['LICENSE.txt','manifest.json',...manifest.files.map(f=>f.file)].sort(),'closed package roster');
let bytes=0;
for(const f of manifest.files){
 const data=fs.readFileSync(new URL(f.file,root));bytes+=data.length;
 assert.equal(data.length,f.bytes);assert.equal(crypto.createHash('sha256').update(data).digest('hex'),f.sha256);
 assert.equal(crypto.createHash('md5').update(data).digest('hex'),f.providerMD5);
 assert.equal(f.license,'CC0-1.0');assert(f.source.startsWith('https://dl.polyhaven.org/'));
 // JPEG SOF dimensions (not an unverified value copied from the filename).
 let size;for(let i=2;i<data.length;){assert.equal(data[i++],255);const marker=data[i++],length=data.readUInt16BE(i);if([0xc0,0xc1,0xc2].includes(marker)){size=[data.readUInt16BE(i+5),data.readUInt16BE(i+3)];break;}i+=length;}
 assert.deepEqual(size,[1024,1024]);
}
assert.equal(bytes,manifest.transferBytes);assert(bytes<=7*1024*1024);assert(manifest.decodedRGBAWithMipsBytes<=80*1024*1024);
for(const m of manifest.materials)assert(Math.abs(m.metresPerTile-ARCHITECTURE_SURFACES[m.family].metresPerTile)<1e-4,'physical source scale preserved');
const loaded=[],disposed=new Set(),loader={load(url,resolve){const t=new THREE.Texture();t.addEventListener('dispose',()=>disposed.add(t));loaded.push({url,t});queueMicrotask(()=>resolve(t));return t;}};
const borrowed={color:new THREE.Texture(),normal:new THREE.Texture(),roughness:new THREE.Texture()};
for(const t of Object.values(borrowed))t.addEventListener('dispose',()=>assert.fail('borrowed map disposed'));
const library=loadArchitectureMaterials({loader,wood:borrowed,stone:borrowed});await library.ready;
assert.equal(loaded.length,15);
for(const {url,t} of loaded){assert.equal(t.colorSpace,url.endsWith('-color.jpg')?THREE.SRGBColorSpace:THREE.NoColorSpace);assert.equal(t.wrapS,THREE.RepeatWrapping);assert.equal(t.anisotropy,8);}
const wet={value:.7},snow={value:.1};
for(const family of Object.keys(ARCHITECTURE_SURFACES)){
 const m=new THREE.MeshStandardNodeMaterial({color:0xcccccc});configureSnowMaterial(m,snow);
 library.apply(m,family);configureAuthoredWeathering(m,family==='metal'?'steel':'concrete',wet);
 const clone=m.clone();library.apply(clone,'concrete');configureSnowMaterial(clone,snow);
 assert.equal(m.map,library.surfaces[family].color);assert.equal(clone.map,library.surfaces.concrete.color);
 assert(nodeTextures(clone).has(library.surfaces.concrete.normal));
 assert(usesReference(m,snow)&&usesReference(m,wet));assert(usesReference(clone,snow));
 const key=m.customProgramCacheKey();wet.value=.2;snow.value=.8;assert.equal(m.customProgramCacheKey(),key);
 library.apply(m,family);assert.equal(m.userData.surfaceLayers.filter(x=>x==='architectural-mapping').length,1);
 assert.equal(m.bumpMap,null);assert.equal(m.metalnessMap,family==='metal'?library.surfaces.metal.surface:null);
 m.dispose();clone.dispose();
}
assert.equal(loaded.length,15,'configuration/clone/return must not allocate textures');
for(const family of ['brick','slate','wood'])assert.equal(ARCHITECTURE_SURFACES[family].stochastic,false,'courses and grain cannot dissolve');
library.dispose();library.dispose();assert.equal(disposed.size,15);
console.log('Architecture: 15 original 1K maps, hashes/license/budget, shared ownership, native channels, weather, clone rebinding and directional courses passed.');
