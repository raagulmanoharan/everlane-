import assert from 'node:assert/strict';
import {createFrameTiming} from '../src/render/frame-timing.js';

let begins=0,ends=0,reads=0,deleted=0,busy=false,ready=false,disjoint=false;
const gl={
  QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,
  getQueryParameter(_q,key){if(key===1)return ready;assert(ready&&!disjoint);reads++;return 5500000;},
  getParameter(){return disjoint;},getQuery(){return busy;},isContextLost(){return false;},
  createQuery(){return {};},deleteQuery(){deleted++;},
  beginQuery(){begins++;},endQuery(){ends++;}
};
const backend={gl,disjoint:{TIME_ELAPSED_EXT:9,GPU_DISJOINT_EXT:10}};
const clock=createFrameTiming({backend},{interval:1,capacity:2});
function draw(){clock.begin();clock.end();}
draw();assert.equal(begins,0);
clock.enabled=true;
draw();draw();assert.equal(begins,1);assert.equal(reads,0);
ready=true;disjoint=true;draw();assert.equal(reads,0);assert.equal(clock.state.samples,0);
disjoint=false;draw();draw();draw();assert.equal(clock.state.samples,2);
assert.equal(clock.state.p95Ms,5.5);
busy=true;draw();const before=begins;draw();assert.equal(begins,before);
busy=false;clock.begin();clock.enabled=false;
assert.equal(begins,ends);assert.equal(deleted,1);
clock.dispose();clock.enabled=true;draw();assert.equal(clock.state.samples,0);
assert.equal(createFrameTiming({backend:{gl}}).state.available,false);
console.log('GL sampling is opt-in, non-blocking and discards disjoint measurements');
