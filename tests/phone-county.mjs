import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {gridKey,ROAD_GRID_LIMIT,openRoadGrid} from '../src/county-road-grid.js';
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
assert(phone.retainedArchiveBytes<bytes.byteLength*.65);
assert.equal(typeof Object.getOwnPropertyDescriptor(manifest,'movements').get,'function');
assert.throws(()=>openRoadGrid(new ArrayBuffer(4),1),/Invalid road index/);
// Independent reference for the original 128 m segment-to-cell test.
const file=Buffer.concat(before.buffers.roads.map(f=>gunzipSync(readFileSync(root+'/'+f))));
const points=new Float32Array(file.buffer,file.byteOffset,file.byteLength/4);
const junctions=new Map(before.junctions.map(j=>[j.id,j]));
const grid=new Map(),apronGrid=new Map();
let references=0;
for(const r of before.roads)for(let i=r.start;i<r.start+r.count-1;i++){
  const a=8*i,c=a+8,j=points[a+6]&32?junctions.get(r.junction):null;
  const xs=[points[a],points[c]],zs=[points[a+2],points[c+2]];
  if(j){xs.push(j.x);zs.push(j.z);}
  for(let x=Math.floor((Math.min(...xs)-r.width/2)/128);x<=Math.floor((Math.max(...xs)+r.width/2)/128);x++)
    for(let z=Math.floor((Math.min(...zs)-r.width/2)/128);z<=Math.floor((Math.max(...zs)+r.width/2)/128);z++){
      const k=gridKey(x,z);
      if(!grid.has(k))grid.set(k,[]);
      grid.get(k).push(i);references++;
      if(j){
        if(!apronGrid.has(k))apronGrid.set(k,[]);
        apronGrid.get(k).push(i);
      }
    }
}
for(const [table,reference] of [[phone.roadGrid.grid,grid],[phone.roadGrid.apronGrid,apronGrid]]){
  assert.equal(table.size,reference.size);
  assert.equal(table.cached,0);
  for(const [cell,row] of reference)assert.deepEqual(table.get(cell),row);
  assert.equal(table.get(gridKey(2000,-2000)),undefined);
  assert(table.cached<=ROAD_GRID_LIMIT);
  const first=reference.keys().next().value;
  assert.deepEqual(table.get(first),reference.get(first));
  table.clear();assert.equal(table.cached,0);
}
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
console.log(JSON.stringify({references,cells:grid.size,apronCells:apronGrid.size,roadGridBytes:phone.roadGrid.bytes,fullBytes:original.length,compactJSON,archiveBytes:bytes.byteLength,retainedArchiveBytes:phone.retainedArchiveBytes,parcelCount:manifest.districtLots.length,
  offsetChecks:manifest.pavementOffsets.length,cacheCapacity:PARCEL_PAGE*PARCEL_CACHE,spatialChecks:checks}));

// The first drive carries all map footprints and only the local interior
// records. A failed transfer must leave all local queries intact.
const departure={z:-21377};
const {start,tail,full}=buildPhoneManifest(root,departure);
assert.deepEqual(full.source,source);
const packet=asset=>Uint8Array.from(asset.source).buffer;
assert(start.source.length<full.source.length*.7);
const split=await openPhoneManifest(packet(start),true);
const staged=createDistrictIndex(split.manifest,split.parcelAt);
assert.deepEqual(staged.within(-8294,departure.z,2600),reference.within(-8294,departure.z,2600));
assert.throws(()=>split.complete(packet(tail).slice(0,-1)),/Incomplete/);
assert.throws(()=>split.parcelAt(0),/not resident/);
assert.deepEqual(staged.near(departure.z,500),reference.near(departure.z,500));
const far=before.districtLots[0];
const heightSample=staged.influence(far.x,far.z);
assert.equal(heightSample.height,far.y-.12);
assert(staged.within(far.x,far.z,500,true).some(r=>r.id===far.id&&r.height===far.height));
const retained=split.retainedArchiveBytes;
split.complete(packet(tail));
assert.equal(split.retainedArchiveBytes,retained+tail.source.byteLength);
assert.equal(split.complete,null);
assert.deepEqual(heightSample.lot,far);
for(const [i,lot] of before.districtLots.entries())assert.deepEqual(split.parcelAt(i),lot);
console.log('PASS streamed districts',start.source.length,tail.source.length,before.districtLots.length);
