import assert from 'node:assert/strict';
import {createSettlementLots} from '../src/settlements.js';
import {neighborhoodPlantings,buildNeighborhoodPlantings,blockLanes} from '../src/residential-blocks.js';
import {finishBuild} from '../src/cooperative.js';

let cases=0,callbacks=0;
for(let seed=0;seed<8;seed++){
 const lots=createSettlementLots({id:'cooperative-housing',z:0,radius:180},seed,()=>0,()=>10);
 const block=lots[0]?.neighborhood,lanes=block?blockLanes(block):[];
 for(const [ox,oz]of [[0,0],[64,0]]){
  const syncCalls=[],asyncCalls=[],allowed=t=>t.x<100&&Math.hypot(t.x-5,t.z-8)>10;
  const args=[lots,seed,ox,oz,()=>0,()=>8.1,lanes];
  const reference=neighborhoodPlantings(...args,t=>{syncCalls.push([t.id,t.x,t.z]);return allowed(t);});
  const task=buildNeighborhoodPlantings(...args,function*(t){asyncCalls.push([t.id,t.x,t.z]);yield;return allowed(t);});
  let slices=0,result;do{result=task.next();slices++;}while(!result.done);
  assert.deepEqual(result.value,reference,'yielding callbacks preserve every RNG-derived tree and plant field');
  assert.deepEqual(asyncCalls,syncCalls,'short-circuiting preserves callback order and rejected candidates');
  assert(slices>1);cases++;callbacks+=asyncCalls.length;
  const cancelled=buildNeighborhoodPlantings(...args,()=>true);cancelled.next();cancelled.return();
  assert.deepEqual(finishBuild(buildNeighborhoodPlantings(...args,allowed)),reference,'cancellation leaves no shared partial planting state');
 }
}
assert(callbacks>0);
assert.deepEqual(neighborhoodPlantings([],1,0,0,()=>0,()=>8,[]),{plants:[],trees:[]});
console.log(JSON.stringify({passed:true,cases,callbacks,synchronousCompatibility:true,orderedCooperativeCallbacks:true}));
