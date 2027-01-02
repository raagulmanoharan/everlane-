import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {sitePoint} from '../src/authored-sites.js';
import {surveyPoster} from '../src/survey-posters.js';
import {sampleJourney} from '../src/authored-journeys.js';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)});
for(const [id,print] of [['north_observatory','storage'],['keeper_pier','cafe'],['departure_court','portraits']]){
 const p=world.authored().plan(id),b=surveyPoster(p);
 assert.equal(b.print,print);
 assert(statSync(new URL('../public/assets/night-desk/'+print+'.webp',import.meta.url)).size<300000);
 const c=Math.cos(b.heading),s=Math.sin(b.heading);
 const ground=world.groundHeightAt(b.x,b.z);
 const edge=p.journey.edges.find(e=>e.id==='main');
 let clearance=Infinity;
 for(const e of p.journey.edges)for(const q of e.points){
  const a=sitePoint(p,q.x,q.z),dx=a.x-b.x,dz=a.z-b.z;
  const distance=Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-5.51),Math.max(0,Math.abs(dx*s+dz*c)-.6));
  clearance=Math.min(clearance,distance-e.width*.5);
 }
 const a=sampleJourney(p,'main',(b.station-37)/edge.length),eye=sitePoint(p,a.x,a.z);
 assert((eye.x-b.x)*s+(eye.z-b.z)*c>34);
 assert(clearance>1.5);
 for(const u of [-3.5,3.5])assert(Math.abs(world.groundHeightAt(b.x+c*u,b.z-s*u)-ground)<1.5);
 console.log(b.print,b.station,'m, minimum roadside gap',clearance.toFixed(2),'m');
}
assert.equal(surveyPoster({id:'other'}),undefined);
