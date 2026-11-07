import assert from 'node:assert/strict';
import {buildPavedArea,clipPavedArea,pavementBounds,polygonArea} from '../src/road-paving.js';
import {clipCountyExterior} from '../src/county-road-envelope.js';
import {finishBuild} from '../src/cooperative.js';

const quad=(x0,x1,z0,z1,y=0)=>[[x0,y,z0],[x1,y,z0],[x0,y,z1],[x1,y,z1]];
const area=faces=>faces.reduce((n,p)=>n+Math.abs(polygonArea(p)),0);
const subject=[[0,0,0],[0,0,10],[10,0,10],[10,0,0]];
const cutter={points:quad(4,6,-2,12)};
assert.equal(area(clipPavedArea(subject,[cutter])),80);
// Ordinary polygon APIs do not assume immutable points, even within a build.
for(const p of cutter.points)p[0]+=20;
assert.equal(area(clipPavedArea(subject,[cutter])),100,'mutating a generic cutter updates its bounds');
const cells=Array.from({length:32},(_,i)=>({points:quad(100+i,101+i,100,101)}));
cells[17]={points:quad(4,6,-2,12)};
const task=buildPavedArea(subject,cells);assert.equal(task.next().done,false);assert.equal(task.next().done,false);
for(const p of cells[17].points)p[0]+=20;
assert.equal(area(finishBuild(task)),100,'a cutter changed during a generator pause is sampled when processed');
const cancelled=buildPavedArea(subject,cells);assert.equal(cancelled.next().done,false);cancelled.return();
assert.deepEqual(finishBuild(buildPavedArea(subject,cells)),clipPavedArea(subject,cells),'cancellation leaves no hidden cache or altered inputs');

const fixed={points:quad(4,6,-2,12)},cache=new Map();
const expected=clipPavedArea(subject,[fixed]),cached=clipPavedArea(subject,[fixed],cache);
assert.deepEqual(cached,expected);const box=cache.get(fixed.points);assert(box);
for(let i=0;i<20;i++)assert.deepEqual(clipPavedArea(subject,[fixed],cache),expected);
assert.equal(cache.size,1,'an explicit immutable-cutter cache reuses one bounds record');assert.strictEqual(cache.get(fixed.points),box);
assert.equal(area(clipPavedArea(subject,[{points:quad(4,6,-2,12,10)}])),100,'height-separated roads are never cut by a ground envelope');
const zeros=pavementBounds([[-0,0,0],[0,0,0]]);assert(Object.is(zeros.minX,-0));assert(Object.is(zeros.maxX,0));
assert(Number.isNaN(pavementBounds([[NaN,0,0]]).minX),'uncached public bounds preserve Math.min NaN behavior');

const base={id:'base',edge:'base',width:10,center:{x:5,z:5},points:quad(0,10,0,10)};
const neighbour={id:'crossing',edge:'other',points:quad(4,6,-2,12)},world={county:{cellsNear:()=>[neighbour]},highwayActive:()=>false};
const local=new Map(),faces=[quad(0,10,0,10)],before=JSON.stringify({base,neighbour,faces});
const trimmed=clipCountyExterior(world,base,faces,local);assert.equal(area(trimmed),80);const size=local.size;
for(let i=0;i<20;i++)assert.deepEqual(clipCountyExterior(world,base,faces,local),trimmed);
assert.equal(local.size,size,'the same chunk does not accumulate repeated bounds');assert.equal(JSON.stringify({base,neighbour,faces}),before,'clipping never changes atlas points');
for(const p of neighbour.points)p[0]+=20;
assert.equal(area(clipCountyExterior(world,base,faces)),100,'a new owned cache sees changed fixture points');
console.log('County envelope: scoped bounds reuse, mutable default callers, pause/cancel, height separation, exact inputs and bounded repeated work passed.');
