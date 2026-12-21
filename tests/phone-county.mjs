import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {COUNTY} from '../src/county-config.js';
import {createDistrictIndex} from '../src/county-districts.js';
import {buildPhoneManifest} from '../tools/world/phone-manifest.mjs';
import {openPhoneManifest,PARCEL_PAGE,PARCEL_CACHE} from '../src/phone-manifest.js';

const root='public'+COUNTY.assetRoot;
const original=gunzipSync(readFileSync(root+'/manifest.json.gz'));
const before=JSON.parse(original);
const {source}=buildPhoneManifest(root);
const bytes=source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength);
await assert.rejects(openPhoneManifest(bytes.slice(0,16)),/Truncated/);
await assert.rejects(openPhoneManifest(bytes.slice(0,-1)),/header/);
const phone=await openPhoneManifest(bytes);
const {manifest,parcelAt}=phone;
assert.equal(phone.cachedPages,0);
for(const key of Object.keys(before))if(!['pavementOffsets','districtLots'].includes(key))assert.deepEqual(manifest[key],before[key]);
for(let i=0;i<before.pointFloats/8;i++)assert.equal(manifest.pavementOffsets[i],before.pavementOffsets[i]??-1);
for(const [i,lot] of before.districtLots.entries()){
  assert.deepEqual(parcelAt(i),lot);
  for(const [key,value] of Object.entries(manifest.districtLots[i]))assert.equal(value,lot[key]);
}
assert.equal(phone.cachedPages,PARCEL_CACHE);
assert.deepEqual(parcelAt(0),before.districtLots[0]);
assert.throws(()=>parcelAt(-1),RangeError);
assert.throws(()=>parcelAt(manifest.districtLots.length),RangeError);
const reference=createDistrictIndex(before),packed=createDistrictIndex(manifest,parcelAt);
let checks=0;
for(let i=0;i<before.districtLots.length;i+=109){
  const {x,z}=before.districtLots[i];
  for(const method of ['within','influence','localLots','near']){
    const args=method==='near'?[z,68]:[x,z];
    assert.deepEqual(packed[method](...args),reference[method](...args),method+' for parcel '+i);
    checks++;
  }
}
assert.equal(phone.cachedPages,PARCEL_CACHE);
const compactJSON=JSON.stringify({...manifest,pavementOffsets:undefined}).length;
assert(compactJSON<original.length*.55);
console.log(JSON.stringify({fullBytes:original.length,compactJSON,archiveBytes:bytes.byteLength,parcelCount:manifest.districtLots.length,
  offsetChecks:manifest.pavementOffsets.length,cacheCapacity:PARCEL_PAGE*PARCEL_CACHE,spatialChecks:checks}));
