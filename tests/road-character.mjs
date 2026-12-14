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
const pump='mere-city:block:13:8';
const added=m.crosstown?[0,1,2].map(i=>pump+'/through-'+i):[];
assert.equal(m.pointFloats,old.pointFloats+added.length*10*8,'only the three ten-sample links may add points');
assert.deepEqual(m.roads.map(r=>r.id),[...old.roads.map(r=>r.id),...added]);
for(const [i,id] of added.entries()){
 const r=candidate.roads.get(id);
 assert(town.has(id));assert.equal(r.count,10);assert.equal(r.start,old.pointFloats/8+i*10);
}
assert.deepEqual(candidate.sites,baseline.sites,'all frozen site data survives');
for(const k of ['clues','roadworks','discoveryMigration','riverOfHills','measuredTerrain','discoveryReserves','bridges','overpasses','access'])assert.deepEqual(m[k],old[k],k+' preserved');
const nodeIds=m.crosstown?[pump+'-east',pump+'/link-west',pump+'-east/link-east']:[];
assert.deepEqual(m.nodes.map(n=>n.id),[...old.nodes.map(n=>n.id),...nodeIds]);
const outside=n=>!m.crosstown||!/^mere-city:block:1[0-3]:8(?:$|\/arm-[0-3]$)/.test(n.id)&&!nodeIds.includes(n.id);
assert.deepEqual(m.nodes.filter(outside),old.nodes.filter(outside),'all other junctions preserved');
assert.deepEqual(m.districtLots.map(l=>l.id),old.districtLots.map(l=>l.id),'no parcels lost');
for(const [i,lot] of m.districtLots.entries())if(!m.crosstown||!lot.crosstown)assert.deepEqual(lot,old.districtLots[i]);
const newFrom=new Map(m.crosstown?[
 ['mere-city:east:8/part-13-1',nodeIds[0]],['mere-city:north:13/part-8-1',nodeIds[0]],
 [pump+'/turn-0-3',nodeIds[2]],[pump+'/turn-1-2',nodeIds[1]],
]:[]);
const topology=old.graph.map(({length,...edge})=>newFrom.has(edge.road)?{...edge,from:newFrom.get(edge.road)}:edge);
const chain=[pump,nodeIds[1],nodeIds[2],nodeIds[0]];
for(const [i,road] of added.entries())topology.push({id:road+':1',road,from:chain[i],to:chain[i+1]});
assert.deepEqual(m.graph.map(({length,...edge})=>edge),topology,'only Pump Street topology changes');
const local=new Uint8Array(m.pointFloats/8);
for(const id of town){
 const r=candidate.roads.get(id);local.fill(1,r.start,r.start+r.count);
}
for(const offsets of [m.pavementOffsets,old.pavementOffsets])for(const k in offsets){
 if(!local[k])assert.equal(m.pavementOffsets[k],old.pavementOffsets[k],'paving preserved at '+k);
}
const world=Object.assign(Object.create(World.prototype),{county:candidate,seed:m.seedNumber,route:createCountyRoute(candidate),size:64});
let moved=0,checks=0,maxSupportError=0;
for(const r of m.roads){
 if(added.includes(r.id))continue;
 const prior=baseline.roads.get(r.id);assert.equal(r.start,prior.start);assert.equal(r.count,prior.count);
 if(town.has(r.id))continue; // Geometry and all corner drives are checked in crosstown.mjs.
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
assert(after.driverView.curvedPercent>55,'visible bends occupy most of the valley drive');
assert(changed.size>=20&&moved>3000,'meaningful regional scope');
const report={passed:true,atlasRoot:process.env.COUNTY_ATLAS_ROOT||COUNTY.assetRoot,changedRoads:changed.size,movedSamples:moved,physicalSupportChecks:checks,maxSupportError,trunk:{before,after},originalRoadSamples:old.pointFloats/8,addedLinkSamples:added.length*10};
fs.mkdirSync('artifacts/road-character',{recursive:true});fs.writeFileSync('artifacts/road-character/'+(process.env.COUNTY_ATLAS_ROOT?'candidate-geometry.json':'geometry.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
