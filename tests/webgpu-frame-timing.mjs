import assert from 'node:assert/strict';
import {createFrameTiming} from '../src/render/frame-timing.js';

let reads=0;
const backend={device:{features:new Set(['timestamp-query'])},timestampQueryPool:{
  render:{currentQueryIndex:8,timestamps:new Map([['cloud',1],['mirror',2],['world',4],['post',3]])},
  compute:{currentQueryIndex:2,timestamps:new Map([['meshlet',.5]])},
}};
const renderer={backend,resolveTimestampsAsync(){throw Error('Public resolver silently skips work when tracking is disabled');}};
// One latch releases both pool reads; no subsequent frame may enqueue more.
let resolve;
for(const pool of Object.values(backend.timestampQueryPool))pool.resolveQueriesAsync=async()=>{reads++;pool.currentQueryIndex=0;assert.equal(backend.trackTimestamp,false);await new Promise(r=>{const previous=resolve;resolve=()=>{previous?.();r();};});};
const timing=createFrameTiming(renderer,{interval:1,capacity:2});
timing.begin();assert.equal(reads,0,'disabled instrumentation must do no GPU readback');
timing.enabled=true;timing.begin();assert.equal(backend.trackTimestamp,true);timing.end();
assert.equal(backend.trackTimestamp,false);assert.equal(timing.state.pending,1);
timing.begin();timing.end();assert.equal(reads,2,'only one bounded readback batch may be pending');
resolve();await new Promise(r=>setTimeout(r,0));
assert.equal(timing.state.last.total,10.5,'cloud/mirror/world/post/compute must all be counted');
assert.equal(timing.state.pending,0);
for(let i=0;i<3;i++){backend.timestampQueryPool.render.currentQueryIndex=8;timing.begin();timing.end();resolve();await new Promise(r=>setTimeout(r,0));}
assert.equal(timing.state.samples,2,'sample history must be bounded');
assert.equal(timing.state.last.total,10,'an inactive compute pool cannot repeat stale timings');
const readsBefore=reads;timing.begin();timing.end();await new Promise(r=>setTimeout(r,0));
assert.equal(reads,readsBefore,'an empty bracket cannot map stale query buffers');
assert.equal(timing.state.samples,2,'empty render brackets cannot add zero-duration samples');
timing.dispose();timing.begin();assert.equal(backend.trackTimestamp,false);
const unavailable=createFrameTiming({backend:{device:{features:new Set()}}});
unavailable.enabled=true;unavailable.begin();unavailable.end();
assert.equal(unavailable.state.available,false);assert.equal(unavailable.state.p50Ms,null,'unavailable timing is not zero');
console.log('Native timing: full-pass sum, opt-in sampling, bounded asynchronous reads and unavailable-feature handling passed.');
