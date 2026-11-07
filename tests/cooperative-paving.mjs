import assert from 'node:assert/strict';
import {buildPavedArea,clipPavedArea,polygonArea} from '../src/road-paving.js';
import {finishBuild} from '../src/cooperative.js';

const area=[[-10,0,-10],[10,0,-10],[10,0,10],[-10,0,10]];
const road=(x,z,w,d,y=0)=>({points:[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2]]});
const cells=[road(0,0,4,40),road(0,0,40,4),road(0,0,8,40,5),
 ...Array.from({length:96},(_,i)=>road(100+i*4,100,3,10))];
const snapshot=JSON.stringify({area,cells}),task=buildPavedArea(area,cells);
let steps=0,result;
do{result=task.next();steps++;if(!result.done)assert.equal(result.value,undefined,'partial triangulation is not published');}while(!result.done);
assert(steps>=7,'paving scan must yield within a long cell list');
assert.deepEqual(result.value,clipPavedArea(area,cells));
const total=result.value.reduce((n,triangle)=>n+Math.abs(polygonArea(triangle)),0);
assert(Math.abs(total-256)<1e-8,'crossing road union removes 144 m²; elevated road does not clip the floor');
assert.equal(JSON.stringify({area,cells}),snapshot,'resuming does not mutate shared paving inputs');
const cancelled=buildPavedArea(area,cells);assert.equal(cancelled.next().done,false);cancelled.return();
assert.equal(cancelled.next().done,true);assert.equal(JSON.stringify({area,cells}),snapshot);
assert.deepEqual(finishBuild(buildPavedArea(area,cells)),result.value,'a new build is unchanged after cancellation');
console.log('Cooperative paving: resumed clipping, exact area, grade separation and cancellation passed.');
