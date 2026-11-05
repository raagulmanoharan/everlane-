import assert from 'node:assert/strict';
import {createCountyBadlandRelief,COUNTY_BADLANDS} from '../src/county-badlands.js';
import {COUNTY_ROAD_SUPPORT_MARGIN} from '../src/county-terrain-detail.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
const close=(a,b,tolerance,message)=>assert(Math.abs(a-b)<=tolerance,`${message}: ${a} / ${b}`),s=COUNTY_BADLANDS;
let lookups=0;const field=createCountyBadlandRelief(9101,()=>{lookups++;return Infinity;});
// Scope gates must avoid the spatial query entirely, including the unchanged
// highlands, shoreline, and every other audit district.
for(const [x,z,height,slope] of [[-8040,-21143,36,.05],[-7899,-21304,36,.05],[832,-3036,35,.05],[25352,-27017,234,.05],[-26476,-53888,18,.05],[-23625,-7918,73,.05],[-25639,-26577,126,.05],[148,-1960,25,.05],[-2521,-29862,70,.05],[21500,-62000,500,.05],[21500,-62000,80,.36],[21500,-62000,0,.05]])assert.equal(field(x,z,height,slope),0);
assert.equal(lookups,0,'outside the scoped lowlands there is no road lookup');
let min=Infinity,max=-Infinity,changed=0,maxStep=0;
for(let i=0;i<12000;i++){
 const x=10500+(i*137.317)%22000,z=-72450+(i*193.113)%20900,value=field(x,z,125,.035),next=field(x+.01,z,125,.035);
 assert(value>=s.minimum&&value<=s.maximum,'analytic relief bounds');assert.equal(value,field(x,z,125,.035),'seeded point evaluation is deterministic');
 min=Math.min(min,value);max=Math.max(max,value);if(value!==0)changed++;maxStep=Math.max(maxStep,Math.abs(value-next));
}
assert(min< -2.5&&max>8,'both connected swales and meaningful low spurs exist');assert(changed>6000,'relief is a regional field, not one placed mound');assert(maxStep<.02,'no clipped vertical step or lattice discontinuity');
for(const clearance of [-10,0,COUNTY_ROAD_SUPPORT_MARGIN,s.roadMargin]){
 const protectedField=createCountyBadlandRelief(9101,()=>clearance);
 for(let i=0;i<50;i++)assert.equal(protectedField(20500+i*11.3,-60700+i*7.7,125,.035),0,'complete road support bed and buffer stay exactly unchanged');
}
for(const edge of [s.roadMargin,s.roadMargin+s.roadFeather]){
 const at=d=>createCountyBadlandRelief(9101,()=>d)(20800,-60800,125,.035),epsilon=.001;
 close(at(edge-epsilon),at(edge+epsilon),1e-6,'road feather has no boundary step');
 close((at(edge)-at(edge-epsilon))/epsilon,(at(edge+epsilon)-at(edge))/epsilon,.0001,'road feather approaches zero slope at endpoints');
}
// Actual admitted road surfaces: shared 4 m terrain triangles must still lie
// below the crowned lane and follow the preserved engineered grade.
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64}),road=county.roads.get('detour-5-1');assert(road);
let laneSamples=0,maxIntrusion=-Infinity;
for(let i=road.start;i<road.start+road.count-1;i+=8){const p=i*8,x=county.points[p],z=county.points[p+2];for(const side of [-.8,0,.8]){const px=x+county.points[p+5]*road.width*.5*side,pz=z-county.points[p+4]*road.width*.5*side,q=county.candidates(px,pz).find(q=>q.edge===road.id);if(!q||q.structure!=='ground')continue;const ground=world.groundHeightAt(px,pz),intrusion=ground-q.surfaceY;laneSamples++;maxIntrusion=Math.max(maxIntrusion,intrusion);assert(intrusion<.04,'actual road triangles remain clear of terrain');}}
assert(laneSamples>300,'checks the long badlands road, not just the audit pose');
console.log(JSON.stringify({passed:true,fieldSamples:12000,min,max,maxStep,roadFeatherMetres:s.roadFeather,laneSamples,maxIntrusion},null,2));
