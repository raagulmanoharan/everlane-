import assert from 'node:assert/strict';
import {Vegetation} from '../src/vegetation.js';
import {SCENE_TIERS} from '../src/performance-policy.js';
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
const tuft=shapeEZGrass(new THREE.PlaneGeometry());
assert(TUFT_LOD.start>GROUND_DETAIL.end&&TUFT_LOD.end>TUFT_LOD.start);
assert.equal(tuft.index.count,2*TUFT_LOD.indices);
for(let i=0;i<tuft.index.count;i++){
 const ribbon=tuft.attributes.grassRibbonId.getX(tuft.index.getX(i));
 assert.equal(i<TUFT_LOD.indices,ribbon<3,'distant index buffer removes only fully collapsed ribbons');
}
console.log('Tree handoffs retain shader coverage in both directions at every tier. Distant grass keeps the three surviving ribbons.');
