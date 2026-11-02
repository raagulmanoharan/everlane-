import assert from 'node:assert/strict';
import * as THREE from 'three';
import {Vegetation,TREE_DETAIL} from '../src/vegetation.js';

const requested=[],removed=[];
const v=Object.assign(Object.create(Vegetation.prototype),{
 anchor:new THREE.Vector3(),highStart:TREE_DETAIL.fullStart,highEnd:TREE_DETAIL.fullEnd,fadeEnd:TREE_DETAIL.fadeEnd,
 request:(r,level)=>requested.push(level),applyVisibility(){},
 batches:{remove:h=>removed.push(h)},impostors:{setReady(){}},
});
const r={t:{wx:0,wz:v.highEnd+TREE_DETAIL.prefetch-1},plan:{id:'canopy'},waiting:new Set()};
v.schedule(r,true);assert(requested.includes('both'),'both levels can share one generation before their visible boundary');
r.full={};r.fullBark={};requested.length=0;
r.t.wz=v.highEnd+TREE_DETAIL.prefetch+1;v.schedule(r);
assert(r.full&&r.fullBark,'outward movement retains generated full detail through a hysteresis band');
assert(!requested.includes('full'),'do not regenerate invisible retained detail');
r.t.wz=v.highEnd+TREE_DETAIL.release+1;v.schedule(r);
assert(!r.full&&!r.fullBark);assert.equal(removed.length,2,'release full geometry after the retention band');
r.far={};r.farBark={};r.t.wz=v.fadeEnd+46;requested.length=0;v.schedule(r);
assert(!r.far&&!r.farBark);assert.equal(requested.length,0,'travel away releases all native geometry');
assert(v.highEnd+TREE_DETAIL.release<v.fadeEnd+45,'full retention remains inside the bounded native reserve');
console.log('PASS: full detail is prefetched, retained without churn, and released beyond the bounded reserve.');

// The gloomy climate blends a little snow well before deep winter. That must
// not cut holes in full-detail leafy crowns during ordinary misty driving.
const seasonal=Object.assign(Object.create(Vegetation.prototype),{
 anchor:new THREE.Vector3(),lastPosition:new THREE.Vector3(),records:new Map(),time:0,flushUploads(){},
 uniforms:Object.fromEntries(['vegTime','vegRevealTime','vegWind','vegDaylight','vegWetness','vegRetention','vegAutumn','vegSnow'].map(k=>[k,{value:0}])),
});
seasonal.uniforms.vegSeason={value:new THREE.Color()};
let previous=1;
for(let i=0;i<=1000;i++){
 const snowBlend=i/1000;seasonal.update(new THREE.Vector3(),13320,{gloomy:true,snowBlend});
 const current=seasonal.uniforms.vegRetention.value;
 if(snowBlend<=.45)assert.equal(current,1,'mist and light frost retain the leafy canopy');
 assert(current<=previous+1e-9&&previous-current<.003,'winter leaf loss must ease in continuously');previous=current;
}
assert(previous<.2,'deep winter still sheds broadleaf foliage');
console.log('PASS: mist/frost preserves full crowns; genuine winter leaf loss remains gradual.');
