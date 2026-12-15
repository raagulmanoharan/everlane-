import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
const root=new URL('../public/assets/anonymous-driver/',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',root)));
assert.equal(manifest.license,'MIT');
assert.equal(manifest.version,'2.0.0');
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
assert.equal(gltf.skins.length,1);assert(gltf.skins[0].joints.length===80);
assert(!gltf.animations?.length);
assert(gltf.buffers.every(b=>!b.uri)&&gltf.images.every(i=>i.bufferView!==undefined&&!i.uri),'asset must be self-contained');
assert.deepEqual(gltf.nodes.filter(n=>n.mesh!==undefined).map(n=>n.name).sort(),['Driver_Body','Driver_Head']);
for(const joint of ['Head','REye','LEye','REyeBlinkTop','LEyeBlinkTop','R Hand','L Hand'])
  assert(gltf.nodes.some(n=>n.name==='Bip01 '+joint),joint);
assert.equal(gltf.materials.length,4);
for(const m of gltf.materials){
  assert(m.pbrMetallicRoughness.baseColorTexture);
  if(m.name==='Cropped hair')assert.equal(m.alphaMode,'MASK');
  else {assert(m.normalTexture);assert.equal(m.alphaMode||'OPAQUE','OPAQUE');}
}
const provenance=JSON.parse(fs.readFileSync(new URL('provenance.json',root)));
assert.equal(provenance.revision,'0943055db6ec570bcef9f2c8b41c9e5467c808f9');
assert.equal(provenance.asset,'Male_Adult_07');
const validation=JSON.parse(fs.readFileSync(new URL('validation.json',root)));
assert(validation.facialRig&&validation.hairCutout);
console.log({passed:true,bytes:bytes.length,triangles,bones:gltf.skins[0].joints.length,license:manifest.license});
