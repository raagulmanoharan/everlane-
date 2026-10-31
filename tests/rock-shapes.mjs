import assert from 'node:assert/strict';
import {createRockShape} from '../src/rock-shapes.js';
const fingerprints=new Set();
for(let i=0;i<4;i++){
 const a=createRockShape(i),b=createRockShape(i);assert.deepEqual(a.attributes.position.array,b.attributes.position.array,'recreating a template changes its shape');
 fingerprints.add(JSON.stringify([...a.attributes.position.array]));assert.equal(a.attributes.position.count,240,'rock geometry budget increased');
 for(const n of a.attributes.position.array)assert(Number.isFinite(n)&&Math.abs(n)<=1,'stone escaped placement envelope');
 a.dispose();b.dispose();
}
assert.equal(fingerprints.size,4,'templates must have different silhouettes');console.log('Four deterministic rock forms pass geometry and bounds checks.');
