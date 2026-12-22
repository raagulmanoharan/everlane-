import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createPlaces} from '../src/narrative/places.js';
import {narrativeFlags} from '../src/narrative/flags.js';
import {rehearsal} from '../src/narrative/lab.js';
import {createDirector} from '../src/narrative/director.js';
import {personalArrival,rememberedAir} from '../src/narrative/return.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)
});
const search=s=>new URLSearchParams(s);
// Exercise the archived five-person survey injected above. V6 has two riders.
const flags={...narrativeFlags(search('')),v6:false};
const places=createPlaces({world,flags});
const roles=['photographer','teacher','fisherman','reluctant','hitchhiker'];
for(const role of roles)for(const stop of [0,1]){
  const lab=rehearsal(search('story='+role+'&stop='+stop),places,county);
  assert.ok(Number.isFinite(lab?.pose?.yaw),role+' review link');
  let requested;
  lab.prepare({reset(){},force(key,site){requested=key;assert.ok(site.roles.includes(key));}});
  assert.equal(requested,role);
}
const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
const director=createDirector({flags,storage});
const r=director.state;
const site=places.site('greywater');
r.memories.place={road:site.road,...site.stop,heading:site.heading,mist:.5,weatherAmount:.6,cloudCover:.7,warmth:.14};
assert.equal(rememberedAir(r,site),null);
assert.equal(personalArrival(county,flags,search(''),storage),null);
r.phase='disconnection';director.restart();director.save();
assert.ok(r.reversed);
assert.deepEqual(rememberedAir(r,site),{weight:1,mist:.5,weatherAmount:.6,cloudCover:.7,warmth:.14});
const remote={x:0,z:0};
r.elapsed+=9;assert.equal(rememberedAir(r,remote).weight,1);
r.elapsed+=80;assert.equal(rememberedAir(r,remote),null);
assert.equal(rememberedAir(r,site).weight,1);
for(const text of ['qa=1','route=keeper','destination=north_observatory','mood=night','opening=replay'])
  assert.equal(personalArrival(county,flags,search(text),storage),null);
const back=personalArrival(county,flags,search(''),storage);
assert.equal(back.pose.roadId,site.road);
assert.equal(back.pose.direction,site.direction);
assert.ok(Math.hypot(site.x-back.pose.x,site.z-back.pose.z)<19);
assert.equal(personalArrival(county,{...flags,ending:false},search(''),storage),null);
back.commit();
assert.equal(personalArrival(county,flags,search(''),storage),null);
places.dispose();
console.log('Five QA approaches and stops, remembered weather, one safe lane on a later visit and shared bookmarks passed.');
