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
