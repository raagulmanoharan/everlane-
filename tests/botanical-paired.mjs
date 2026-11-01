import assert from 'node:assert/strict';
import * as THREE from 'three';
import {generateBotanical} from '../src/botanical-geometry.js';
import {variation} from '../src/botanical-plan.js';
import {BotanicalBatches} from '../src/botanical-runtime.js';
import {Vegetation} from '../src/vegetation.js';

for(const [preset,seed] of [['Oak Medium',41],['Ash Small',11],['Aspen Large',22],['Pine Medium',37]]){
  const options=variation(preset,seed),pair=generateBotanical(options,'both');
  for(const detail of ['full','far']){
    assert.deepEqual(pair[detail],generateBotanical(options,detail),`${preset} ${detail} must remain byte-identical`);
  }
}

// Preload can combine both generations, while the normal one-upload-per-frame
// handoff and existing cancellation semantics still apply to each detail level.
const material=new THREE.MeshStandardMaterial(),scene=new THREE.Scene();
const g=new THREE.BoxGeometry(),data={position:g.attributes.position.array,normal:g.attributes.normal.array,uv:g.attributes.uv.array,index:g.index.array};
const generated={bark:data,foliage:data,leafCount:6},calls=[];
const v=Object.assign(Object.create(Vegetation.prototype),{
  scene,records:new Map(),pending:new Set(),uploads:[],settling:0,
  uploadStats:{completed:0,discarded:0,maxSliceMs:0,peakQueued:0},
  anchor:new THREE.Vector3(),fadeEnd:190,highEnd:100,highStart:70,poolVersion:0,
  batches:new BotanicalBatches(scene),
  generator:{generate:async(_,detail)=>{calls.push(detail);return detail==='both'?{full:generated,far:generated}:generated;},setPaused(){}},
  material:()=>material,
});
const record={t:{wx:80,y:0,wz:0,rotation:0},plan:{id:'paired',height:10,width:1,lean:0,options:{}},waiting:new Set()};
v.records.set(record.plan.id,record);
v.schedule(record,true);
assert.deepEqual(calls,['both'],'overlap area should share one preload job');
assert(record.waiting.has('full')&&record.waiting.has('far'));
await Promise.resolve();
assert.equal(v.uploads.length,2,'both detail levels need separate handoffs');
v.flushUploads(Infinity,1);
assert(record.full&&!record.far,'driving frame still uploads only one detail level');
await v.settled();
assert(record.full&&record.far);
assert.equal(v.pending.size,0);
assert.equal(record.waiting.size,0);
v.release(record);assert.equal(scene.children.length,0);
let finish;
v.generator.generate=()=>new Promise(resolve=>{finish=resolve;});
const retired={t:{wx:80,y:0,wz:0,rotation:0},plan:{id:'retired',height:10,width:1,lean:0,options:{}},waiting:new Set()};
v.records.set(retired.plan.id,retired);v.schedule(retired,true);
v.records.delete(retired.plan.id);finish({full:generated,far:generated});
await Promise.all([...v.pending]);
assert.equal(v.uploads.length,0,'retired paired trees must not upload after worker completion');
assert.equal(retired.waiting.size,0);
v.batches.dispose();g.dispose();material.dispose();
console.log('Paired tree generation passed: identical buffers, bounded handoff and complete release.');
