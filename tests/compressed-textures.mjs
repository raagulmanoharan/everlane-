import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import catalog from '../src/render/compressed-textures.json' with {type:'json'};
const hash=b=>createHash('sha256').update(b).digest('hex');
for(const[url,e]of Object.entries(catalog.entries)){
 const bytes=fs.readFileSync('public'+catalog.root+'/'+e.file),original=fs.readFileSync('public'+url);
 assert.equal(hash(bytes),e.sha256,'Encoded asset does not match immutable catalog');assert.equal(hash(original),e.sourceSha256,'Source artwork changed without rebuilding derivative');
 assert.equal(e.file,e.sha256+'.ktx2');assert.equal(bytes.length,e.encodedBytes);
 assert.equal(bytes.subarray(0,12).toString('hex'),'ab4b5458203230bb0d0a1a0a','KTX2 magic');
 assert.equal(bytes.readUInt32LE(20),e.width);assert.equal(bytes.readUInt32LE(24),e.height);assert.equal(bytes.readUInt32LE(40),e.levels);
 assert.equal(e.levels,Math.floor(Math.log2(Math.max(e.width,e.height)))+1,'Full mip chain required');
 const dfd=bytes.readUInt32LE(48);assert.equal(bytes[dfd+14],e.colorSpace==='srgb'?2:1,'KTX transfer function must match material channel');
 assert(e.quality.rgbPSNRdB>=38);assert((e.quality.normalAngleP95Degrees||0)<=2);assert((e.quality.alphaCoverageChangedFraction||0)<=.0025);
}
console.log('compressed texture catalog: '+Object.keys(catalog.entries).length+' immutable original-size files, source hashes, full mips and transfer functions verified');

for(const file of ['basis_transcoder.js','basis_transcoder.wasm'])assert.equal(hash(fs.readFileSync('public/assets/texture-codecs/r187/'+file)),hash(fs.readFileSync('node_modules/three/examples/jsm/libs/basis/'+file)),'Runtime transcoder must match pinned Three r187');
