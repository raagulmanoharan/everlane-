import {assertDistrictTopology} from './helpers/district-topology.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createRiverOfHillsTerrain,riverOfHillsStart} from '../src/river-of-hills.js';
import {countySigns} from '../src/county-wayfinding.js';
import {handlingFor,HANDLING,CREST_TEST_HANDLING} from '../src/vehicle-handling.js';
const atlas=readAtlas(),p=atlas.manifest.riverOfHills;
assert(p,'Candidate profile required');
const baseline=readAtlas('public/world/releases/cc617d3b4d4cc1f5a35dd7f8073fccdcf9fa3a930b821d865d85256e2dc6c912');
const road=atlas.roads.get(p.roadId),old=baseline.roads.get(p.roadId);
assert.deepEqual(atlas.sites,baseline.sites,'All twelve discoveries, photographs and frozen addresses retain their IDs/poses');
assertDistrictTopology(atlas.manifest,baseline.manifest);
for(const key of ['access','clues','lakes'])assert.deepEqual(atlas.manifest[key],baseline.manifest[key],key+' preserved');
// The peninsula bake appends its five channels. All original rivers must
// still match the measured-route survey point for point and in order.
const rivers=atlas.manifest.rivers,original=baseline.manifest.rivers;
assert.deepEqual(rivers.slice(0,original.length),original,'rivers preserved');
assert.deepEqual(rivers.slice(original.length).map(r=>r.id),atlas.manifest.peninsula?.water??[],
 'only the registered peninsula channels were added');
// Regional refits intentionally changed other roads after the measured-route
// bake. Verify the full original authoring contract on that immutable parent,
// then prove this corridor survived the later refit byte for byte. The regional
// refit's other changes are independently checked by road-character.mjs.
const measuredAtlas=atlas.manifest.roadCharacter?readAtlas('public'+atlas.manifest.roadCharacter.baseline):atlas;
assert(measuredAtlas.manifest.riverOfHills,'refit parent contains the measured road');
assert.deepEqual(measuredAtlas.points.subarray(0,baseline.points.length),baseline.points,'original measured bake retained all earlier point bytes');
for(const r of measuredAtlas.manifest.roads)if(r.id!==road.id)assert.deepEqual(r,baseline.roads.get(r.id));
const measuredRoad=measuredAtlas.roads.get(road.id);
assert.deepEqual(road,measuredRoad,'later refits preserve the measured road descriptor');
assert.deepEqual(atlas.manifest.riverOfHills,measuredAtlas.manifest.riverOfHills,'survey provenance and banking survive refits');
assert.deepEqual(atlas.points.subarray(road.start*8,(road.start+road.count)*8),measuredAtlas.points.subarray(measuredRoad.start*8,(measuredRoad.start+measuredRoad.count)*8),'measured corridor samples remain exact');
assert.deepEqual(road.connections,old.connections);assert.equal(road.length,old.length);assert.equal(road.centerMarking,'double-yellow');
assert.equal(road.railPolicy,'historic-open-verge');
assert(road.count<1300,'Bounded added geometry');assert.equal(p.core[1]-p.core[0],2000);
const data=fs.readFileSync('docs/world/river-of-hills/source-data.json');assert.equal(createHash('sha256').update(data).digest('hex'),p.sourceSha256);
const rows=JSON.parse(data).samples;
function sourceAt(s){let i=0;while(i<rows.length-2&&rows[i+1][0]<s)i++;const t=Math.max(0,Math.min(1,(s-rows[i][0])/(rows[i+1][0]-rows[i][0])));return rows[i][1]*(1-t)+rows[i+1][1]*t;}
function measured(s){let h=0,w=0;for(let d=-8;d<=8;d+=2){const k=Math.exp(-.5*(d/4)**2);h+=sourceAt(s+d)*k;w+=k;}return h/w;}
let crestCount=0,lastGrade=0,maxSourceError=0,maxGrade=0;
for(let i=road.start;i<road.start+road.count-1;i++){
 const k=i*8,s=atlas.points[k+3],y=atlas.points[k+1],g=(atlas.points[k+9]-y)/(atlas.points[k+11]-s);
 maxGrade=Math.max(maxGrade,Math.abs(g));
 if(s>=p.core[0]&&s<=p.core[1]){
  const t=(s-p.core[0])/2000,expected=measured(p.sourceStations[0]+s-p.core[0])+p.elevationShift[0]*(1-t)+p.elevationShift[1]*t;
  maxSourceError=Math.max(maxSourceError,Math.abs(y-expected));if(g<0&&lastGrade>0)crestCount++;
  assert(atlas.points[k+11]-s<=2.01,'Two-metre crest collision segments');
 }
 lastGrade=g;
}
assert(maxSourceError<.0001,'Measured elevation reproduced within Float32 precision');assert(maxGrade<.102);assert.equal(crestCount,4,'Four measured summits within the two-kilometre crop');
for(const end of [false,true]){
 const i=(road.start+(end?road.count-1:0))*8,j=(old.start+(end?old.count-1:0))*8;
 assert.deepEqual([...atlas.points.subarray(i,i+8)],[...baseline.points.subarray(j,j+8)],'County join exact');
 const start=riverOfHillsStart(atlas,end);assert(start&&Number.isFinite(start.yaw));assert(atlas.nearest(start.x,start.z).road.id===road.id);
}
const field=createRiverOfHillsTerrain(p);
assert.equal(field(0,0,24),24,'No changes away from this corridor');
for(let i=30;i<p.terrain.length-30;i+=10){const q=p.terrain[i];assert(Math.abs(field(q[0],q[2],q[1]+20)-q[1])<.04,'Road datum and bank field aligned');}
const signs=countySigns(atlas).filter(s=>s.id.startsWith('river-of-hills:'));assert.equal(signs.length,2);assert(signs.every(s=>s.subtitle.includes('DIPS')));
assert.equal(handlingFor({}),HANDLING);assert.equal(handlingFor({drivingTune:'unknown'}),HANDLING);assert.equal(handlingFor({drivingTune:'crest-test'}),CREST_TEST_HANDLING);
console.log(JSON.stringify({passed:true,crestCount,maxGrade,maxSourceError,metres:road.length,measuredMetres:2000,additionalPointBytes:atlas.points.byteLength-baseline.points.byteLength}));
