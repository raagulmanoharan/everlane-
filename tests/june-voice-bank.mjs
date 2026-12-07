import assert from 'node:assert/strict';
import {createJuneVoiceBank,speechEnvelope,JUNE_AUDIO_LIMITS as L} from '../src/june-voice-bank.js';
import {JUNE_SPEECH} from '../src/june-lines.js';
let concurrent=0,peak=0,requests=0,decoders=0;const make=seconds=>({length:seconds*24000,numberOfChannels:1,duration:seconds,sampleRate:24000,getChannelData:()=>new Float32Array(seconds*24000)});
const bank=createJuneVoiceBank({fetchImpl:async()=>{concurrent++;peak=Math.max(peak,concurrent);requests++;await new Promise(r=>setTimeout(r,2));concurrent--;return new Response(new Uint8Array(100));},decoderFactory:()=>{decoders++;return {decodeAudioData:async()=>make(9)};}});
const a=bank.get('pickup-0'),b=bank.get('pickup-0');assert.equal(a,b);assert(await a);assert.equal(requests,1);
assert(await bank.get('pickup-0'));assert.equal(requests,1);
for(const id of Object.keys(JUNE_SPEECH))assert(await bank.get(id));
assert.equal(peak,1);assert.equal(decoders,1);assert(bank.state.clips<=2&&bank.state.bytes<=L.cacheBytes&&bank.state.peakBytes<=L.cacheBytes);
assert.equal(await bank.get('../../anything'),null);
const env=speechEnvelope(make(1));assert(env.values.every(v=>v===0));
bank.dispose();assert.equal(bank.state.bytes,0);assert.equal(await bank.get('pickup-0'),null);
for(const [response,clip]of [[new Response(new Uint8Array(L.compressed+1)),make(1)],[new Response('x',{status:404}),make(1)],[new Response('x'),make(21)]]){
 const fail=createJuneVoiceBank({fetchImpl:async()=>response,decoderFactory:()=>({decodeAudioData:async()=>clip})});assert.equal(await fail.get('pickup-0'),null);assert.equal(fail.state.bytes,0);fail.dispose();
}
let finish;const cancel=createJuneVoiceBank({fetchImpl:()=>new Promise(r=>finish=r),decoderFactory:()=>({decodeAudioData:async()=>make(1)})});const pending=cancel.get('pickup-0'),queued=cancel.get('seat-0');cancel.dispose();finish(new Response(new Uint8Array(10)));assert.equal(await pending,null);assert.equal(await queued,null);assert.equal(cancel.state.bytes,0);
console.log('PASS: one decoder/fetch, two-clip LRU under 2 MiB, bounded queue, byte/duration limits, missing assets, silence envelope and disposal.');
