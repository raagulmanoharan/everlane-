import assert from 'node:assert/strict';
import {inflateRawSync} from 'node:zlib';
import {COUNTY_ASSET_ROOT} from '../src/county-release.js';
import {departureFor} from '../src/atlas-prefetch.js';
import {openDeparture,PAGE_BYTES} from '../src/phone-pavement.js';
import {chunkWindow,openingWindow} from '../src/streaming.js';
import {buildPhonePavement,splitDeparture} from '../tools/world/phone-pavement.mjs';

const directory='public'+COUNTY_ASSET_ROOT;
const archive=buildPhonePavement(directory);
const {start,tail,x,z}=splitDeparture(directory,archive);
assert(start.source.length<archive.source.length*.4);
const plan={start,tail,x,z};
const empty={getItem:()=>null};
assert.equal(departureFor('?stats=1&view=chase',empty,plan),plan);
for(const addr of ['route=crosstown','mode=free','story=v7','destination=harbour','qa=1','seed=10']){
 assert.equal(departureFor('?'+addr,empty,plan),null);
}
for(const key of ['elsewhere.free.position.v1','everwild.drive-starts.v1','everwild.crosstown.v1']){
 assert.equal(departureFor('',{getItem:k=>k===key?'1':null},plan),null);
}

const packet=Uint8Array.from(start.source).buffer, length=archive.source.readUInt32LE(4);
const reader=openDeparture(packet,length);
const pages=Math.ceil(length*4/PAGE_BYTES),directorySize=(pages+3)*4;
const ids=new Set(),view=new DataView(packet);
for(let i=0;i<view.getUint32(directorySize,true);i++)ids.add(view.getUint32(directorySize+4+i*4,true));
const offset=i=>archive.source.readUInt32LE((i+2)*4);
function verify(i){
 const raw=inflateRawSync(archive.source.subarray(offset(i),offset(i+1)));
 const values=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
 for(let j=0;j<values.length;j++){
  if(!Object.is(reader.read(i*PAGE_BYTES/4+j),values[j]))assert.fail('Altered pavement on page '+i);
 }
}
const initialBytes=reader.residentBytes;
assert.equal(initialBytes,packet.byteLength+4*pages);
assert.throws(()=>openDeparture(packet.slice(0,-1),length));
assert.throws(()=>reader.complete(tail.source.subarray(0,-1)));
for(let i=0;i<pages;i++){
 if(ids.has(i))verify(i);
 else assert.throws(()=>reader.read(i*PAGE_BYTES/4),/not resident/);
}
const beforeAttach=reader.residentBytes;
reader.complete(tail.source);
assert.equal(reader.residentBytes,beforeAttach+tail.source.byteLength);
for(let i=0;i<pages;i++)verify(i);
for(const radius of [3,4])for(let n=0;n<72;n++){
 const yaw=n*Math.PI/36, p={x:x+Math.sin(n)*32,z:z+Math.cos(n)*32};
 const opening=openingWindow(p,{yaw,radius});
 const keys=new Set(opening.wanted.map(t=>t.key));
 assert(keys.size<chunkWindow(p,{radius}).wanted.length);
 for(let d=-50;d<=155;d++){
  const key=[p.x-Math.sin(yaw)*d,p.z-Math.cos(yaw)*d].map(v=>Math.floor((v+32)/64)).join(',');
  assert(keys.has(key));
 }
}
console.log({pages,first:ids.size,exactFloats:length,openingBytes:start.source.length,backgroundBytes:tail.source.length});
