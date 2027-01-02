import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Vegetation} from '../src/vegetation.js';
import {BotanicalBatches} from '../src/botanical-runtime.js';
const material=new THREE.MeshStandardMaterial(),scene=new THREE.Scene();
const g=new THREE.BoxGeometry(),data={position:g.attributes.position.array,normal:g.attributes.normal.array,uv:g.attributes.uv.array,index:g.index.array};
const generated={bark:data,foliage:data,leafCount:6};
const v=Object.assign(Object.create(Vegetation.prototype),{scene,records:new Map(),pending:new Set(),uploads:[],settling:0,uploadStats:{completed:0,discarded:0,maxSliceMs:0,peakQueued:0},anchor:new THREE.Vector3(),fadeEnd:190,highEnd:100,highStart:70,poolVersion:0,batches:new BotanicalBatches(scene),generator:{paused:false,generate:async()=>generated,setPaused(value){this.paused=value;}},material:()=>material});
const make=i=>({t:{wx:i*3,y:0,wz:0,rotation:0},plan:{id:String(i),height:10,width:1,lean:0,options:{}},waiting:new Set()});
const records=Array.from({length:10},(_,i)=>make(i));for(const r of records){v.records.set(r.plan.id,r);v.request(r,'full');}
await Promise.resolve();await Promise.resolve();
assert.equal(v.uploads.length,10);assert(v.generator.paused,'Completed data must apply backpressure to workers');assert(records.every(r=>!r.full),'Worker callbacks must not upload geometry');
v.flushUploads(Infinity,1);assert.equal(records.filter(r=>r.full).length,1,'Only one tree handoff per driving frame');assert.equal(v.uploads.length,9);
const obsolete=records[1];v.records.delete(obsolete.plan.id);v.flushUploads(Infinity,1);assert.equal(obsolete.full,undefined,'Retired records must not reappear from late worker results');assert.equal(v.uploadStats.discarded,1);
await v.settled();assert.equal(v.uploads.length,0);assert.equal(v.pending.size,0);assert(!v.generator.paused);assert(records.filter(r=>r!==obsolete).every(r=>r.full),'Startup/photo drain must not deadlock while workers are paused');
// A tier reduction can make a completed full-detail job irrelevant while the
// tree still belongs to the resident world. Discard that upload, then allow a
// later upgrade to generate the same identity without a stuck waiting flag.
const adaptive=make(20);v.records.set(adaptive.plan.id,adaptive);v.request(adaptive,'full');
await Promise.resolve();await Promise.resolve();v.highEnd=20;v.highStart=10;
v.flushUploads(Infinity,Infinity);await Promise.all([...v.pending]);
assert(!adaptive.full);assert.equal(adaptive.waiting.size,0);
v.highEnd=100;v.highStart=70;v.request(adaptive,'full');await v.settled();
assert(adaptive.full);assert(adaptive.full.pool.mesh.layers.isEnabled(2));v.release(adaptive);
// Simulate a late close LOD. The original 3D mesh must cover the full
// reveal window even after entering the inner band, for leaves AND wood.
const delayed=make(12);
v.records.set(delayed.plan.id,delayed);
v.uniforms={vegRevealTime:{value:0}};
v.request(delayed,'far');
await v.settleOpening(()=>Promise.resolve());
assert(delayed.far.visible&&delayed.farBark.visible);
assert.equal(delayed.far.fullBorn,1e9);
v.request(delayed,'full');
await v.settleOpening(()=>Promise.resolve());
v.uniforms.vegRevealTime.value=delayed.fullBorn+.61;
v.applyVisibility(delayed);
assert(delayed.full.visible&&delayed.far.visible&&delayed.farBark.visible);
assert.equal(delayed.far.fullBorn,delayed.fullBorn);
v.uniforms.vegRevealTime.value=delayed.fullBorn+.75;
v.applyVisibility(delayed);
assert(!delayed.far.visible&&!delayed.farBark.visible&&delayed.full.visible);
v.release(delayed);
// A newly close crown may have finished after a distant worker. Preserve
// one upload per frame and the other job for the next frame.
v.pageResidency={closeDistance:32,limit:Infinity,closeReserve:0};
const far=make(27),close=make(2);
for(const r of [far,close]){v.records.set(r.plan.id,r);v.request(r,'full');}
await Promise.resolve();await Promise.resolve();
assert.equal(v.flushUploads(Infinity,1),1);assert(close.full);assert(!far.full);
assert.equal(v.flushUploads(Infinity,1),1);assert(far.full);
await Promise.all([...v.pending]);v.release(close);v.release(far);
for(const r of records)v.release(r);assert.equal(scene.children.length,0);assert.equal(v.batches.bytes,0);


// A moving eye should favour upcoming trees, but
// re-rank completed work on a reversal, without dropping the other jobs.
const ahead=make(6),behind=make(-6),passed=make(-1);
for(const r of [behind,passed,ahead]){v.records.set(r.plan.id,r);v.request(r,'full');}
await Promise.resolve();await Promise.resolve();
v.setTravelPriority({x:1,z:0},.63);
v.flushUploads(Infinity,1);
assert(ahead.full&&!behind.full&&!passed.full);
v.setTravelPriority({x:-1,z:0},.63);
v.flushUploads(Infinity,1);
assert(behind.full&&!passed.full);
v.setTravelPriority(null,0);
assert.equal(v.generator.lead,null);
await v.settled();
for(const r of [behind,passed,ahead]){assert(r.full);v.release(r);}
v.batches.dispose();g.dispose();material.dispose();
console.log('PASS: upload budget, travel priority, reversal, backpressure, retirement, startup drain and release.');
