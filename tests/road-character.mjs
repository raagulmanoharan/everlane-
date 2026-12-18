import {assertDistrictTopology,pumpLinks} from './helpers/district-topology.mjs';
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
// The later Crosstown bake split Pump Street into two junctions joined by
// three short links. Keep the original invariants everywhere outside that edit.
const town=new Set(m.roads.filter(r=>m.crosstown&&r.crosstown).map(r=>r.id));
const added=pumpLinks(m);
// The subsequent level-crossing survey changed only heights on six roads.
// Reconstruct each pad and its two cubic approaches on otherwise untouched
// roads. Keep verifying every column, including the height outside each ramp.
const crossingHeights=new Map(),crossingPads=new Map();
for(const [level,...approaches] of m.levelCrossings||[]){
 assert.equal(approaches.length,2);
 for(const [id,from,to] of approaches){
  const road=candidate.roads.get(id),p=candidate.points;
  const station=i=>p[i*8+3],end=road.start+road.count-1;
  let left=road.start,right=end;
  while(left<end&&station(left+1)<from)left++;
  while(right>road.start&&station(right-1)>to)right--;
  assert(left<right,id+' has a crossing pad');
  for(let i=left;i<=right;i++){
   assert.equal(p[i*8+1],Math.fround(level),id+' meets the other lane at grade');
   crossingHeights.set(i,Math.fround(level));
   crossingPads.set(i,approaches.find(([other])=>other!==id)[0]);
  }
  for(const [join,step] of [[left,-1],[right,1]]){
   let outer=join;
   while(outer>road.start+1&&outer<end-1&&Math.abs(station(outer)-station(join))<110)outer+=step;
   assert.notEqual(outer,join,id+' has room for a grade transition');
   const run=station(outer)-station(join),height=p[outer*8+1];
   const slope=(p[(outer+step)*8+1]-height)/(station(outer+step)-station(outer));
   for(let i=join+step;i!==outer;i+=step){
    const t=(station(i)-station(join))/run;
    const y=Math.fround(level+(3*(height-level)-run*slope)*t*t+(run*slope-2*(height-level))*t*t*t);
    assert.equal(p[i*8+1],y,id+' follows the surveyed grade');
    crossingHeights.set(i,y);
   }
  }
 }
}
const links=m.peninsula?.links||[],forks=links.map(l=>l.id);
if(m.peninsula)assert.deepEqual(forks,['peninsula-crescent','peninsula-sound']);
const regraded=new Set(m.peninsula?.changed||[]);
const previous=m.peninsula?readAtlas('public'+m.peninsula.base).points:null;
const merge=new Set(links.flatMap(l=>[l.entry,l.exit]));
let count=old.pointFloats/8+added.length*10;
for(const id of forks){
 const r=candidate.roads.get(id);
 assert.equal(r.start,count);count+=r.count;
 assert.equal(r.engineeredSpans.length,2);
}
assert.equal(m.pointFloats,count*8,'all new stations belong to a named road');
assert.deepEqual(m.roads.map(r=>r.id),[...old.roads.map(r=>r.id),...added,...forks]);
for(const [i,id] of added.entries()){
 const r=candidate.roads.get(id);
 assert(town.has(id));assert.equal(r.count,10);assert.equal(r.start,old.pointFloats/8+i*10);
}
assert.deepEqual(candidate.sites,baseline.sites,'all frozen site data survives');
for(const k of ['clues','roadworks','discoveryMigration','riverOfHills','measuredTerrain','discoveryReserves','bridges','overpasses','access'])assert.deepEqual(m[k],old[k],k+' preserved');
assertDistrictTopology(m,old);
const local=new Uint8Array(m.pointFloats/8);
for(const id of [...town,...forks]){
 const r=candidate.roads.get(id);local.fill(1,r.start,r.start+r.count);
}
for(const offsets of [m.pavementOffsets,old.pavementOffsets])for(const k in offsets){
 if(!local[k])assert.equal(m.pavementOffsets[k],old.pavementOffsets[k],'paving preserved at '+k);
}
const world=Object.assign(Object.create(World.prototype),{county:candidate,seed:m.seedNumber,route:createCountyRoute(candidate),size:64});
let moved=0,checks=0,maxSupportError=0;
for(const r of m.roads){
 if(added.includes(r.id)||forks.includes(r.id))continue;
 const prior=baseline.roads.get(r.id);assert.equal(r.start,prior.start);assert.equal(r.count,prior.count);
 if(town.has(r.id))continue; // Geometry and all corner drives are checked in crosstown.mjs.
 for(let j=0;j<r.count;j++){
  const k=(r.start+j)*8,was=baseline.points.subarray(k,k+8),now=candidate.points.subarray(k,k+8);
  if(merge.has(r.id)&&(j<13||j>=r.count-14)){
   // Regional 115 was re-stationed in the road-character bake.
   // Check all eight columns against the immediate parent of this bake.
   for(const c of [0,1,2,3,4,5,7])assert.equal(now[c],previous[k+c]);
   assert.equal((now[6]^previous[k+6])&~24,0,'only edge paint and rails can change at a merge');
   continue;
  }
  if(!changed.has(r.id)&&!regraded.has(r.id)){
   const y=crossingHeights.get(r.start+j);
   if(y===undefined)assert.deepEqual(now,was);
   else assert.deepEqual(now,was.with(1,y));
   continue;
  }
  const keep=regraded.has(r.id)?8:12;
  if(j<keep||j>=r.count-keep)for(const c of [0,1,2,4,5,6,7])assert.equal(now[c],was[c],'joins stay intact');
  if(now[0]===was[0]&&now[1]===was[1]&&now[2]===was[2])continue;
  moved++;assert(!(now[6]&4),'a moved road is never a deck');
  if(old.pavementOffsets[r.start+j]!==undefined){
   assert(crossingPads.has(r.start+j),'only a surveyed pad can change a clipped junction height');
   // Peninsula realignment changes cumulative distance at column 3.
   for(const c of [0,2,4,5,6,7])assert.equal(now[c],was[c],'clipped pavement cannot move laterally');
  }
  if(j%8)continue;
  assert.equal(candidate.waterLevelAt(now[0],now[2]),null,'changed road stays out of water');
  const margin=r.width/2+4;
  for(const q of candidate.candidates(now[0],now[2],margin)){
   if(q.road.id===r.id||q.distance>q.width/2+margin)continue;
   assert.equal(crossingPads.get(r.start+j),q.road.id,'no overlap outside a surveyed road pair');
   assert.equal(crossingPads.get(q.index),r.id,'overlapping section must be on the opposite pad');
   assert.equal(q.y,now[1],'crossing surfaces must meet exactly');
  }
  for(const side of [-1,0,1]){const x=now[0]+now[5]*r.width*.45*side,z=now[2]-now[4]*r.width*.45*side;
   const ground=world.groundHeightAt(x,z),surface=world.driveSurfaceAt(x,z,now[1]+1.2)?.surfaceY,error=Math.abs(surface-ground);maxSupportError=Math.max(maxSupportError,error);assert(error<.8,`supported pavement ${r.id} index=${j} side=${side} xyz=${x},${now[1]},${z} ground=${ground} surface=${surface} baseline=${was[0]},${was[1]},${was[2]} error=${error}`);}
  checks++;
 }
}
const a=[],b=[];
for(let z=COUNTY.trunk.minZ;z<=COUNTY.trunk.maxZ;z+=16){const p=baseline.trunkAt(z),q=candidate.trunkAt(z);a.push({x:p.x,y:p.y,z});b.push({x:q.x,y:q.y,z});
 if(Math.abs(p.x-q.x)>.01||Math.abs(p.y-q.y)>.01){assert.equal(candidate.waterLevelAt(q.x,z),null);assert(!m.bridges.some(v=>z>=v.start&&z<=v.end));}}
const before=roadMetrics(a),after=roadMetrics(b);assert(after.nearStraightPercent<before.nearStraightPercent*.65,'driver-scale bend improvement');assert(after.minimumRadius>=240,'highway radius supports 23 m/s at less than 0.23 g lateral acceleration');
assert(after.driverView.curvedPercent>55,'visible bends occupy most of the valley drive');
assert(changed.size>=20&&moved>3000,'meaningful regional scope');
const report={passed:true,atlasRoot:process.env.COUNTY_ATLAS_ROOT||COUNTY.assetRoot,changedRoads:changed.size,movedSamples:moved,physicalSupportChecks:checks,maxSupportError,trunk:{before,after},originalRoadSamples:old.pointFloats/8,addedLinkSamples:added.length*10};
fs.mkdirSync('artifacts/road-character',{recursive:true});fs.writeFileSync('artifacts/road-character/'+(process.env.COUNTY_ATLAS_ROOT?'candidate-geometry.json':'geometry.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
