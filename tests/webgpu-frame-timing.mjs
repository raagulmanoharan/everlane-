import assert from 'node:assert/strict';
import {createFrameTiming} from '../src/render/frame-timing.js';

let release,reads=0;
const backend={device:{features:new Set(['timestamp-query'])},timestampQueryPool:{
  render:{timestamps:new Map([['cloud',1],['mirror',2],['world',4],['post',3]])},
  compute:{timestamps:new Map([['meshlet',.5]])},
}};
const renderer={backend,resolveTimestampsAsync:async()=>{reads++;await new Promise(resolve=>release=resolve);}};
// Use one latch for both resolver calls; a second frame must not enqueue work.
let resolve;
renderer.resolveTimestampsAsync=async()=>{reads++;await new Promise(r=>{const previous=resolve;resolve=()=>{previous?.();r();};});};
const timing=createFrameTiming(renderer,{interval:1,capacity:2});
timing.begin();assert.equal(reads,0,'disabled instrumentation must do no GPU readback');
timing.enabled=true;timing.begin();assert.equal(backend.trackTimestamp,true);timing.end();
assert.equal(backend.trackTimestamp,false);assert.equal(timing.state.pending,1);
timing.begin();timing.end();assert.equal(reads,2,'only one bounded readback batch may be pending');
resolve();await new Promise(r=>setTimeout(r,0));
assert.equal(timing.state.last.total,10.5,'cloud/mirror/world/post/compute must all be counted');
assert.equal(timing.state.pending,0);
for(let i=0;i<3;i++){timing.begin();timing.end();resolve();await new Promise(r=>setTimeout(r,0));}
assert.equal(timing.state.samples,2,'sample history must be bounded');
timing.dispose();timing.begin();assert.equal(backend.trackTimestamp,false);
const unavailable=createFrameTiming({backend:{device:{features:new Set()}}});
unavailable.enabled=true;unavailable.begin();unavailable.end();
assert.equal(unavailable.state.available,false);assert.equal(unavailable.state.p50Ms,null,'unavailable timing is not zero');
console.log('Native timing: full-pass sum, opt-in sampling, bounded asynchronous reads and unavailable-feature handling passed.');
