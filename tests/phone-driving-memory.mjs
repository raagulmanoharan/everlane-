import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { COUNTY } from '../src/county-config.js';
import { decodePavement } from '../src/county-pavement.js';
import { openPhonePavement, PAGE_BYTES, PAGE_LIMIT } from '../src/phone-pavement.js';
import { buildPhonePavement } from '../tools/world/phone-pavement.mjs';

const root='public'+COUNTY.assetRoot;
const unpack=name=>gunzipSync(readFileSync(root+'/'+name));
const manifest=JSON.parse(unpack('manifest.json.gz'));
const raw=Buffer.concat(manifest.buffers.pavement.map(unpack));
const data=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
const {source}=buildPhonePavement(root);
const bytes=source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength);
assert.throws(()=>openPhonePavement(bytes.slice(0,24),data.length),/Truncated/);
assert.throws(()=>openPhonePavement(bytes,data.length-1),/match/);
const paging=openPhonePavement(bytes,data.length);
// Check every float, including negative zero and both local dictionaries.
// Also revisit the first pages after exhausting and reusing the cache.
for (let i=0;i<data.length;i++) {
  if (!Object.is(data[i],paging.read(i))) assert.fail('Pavement value changed at '+i);
}
const offsets=Object.values(manifest.pavementOffsets);
const origins=[0,manifest.crosstown.origin,manifest.peninsula.pavingOrigin];
const cases=new Set();
for(let i=0;i<offsets.length;i+=401) cases.add(offsets[i]);
for(const origin of origins) cases.add(offsets.find(n=>n>=origin));
cases.add(offsets.at(-1));
for(const offset of cases){
  const origin=origins.findLast(n=>n<=offset);
  const original=decodePavement(data.subarray(origin),offset-origin);
  assert.deepEqual(decodePavement(paging,offset,origin),original);
  assert.deepEqual(decodePavement(data,offset,origin),original);
}
assert.equal(paging.residentBytes,bytes.byteLength+PAGE_LIMIT*PAGE_BYTES);
assert(paging.residentBytes<raw.byteLength*.4);

function glb(name){
  const file=readFileSync('public/assets/'+name);
  assert.equal(file.readUInt32LE(8),file.length);
  const end=20+file.readUInt32LE(12);
  const doc=JSON.parse(file.subarray(20,end));
  const view=({byteOffset=0,byteLength})=>file.subarray(end+8+byteOffset,end+8+byteOffset+byteLength);
  return {doc,view,bytes:file.length};
}
const riders=readdirSync('public/assets/narrative/people').filter(f=>f.endsWith('.glb')).sort();
assert(riders.length>=5);
let saved=0,riderSavings=0;
for(const [original,mobile] of [
  ['uploaded-car.glb','phone/sedan.glb'],['anonymous-driver/model.glb','phone/driver.glb'],
  ...riders.map(f=>['narrative/people/'+f,'phone/people/'+f])
]){
  const a=glb(original), b=glb(mobile);
  for (const field of ['images','materials','meshes','nodes','skins','accessors','animations'])
    assert.deepEqual(b.doc[field],a.doc[field],field);
  for(const [i,source] of a.doc.bufferViews.entries()){
    if(a.doc.images.some(image=>image.bufferView===i))continue;
    const stream=v=>v.extensions?.EXT_meshopt_compression??v;
    assert.deepEqual(b.view(stream(b.doc.bufferViews[i])),a.view(stream(source)),original+' view '+i);
  }
  if(original.startsWith('narrative/')){
    assert(b.bytes<a.bytes);
    riderSavings+=a.bytes-b.bytes;
  }else saved+=a.bytes-b.bytes;
}
assert(saved>2000000);
console.log(JSON.stringify({values:data.length,panelChecks:cases.size,originalBytes:raw.byteLength,
  packedBytes:bytes.byteLength,cacheLimit:PAGE_LIMIT*PAGE_BYTES,residentBytes:paging.residentBytes,modelTransferSaved:saved,passengerFiles:riders.length,riderSavings}));
