import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {World} from '../src/world.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
import {westReach} from '../src/west-reach.js';
import {roadStation} from '../src/narrative/turnouts.js';
import {cinemaParking} from '../src/narrative/v6-route.js';
import {createPlaces} from '../src/narrative/places.js';
import {collect,cut,createRoadSampler} from '../src/narrative/v7-road.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)
});
const camera=new PerspectiveCamera(76,16/9,.05,1500);
const places=createPlaces({world,camera,flags:{v7:true}});
const sampler=createRoadSampler({world,camera,places});
const input=(p,speed=10,props={})=>{
  const position={x:p.x,y:p.y+.55,z:p.z};
  const f={position,speed,heading:p.yaw,dt:.16,daylight:1,storyTime:475,grounded:true,...props};
  camera.position.set(p.x,p.y+1.3,p.z);
  camera.rotation.set(-.18,props.look??p.yaw,0,'YXZ');
  camera.updateMatrixWorld();
  f.places=places.update(f);
  return [sampler.sample(f),f];
};
const start=places.site('narrows').stop;
const [bay]=input(start,0);
assert.equal(bay.quiet,true);
assert.equal(bay.district,'west');
assert.equal(bay.affinity,'Arthur');
assert.ok(bay.sea&&Number.isFinite(bay.sea.yaw));
assert.equal(input(start,0,{canCross:false})[0].sea,null,'do not resurvey after the crossing');
const [towardWater]=input(start,0,{look:start.yaw+.4});
assert.ok(towardWater.sea);
assert.ok(Math.hypot(towardWater.sea.x-start.x,towardWater.sea.z-start.z)<=246,
  'a clear nearer channel is available from the Narrows');
assert.ok(Math.sin(towardWater.sea.yaw-Math.PI/2-start.yaw)<=.57,'outside the mirror mask');
assert.equal(input(start,0,{look:start.yaw+Math.PI})[0].sea,null);
assert.equal(input(start,0,{storyTime:440})[0].sea,null);
const bluff=roadStation(county,'peninsula-sound',215,1,1.8);
assert.equal(input(bluff,0)[0].quiet,false,'standing on the carriageway');
assert.equal(input(bluff,10,{daylight:0})[0].west,false);
const high=roadStation(county,'coast-feeder-88',430,-1,1.8);
assert.equal(input(high)[0].sea,null,'inland');
const [field]=input(cinemaParking(county),0);
assert.ok(field.field&&field.screen&&field.quiet&&field.affinity==='Clara');
const gate=world.authored().plan('relay_garden');
const gateRoad=gate.journey.edges.find(e=>e.id==='main').points[312];
const approach={...sitePoint(gate,gateRoad.x,gateRoad.z),y:gateRoad.y,yaw:-1.952};
const [unloaded]=input(approach);
assert.equal(unloaded.district,'station');
assert.equal(unloaded.gate,false);
world.authoredSiteInstances=new Map([[gate.id,{}]]);
assert.equal(input(approach)[0].gate,true);
assert.equal(input(approach,12,{look:approach.yaw+Math.PI})[0].gate,false);
const ground=world.groundHeightAt.bind(world);
world.groundHeightAt=()=>1000;
assert.equal(input(approach)[0].gate,false,'gate screened by terrain');
assert.equal(input(bluff)[0].west,false,'western road with no sight of sea');
world.groundHeightAt=ground;

const fresh=()=>({facts:{},progress:{},elapsed:40});
const feed=(state,p,speed=10,seconds=.5)=>{
  const [road,f]=input(p,speed);
  state.elapsed+=seconds;collect(state,road,f,seconds);
};
const western=fresh();
for(let i=195;i<=240;i++)feed(western,roadStation(county,'peninsula-sound',i,1,1.8));
assert.ok(western.facts.drive&&western.facts.west,'sustained western sightline');
const tunnel=westReach(county);
const through=fresh();
for(let i=148;i>=118;i--)feed(through,tunnel.station(i,1.8),16);
assert.equal(through.facts.tunnel.entry,'east');
assert.equal(through.facts.tunnel.exit,'west');
const turn=fresh();
for(let i=148;i>=131;i--)feed(turn,tunnel.station(i,1.8),16);
for(let i=131;i<=148;i++){
  const p=tunnel.station(i,1.8);
  feed(turn,{...p,yaw:p.yaw+Math.PI},16);
}
assert.equal(turn.facts.tunnel,undefined,'same mouth');
const station=fresh();
for(const q of gate.journey.edges.find(e=>e.id==='main').points.slice(251,316))
  feed(station,{...sitePoint(gate,q.x,q.z),y:q.y,yaw:-1.95});
assert.ok(station.facts.gate?.distance>=100);

function step(s,x,{speed=10,dt=1,quiet=false,cutoff=false,direction=1,daylight=1}={}){
  s.elapsed+=dt;
  collect(s,{point:'A',metre:x,direction,quiet},{position:{x,z:0},speed,daylight,collision:cutoff},dt);
}
function stop(seconds,cutoff=false){
  const s=fresh();
  for(let i=0;i<=150;i+=10)step(s,i);
  step(s,150,{quiet:true,speed:0,dt:seconds,cutoff});
  assert.ok(!s.facts.stop,'must leave first');
  step(s,156);return s;
}
assert.ok(stop(20).facts.stop);
assert.ok(!stop(19.99).facts.stop);
assert.ok(!stop(20,true).facts.stop);
function back(length,reset=false){
  const s=fresh();
  for(let i=0;i<=200;i+=10)step(s,i);
  step(s,5,{dt:length/20,direction:-1});
  if(reset)cut(s);
  step(s,400-length,{direction:-1});
  return s;
}
assert.ok(!back(399).facts.return);
assert.ok(back(400).facts.return);
assert.ok(!back(400,true).facts.return);
places.dispose();
console.log('V7 county survey, open water, paired portals, station and trace boundaries passed');
