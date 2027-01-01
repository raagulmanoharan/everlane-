import assert from 'node:assert/strict';
import {gzipSync,gunzipSync} from 'node:zlib';
import {encodeRoadFloats,encodeCountyFloats,decodeCountyFloats,decodeCountyFloatSteps,decodeCountyFloatsAsync} from '../src/county-float-codec.js';
// Arbitrary IEEE bits, including NaN payloads, infinities, -0 and subnormals.
const bits=new Uint32Array(300017);let r=1937;
for(let i=0;i<bits.length;i++){r=(Math.imul(r,1664525)+1013904223)>>>0;bits[i]=r;}
bits.set([0,0x80000000,0x7f800000,0xff800000,0x7fc01234,1]);
for(const stride of [1,3,8,32]){
 const packed=encodeCountyFloats(new Float32Array(bits.buffer),stride),bytes=gunzipSync(gzipSync(packed));
 const output=decodeCountyFloats(bytes,{packed:true});
 assert.deepEqual(new Uint32Array(output.buffer),bits,'every bit survives');
 assert.deepEqual(new Uint32Array((await decodeCountyFloatsAsync(bytes,{packed:true})).buffer),bits);
 const steps=decodeCountyFloatSteps(bytes,{packed:true});let yields=0,step;
 do{step=steps.next();if(!step.done)yields++;}while(!step.done);
 assert.equal(yields,2,'large decodes yield to loading UI between bounded slices');
 for(const n of [0,4,15,bytes.length-1])assert.throws(()=>decodeCountyFloats(bytes.subarray(0,n),{packed:true}));
 for(const offset of [0,4,8,12]){const bad=new Uint8Array(bytes);new DataView(bad.buffer).setUint32(offset,0xffffffff,true);assert.throws(()=>decodeCountyFloats(bad,{packed:true}));}
}
assert.deepEqual(new Uint32Array(decodeCountyFloats(new Uint8Array(bits.buffer)).buffer),bits,'legacy releases remain readable');
assert.equal(decodeCountyFloats(encodeCountyFloats(new Float32Array()),{packed:true}).length,0);
assert.throws(()=>decodeCountyFloats(new Uint8Array(3)));
console.log('PASS lossless county transport: bit-exact float round trips, legacy data, cooperative slices and malformed/truncated input.');

const unaligned=new Uint8Array(9);unaligned.set(new Uint8Array(new Float32Array([1,-2]).buffer),1);assert.deepEqual([...decodeCountyFloats(unaligned.subarray(1))],[1,-2]);

// Road pages can start in the middle of a larger backing store.
const subset=bits.subarray(1,300017);
const roadBytes=gunzipSync(gzipSync(encodeRoadFloats(new Float32Array(subset.buffer,4,subset.length))));
assert.deepEqual(new Uint32Array((await decodeCountyFloatsAsync(roadBytes,{packed:true})).buffer),subset);
assert.throws(()=>encodeRoadFloats(new Float32Array(7)));
for(const [index,value] of [[4,3],[12,7]]){
 const invalid=Uint8Array.from(roadBytes);invalid[index]=value;
 assert.throws(()=>decodeCountyFloats(invalid,{packed:true}));
}
