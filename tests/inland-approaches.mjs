// Check physical positions against the actual roads and the renderer's terrain.
// These surveyed approach accents never participate in road collision.
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
import {journeyFixtures} from '../src/journey-fixtures.js';
import {nearestJourney, sampleJourney} from '../src/authored-journeys.js';
import {inlandApproach} from '../src/inland-approaches.js';
import {ROAD_SHOULDER} from '../src/road-corridor.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const stations = {
  hollow_grove:192, sad_hill:315, winter_conservatory:392, departure_court:170,
  echo_underpass:217, orchard_screen:355
};
for (const [id,station] of Object.entries(stations)) {
  const p=world.authored().plan(id), route=p.journey.edges[0];
  const cached=journeyFixtures(p), {boxes,trees}=inlandApproach(p,cached.boxes);
  assert.deepEqual(cached.boxes.slice(-boxes.length),boxes);
  if(trees.length) assert.deepEqual(cached.trees.slice(-trees.length),trees);
  assert.equal(journeyFixtures(p),cached);
  assert.ok(boxes.length>0 && boxes.length<=90 && trees.length<=16);
  let margin=Infinity,shoulder=Infinity,gap=0,inView=false;
  const tiles=new Map();
  for (const b of boxes) {
    assert.equal(b.solid,false);
    assert.ok(b.w>0 && b.h>0 && b.d>0);
    const centre=sitePoint(p,b.x,b.z), c=Math.cos(b.angle), s=Math.sin(b.angle);
    const tile=[Math.floor(centre.x/64),Math.floor(centre.z/64)].join(',');
    tiles.set(tile,1+(tiles.get(tile)||0));
    const y=world.groundHeightAt(centre.x,centre.z);
    const q=nearestJourney(p,b.x,b.z);
    if(q.edge==='main' && q.s>station+16 && q.s<station+56) inView=true;
    for (const dx of [-b.w/2,0,b.w/2]) for (const dz of [-b.d/2,0,b.d/2]) {
      const x=b.x+dx*c+dz*s,z=b.z-dx*s+dz*c;
      const road=nearestJourney(p,x,z), pt=sitePoint(p,x,z);
      margin=Math.min(margin,road.distance-road.width/2);
      const crossing=county.nearest(pt.x,pt.z,{radius:40});
      if(crossing) shoulder=Math.min(shoulder,crossing.distance-crossing.width/2);
      if(b.y-b.h/2<=.001) gap=Math.max(gap,y+b.y-b.h/2-world.groundHeightAt(pt.x,pt.z));
    }
  }
  for (const t of trees) {
    const lane=nearestJourney(p,t.x,t.z), {x,z}=sitePoint(p,t.x,t.z);
    assert.ok(lane.distance>lane.width/2+5);
    const crossing=county.nearest(x,z,{radius:40});
    if(crossing) shoulder=Math.min(shoulder,crossing.distance-crossing.width/2);
    assert.ok(!world.waterAt(x,z));
  }
  const peak=Math.max(...tiles.values());
  const rise=sampleJourney(p,'main',1).y-sampleJourney(p,'main',0).y;
  console.log(id, {boxes:boxes.length,trees:trees.length,peak,margin,shoulder,gap,rise});
  assert.ok(shoulder>ROAD_SHOULDER && margin>=1.8);
  assert.ok(inView && peak<=48 && gap<.02);
}
