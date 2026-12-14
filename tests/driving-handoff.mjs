import assert from 'node:assert/strict';
import {Vegetation} from '../src/vegetation.js';
import {SCENE_TIERS} from '../src/performance-policy.js';
import {grassSource} from './ez-grass-source.mjs';
import {shapeEZGrass} from '../src/ez-grass.js';
import {TUFT_LOD,GROUND_DETAIL} from '../src/groundcover-profile.js';
import * as THREE from 'three';

// No workers or GPU in this test. Run the production scheduler at the worst
// phase of its three-metre cadence. The shader meanwhile evaluates every frame.
for(const {name,trees:[highStart,highEnd,,fadeEnd]} of SCENE_TIERS){
 const distance=220,metresPerSec=22,lead=.65+.50;
 for(const direction of [-1,1]){
  const v=Object.create(Vegetation.prototype),requests={};
  Object.assign(v,{highStart,highEnd,fadeEnd,anchor:{x:0,z:0},impostors:{setReady(){}},
   batches:{visible(handle,value){if(handle)handle.visible=value;},remove(){}},
   request(record,detail){requests[detail]??=v.anchor.x;record[detail]={};}});
  const r={t:{wx:0,wz:0},plan:{id:1},waiting:new Set()};
  for(let step=0;step<=distance*10;step++){
   const d=direction<0?distance-step/10:step/10;
   v.anchor.x=d;
   if(step%31===0)v.schedule(r);
   if(d<highEnd)assert(r.full?.visible,name+' missing close tree at '+d);
   if(d>highStart&&d<fadeEnd)assert(r.far?.visible,name+' missing far tree at '+d);
  }
  if(direction<0){
   assert((requests.far-fadeEnd)/metresPerSec>=lead,name+' late distant request');
   assert((requests.full-highEnd)/metresPerSec>=lead,name+' late near request');
  }
 }
}
// One ordinary sweep per half metre. A cut or a change of tier must not
// leave any record using a stale band until the driver starts moving.
{
 const seen=[],ids=Array.from({length:6},(_,i)=>i);
 const v=Object.assign(Object.create(Vegetation.prototype),{
  anchor:new THREE.Vector3(),lastPosition:new THREE.Vector3(),
  sweeps:ids.map(i=>new Set([i])),nextSweep:0,records:new Map(ids.map(i=>[i,i])),
  schedule(i){seen.push(i);}
 });
 for(const id of ids){
  v.anchor.x+=.5;
  v.refreshDistanceBands(false);
  assert.equal(seen.length,id+1);
 }
 assert.deepEqual(seen.splice(0),ids);
 v.refreshDistanceBands(false);
 assert.equal(seen.length,0);
 v.anchor.z=-15;
 v.refreshDistanceBands(false);
 assert.deepEqual(seen.splice(0),ids);
 assert.equal(v.travel,null);
 v.refreshDistanceBands(true);
 assert.deepEqual(seen,ids);
}

const tuft=shapeEZGrass(grassSource());
assert(TUFT_LOD.start>GROUND_DETAIL.end&&TUFT_LOD.end>TUFT_LOD.start);
assert.equal(tuft.index.count,2*TUFT_LOD.indices);
for(let i=0;i<tuft.index.count;i++){
 const ribbon=tuft.attributes.grassRibbonId.getX(tuft.index.getX(i));
 assert.equal(i<TUFT_LOD.indices,ribbon<3,'distant index buffer removes only fully collapsed ribbons');
}
console.log('Tree handoffs retain shader coverage in both directions at every tier. Distant grass keeps the three surviving ribbons.');
