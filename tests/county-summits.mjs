import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountySummitDetail} from '../src/county-terrain-detail.js';

// The remote silhouette correction must never perturb an engineered road or
// create a seam where its high-altitude gate turns on. Test the entire admitted
// road set, rather than only the village camera which revealed the defect.
const atlas=readAtlas(),detail=createCountySummitDetail(atlas.manifest.seedNumber);
let lowest=Infinity,highest=-Infinity,maxGateStep=0,maxSpatialStep=0;
for(let i=0;i<12000;i++){
 const x=atlas.manifest.bounds.minX+(i*1973.31)%76800;
 const z=atlas.manifest.bounds.minZ+(i*2837.17)%80000;
 const h=650+(i*33.7)%3000,v=detail(x,z,h);
 lowest=Math.min(lowest,v);highest=Math.max(highest,v);
 assert(v>=-196.8&&v<=82.9760001,'bounded coherent summit relief');
 assert.equal(detail(x,z,650),0,'roads and foothills below the altitude gate stay untouched');
 maxGateStep=Math.max(maxGateStep,Math.abs(detail(x,z,650.001)));
 maxSpatialStep=Math.max(maxSpatialStep,Math.abs(detail(x+.001,z,h)-v),Math.abs(detail(x,z+.001,h)-v));
}
assert(maxGateStep<1e-8,'smooth activation rather than an altitude shelf');
assert(maxSpatialStep<.005,'coherent crest field without spatial discontinuities');
let samples=0,maxNatural=-Infinity,maxRoad=-Infinity;
for(const r of atlas.manifest.roads)for(let i=r.start;i<r.start+r.count;i++){
 const k=i*8,x=atlas.points[k],z=atlas.points[k+2],natural=atlas.terrainAt(x,z);
 maxRoad=Math.max(maxRoad,atlas.points[k+1]);maxNatural=Math.max(maxNatural,natural);samples++;
 // The old geometric gates already constrain raw terrain at ground roads.
 // Include decks too so an unseen high bridge cannot activate this correction.
 assert(natural<650,`summit field must not affect retained route ${r.id} at ${x},${z}`);
 assert.equal(detail(x,z,natural),0);
}
const result={passed:true,atlas:atlas.manifest.sha256,routeSamples:samples,maxRoadHeight:maxRoad,maxNaturalAtRoad:maxNatural,
 summitSamples:12000,range:[lowest,highest],maxGateStep,maxSpatialStep,additionalTriangles:0,
 note:'Geometric bounds and road exclusion; actual shot 06 capture is the visual gate'};
console.log(JSON.stringify(result,null,2));
fs.mkdirSync('artifacts/fidelity-execution-2026-11-04',{recursive:true});
fs.writeFileSync('artifacts/fidelity-execution-2026-11-04/terrain-summit-tests.json',JSON.stringify(result,null,2));
