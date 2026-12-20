// Chapter 00 regression checks. Real save contract, scheduler and Stillwater
// geography. The rig, film and audio have independent integration tests.
import assert from 'node:assert/strict';
import {auditOpen} from '../tools/narrative/audit-open.mjs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createPlaces} from '../src/narrative/places.js';
import {RESERVOIR_ROAD, roadStation} from '../src/narrative/turnouts.js';
import {createDirector, STORY_KEY} from '../src/narrative/director.js';
import {CREDIT_SECONDS} from '../src/narrative/ending.js';
import {onRoad} from './v3-approach-path.mjs';

const observed = auditOpen();
for (const drive of observed.inland) {
  assert.equal(drive.phase, 'disconnection');
  assert.equal(drive.observed, true);
  assert.deepEqual(drive.r05, ['R05a','R05b','R05c','R05d','R05e','R05f']);
}
assert.deepEqual(observed.pickup.afterMissed, observed.pickup.before);
assert.equal(observed.detour.counted, false);
assert.deepEqual(observed.coast[0].after, ['last window','credits']);
assert.deepEqual(observed.coast[1].after, ['credits']);
assert.equal(observed.coast[2].phase, 'reversal');
console.log('Both 130-minute inland routes recover. Saved actor, detour and end probes passed.');

function visit(data = new Map(), flags = {}) {
  const events=[], cues=[], prepares=[];
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const actor={phase:'idle',update(frame){this.offer=frame.offer;return this;}};
  const sound={say(line,channel){cues.push(line.id);},prepare(line){prepares.push(line?.id);},cancel(){}};
  const d=createDirector({passenger:actor,sound,storage,flags,onEvent(type,event){events.push({type,...event});}});
  const frame={dt:.1,speed:12,input:true,active:true,grounded:true,position:{x:0,z:0},
    places:{direction:1,road:'main'}};
  function step(time,patch={}) {
    Object.assign(frame,patch);
    for(let i=0;i<Math.round(time*10);i++) d.update(frame);
  }
  function reload(nextFlags=flags) {
    d.save();
    return visit(data,nextFlags);
  }
  return {d,frame,step,reload,actor,data,events,cues,prepares,state:d.state};
}

// A missing response should neither invent a slowdown nor force a replay of
// the entire conversation. Recover old interrupted saves as well.
for (const mode of ['stop','timeout','legacy']) {
  let v=visit();
  Object.assign(v.state,{elapsed:3300,distance:40000,heard:{R01:true,R02:true,window:true}});
  if (mode==='legacy') v.state.heard.R05=true;
  else {
    v.state.sequence={key:'R05',index:3,wait:0};
    if (mode==='stop') {
      v.step(2);
      assert.equal(v.state.line,'R05d');
      v.step(1,{speed:0});
    } else {
      v.step(15,{speed:1.2});
      assert.deepEqual(v.cues,[]);
    }
    assert.ok(!v.state.sequence && !v.state.evidence.observed);
  }
  v=v.reload();
  assert.equal(v.state.pending.slowdown,true);
  v.step(250);
  v.step(2,{collision:true,speed:1});
  v.step(6,{collision:false,speed:9});
  assert.deepEqual(v.cues,[], 'unchanged speed or crash cannot count');
  v.step(1,{speed:5});
  v.step(4);
  assert.deepEqual(v.cues,['R05e']);
  assert.equal(v.state.evidence.observed,true);
  assert.equal(v.state.pending.slowdown,false);
  v=v.reload();
  v.step(1,{speed:8}); // no pre-reload speed comparison
  assert.deepEqual(v.cues,[]);
  v.step(4,{speed:12});
  assert.deepEqual(v.cues,['R05f']);
}

// Prepared phrases belong to the current sequence and to that speaker only.
{
  const v=visit();
  v.step(541);
  assert.deepEqual(v.prepares.filter(Boolean),['R01a','R01b']);
  v.step(.2,{paused:true});
  assert.equal(v.prepares.at(-1),undefined);
  v.step(20,{paused:false});
  assert.equal(v.cues.at(-1),'R01c');
  assert.equal(v.prepares.filter(x=>x==='R01c').length,1);
}
{
  const v=visit();
  Object.assign(v.state,{elapsed:3300,distance:40000,heard:{R01:true,R02:true,window:true}});
  v.step(1);v.step(19,{speed:0,input:false});
  assert.equal(v.cues[0],'R08a');
  assert.ok(v.prepares.includes('R08b'));
  v.frame.places.view='water';
  v.step(12);
  assert.equal(v.cues.at(-1),'R08c');
  assert.ok(!v.prepares.some(id=>['R08d','R08e'].includes(id)));
}

const coast = {road:'water',direction:1,seaApproach:'crest'};
function reversal(){
  const v=visit();
  Object.assign(v.state,{elapsed:8300,phase:'reversal',reversed:true,reversedAt:7750});
  return v;
}
{
  let v=reversal().reload();
  v.step(2);
  assert.deepEqual(v.events,[]);
  v.step(5,{places:coast});
  const progress=v.state.finale.age;
  assert.ok(progress>4&&progress<6);
  v=v.reload();
  v.step(65);
  assert.deepEqual(v.events,[], 'no sea or credits inland');
  v.step(.1,{places:coast});
  assert.equal(v.events[0].offset,progress);
  v.step(29,{paused:true});
  assert.equal(v.state.finale.age,progress);
  v.step(20,{paused:false});
  assert.deepEqual(v.events.map(e=>e.type),['window','credits']);
  assert.equal(v.state.phase,'reversal');
  for(const seconds of [1,6,9]) {
    v.step(seconds);
    const age=v.state.finale.age;
    v=v.reload();
    v.step(.1);
    assert.deepEqual(v.events,[{type:'credits',offset:age}]);
    assert.ok(v.state.finale.age>=age);
  }
  assert.ok(v.state.finale.age<CREDIT_SECONDS);
  v.step(28);
  assert.equal(v.state.phase,'continued');
  v=v.reload();
  v.step(600,{places:coast});
  assert.deepEqual(v.events,[]);
  assert.equal(v.state.phase,'continued');
  assert.deepEqual(v.cues,[]);
}
{
  let v=reversal();
  v.step(21,{places:coast});
  v.step(4,{hazard:true});
  assert.equal(v.state.finale.age,24);
  v=v.reload();
  v.step(.1,{places:coast});
  assert.equal(v.events[0].offset,24);
  v.step(2);
  const age=v.state.finale.age;
  assert.equal(v.state.finale.stage,'credits');
  v=v.reload();
  v.step(.1,{places:coast});
  assert.deepEqual(v.events,[{type:'credits',offset:age,paneOffset:24+age}]);
}
{
  let v=reversal();
  v.step(4,{places:coast});
  const save=v.data.get(STORY_KEY);
  const off=visit(v.data,{memory:false});
  off.step(90,{places:coast});off.d.save();
  assert.equal(v.data.get(STORY_KEY),save);
  assert.deepEqual(off.events,[]);
  v=v.reload();
  v.step(2,{places:{...coast,seaApproach:'other'}});
  assert.equal(v.events[0].offset,0, 'new coast should replay physical hesitation');
  v=reversal();
  v.state.creditsAt=v.state.elapsed+10;
  v=v.reload();
  v.step(50);
  assert.deepEqual(v.events,[], 'old deadline cannot bypass the pane');
  v.step(55,{places:coast});
  assert.deepEqual(v.events.map(e=>e.type),['window','credits']);
}
console.log('Live radio gates, preloads, first and last window saves, interrupted roll, flags and legacy saves passed.');

// No fabricated houseAhead/housePassed signals. Use real atlas station queries.
// This is a scheduler test, not a continuous Jolt drive between the stations.
const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const places=createPlaces({world});
const site=places.site('stillwater');
const at=index=>{
  const position=roadStation(county,RESERVOIR_ROAD,index);
  return {places:places.update({dt:.25,position,heading:position.yaw,speed:10}),position};
};
function crossHouse(){
  for(const frame of onRoad(county,RESERVOIR_ROAD,149,175,10))places.update(frame);
  return at(175);
}
function pickup(v){
  v.frame.places={site,road:RESERVOIR_ROAD,direction:1};
  v.actor.phase='idle';
  v.step(1);
  assert.equal(v.actor.offer?.id,'fisherman');
  v.actor.phase='entry';v.step(2);
  v.actor.phase='riding';v.step(.1);
}
function leave(v) {
  v.actor.phase='departed';v.step(.1);
  v.actor.phase='idle';v.step(.3);
}
for (const before of ['F03','F04']) {
  let v=visit(new Map(),{radio:false,memory:false});
  Object.assign(v.state,{elapsed:800,offers:{photographer:1}});
  pickup(v);
  assert.deepEqual(v.prepares.filter(Boolean),['F01']);
  v.step(36);
  if(before==='F04')v.step(12,at(149));
  v.step(190,{places:{road:'detour',direction:1}});
  assert.equal(v.cues.at(-1),before==='F03'?'F02':'F03');
  assert.ok(!v.state.pending.house&&!v.state.variants.house&&v.state.ride.exit);
  leave(v);
  assert.ok(!v.state.rides.fisherman);
  if(before==='F04')v.state.rides.fisherman=true; // pre-fix save
  v=v.reload();
  v.step(4,{places:{site,road:RESERVOIR_ROAD}});
  assert.ok(!v.actor.offer,'cooldown survives reload');
  v.step(1250,{places:{road:'detour',direction:1}});
  pickup(v);
  v.step(32);
  v.step(12,at(149));
  v.step(11,crossHouse());
  assert.ok(v.state.pending.house&&!v.state.variants.house);
  v.step(78,at(85));
  assert.deepEqual(v.cues,['F01','F02','F03','F04','F05']);
  assert.ok(v.state.variants.house);
  leave(v);
  assert.equal(v.state.rides.fisherman,true);
  Object.assign(v.state,{phase:'reversal',reversed:true,reversedAt:v.state.elapsed});
  v=v.reload();
  v.step(1300);
  pickup(v);
  v.step(15,crossHouse());leave(v);
  assert.deepEqual(v.cues,['F06','F07']);
  v=v.reload();
  v.step(1500,{places:{site,road:RESERVOIR_ROAD}});
  assert.ok(!v.actor.offer);
  assert.deepEqual(v.cues,[]);
}
places.dispose();
console.log('Fisherman can retry after both detours, then recognises the restored house exactly once.');
