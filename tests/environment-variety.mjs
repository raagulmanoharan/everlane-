import assert from 'node:assert/strict';
import {createRegions} from '../src/regions.js';
import {createLandscape} from '../src/landscape.js';
const profiles=new Set();let maxStep=0;
for(const seed of [1,42,'evergreen']){
 const regions=createRegions(seed);let previous=regions.sample(0);
 for(let z=-10;z>=-50000;z-=10){const next=regions.sample(z);profiles.add(next.biome);for(const key of ['relief','woodland','conifers','crags']){assert(Number.isFinite(next[key]));maxStep=Math.max(maxStep,Math.abs(next[key]-previous[key]));}previous=next;}
 const landscape=createLandscape(seed);let shores=0;
 for(let z=-1024;z>-20000;z-=2048)for(const lake of landscape.lakesNear(0,z,400).filter(l=>l.id.startsWith('shore:'))){shores++;assert(landscape.height(lake.x,lake.z)<lake.level);assert(Math.abs(lake.x)-lake.rx>52,'shore lakes leave the road corridor dry');}
 assert(shores>2);
}
assert.equal(profiles.size,6);assert(maxStep<.09);console.log(JSON.stringify({passed:true,profiles:[...profiles],maxTenMetreProfileChange:maxStep}));
