import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {World} from '../src/world.js';
import {meadowRelief} from '../src/meadow-relief.js';
import {sitePoint} from '../src/authored-sites.js';
import {nearestJourney,sampleJourney} from '../src/authored-journeys.js';

let minimum=Infinity,maximum=-Infinity,maxSlope=0,roads=0,lawns=0,foundations=0;
for(const seed of [42,-379914100]){
 for(let x=-120;x<=120;x+=4)for(let z=-120;z<=120;z+=4){
  const y=meadowRelief(x,z,seed);minimum=Math.min(minimum,y);maximum=Math.max(maximum,y);
  maxSlope=Math.max(maxSlope,Math.abs(meadowRelief(x+.05,z,seed)-y)/.05,Math.abs(meadowRelief(x,z+.05,seed)-y)/.05);
  assert.equal(y,meadowRelief(x,z,seed),'revisiting must preserve the same soil contour');
 }
 const world=Object.assign(Object.create(World.prototype),{seed,size:64});
 for(const p of world.authored().all()){
  let eligible=0;
  for(let x=-p.width/2-32;x<=p.width/2+32;x+=8)for(let z=-p.depth/2-32;z<=p.depth/2+32;z+=8){
   const q=sitePoint(p,x,z),y=world.groundHeightAt(q.x,q.z);
   assert(Number.isFinite(y));
   if(!world.authored().groundcoverExcludes(q.x,q.z)&&!world.waterAt(q.x,q.z))eligible++;
  }
  assert(eligible>25,`${seed}/${p.id}: the entire campus must not exclude ground cover`);lawns+=eligible;
  for(const f of p.gradedFoundations){
   const lane=nearestJourney(p,f.x,f.z);if(lane&&lane.distance<lane.width/2+20)continue;
   const q=sitePoint(p,f.x,f.z);if(world.waterAt(q.x,q.z))continue;
   assert(Math.abs(world.groundHeightAt(q.x,q.z)-(p.y+(f.level||0)))<.22,`${seed}/${p.id}: foundation is unsupported`);foundations++;
  }
  for(const e of p.journey.edges)for(let s=12;s<e.length-12;s+=12){
   const a=sampleJourney(p,e.id,s/e.length);if(a.structure!=='ground')continue;
   const q=sitePoint(p,a.x,a.z),height=world.groundHeightAt(q.x,q.z);
   // The production terrain triangles must support a road, not pierce it.
   assert(Math.abs(height-a.y)<.23,`${seed}/${p.id}/${e.id}: relief has entered the road (${height-a.y})`);
   assert(world.authored().groundcoverExcludes(q.x,q.z),'grass cannot obstruct a lane');roads++;
  }
 }
}
assert(maximum-minimum>2.6,'fields need visible metre-scale contour variation');
assert(maxSlope<.65,'hummocks must blend smoothly rather than form sharp terrain spikes');
const report={passed:true,sites:20,roads,lawns,foundations,minimum,maximum,maxSlope};
writeFileSync('artifacts/meadow-relief.json',JSON.stringify(report,null,2));console.log(report);
