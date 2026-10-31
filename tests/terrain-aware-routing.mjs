import assert from 'node:assert/strict';import {createLandscape} from '../src/landscape.js';import {createRoute} from '../src/route.js';
const a=createLandscape('terrain-seed'),b=createLandscape('terrain-seed'),positions=[[0,0],[231,-774],[-999,320],[56000,-33333]];
for(const [x,z] of positions)assert.equal(a.height(x,z),b.height(x,z),'terrain is deterministic independently of the road');assert.notEqual(a.rawHeight(231,-774),createLandscape('other').rawHeight(231,-774));
let lake;for(let z=-8;z<=8&&!lake;z++)for(let x=-8;x<=8&&!lake;x++)lake=a.lakeCell(x,z);assert(lake);assert(a.height(lake.x,lake.z)<lake.level,'lake basin is below the water surface');assert.equal(a.height(lake.x+lake.rx*1.3,lake.z),a.rawHeight(lake.x+lake.rx*1.3,lake.z),'terrain blends into the shore');
let checked=0,rejected=0,bridges=0;for(let seed=1;seed<=12;seed++){
 const route=createRoute(seed),copy=createRoute(seed),zs=[0,-25,-5000,-21789,17650];for(const z of [...zs].reverse())assert.deepEqual(route.sample(z),copy.sample(z),'random access generation is stable');
 for(let i=-150;i<=0;i++){const d=route.selection(i);if(d?.rejected)rejected++;}
 let ids=new Set();for(let z=0;z>=-50000;z-=8){const entry=route.landscape.lakeAt(route.center(z),z);if(entry&&entry.distance<.99){checked++;const bridge=route.bridgeAt(z);assert(bridge,`water crossing must have a safe bounded plan at ${seed},${z}`);assert(bridge.span<=360);assert(route.height(z)-bridge.waterLevel>5);assert(Math.abs(route.grade(z))<.08);ids.add(bridge.id);}}
 bridges+=ids.size;assert(route.cacheSize<=route.limits.cacheLimit);assert(route.landscape.cacheSize<=route.landscape.limits.cache);
}
assert(checked>100&&bridges>5,'fixture needs genuine lake crossings');assert(rejected>0,'terrain and water must reject candidates');console.log(JSON.stringify({passed:true,checkedWaterSamples:checked,bridges,rejectedCandidateSearches:rejected,checks:['independent seeded landscape','candidate rejection and repulsion','bounded dry-bank search','bridge clearance','stable random access']}));
