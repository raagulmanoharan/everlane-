import assert from 'node:assert/strict';
import {finishBuild} from '../src/cooperative.js';
import {buildCollisionHeights} from '../src/collision-heights.js';

let samples=0;
const terrain={county:{},seed:98,heightAt(x,z){samples++;return Math.sin(x/44)*16+Math.cos(z/18)*28;}};
function patch(x,z,previous){
  samples=0;
  const points=[];
  const grid=finishBuild(buildCollisionHeights(terrain,x,z,points,previous));
  return {grid,samples,vertices:new Float32Array(points)};
}
const origin=patch(128,-256);
assert.equal(origin.samples,1089);
for(const [dx,dz,count] of [[32,0,264],[0,-32,264],[-32,32,464],[32,32,464],[256,0,1089],[1,4,1089]]){
  const warm=patch(128+dx,-256+dz,origin.grid);
  assert.equal(warm.samples,count);
  assert.deepEqual(warm.vertices,patch(128+dx,-256+dz).vertices);
}
const cancelled=buildCollisionHeights(terrain,160,-256,[],origin.grid);
cancelled.next();cancelled.return();
assert.deepEqual(origin.vertices,patch(128,-256,origin.grid).vertices);
terrain.county={};
assert.equal(patch(128,-256,origin.grid).samples,1089);
console.log('Collision height overlap, reversal, reset and cancellation match cold vertices.');
