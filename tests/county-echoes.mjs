import assert from 'node:assert/strict';
import {Scene} from 'three';
import Alea from 'alea';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint,localPoint} from '../src/authored-sites.js';
import {nearestJourney} from '../src/authored-journeys.js';
import {createCountyEchoes} from '../src/county-echoes.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64,authoredSiteInstances:new Map(),
});
const sites=world.authored();
const at=(id,x,z)=>sitePoint(sites.plan(id),x,z);
const pass=sites.plan('north_observatory'),forecourt=at(pass.id,-4,-91);
const cinema=at('orchard_screen',-104,-45),baths=at('blue_hour_lido',15,-53);
const relay=at('relay_garden',30,-150),grove=at('hollow_grove',0,-70);
const court=at('departure_court',-192,-345),road=at('echo_underpass',-2,-127);
const open={x:0,z:0};
const rain={rainIntensity:.37,wind:.44,daylight:.49,wetness:.92,snowBlend:0};
function patrol(options={}){
  const scene=new Scene(),sounds=[];
  const api=createCountyEchoes({world,scene,playSound:s=>sounds.push(s),random:()=>0,...options});
  function wait(seconds,position=open,speed=41,on=true,radio=true,weather=rain){
    for(let t=0;t<seconds;t+=.5)api.update(.5,position,{...weather},speed,on,radio);
    return api.state.kind;
  }
  return {scene,api,sounds,wait};
}

// No repeated dice rolls when the driver waits, toggles the engine, circles
// a site, or leaves for a short while after an actual event.
{
  let draws=0;
  const {api,sounds,wait,scene}=patrol({random:()=>{draws++;return .99;}});
  assert.equal(api.force,undefined);
  wait(3600,cinema,0);assert.equal(api.state.driven,0);
  wait(600);wait(160,cinema,25);
  assert.equal(draws,2,'one initial delay and one chance for the whole visit');
  assert.equal(scene.children.length,0);
  assert.deepEqual(sounds,[]);
  api.dispose();
}
{
  const {api,sounds,wait,scene}=patrol();
  world.authoredSiteInstances.set(pass.id,{});
  wait(181);
  assert.equal(wait(8,forecourt,0,true,false,{...rain,rainIntensity:0}),null);
  assert.equal(wait(7,forecourt,14),null);
  assert.equal(wait(3,forecourt,0),'reflection');
  const [water]=scene.children;
  assert.equal(scene.children.length,1);
  assert.equal(water.material.depthWrite,false);
  assert(!water.isLight);
  assert(water.position.y>pass.y+.038&&water.position.y<pass.y+.05);
  assert.equal(wait(10,forecourt,0),null);
  assert.equal(scene.children[0],water,'disturbance ends, ordinary rain remains');
  assert.equal(wait(1,forecourt,0,true,false,{...rain,snowBlend:.9}),null);
  assert(!water.visible);
  world.authoredSiteInstances.clear();
  wait(10);assert(!water.visible);
  assert.equal(wait(10,relay),null);
  wait(560);assert.equal(wait(3,forecourt,0),null,'same event held back for longer');
  assert.equal(wait(1,relay),'radio');assert.deepEqual(sounds,['radio']);
  api.dispose();assert.equal(scene.children.length,0);
}
{
  const {sounds,wait}=patrol();
  wait(182);
  assert.equal(wait(3,baths,0),null);
  assert.equal(wait(2,baths,0,false),'baths');
  wait(800,baths,0,false);
  wait(3,baths,0);wait(3,baths,0,false);
  assert.deepEqual(sounds,['baths']);
}
{
  const {wait,scene}=patrol();
  wait(182);
  assert.equal(wait(3,road,30),null);
  wait(10);assert.equal(wait(2,road,30),'road');
  const [stripe]=scene.children;
  const hit=localPoint(sites.plan('echo_underpass'),stripe.position.x,stripe.position.z);
  const lane=nearestJourney(sites.plan('echo_underpass'),hit.x,hit.z);
  assert(Math.abs(lane.distance-lane.width/2+.22)<.001);
  wait(1,at('echo_underpass',0,-70));assert.equal(scene.children.length,0);
}
{
  const {wait,scene}=patrol();
  wait(181);
  assert.equal(wait(1,court,15),'window');
  assert.equal(scene.children.length,1);
  wait(1,at('departure_court',-104,-309));assert.equal(scene.children.length,0);
}
{
  const {api,wait}=patrol();
  wait(184);
  assert.equal(wait(4,grove,21),null);
  const weather={...rain,rainIntensity:.06};
  assert.equal(wait(3,grove,21,true,true,weather),'calm');
  const frame={...weather};
  api.update(.1,grove,frame,21,true,true);
  assert(frame.wind<weather.wind*.25&&frame.rainIntensity===weather.rainIntensity);
  const outside={...weather};
  api.update(.1,open,outside,21,true,true);assert.deepEqual(outside,weather);
}
{
  const {wait,scene,api,sounds}=patrol({qa:true});
  wait(200);assert.equal(wait(2,cinema,17),'screen');
  const [screen]=scene.children;
  assert.equal(screen.geometry.parameters.width,81);
  assert(api.force('cinema'));assert.deepEqual(sounds,['cinema']);
  assert(!api.force('unknown'));
  assert(!api.force('road',-1));
  assert(api.force(null));assert.equal(scene.children.length,0);
}
// Stress the schedule with favourable conditions at every stop. Each mock
// patrol drives eight minutes between seven eligible passes. This accelerates
// the scheduler clock only, and is deliberately distinct from a driving test.
const histogram=[0,0,0,0,0],kinds=new Set();
for(let trial=0;trial<2500;trial++){
  const {api}=patrol({known:['echo_underpass'],random:Alea('trial'+trial)});
  let count=0;
  const weather={...rain,daylight:.39,rainIntensity:.12,wetness:.97,wind:.42};
  for(const [p,speed,on=true] of [[forecourt,0],[cinema,23],[baths,0,false],[relay,37],[grove,25],[court,35],[road,36]]){
    for(let i=0;i<48;i++)api.update(10,open,weather,67,true,true);
    let kind;
    for(let i=0;i<6;i++){
      api.update(.5,p,{...weather},speed,on,true);
      kind||=api.state.kind;
    }
    if(kind){kinds.add(kind);count++;}
  }
  assert(count<=4);
  histogram[count]++;
  api.dispose();
}
assert.equal(kinds.size,8);
assert(histogram[0]>1000&&histogram[0]+histogram[1]>2200,'multiple events in one patrol must remain unusual');
console.log(JSON.stringify({sites:7,outcomes:kinds.size,simulatedPatrols:2500,eventsPerPatrol:histogram}));
