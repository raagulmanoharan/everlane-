import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {roadMetrics} from '../tools/world/road-character.mjs';
import {COUNTY} from '../src/county-config.js';
assert(process.env.COUNTY_ATLAS_ROOT,'Set COUNTY_ATLAS_ROOT to the explicit sharper-road candidate; this is not a released-world check');
await import('./road-character.mjs');
const candidate=readAtlas(),m=candidate.manifest;
assert.equal(m.roadCharacter.version,3,'sharper-road release requires version 3');
const path=[];for(let z=COUNTY.trunk.minZ;z<=COUNTY.trunk.maxZ;z+=16){const p=candidate.trunkAt(z);path.push({x:p.x,y:p.y,z});}
const after=roadMetrics(path);
const prior=readAtlas('public/world/releases/269e4d3dd6e0f087daaca5751985195c6e099e3d076385f783816d3592b26800'),priorPath=[];
for(let z=COUNTY.trunk.minZ;z<=COUNTY.trunk.maxZ;z+=16){const p=prior.trunkAt(z);priorPath.push({x:p.x,y:p.y,z});}
const priorView=roadMetrics(priorPath).driverView;
for(const oldChange of prior.manifest.roadCharacter.changed){
 if(oldChange.id==='trunk')continue;
 const path=atlas=>{const r=atlas.roads.get(oldChange.id),p=atlas.points;return Array.from({length:r.count},(_,j)=>{const i=(r.start+j)*8;return {x:p[i],y:p[i+1],z:p[i+2]};});};
 assert(roadMetrics(path(candidate)).driverView.curvedPercent+.1>=roadMetrics(path(prior)).driverView.curvedPercent,`retain existing visible bends on ${oldChange.id}`);
}
assert(after.driverView.curvedPercent>=priorView.curvedPercent,'preserve visible bend coverage');
assert(after.driverView.strongBendPercent>priorView.strongBendPercent+10,'more bends must depart at least 16 m within the fog-visible 160 m');
console.log('Sharper candidate bend, coverage and regional retention gates passed; no release selection performed');
