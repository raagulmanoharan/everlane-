import assert from 'node:assert/strict';import {createPlaceModules,PLACE_MODULE_LIMITS} from '../src/place-modules.js';import {createRegions} from '../src/regions.js';
const create=seed=>createPlaceModules(seed,{regions:createRegions(seed),roadCenter:z=>10*Math.sin(z/240),roadHeight:z=>8+Math.sin(z/700)});
const p=create('picturesque'),types=new Set(),all=[];
for(let z=-100000;z<=100000;z+=320){for(const place of p.near(z,350)){types.add(place.type);assert(place.elements.length);for(const e of place.elements){assert(e.offset>=(place.type==='village'?7.5:11),'place elements must clear the local carriageway');assert(Math.abs(e.z-place.z)<=place.radius+5);assert.equal(e.id.startsWith(place.id),true);}all.push(place);}}
for(const kind of ['village','roadside_cafe','lodge','service_stop','farmland','wild_field','barren','viewpoint','underpass','overpass','playground'])assert(types.has(kind),`expected ${kind} on a 200 km route`);
for(const retired of ['fountain_plaza','monumental_billboard','lonely_tower'])assert(!types.has(retired),'new worlds must not scatter retired hero landmarks');
assert(p.cacheSize<=PLACE_MODULE_LIMITS.cache);const initial=create('picturesque').near(-1500,1000),other=create('picturesque');for(let z=20000;z>-20000;z-=700)other.near(z,500);assert.deepEqual(other.near(-1500,1000),initial,'generation order and eviction cannot alter place plans');
assert.notDeepEqual(create('different seed').near(15000,1000),create('picturesque').near(15000,1000),'seed changes must change places');
const village=all.find(x=>x.type==='village');assert.equal(village.elements.filter(e=>e.kind==='civic_hall').length,1);const hall=village.elements.find(e=>e.kind==='civic_hall');assert(village.lots.some(l=>l.id===hall.lotId&&l.type==='hall'),'civic landmark must reference the actual community hall');for(const e of village.elements.filter(e=>e!==hall))for(const l of village.lots)if(l.side===e.side&&Math.abs(e.offset-l.offset)<l.depth/2+2)assert(Math.abs(e.z-l.z)>=l.width/2+4,'props need clearance from building footprints');
// Intrusive landmarks remain rare and separated, and do not collide with the road.
const unusual=new Set(['underpass','overpass','playground']);
for(const seed of ['picturesque','evergreen','another seed']){
 const plan=create(seed),special=[];
 for(let i=-100;i<=100;i++){const site=plan.ruralAt(i);if(!site||!unusual.has(site.type))continue;special.push(site);assert.equal(((i%2)+2)%2,0);if(!['playground'].includes(site.type))assert(!createRegions(seed).villageCentersNear(site.z,PLACE_MODULE_LIMITS.maxRadius+100).length,'large landmarks must not crowd a village');else assert(site.context.settlementId,'civic modules need settlement context');for(const e of site.elements){assert(e.offset>=11,'roadside footprints must clear the road');if(e.kind==='tunnel_shell'||e.kind==='overpass_deck'){assert(e.width>=23.4);assert(e.clearance>=6.5);assert(e.offset>=11.7);}if(e.kind==='dry_fountain'||e.kind==='play_structure')assert(e.offset-e.extent>8.1);}}
 for(let i=1;i<special.length;i++)assert(special[i].z-special[i-1].z>=1280,'special landmarks must leave quiet space between');
}
const query=create('picturesque');assert.throws(()=>query.near(NaN,0),RangeError);assert.throws(()=>query.near(0,-1),RangeError);
console.log(JSON.stringify({passed:true,types:[...types],places:all.length,cache:p.cacheSize},null,2));

// Negative-result caching: a meadow without a rural module is queried once,
// remains bounded, and regenerates identically after eviction.
let samples=0;
const empty=createPlaceModules('empty-cache',{regions:{sample(){samples++;return {grassland:1};},villageCentersNear(){return [];}}});
for(let i=0;i<20000;i++)assert.equal(empty.ruralAt(7),null);
assert.equal(samples,1);
for(let i=0;i<200;i++)empty.ruralAt(i);
assert(empty.cacheSize<=PLACE_MODULE_LIMITS.cache);
assert.equal(empty.ruralAt(7),null);
