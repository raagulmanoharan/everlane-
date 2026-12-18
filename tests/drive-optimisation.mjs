import assert from 'node:assert/strict';
import {horizon,roadAhead} from '../src/drive-lookahead.js';
import {prioritizeJourney} from '../src/world-streaming.js';
import {chunkWindow} from '../src/streaming.js';
import {createSceneBudget} from '../src/performance-policy.js';
import {compactTextures,createRuntimeTextureDelivery} from '../src/render/texture-delivery.js';
import {routeGuide} from '../src/route-guidance.js';

assert.equal(horizon(0),155);
assert.equal(horizon(-25),260);
assert.equal(horizon(50),270);
const points=new Float32Array(4*8);
for(const [i,[x,z,s]] of [[0,0,0],[100,0,100],[100,100,200],[100,200,300]].entries()){
  points.set([x,0,z,s],8*i);
}
const hit={road:{start:0,count:4},index:0,s:10,tx:1,tz:0};
const county={points,nearest:()=>hit,streaming:{targetsNear:()=>[]}};
assert.deepEqual(roadAhead(county,hit,{x:1,z:0},220),{x:100,z:130});
assert.deepEqual(roadAhead(county,{...hit,index:2,s:240,tx:0,tz:1},{x:0,z:-1},200),{x:40,z:0});
const pos={x:10,z:0};
const world={county,streamHeading:{x:1,z:0},travelSpeed:25,size:64,authored:()=>({near:()=>[]})};
const rank=()=>prioritizeJourney(world,chunkWindow(pos).wanted,pos).map(t=>t.key);
const before=rank();
world.routeAhead={x:64,z:-256};
const after=rank();
assert.deepEqual(new Set(before),new Set(after));
assert.equal(after.length,81);
assert.equal(after[0],'0,0');
assert(after.indexOf('1,-4')<before.indexOf('1,-4'));
world.routeAhead={x:-64,z:256};
assert.deepEqual(rank(),before,'an exit behind the car cannot steal priority');
const guide=routeGuide({name:'test',x:100,z:200,legs:[{
 arc:{section:{points,start:0,end:24}},from:{x:0,z:0,s:0},to:{x:100,z:200,s:300}
}]});
assert.equal(guide(pos,155).ahead.s,200);
assert(guide({x:700,z:700},200).lost);
const quality=createSceneBudget();
const pressure=gpuBackpressure=>quality.update(20,{gpuBackpressure});
pressure(true);pressure(false);pressure(true);
assert(!quality.state.mirrorPressure);
pressure(true);assert(quality.state.mirrorPressure);
for(let n=0;n<99;n++)pressure(false);
assert(quality.state.mirrorPressure);
pressure(false);assert(!quality.state.mirrorPressure);
for(let n=0;n<3;n++)pressure(true);
quality.reset();assert(!quality.state.mirrorPressure);
assert.equal(Object.keys(compactTextures).length,4);
for(const asset of Object.values(compactTextures)){
  assert(asset.encodedBytes<asset.sourceBytes&&asset.gpuBytesBC7<asset.rgbaBytesWithMips);
}
assert.equal(createRuntimeTextureDelivery({hasFeature:()=>false},{selective:true}).state.mode,'original');
console.log('PASS: road horizon, reverse and route order, GPU pressure recovery, texture selection');
