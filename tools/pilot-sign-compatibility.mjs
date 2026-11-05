import assert from 'node:assert/strict';
import {readAtlas} from './world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {journeyWayfinding} from '../src/journey-wayfinding.js';
import {wayfindingArrowPath} from '../src/wayfinding-arrow.js';
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64});
let faces=0;
for(const p of world.authored().all())for(const sign of journeyWayfinding(world,p))for(const face of sign.faces){
 assert.doesNotThrow(()=>wayfindingArrowPath(face.arrow,0,0,100),`${p.id}/${sign.id}/${face.arrow}`);faces++;
}
console.log(JSON.stringify({passed:true,sites:county.sites.length,faces,reason:'All actual atlas wayfinding faces render without unsupported symbols'}));
