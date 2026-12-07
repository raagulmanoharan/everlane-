import assert from 'node:assert/strict';
import {createJuneDialogue,speechEnvelope} from '../src/june-dialogue.js';
let resolve,signal,body,now=1000,calls=0;
const d=createJuneDialogue({now:()=>now,fetchImpl:(_,o)=>{calls++;signal=o.signal;body=JSON.parse(o.body);return new Promise(r=>resolve=r);}});
let p=d.request({beat:'pickup',context:'riding'});assert.equal(body.beat,'pickup');d.cancel();assert(signal.aborted);resolve({ok:true,json:async()=>({reply:'Stale'})});assert.equal(await p,null);assert.equal(d.state.turns,0);
for(let i=0;i<7;i++){p=d.request({message:'hello '+i,scene:{time:'night'}});assert(body.history.length<=8);resolve({ok:true,json:async()=>({reply:'reply '+i})});assert.equal((await p).reply,'reply '+i);}
assert.equal(d.state.turns,4);
p=d.request({message:'hello'});resolve({ok:false,status:503,json:async()=>({error:'unavailable'})});assert.equal(await p,null);const before=calls;assert.equal(await d.request({beat:'seat'}),null);assert.equal(calls,before,'unavailable service must not retry every line');
now+=61000;p=d.request({message:'try again'});resolve({ok:true,json:async()=>({reply:'Here.'})});await p;assert.equal(d.state.status,'ready');d.dispose();assert.equal(await d.request({message:'disposed'}),null);assert.equal(d.state.turns,0);
const data=new Float32Array(24000);data.fill(.1,8000,16000);const e=speechEnvelope({sampleRate:24000,getChannelData:()=>data});assert.equal(e.values.length,60);assert.equal(e.values[0],0);assert(e.values[30]>.3);assert.equal(e.values[59],0);
console.log('PASS: cancellation/stale reply, context/history bounds, offline backoff, disposal and speech envelope silence');
