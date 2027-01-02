import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createRoadsidePlanner} from '../src/roadside.js';

const atlas = readAtlas();
const openings = atlas.manifest.access;
const scan = (side,z) => openings.some(a => a.side===side && z>=a.minZ && z<=a.maxZ);
const stations = [];
for(const {minZ,maxZ} of openings){
  stations.push(minZ-.001,minZ,minZ+.001,(minZ+maxZ)/2,maxZ-.001,maxZ,maxZ+.001);
}
for(let z=-69760; z<1760; z+=9.75) stations.push(z);
function count(query,verify=false){
  let hits=0;
  for(const z of stations) for(const side of [-1,1]){
    const open=query(side,z);
    if(verify)assert.equal(open,scan(side,z),side+' @ '+z);
    if(open)hits++;
  }
  return hits;
}
const expected=count(atlas.access,true);
function median(query){
  const samples=[];
  for(let i=0;i<5;i++){
    const start=performance.now();
    assert.equal(count(query),expected);
    samples.push(performance.now()-start);
  }
  return samples.sort((a,b)=>a-b)[2];
}
console.log({openings:openings.length,queries:stations.length*2,scanMs:median(scan),indexedMs:median(atlas.access)});

let calls=0;
const planner=createRoadsidePlanner('test',{contained:true,regionAt:()=>({}),heightAt:()=>0,
  roadHeight:()=>0,roadCenter:()=>0,accessAt(side,z){calls++;return side===1&&z<0;}});
const first=planner.sample(1,-1);
assert.equal(first.kind,'none');
first.kind='guardrail';
assert.equal(planner.sample(1,-1).kind,'none');
assert.equal(calls,1);
assert.notEqual(planner.sample(-1,-1).kind,'none');
assert.notEqual(planner.sample(1,1023).kind,'none');
assert.equal(planner.sample(1,-1).kind,'none');
