import assert from 'node:assert/strict';
import {countyStreetPlan,buildCountyStreetPlan,countyStreetLights} from '../src/county-street-plan.js';
import {buildPavementGrowthClearance,createPavementGrowthClearance,buildCountyPavementGrowthClearance} from '../src/pavement-growth-clearance.js';
import {finishBuild} from '../src/cooperative.js';
import {polygonArea,roadIntersection,roadPolygon} from '../src/road-paving.js';
import {World} from '../src/world.js';
import {buildGrassCover} from '../src/grass-cover.js';

function fixture(){
 const cells=[
  {id:'horizontal',edge:'horizontal',width:8,structure:'ground',center:{x:0,y:.055,z:0},centers:[[-40,.055,0],[40,.055,0]],points:[[-40,.055,4],[-40,.055,-4],[40,.055,4],[40,.055,-4]]},
  {id:'vertical',edge:'vertical',width:8,structure:'ground',center:{x:0,y:.055,z:0},centers:[[0,.055,-40],[0,.055,40]],points:[[4,.055,-40],[-4,.055,-40],[4,.055,40],[-4,.055,40]]},
 ];
 const lots=[{id:'door',countyRoad:'horizontal',x:20,z:12,angle:0,depth:8,offset:12,type:'house'}];
 let calls=0,fail=false;
 const county={manifest:{civicSpaces:[]},roads:new Map(cells.map(c=>[c.edge,{urban:true,width:c.width,kind:'street'}])),
  cellsNear(x,z){calls++;if(fail){fail=false;throw failure;}return Math.abs(x)<128&&Math.abs(z)<128?cells:[];},
  districts:{at:()=>({kind:'city',weight:1}),within:(x,z,radius)=>lots.filter(l=>Math.hypot(x-l.x,z-l.z)<radius)}};
 const failure=new Error('one failed street query');
 return {world:{county},cells,get calls(){return calls;},failNext(){fail=true;},failure};
}

const f=fixture(),task=buildCountyStreetPlan(f.world,0,0);
assert.equal(task.next().done,false);assert.equal(f.calls,0,'first yield retains a private unqueried plan');
assert.equal(task.next().done,false);assert.equal(f.calls,1);
const plan=countyStreetPlan(f.world,0,0);
assert.strictEqual(finishBuild(task),plan,'synchronous lookup finishes the same pending plan');
assert.strictEqual(countyStreetPlan(f.world,0,0),plan);assert.equal(f.calls,1);
assert.equal(plan.walks.length,4);assert.equal(plan.paths.length,1);assert(countyStreetLights(plan).length>0);
for(const walk of plan.walks)for(const polygon of walk.polygons)for(const cell of f.cells){
 const overlap=roadIntersection(polygon,roadPolygon(cell));
 assert(!overlap.length||Math.abs(polygonArea(overlap))<1e-9,'walks keep junction mouths clear');
}
const snapshot=JSON.stringify(plan),indexTask=buildPavementGrowthClearance(plan);
assert.equal(indexTask.next().done,false);
const index=createPavementGrowthClearance(plan);
assert.strictEqual(finishBuild(indexTask),index,'index also resumes after a synchronous drain');
assert.strictEqual(finishBuild(buildCountyPavementGrowthClearance(f.world,0,0)),index);
assert(index.records>0&&index.bins>0);assert.equal(index.at(1000,1000),8);
assert.equal(JSON.stringify(plan),snapshot,'index construction never changes shared plan polygons');

const cancelled=fixture(),cancelTask=buildCountyStreetPlan(cancelled.world,0,0);
cancelTask.next();cancelTask.next();cancelTask.return();
assert.deepEqual(countyStreetPlan(cancelled.world,0,0),plan);assert.equal(cancelled.calls,2,'cancelled private work is discarded');
const failed=fixture(),first=buildCountyStreetPlan(failed.world,0,0),second=buildCountyStreetPlan(failed.world,0,0);
first.next();failed.failNext();assert.throws(()=>second.next(),e=>e===failed.failure);
assert.throws(()=>first.next(),e=>e===failed.failure,'a suspended waiter cannot revive failed partial arrays');
assert.deepEqual(countyStreetPlan(failed.world,0,0),plan,'a new request retries a failed key');

for(let x=1;x<=256;x++)countyStreetPlan(f.world,x*64,0);
assert.notStrictEqual(countyStreetPlan(f.world,0,0),plan,'completed cache remains at 256 FIFO entries');
assert.equal(f.calls,258);
assert.deepEqual(finishBuild(buildCountyStreetPlan({},0,0)),{walks:[],paths:[]});
assert.equal(finishBuild(buildCountyPavementGrowthClearance({},0,0)),null);

// A road or civic hit must return before attempting any cold street planning.
const calls=[],civic={id:'court',x:0,z:0,y:0,angle:0,paving:[{x:0,z:20,w:20,d:20}],lanes:[]};
const civicWorld=Object.assign(Object.create(World.prototype),{
 county:{manifest:{civicSpaces:[civic]}},surfaceContext:()=>({excludes(){calls.push('road');return false;}}),
 authored(){throw new Error('civic hit must short-circuit later predicates');},
});
const civicTask=civicWorld.buildSignTreeExcludes(0,20);
assert.deepEqual(civicTask.next(),{done:true,value:true});assert.equal(civicWorld.signTreeExcludes(0,20),true);
assert.deepEqual(calls,['road','road']);
civicWorld.surfaceContext=()=>({excludes:()=>true});assert.equal(finishBuild(civicWorld.buildSignTreeExcludes(0,0)),true);

const shared=fixture(),order=[];
const trees=Object.assign(Object.create(World.prototype),{county:shared.world.county,
 surfaceContext:()=>({excludes(){order.push('road');return false;}}),authored:()=>({treeExcludes(){order.push('authored');return false;}}),
 billboardExcludes(){order.push('billboard');return false;},roadSigns:()=>({treeExcludes(){order.push('sign');return false;}}),
 placesNear(){order.push('places');return [];},
});
const treeTask=trees.buildSignTreeExcludes(0,0);assert.equal(treeTask.next().done,false);
assert.deepEqual(order,['road']);assert.equal(trees.signTreeExcludes(0,0),false);assert.equal(finishBuild(treeTask),false);
assert.equal(shared.calls,1);assert.deepEqual(order,['road','road','authored','billboard','sign','places','authored','billboard','sign','places']);
const overridden=Object.create(trees);let overriddenCalls=0;
overridden.signTreeExcludes=function(...args){overriddenCalls++;return World.prototype.signTreeExcludes.call(this,...args);};
assert.equal(finishBuild(overridden.buildSignTreeExcludes(0,0)),false);assert.equal(overriddenCalls,1,'sync overrides can delegate to the base wrapper without recursion');

// The borrowed grass reserve is not yet chunk-owned while planning is private.
const cancellation=fixture(),borrowed={userData:{}};let returned=0;
const grassWorld={county:cancellation.world.county,size:64,seed:1,acquireGrass:()=>borrowed,recycleGrass(mesh){assert.strictEqual(mesh,borrowed);returned++;}};
const grassTask=buildGrassCover(grassWorld,{},0,0);assert.equal(grassTask.next().done,false);grassTask.return();
assert.equal(returned,1,'cancelling private preparation returns its borrowed grass mesh exactly once');
console.log('County plans: private preparation, exact junction ownership, sync drains, cancellation, failure/retry, index ownership and 256-entry cache passed.');
