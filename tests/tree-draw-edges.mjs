import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {Vegetation} from '../src/vegetation.js';

// Compare to every nonzero leaf coverage in the native shader. Closing a
// batch early would leave a gap, since the atlas would also discard it.
const records=new Map(),sweeps=Array.from({length:6},()=>new Set());
const v=Object.assign(Object.create(Vegetation.prototype),{
  anchor:new Vector3(-30500,36,-43084),lastPosition:new Vector3(Infinity,0,0),
  sweeps,nextSweep:0,drawEdges:new Set(),highStart:45,highEnd:68,fadeEnd:132,
  uniforms:{vegRevealTime:{value:0}},records,
  batches:{visible(h,on){if(h)h.visible=on;},remove(){}},
  schedule(r){this.applyVisibility(r);}
});
for(let i=0;i<630;i++){
  const t={wx:-30500+(i%210)-54,wz:-43084+((i*157)%107)-54};
  const r={t,plan:{id:i},full:i%13?{}:null,far:{},fullBorn:i%3?-.5:0};
  records.set(i,r);sweeps[i%6].add(r);
}
const edgeMs=[];
let kept=0,skipped=0,maxEdge=0;
let previous=v.highEnd;
for(let f=0;f<760;f++){
  // Stop, creep, accelerate, reverse, adapt the range, turn, cut.
  const x=f<100?0:f<280?(f-100)*.061:f<540?11-(f-280)*.48:f<700?(f-540)*1.12-114:16;
  v.anchor.set(-30500+x,36,-43084+Math.sin(f*.032)*7);
  const now=v.uniforms.vegRevealTime.value=f/60;
  v.highEnd=68+Math.sin(f*.013)*13;
  v.highStart=v.highEnd-23;v.fadeEnd=v.highEnd+64;
  const changed=Math.abs(v.highEnd-previous)>=1;
  if(changed)previous=v.highEnd;
  v.refreshDistanceBands(changed);
  const start=performance.now();
  v.refreshDrawEdges();
  edgeMs.push(performance.now()-start);
  maxEdge=Math.max(maxEdge,v.drawEdges.size);
  for(const r of records.values()){
    const d=Math.hypot(Math.fround(r.t.wx)-Math.fround(v.anchor.x),Math.fround(r.t.wz)-Math.fround(v.anchor.z));
    if(r.full&&d<v.highEnd)assert(r.full.visible,'premature near cull');
    if(d<v.fadeEnd&&(d>v.highStart||!r.full||now-r.fullBorn<.65))assert(r.far.visible,'premature far cull');
    if(r.full&&r.flags&1)r.full.visible?kept++:skipped++;
    if(r.flags&2)r.far.visible?kept++:skipped++;
  }
}
assert(skipped>0&&maxEdge<records.size*.42);
for(const r of records.values())v.release(r);
assert.equal(v.drawEdges.size,0);
// Informational CPU measurement only. Excludes scheduling, the renderer and GPU.
edgeMs.sort((a,b)=>a-b);
console.log(JSON.stringify({kept,skipped,maxEdge,roots:records.size,frames:edgeMs.length,
  edgeP50Ms:edgeMs[Math.floor(edgeMs.length*.5)],edgeP95Ms:edgeMs[Math.floor(edgeMs.length*.95)]}));
