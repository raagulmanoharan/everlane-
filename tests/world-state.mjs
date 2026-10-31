import assert from 'node:assert/strict';
import {World} from '../src/world.js';

const chunks=new Map([
  ['0,0',{group:{userData:{surveyClues:['clue-a'],authoredSites:['site-a'],buildingBatches:{sourceMeshes:12,batches:3},neighborhoodWear:{services:2},grass:{count:10,visible:true},billboards:['board-a'],branches:['branch-a']}}}],
  ['0,-1',{group:{userData:{surveyClues:['clue-b'],authoredSites:['site-b'],buildingBatches:{sourceMeshes:5,batches:2},grass:{count:7,visible:false},flyoverApproaches:['approach-b']}}}],
  ['1,-1',{group:{userData:{}}}],
]);
const forest={instances:42},vegetation={records:10};
const world=Object.assign(Object.create(World.prototype),{
  seed:5,chunks,radius:4,maxResidentChunks:121,streamRevision:7,streamDirection:-1,
  pendingChunks:[1,2,3],streamCursor:1,chunkJob:{},lastPosition:{z:180},
  grassPool:new Map([[1,[{},{}]],[2,[{}]]]),reusedGrassBuffers:4,residentTreeCount:12,
  forestImpostors:{state:forest},vegetation:{state:vegetation},
  authored:()=>({size:10}),discoveryPlansNear:()=>[{id:'discovery'}],
  placesNear:()=>[{id:'place',type:'viewpoint',z:22,name:'View',extra:'not exposed'}],
});
const state=world.state;
assert.deepEqual(state.authored,{addresses:10,clues:['clue-a','clue-b'],loaded:['site-a','site-b']});
assert.deepEqual(state.residentialBatches,{source:17,batched:5});
assert.equal(state.neighborhoodServices,2);
assert.equal(state.loadedChunks,3);assert.equal(state.targetChunks,81);assert.equal(state.pendingChunks,3);
assert.equal(state.generationRevision,7);assert.equal(state.streamDirection,-1);
assert.equal(state.grassBuffersReused,4);assert.equal(state.pooledGrassBuffers,3);
assert.equal(state.treeCount,12);assert.equal(state.wholeTreeBillboards,42);
assert.equal(state.forestImpostors,forest);assert.equal(state.vegetation,vegetation);
assert.equal(state.grassInstances,17);assert.equal(state.visibleGrassInstances,10);
assert.deepEqual(state.billboards,['board-a']);assert.deepEqual(state.branches,['branch-a']);
assert.deepEqual(state.flyoverApproaches,['approach-b']);
assert.deepEqual(state.places,[{id:'place',type:'viewpoint',z:22,name:'View'}]);
assert.deepEqual(state.discoveries,[{id:'discovery'}]);
console.log('World state passed: chunk, vegetation, streaming and place summaries.');
