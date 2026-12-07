import assert from 'node:assert/strict';
import {World} from '../src/world.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64});
const plan=world.authored().plan('echo_underpass');
let samples=0,maximumGap=0;
// The right-hand apron is actually drawn as concrete at the site datum. Its
// existing 4 m terrain triangles must support the entire parking manoeuvre.
for(let x=0;x<=52;x+=2)for(let z=-68;z<=-32;z+=2){
 const p=sitePoint(plan,x,z),ground=world.groundHeightAt(p.x,p.z),gap=Math.abs(ground-plan.y);
 maximumGap=Math.max(maximumGap,gap);assert(gap<.05,`unsupported apron at ${x},${z}: ${gap}m`);
 const countyRoad=county.nearest(p.x,p.z,{ground:true,radius:80});
 assert(!countyRoad||countyRoad.distance>countyRoad.width/2+5,'apron protection cannot overwrite a county driving lane');samples++;
}
// The lowered crossing must remain under the highway; protecting the apron
// must never turn the underpass into an embankment.
const u=plan.journey.underpass;
assert(world.groundHeightAt(u.x,u.z)<u.y-6,'underpass remains excavated');
assert.equal(world.authored().plan(plan.id).x,plan.x);assert.equal(world.authored().plan(plan.id).z,plan.z);
console.log(JSON.stringify({passed:true,site:plan.id,samples,maximumGap,underpassClearance:u.y-world.groundHeightAt(u.x,u.z)}));
