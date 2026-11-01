import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
const root=new URL('../public/assets/anonymous-driver/',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',root)));
assert.equal(manifest.license,'MIT');
assert.equal(manifest.version,'1.0.1');
const files=fs.readdirSync(root).filter(name=>name!=='manifest.json').sort();
assert.deepEqual(files,Object.keys(manifest.files).sort(),'package must retain its closed file roster');
for(const [name,record] of Object.entries(manifest.files)){
  const path=new URL(name,root);assert(!fs.lstatSync(path).isSymbolicLink());
  const bytes=fs.readFileSync(path);assert.equal(bytes.length,record.bytes);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),record.sha256,name);
}
const bytes=fs.readFileSync(new URL('model.glb',root));
assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.readUInt32LE(4),2);assert.equal(bytes.readUInt32LE(8),bytes.length);
const length=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.subarray(20,20+length));
const triangles=gltf.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+gltf.accessors[p.indices].count/3,0);
assert(triangles<=8000&&bytes.length<2*1024*1024);
assert.equal(gltf.skins.length,1);assert(gltf.skins[0].joints.length<=64);
assert(!gltf.animations?.length);
assert(gltf.buffers.every(b=>!b.uri)&&gltf.images.every(i=>i.bufferView!==undefined&&!i.uri),'asset must be self-contained');
assert.deepEqual(gltf.nodes.filter(n=>n.mesh!==undefined).map(n=>n.name).sort(),['Driver_Body','Driver_FaceCover','Driver_Hood']);
assert(!gltf.nodes.some(n=>/Eye|Lip|Jaw|Tongue|Mouth|Nose|Cheek/i.test(n.name||'')),'source facial rig must not be shipped');
assert(gltf.materials.every(m=>!m.alphaMode||m.alphaMode==='OPAQUE'),'face covering must be opaque');
for(const material of gltf.materials){
  const pbr=material.pbrMetallicRoughness,factor=pbr.baseColorFactor||[1,1,1,1];
  assert(Math.max(...factor.slice(0,3))-Math.min(...factor.slice(0,3))<1e-6,'black materials must have no blue tint');
  if(!pbr.baseColorTexture)assert(Math.max(...factor.slice(0,3))<=.004,'mask and gloves must have black albedo');
}
assert(gltf.materials.every(m=>!m.name.includes('m023_head')));
const provenance=JSON.parse(fs.readFileSync(new URL('provenance.json',root)));
assert.equal(provenance.revision,'0943055db6ec570bcef9f2c8b41c9e5467c808f9');
assert(provenance.normalization.sourceFaceRemoved&&provenance.normalization.covered);
const validation=JSON.parse(fs.readFileSync(new URL('validation.json',root)));
assert.equal(validation.appearance,'all-black');assert(validation.maxClothAlbedoByte<=36&&validation.opaqueMaskAndGloves);
console.log({passed:true,bytes:bytes.length,triangles,bones:gltf.skins[0].joints.length,license:manifest.license,sourceFaceRemoved:true});
