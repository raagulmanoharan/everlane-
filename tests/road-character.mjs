import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {roadMetrics} from '../tools/world/road-character.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {COUNTY} from '../src/county-config.js';
const candidate=readAtlas(),m=candidate.manifest;
assert(m.roadCharacter,'run against a re-aligned candidate');
const baselineRoot=process.env.ROAD_BASELINE_ROOT||'public'+m.roadCharacter.baseline,baseline=readAtlas(baselineRoot),old=baseline.manifest;
const changed=new Map(m.roadCharacter.changed.map(r=>[r.id,r]));
assert.equal(m.pointFloats,old.pointFloats,'no added road samples');
assert.deepEqual(candidate.sites,baseline.sites,'all frozen site data survives');
for(const k of ['nodes','districtLots','clues','pavementOffsets','roadworks','discoveryMigration','riverOfHills','measuredTerrain','discoveryReserves','bridges','overpasses','access'])assert.deepEqual(m[k],old[k],k+' preserved');
assert.deepEqual(m.graph.map(({length,...edge})=>edge),old.graph.map(({length,...edge})=>edge),'same connected topology');
assert.deepEqual(m.roads.map(r=>r.id),old.roads.map(r=>r.id));
const world=Object.assign(Object.create(World.prototype),{county:candidate,seed:m.seedNumber,route:createCountyRoute(candidate),size:64});
let moved=0,checks=0,maxSupportError=0;
for(const r of m.roads){const prior=baseline.roads.get(r.id);assert.equal(r.start,prior.start);assert.equal(r.count,prior.count);
 for(let j=0;j<r.count;j++){
  const k=(r.start+j)*8,was=baseline.points.subarray(k,k+8),now=candidate.points.subarray(k,k+8);
  if(!changed.has(r.id)){assert.deepEqual(now,was);continue;}
  if(j<12||j>=r.count-12)for(const c of [0,1,2,4,5,6,7])assert.equal(now[c],was[c],'joins stay intact');
  if(now[0]===was[0]&&now[1]===was[1]&&now[2]===was[2])continue;
  moved++;assert(!(now[6]&4),'a moved road is never a deck');assert.equal(old.pavementOffsets[r.start+j],undefined,'never move a clipped junction');
  if(j%8)continue;
  assert.equal(candidate.waterLevelAt(now[0],now[2]),null,'changed road stays out of water');
  const others=candidate.candidates(now[0],now[2],{radius:30}).filter(q=>q.road.id!==r.id);
  assert(others.every(q=>q.distance>q.width/2+r.width/2+4),'no new overlapping road');
  for(const side of [-1,0,1]){const x=now[0]+now[5]*r.width*.45*side,z=now[2]-now[4]*r.width*.45*side;
   const ground=world.groundHeightAt(x,z),surface=world.driveSurfaceAt(x,z,now[1]+1.2)?.surfaceY,error=Math.abs(surface-ground);maxSupportError=Math.max(maxSupportError,error);assert(error<.8,`supported pavement ${r.id} index=${j} side=${side} xyz=${x},${now[1]},${z} ground=${ground} surface=${surface} baseline=${was[0]},${was[1]},${was[2]} error=${error}`);}
  checks++;
 }
}
const a=[],b=[];
for(let z=COUNTY.trunk.minZ;z<=COUNTY.trunk.maxZ;z+=16){const p=baseline.trunkAt(z),q=candidate.trunkAt(z);a.push({x:p.x,y:p.y,z});b.push({x:q.x,y:q.y,z});
 if(Math.abs(p.x-q.x)>.01||Math.abs(p.y-q.y)>.01){assert.equal(candidate.waterLevelAt(q.x,z),null);assert(!m.bridges.some(v=>z>=v.start&&z<=v.end));}}
const before=roadMetrics(a),after=roadMetrics(b);assert(after.nearStraightPercent<before.nearStraightPercent*.65,'driver-scale bend improvement');assert(after.minimumRadius>=240,'highway radius supports 23 m/s at less than 0.23 g lateral acceleration');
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
assert(after.driverView.curvedPercent>55,'visible bends occupy most of the valley drive');
assert(changed.size>=20&&moved>3000,'meaningful regional scope');
const report={passed:true,changedRoads:changed.size,movedSamples:moved,physicalSupportChecks:checks,maxSupportError,trunk:{before,previousReleaseView:priorView,after},roadSamplesUnchanged:m.pointFloats/8};
fs.mkdirSync('artifacts/road-character',{recursive:true});fs.writeFileSync('artifacts/road-character/geometry.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
