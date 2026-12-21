import assert from 'node:assert/strict';
import {createFrameQueue} from '../src/render/frame-queue.js';
const fences=[],errors=[];
const queue=createFrameQueue({onSubmittedWorkDone:()=>new Promise((resolve,reject)=>fences.push({resolve,reject}))},{onError:e=>errors.push(e.message)});
for(let i=0;i<2;i++){assert(queue.available());queue.submitted();}
for(let i=0;i<1000;i++)assert(!queue.available(),'RAF cannot outrun a stalled GPU');
assert.equal(fences.length,2);assert.equal(queue.state.peak,2);
assert.equal(queue.consumeBackpressure(),true);
assert.equal(queue.consumeBackpressure(),false,'consumed pressure cannot leak into another frame or across pause');
fences[0].resolve();await Promise.resolve();assert(queue.available());queue.submitted();
assert.equal(queue.state.pending,2);assert(!queue.available());
fences[1].resolve();fences[2].resolve();await Promise.resolve();assert(queue.available());assert.equal(queue.state.pending,0);
assert.equal(queue.consumeBackpressure(),true,'retain the intervening skipped submission until consumed');
assert.equal(queue.consumeBackpressure(),false);
queue.submitted();fences[3].reject(Error('device lost'));await Promise.resolve();
assert(!queue.available());assert.deepEqual(errors,['device lost']);assert.equal(queue.state.pending,0);
const disposed=createFrameQueue({onSubmittedWorkDone:()=>Promise.reject(Error('disposed'))},{onError:()=>assert.fail('intentional disposal is not a device failure')});
disposed.submitted();disposed.dispose();await Promise.resolve();assert(!disposed.available());
console.log('PASS: two frames maximum, nonblocking backpressure, queue resumes, device loss and disposal handled.');

// iPhone keeps one frame in flight. Ordinary backgrounding should never
// count as a timeout. A genuinely stuck fence reports once, then stops.
let complete;
const timeouts=[];
const mobile=createFrameQueue({onSubmittedWorkDone:()=>new Promise(r=>{complete=r;})},
  {limit:1,stallMs:20000,onError:e=>timeouts.push(e.message)});
mobile.submitted();
for(let i=0;i<150;i++)assert(!mobile.available(100*i));
assert(!mobile.available(120000));
for(let i=1;i<=150;i++)assert(!mobile.available(120000+100*i));
assert(!timeouts.length);
complete();await Promise.resolve();
assert(mobile.available(135100));
mobile.submitted();
for(let i=0;i<=210;i++)assert(!mobile.available(136000+100*i));
assert.deepEqual(timeouts,['Graphics queue stopped responding']);
complete();await Promise.resolve();
assert(!mobile.available(158000));
console.log('PASS single-frame queue, background pause and unresolved graphics fence.');
