// Pure director exercise. Player motion, survey and actor signals are
// controlled here. Shipping dialogue tables, clock and persistence are real.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDirector, STORY_KEY, validStoryRecord, readNarrativeState} from '../src/narrative/v6-director.js';
import {LINES,OPENING_LINES} from '../src/narrative/v6-lines.js';
import {EVENTS} from '../src/narrative/v6-sequence.js';

import {trimSlate} from '../src/narrative/sound.js';
for(const rate of [24000,44100,48000]){
  const dry=new Float32Array(rate);
  dry[0]=.04;dry[rate/10]=.8;
  trimSlate(dry,rate);
  assert.equal(dry[0],0);assert.ok(dry[rate/10]>.79);
  const plosive=new Float32Array(rate).fill(.03);
  plosive[0]=.22;
  const copy=plosive.slice();
  trimSlate(plosive,rate);
  assert.deepEqual(plosive,copy);
}

// Compare the ordered runtime cues to the source of truth outside the bundle.
const brief=readFileSync(new URL('../docs/elsewhere-narrative/STORY_MODE_V6.md',import.meta.url),'utf8');
const script=[...brief.matchAll(/^> \*\*(.+?)\*\* “(.+?)”/gm)].map(([,speaker,text])=>[speaker,text]);
const playable=OPENING_LINES.concat(EVENTS.flatMap(e=>e.beats.filter(b=>b.id).map(b=>LINES[b.id])));
assert.equal(script.length,122);
assert.deepEqual(playable.map(c=>[c.speaker,c.text]),script);

const bay = {id:'lay-by',x:55,y:1,z:10,heading:1.1,road:'coast',direction:1};
const coast = {seaApproach:'coast',seaCanStart:true,seaCanOpen:true,
  road:'coast',direction:-1,approach:{road:'coast',direction:-1,index:69,heading:.8,position:{x:1,y:3,z:2}}};
function visit({data=new Map(),flags,qa=false,knowledge,validateApproach}={}) {
  const storage = {
    setItem:(k,v)=>data.set(k,v), getItem:k=>data.get(k), removeItem:k=>data.delete(k)
  };
  const calls=[], effects=[], openings=[], rooms=[];
  let active, time, elapsed=0, director;
  const sound = {
    say(line) {
      assert(!active, 'dialogue overlap');
      active=line.id;
      time={line:line.id,start:elapsed};
      calls.push(time);
    },
    room(level){rooms.push({level,at:elapsed});},
    cancel(){ if (active) time.end=elapsed; active=null; },
    foley(id){effects.push({id,at:director.state.elapsed,clock:elapsed});}
  };
  const passenger = {
    phase:'waiting', warm:[], preload(id){this.warm.push(id);},
    update(frame) {
      if (frame.offer) {this.offered=frame.offer.id; this.site=frame.offer.site.id;}
      this.exit=frame.exit;
      this.look=frame.look;
      if(frame.expired && this.phase==='waiting') this.phase='missed';
      return {phase:frame.offer?this.phase:'idle',exitStyle:this.exitStyle};
    },
    reset(){this.phase='waiting';}
  };
  director = createDirector({storage,sound,qa,flags,knowledge,validateApproach,passenger,onEvent(type,payload){
    openings.push({type,payload,at:elapsed});
  }});
  function tick(duration,places={},speed=14,overrides={}) {
    for (let i=0;i<Math.round(duration*10);i++) {
      elapsed+=.1;
      director.update({dt:.1,elapsed:.1,engineOn:true,grounded:true,speed,places,...overrides});
    }
  }
  return {controller:director, state:director.state, storage, data, tick, passenger, calls, effects, openings, rooms};
}
const ids=(name,count)=>Array.from({length:count},(_,i)=>name+String(i+1).padStart(2,'0'));

{
  const free=visit({flags:{narrative:false}});
  free.controller.openingComplete(45);
  free.tick(1240,{...coast,firstBay:bay});
  free.controller.save();
  assert.equal(free.data.size,0);
  assert(!free.calls.length && !free.passenger.offered && !free.controller.qa);
}
// At a personally reached place it is our choice to brake that brings
// the interview into the car. Parking from a cold start is insufficient.
for(const [second,key] of [[1270,'driver'],[2190,'stop']]){
  let here=false;
  const v=visit({knowledge:{setStory(){},atDetour:()=>here?'crescent':undefined}});
  v.controller.openingComplete(45);
  v.state.elapsed=second;
  v.tick(7,{},0,{braking:true});
  v.tick(2);
  v.tick(5,{},0,{braking:true});
  assert.equal(v.calls.length,0);
  here=true;
  v.tick(2);
  v.tick(5,{},0,{braking:true});
  v.tick(12,{},0);
  v.tick(15);
  assert.deepEqual(v.calls.map(c=>c.line),ids(key,4));
  if(key==='stop')assert.equal(v.state.memories.stopPlace,'crescent');
  v.tick(500);
  assert.equal(v.calls.filter(c=>c.line===key+'01').length,1);
}
// A genuinely missed photographer can give the engine exchange a
// different home. A clock alone, non-coastal position or idle car cannot.
{
  const v=visit();
  v.tick(605,{firstBay:bay});
  v.passenger.phase='missed';
  v.tick(184);
  assert.equal(v.state.completed.photographer,'missed');
  assert.equal(v.calls.length,0);
  v.tick(8,{coastalDrive:true},0);
  assert.equal(v.calls.length,0);
  v.tick(25,{coastalDrive:true});
  assert.deepEqual(v.calls.map(c=>c.line),ids('driver',4));
  const after=visit(v);
  after.tick(980,{coastalDrive:true});
  assert(!after.calls.length,'the coast exchange should not return in the hills');
}
{
  const v=visit();
  v.tick(1060);
  v.tick(7,{inField:true},0);
  assert(!v.calls.length);
  v.tick(20,{inField:true,viewingBay:true},0);
  v.tick(20,{inField:true,viewingBay:true},0);
  assert.deepEqual(v.calls.map(c=>c.line),ids('cinema',3));
  const after=visit(v);
  after.tick(440,{inTown:true,inField:true,cinema:true,screenFacing:true});
  assert(!after.calls.length,'the second approach cannot repeat the first viewing');
}
for (const intro of [0,45]) {
  const v=visit();
  v.controller.openingComplete(intro);
  v.tick(50,coast,0,{engineOn:false});
  assert.equal(v.state.elapsed,intro);
  for (const overrides of [{paused:true},{hidden:true},{loading:true},{active:false}])
    v.tick(60,coast,12,overrides);
  assert.equal(v.state.elapsed,intro);
  v.tick(120,coast);
  assert.equal(v.calls.length,0);
  v.tick(205-intro-120,coast);
  assert.deepEqual(v.calls.map(c=>c.line),ids('window',4));
  assert.equal(v.openings.length,1);
  assert.deepEqual(v.state.memories.window.approach,coast.approach);
  assert(v.openings[0].payload.physical && !v.openings[0].payload.final);
  v.tick(25,coast,0);
  const idleStart=v.state.elapsed;
  v.tick(300,coast,0);
  assert(v.state.elapsed - idleStart < 36,'a parked car consumed the story');
  v.tick(421-v.state.elapsed,{bendAhead:'hairpin'});
  v.tick(9,{bendAhead:'hairpin',bendVisible:'other'});
  assert.equal(v.calls.at(-1).line,'familiarity01','requires the same observed bend');
  v.tick(10,{bendVisible:'hairpin'});
  assert.deepEqual(v.calls.map(c=>c.line),[...ids('window',4),...ids('familiarity',4)]);
  v.tick(157,{firstBay:bay});
  assert.equal(v.passenger.offered,undefined);
  v.tick(5,{firstBay:bay});
  assert.equal(v.passenger.offered,'photographer');
  v.passenger.phase='missed';
  v.tick(640,{firstBay:bay});
  assert.equal(v.state.completed.photographer,'missed');
  assert.equal(v.effects.length,0);
  assert.equal(v.state.ride,null);
}
{
  const v=visit();
  v.tick(350,{road:'inland'});
  assert(!v.calls.length && !v.openings.length);
  v.tick(20,coast);
  assert.equal(v.openings.length,1,'a delayed first window still needs a real coast');
  v.tick(220,{road:'straight'});
  assert.equal(v.calls.length,4,'a straight cannot trigger a bend prediction');
  assert.equal(v.state.completed.familiarity,'expired');
}
{
  const v=visit();
  v.tick(605,{firstBay:bay});
  assert.equal(v.passenger.offered,'photographer');
  assert.equal(v.calls.length,0);
  v.passenger.phase='entry';
  v.tick(7.4,{},0);
  assert.deepEqual(v.calls.map(c=>c.line),['photographer01']);
  assert.equal(v.state.ride,null);
  v.controller.save();
  const arriving=visit({data:new Map(v.data)});
  assert.equal(arriving.controller.resumeOffer.force,true,'safe stationary entry must survive close-range reload');
  arriving.tick(2,{},0);
  assert.equal(arriving.calls.length,0);
  arriving.passenger.phase='riding';
  arriving.tick(2,{},0);
  assert.deepEqual(arriving.calls.map(c=>c.line),['photographer02']);
  v.passenger.phase='riding';
  v.tick(120,{},0);
  assert.deepEqual(v.calls.map(c=>c.line),ids('photographer',2));
  v.tick(19);
  assert.equal(v.calls.length,2);
  v.tick(2);
  assert.equal(v.calls[2].line,'photographer03');
  v.tick(200);
  assert.deepEqual(v.calls.map(c=>c.line),ids('photographer',14));
  for (const c of v.calls) assert(c.end-c.start >= LINES[c.line].seconds-.01);
  const gap=i=>v.calls[i].start-v.calls[i-1].end;
  assert(gap(6)>=25 && gap(6)<=35);
  assert(Math.abs(gap(13)-45)<.2);
  assert(v.passenger.exit);
  assert.deepEqual(v.effects.map(e=>e.id),['shutter']);
  v.tick(180);
  assert.equal(v.state.echoAt,null,'no unseen departure has occurred');
  v.controller.save();
  assert(validStoryRecord(v.data.get(STORY_KEY)));
  const seated=visit(v);
  assert.equal(seated.controller.resumeOffer.id,'photographer');
  seated.passenger.phase='riding';
  seated.tick(12);
  assert(seated.passenger.exit);
  const cut=visit({data:new Map(seated.data)});
  cut.passenger.phase='exiting';
  cut.tick(.4,{},0);
  cut.controller.save();
  assert(visit(cut).controller.resumeOffer,'rider still visible in exterior');
  cut.passenger.exitStyle='cut';
  cut.tick(.1,{},0);
  const empty=visit(cut);
  assert.equal(empty.controller.resumeOffer,null,'rider cannot return after the empty-seat cut');
  assert.equal(empty.state.echoAt,cut.state.ride.departed+120);
  cut.tick(.7,{},0);
  cut.passenger.phase='departed';
  cut.tick(.1,{},0);
  assert.equal(cut.state.echoAt,empty.state.echoAt);
  seated.passenger.phase='departed';
  seated.tick(.1);
  const left=seated.state.rides.photographer;
  assert.equal(seated.state.echoAt,left+120);
  seated.tick(118);
  assert.equal(seated.effects.length,0);
  seated.controller.save();
  const alone=visit(seated);
  alone.tick(5);
  assert.deepEqual(alone.effects.map(e=>e.id),['shutter']);
  assert(alone.effects[0].at >= left+120);
  const again=visit(alone);
  again.tick(200);
  assert.equal(again.effects.length,0);
  assert.equal(again.state.completed.echo,'done');
}
{
  const turn={road:'a',direction:1,bendAhead:'ridge'}, inView={...turn,bendVisible:'ridge'};
  function prediction(){
    const v=visit({qa:true});
    v.controller.qa.jump('familiarity');
    v.tick(.6,turn);
    v.tick(.2,inView);
    assert.equal(v.calls.at(-1).line,'familiarity01');
    return v;
  }
  for(const [places,speed] of [[inView,-1],[{...inView,direction:-1},8],[{...inView,road:'b'},8]]){
    const v=prediction();
    v.tick(.4,places,speed);
    v.tick(6,inView);
    assert.equal(v.state.completed.familiarity,'missed');
    assert.equal(v.calls.length,1,'returning to a view does not undo leaving the approach');
  }
  const held=prediction();
  held.tick(7,inView,0);
  held.tick(1,turn);
  assert.equal(held.calls.length,1,'a stopped or occluded view cannot confirm a prediction');
  held.tick(1,inView);
  assert.equal(held.calls.at(-1).line,'familiarity02');
  const expired=prediction();
  expired.tick(30,turn,0);
  expired.tick(4,inView);
  assert.equal(expired.state.completed.familiarity,'missed');
  assert.equal(expired.calls.length,1);
}
{
  const v=visit({qa:true}), d=v.controller;
  assert.equal(d.qa.jump('familiarity'),420);
  assert.equal(d.qa.speed(5),5);
  v.tick(1,{bendAhead:'turn'});
  d.interrupt(); d.save();
  assert.equal(readNarrativeState(v.storage,true).sequence.key,'familiarity');
  assert.equal(readNarrativeState(v.storage).elapsed,0);
  d.qa.reset();
  assert.equal(d.qa.inspect().elapsed,0);
  assert.equal(v.data.size,0);
  assert(!validStoryRecord('{') && !validStoryRecord('{"version":6}'));
}
{
  const v=visit();
  v.tick(1205,{houseNear:true,cinema:true});
  assert(!v.calls.length,'nearby landmarks alone cannot trigger claims');
  const trees={road:'trees',direction:1,houseNear:true};
  v.tick(9,{...trees,houseAhead:true});
  v.tick(9,{...trees,housePassed:true});
  assert.deepEqual(v.calls.map(c=>c.line),ids('house',4));
  assert.equal(v.state.variants.house,false);
  const passed=visit(v);
  passed.tick(2,{houseNear:false,houseFacing:true});
  assert.equal(passed.state.variants.house,false);
  passed.tick(2,{houseNear:false});
  assert.equal(passed.state.variants.house,true);
  passed.tick(178,{cinema:true});
  assert(!passed.calls.length);
  passed.tick(18,{cinema:true,screenFacing:true});
  assert.deepEqual(passed.calls.map(c=>c.line),ids('cinema',3));
  passed.tick(220,{},14,{engineOn:false});
  assert.equal(passed.calls.length,3);
  passed.tick(19);
  assert.deepEqual(passed.calls.slice(3).map(c=>c.line),ids('driver',4));
  assert(passed.calls[3].start-passed.calls[2].end>60);
  passed.tick(151,{strangerBay:bay});
  assert.equal(passed.passenger.offered,'stranger');
  passed.passenger.phase='missed';
  passed.tick(600);
  assert.equal(passed.state.completed.stranger,'missed');
  assert.deepEqual(passed.effects,[]);
}
{
  const v=visit();
  v.tick(1352);
  v.tick(16,{road:'trees',houseAhead:true});
  v.tick(64,{cinema:true,screenFacing:true});
  const gap=v.calls[4].start-v.calls[3].end;
  assert(v.calls[4].line==='cinema01' && gap>=60 && gap<61,'cinema respects a full minute after the house');
}
{
  const v=visit();
  v.tick(605,{firstBay:bay});
  v.passenger.phase='missed';
  v.tick(1);
  v.passenger.phase='waiting';
  v.tick(1199,{strangerBay:bay});
  assert.equal(v.state.completed.photographer,'missed');
  assert.equal(v.state.completed.house,'expired');
  assert.equal(v.state.completed.cinema,'expired');
  assert.deepEqual(v.calls.map(c=>c.line),ids('driver',4));
  assert.equal(v.passenger.offered,'stranger');
  v.controller.save();
  const resumed=visit(v);
  resumed.tick(608,{strangerBay:bay});
  assert.equal(resumed.state.completed.stranger,'missed','expired waiting rider cannot board after reload');
  assert(!resumed.effects.length);
}
{
  const v=visit();
  v.tick(605,{firstBay:bay});
  v.passenger.phase='riding';
  v.tick(1119);
  assert(v.passenger.exit);
  v.passenger.phase='departed';
  v.tick(.2);
  assert(v.state.echoAt>1800);
  v.passenger.phase='waiting';
  v.tick(78,{strangerBay:bay},14,{engineOn:false});
  assert.equal(v.passenger.offered,'stranger');
  assert(v.state.echoAt!=null,'seeing a second rider is not boarding');
  v.passenger.phase='entry';
  v.tick(7.4,{},0);
  v.passenger.phase='riding';
  v.tick(110,{},0);
  assert.equal(v.state.completed.echo,'cancelled');
  assert.equal(v.state.echoAt,null);
  v.tick(29);
  assert.deepEqual(v.calls.map(c=>c.line),[...ids('photographer',14), ...ids('driver',4)],
    'the engine memory can play with a silent passenger, but the Stranger waits for 30 seconds of driving');
  v.tick(2);
  assert.equal(v.calls[18].line,'stranger01');
  for(let i=0;i<2400&&v.effects.length<2;i++) v.tick(.1);
  assert.deepEqual(v.effects.map(e=>e.id),['shutter','page']);
  const beforePage=v.calls.slice(18);
  assert.deepEqual(beforePage.map(c=>c.line),ids('stranger',16));
  const gap=i=>beforePage[i].start-beforePage[i-1].end;
  assert(gap(5)>5 && Math.abs(gap(6)-40)<.2 && Math.abs(gap(13)-30)<.2);
  assert(v.effects[1].clock - beforePage[15].end > 3.9,'the rider waits for the page turn');
  const restored=visit(v);
  restored.passenger.phase='riding';
  restored.tick(1);
  assert(!restored.calls.length,'silence follows the page turn');
  restored.tick(30);
  assert.deepEqual(restored.calls.map(c=>c.line),ids('stranger',19).slice(16));
  assert(!restored.effects.length && restored.passenger.exit);
  restored.passenger.phase='departed';
  restored.tick(175);
  assert.equal(restored.state.completed.stranger,'done');
  assert.equal(restored.state.echoAt,null);
  assert(!restored.effects.length);
}
{
  const v=visit();
  v.passenger.phase='missed'; // first asset arrived too late to spawn
  v.tick(569,{upcomingBay:'photographer'});
  assert(!v.passenger.warm.length);
  v.tick(30,{upcomingBay:'photographer'});
  assert.deepEqual(v.passenger.warm,['photographer']);
  assert.equal(v.passenger.offered,undefined);
  v.tick(3,{firstBay:bay});
  assert.equal(v.state.completed.photographer,undefined);
  assert.equal(v.state.offers.photographer,undefined);
  assert.deepEqual(v.state.bypassed.photographer,[bay.id]);
  const w=visit(v);
  w.tick(22,{firstBay:bay});
  assert.equal(w.passenger.offered,undefined,'bypass the late bay across reloads');
  w.tick(1,{firstBay:{...bay,id:'afterglow'}});
  assert.equal(w.passenger.site,'afterglow');
  w.passenger.phase='missed'; // the player saw this invitation and passed it
  w.tick(90,{firstBay:{...bay,id:'third'}});
  assert.equal(w.state.completed.photographer,'missed');
  assert.equal(w.passenger.site,'afterglow','visible pass consumes the invitation');
  assert.equal(w.state.echoAt,null);
}
{
  const v=visit();
  v.passenger.phase='unavailable';
  v.tick(601,{firstBay:bay});
  for(let i=1;i<6;i++) v.tick(1,{firstBay:{...bay,id:'bay'+i}});
  assert.equal(v.state.completed.photographer,'unavailable');
  assert.equal(v.state.bypassed.photographer.length,3,'bounded fallback on a broken transfer');
  assert(!v.state.waiting && !v.state.ride);
}
{
  const v=visit({knowledge:{setStory(){},firstTraversal:id=>id==='new'}});
  v.tick(2403,{road:'known'});
  assert(!v.calls.some(c=>c.line==='road01'));
  v.tick(21,{road:'new'});
  assert.deepEqual(v.calls.slice(-5).map(c=>c.line),ids('road',5));
  v.tick(80,{road:'new'});
  v.tick(7,{road:'new'},0);
  assert(!v.calls.some(c=>c.line==='stop01'),'standing still without voluntary braking');
  v.tick(3,{road:'new'});
  v.tick(3.9,{},0,{braking:true});
  assert(!v.calls.some(c=>c.line==='stop01'),'brake duration');
  v.tick(10,{},0,{braking:true});
  assert.deepEqual(v.calls.slice(-3).map(c=>c.line),ids('stop',3));
  v.tick(5);
  assert.equal(v.calls.at(-1).line,'stop04');
  const stop=v.calls.at(-4);
  assert(stop.start-v.calls.at(-5).end>=60);
  v.tick(2775-v.state.elapsed);
  v.tick(24,{meridianApproach:true});
  assert.deepEqual(v.calls.slice(-6).map(c=>c.line),ids('meridian',6));
  v.tick(190);
  assert.deepEqual(v.calls.slice(-9).map(c=>c.line),ids('destination',9));
}
for(const pause of [4.8,32]){
  const v=visit({qa:true});
  v.controller.qa.jump('stop');
  v.tick(2);
  v.tick(pause,{},0,{braking:true});
  v.tick(16);
  assert.deepEqual(v.calls.map(c=>c.line),ids('stop',pause===4.8?1:3),'no unsupported stop or departure observation');
}
{
  // A chase-view driver who keeps going can still hear the town. The
  // passenger does not disappear, take another booking or answer June.
  const v=visit();
  v.tick(605,{firstBay:bay});
  v.passenger.phase='riding';
  v.tick(565);
  assert(v.state.ride.exit);
  v.tick(45,{road:'hill',inTown:true,houseAhead:true,direction:1});
  v.tick(185,{road:'hill'});
  v.tick(45,{inField:true});
  v.tick(385);
  v.tick(100,{strangerBay:bay});
  assert(v.state.heard.house && v.state.heard.cinema && v.state.heard.driver);
  assert.equal(v.passenger.offered,'photographer');
  assert(!v.state.heard.stranger && !v.state.completed.echo);
  v.tick(772);
  assert(v.state.ride.exit);
  v.passenger.phase='departed';
  v.tick(1);
  const saved=visit(v);
  saved.tick(118);
  assert(!saved.state.completed.echo,'the second photograph must wait two minutes');
  saved.tick(420);
  assert(saved.state.heard.destination && saved.state.heard.reveal);
  const echoes=saved.effects.filter(e=>e.id==='shutter');
  assert.equal(echoes.length,1);
  assert(echoes[0].at >= saved.state.rides.photographer+120);
  assert(echoes[0].clock >= saved.calls.find(c=>c.line==='destination09').end+60);
  assert(echoes[0].clock < saved.calls.find(c=>c.line==='reveal01').start);
}
{
  // The rider is visible continuously in chase. Keep him until the host
  // confirms full black, even while the interview reaches its conclusion.
  const v=visit();
  const point={...coast,approach:{...coast.approach,index:38}};
  v.tick(182,coast);
  v.tick(26,point);
  v.tick(397,{firstBay:bay});
  assert.equal(v.passenger.offered,'photographer');
  v.passenger.phase='riding';
  v.tick(605);
  assert(v.state.ride.exit);
  v.tick(2094,{road:'same'});
  assert(v.state.ride.exit && v.state.heard.reveal);
  assert(!v.calls.some(c=>/^(stop|meridian|stranger)/.test(c.line)));
  const reveal=v.calls.filter(c=>c.line.startsWith('reveal'));
  assert.deepEqual(reveal.map(c=>c.line),ids('reveal',23));
  assert(reveal[0].start-v.calls.find(c=>c.line==='destination09').end>=60);
  assert(Math.abs(reveal[12].start-reveal[11].end-20)<.21);
  assert(Math.abs(reveal[14].start-reveal[13].end-5)<.21);
  assert.deepEqual(v.rooms.slice(0,2).map(r=>r.level),[.82,0]);
  assert.equal(v.rooms[1].at,reveal[13].end);
  assert.equal(v.rooms[2].at,reveal[14].start);
  assert.equal(v.rooms[2].level,.58);
  assert.equal(v.rooms[3].at,reveal[22].end);
  assert.equal(v.rooms[3].level,0);
  v.tick(52);
  assert(v.state.decline>.3 && v.state.decline<.7);
  assert.equal(v.controller.blackout(),null);
  assert(v.state.ride,'no release while the driver can see the rider');
  v.tick(50);
  assert.deepEqual(v.calls.slice(-8).map(c=>c.line),ids('loss',8));
  assert(v.calls.at(-1).end>3393 && v.calls.at(-1).end<3401);
  assert.equal(v.state.phase,'disconnection');
  assert(v.state.ride && !v.passenger.exit);
  assert.equal(v.controller.restart(),false);
  assert.deepEqual(v.controller.blackout(),coast.approach);
  assert(!v.state.reversed && v.state.blackout && !v.state.ride && v.state.echoAt==null);
  assert.deepEqual(v.effects.map(e=>e.id),['shutter','record','chair','page','breath','chair','chair']);
  const black=visit(v);
  assert(black.state.started && black.state.blackout);
  black.tick(20,{},0,{engineOn:false});
  assert(!black.state.reversed && black.state.phase==='disconnection');
  assert(!validStoryRecord(JSON.stringify({...black.state,fadeAt:null})));
  assert(!validStoryRecord(JSON.stringify({...black.state,reversed:true})));
  assert.deepEqual(black.controller.blackout(),coast.approach);
  assert(black.controller.restart());
  assert(!black.controller.restart());
  black.tick(12,{...point,seaApproach:'other'});
  black.tick(12,coast);
  assert.deepEqual(black.openings.map(e=>e.type),['restart']);
  black.tick(.6,point);
  assert(black.openings[1].payload.final);
  assert.deepEqual(black.state.memories.window.approach,point.approach);
  black.tick(6,point,0);
  black.tick(10);
  black.controller.save();
  const pane=visit(black);
  pane.tick(18);
  assert(pane.openings[0].payload.final && pane.openings[0].payload.offset>15);
  assert.equal(pane.state.finale.stage,'pane');
  pane.tick(5);
  assert.equal(pane.state.finale.stage,'credits');
  assert.equal(pane.openings[1].type,'credits');
  pane.controller.save();
  const titles=visit(pane);
  titles.tick(1);
  assert(!validStoryRecord(JSON.stringify({...titles.state,finale:{...titles.state.finale,paneAge:null}})));
  assert.equal(titles.openings[0].type,'credits');
  assert(titles.openings[0].payload.offset>2);
  titles.tick(180,{firstBay:bay,strangerBay:bay,...coast});
  assert(titles.state.reversed && titles.state.phase==='continued' && !titles.state.finale);
  assert(!titles.calls.length && !titles.effects.length && !titles.passenger.offered);
  const continued=visit(titles);
  continued.tick(300);
  assert.equal(continued.state.phase,'continued');
  assert(!continued.calls.length && !continued.effects.length && !continued.openings.length);
}
{
  const v=visit({qa:true});
  v.tick(205,{...coast,approach:{...coast.approach,index:3,hidden:19}});
  v.controller.qa.force('disconnection');
  v.controller.blackout();
  assert(v.controller.restart());
  v.tick(1,{...coast,seaHidden:53,direction:1});
  v.tick(1,{...coast,seaHidden:34,seaCanOpen:false});
  v.tick(1,{...coast,seaHidden:95});
  assert.equal(v.state.finale.stage,'return','the same direction and a safe margin are required');
  v.tick(.1,{...coast,seaHidden:53});
  assert.equal(v.state.finale.stage,'pane','start before the short hidden stretch runs out');
  assert(v.state.decline>0);
  v.tick(3);
  assert.equal(v.state.decline,0,'the island finishes returning while the glass moves');
}
{
  const v=visit({qa:true});
  assert.equal(v.controller.qa.jump('disconnection'),3405);
  assert.equal(v.state.phase,'disconnection');
  assert.equal(v.controller.blackout(),null); // host's surveyed fallback
  assert(v.controller.restart());
  v.tick(12,coast);
  assert.equal(v.state.finale.stage,'pane');
}
{
  const v=visit({qa:true});
  v.controller.qa.jump(2910); // deliberately late start for the destination
  v.tick(59);
  assert(v.state.heard.destination);
  v.tick(68,{},0);
  v.tick(59-(v.state.drivingSeconds-v.state.destinationDrive));
  assert(v.state.elapsed>3000 && !v.calls.some(c=>c.line==='reveal01'),'reserve driving time after destination');
  v.tick(5);
  assert(v.calls.some(c=>c.line==='reveal01'));
  for(let i=0;i<300&&!v.state.effects.revealPage;i++) v.tick(.1);
  assert(v.state.effects.revealPage);
  v.controller.save();
  const restored=visit({qa:true,data:v.data});
  restored.tick(85,{},0);
  assert.equal(restored.rooms[0].level,.82);
  assert.equal(restored.calls[0].line,'reveal04');
  assert.equal(restored.calls.at(-1).line,'reveal12');
  restored.tick(19);
  assert.equal(restored.calls.at(-1).line,'reveal12','need twenty driving seconds before the response');
  restored.tick(90);
  assert.equal(restored.calls.at(-1).line,'reveal23');
  assert(!restored.effects.some(e=>e.id==='page'),'the same page turn must not replay on reload');
}
{
  const v=visit({qa:true});
  assert.equal(v.controller.qa.jump('credits'),3450);
  assert.equal(v.state.finale.stage,'credits');
  assert.equal(v.openings.length,0,'host is still constructing its callbacks');
  v.tick(.2,{},0,{engineOn:false});
  assert.deepEqual(v.openings.map(e=>e.type),['credits']);
  assert.deepEqual(v.openings[0].payload,{offset:0,paneOffset:30});
  v.tick(25);
  assert.equal(v.state.phase,'continued');
}
{
  const v=visit();
  v.tick(200,coast);
  v.controller.save();
  const resumed=visit(v);
  resumed.tick(.5,coast);
  assert.equal(resumed.openings.length,1);
  assert(resumed.openings[0].payload.offset>1 && !resumed.openings[0].payload.final);
  assert(!resumed.calls.length,'resume the physical window without repeating the exchange');
}
{
  const v=visit({qa:true});
  v.tick(205,coast);
  v.controller.qa.force('disconnection');
  assert.deepEqual(v.controller.blackout(),coast.approach);
  const first=v.state.memories.window;
  for(const bad of [{},{...first,direction:1},{...first,entry:{...first.entry,index:-2}},
    {...first,entry:{...first.entry,index:21871}},{...first,coast:'removed'}]){
    const data=new Map(v.data);
    const key=STORY_KEY+'.qa', raw=JSON.parse(data.get(key));
    raw.memories.window=bad;
    data.set(key,JSON.stringify(raw));
    assert(validStoryRecord(data.get(key)));
    const w=visit({qa:true,data,validateApproach:(a,c)=>c==='coast' && a.index<=100});
    assert.equal(w.controller.blackout(),null);
    assert.equal(w.state.completed.window,'done');
    assert(w.state.heard.window && w.controller.restart());
    w.tick(64,coast);
    assert.equal(w.state.phase,'continued','invalid saved address cannot block the ending');
  }
}
console.log('V6 sequence passed. Both rides, optional and skipped cues, survey and motion gates, audio, saves, visible passenger, blackout, player ignition, coastal return, credits and Free Roam isolation.');

// Opt-in because loading the full shipping atlas dominates the director tests.
// Positions sample the surveyed lane. This exercises the production place
// gates and save validator independently of Jolt, GPU and the road test driver.
if (process.argv.includes('--coasts')) {
  const {readAtlas}=await import('../tools/world/read-atlas.mjs');
  const {World}=await import('../src/world.js');
  const {createCountyRoute}=await import('../src/county-route.js');
  const {createPlaces,windowReturnPose}=await import('../src/narrative/places.js');
  const {sampleCountyRoad}=await import('../src/county-interchanges.js');
  const {driveStartPose}=await import('../src/drive-starts.js');
  const {storyRoute}=await import('../src/narrative/v6-route.js');
  const county=readAtlas(), flags={v6:true};
  const world=Object.assign(Object.create(World.prototype),{
    county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)
  });
  const places=createPlaces({world,flags}), path=[], points=county.points;
  let metres=0;
  for (const {road,from,to,direction:d} of storyRoute(county)) {
    const edge=county.roads.get(road);
    for (let j=from;j!==to+d;j+=d) {
      if (j===from && path.length) continue;
      const i=8*(edge.start+j);
      if (path.length) metres+=(points[i+3]-points[i+3-8*d])*d;
      path.push({road,index:j,x:points[i],y:points[i+1],z:points[i+2],metres});
    }
    if (metres>14000) break;
  }
  function session(data) {
    const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
    return createDirector({qa:true,flags,storage,validateApproach:(a,c)=>
      !!driveStartPose(county,a,a.direction)&&places.validWindow(a,c)});
  }
  function run(d, start, kph, returning=false) {
    const dt=.2, maximum=kph/3.6;
    let i=1, distance=start, speed=returning?0:maximum;
    places.interrupt();
    for (let t=0;t<(returning?150:420);t+=dt) {
      speed=Math.min(maximum,speed+4.25*dt);
      distance+=speed*dt;
      while (path[i].metres<distance) i++;
      const p=path[i-1], q=path[i], f=(distance-p.metres)/(q.metres-p.metres);
      const dx=q.x-p.x, dz=q.z-p.z, heading=Math.atan2(-dx,-dz);
      const position={x:p.x+dx*f-1.8*Math.cos(heading),z:p.z+dz*f+1.8*Math.sin(heading),y:p.y+(q.y-p.y)*f+.055};
      const frame={dt,speed,position,heading,engineOn:true};
      frame.places=places.update(frame);
      const state=d.update(frame);
      if (returning ? state.phase==='continued' : state.completed.window==='done') return;
    }
    assert.fail('coastal sequence stalled at '+kph+' km/h during '+(returning?'return':'first drive'));
  }
  let runs=0;
  for (const opening of [0,45]) for (const out of [35,45,51,55,65,70,75,80,85,90,95,100,110,120]) {
    const data=new Map(), d=session(data);
    d.openingComplete(opening);
    run(d,0,out);
    assert(d.state.elapsed>=180);
    assert(d.qa.force('disconnection'));
    const site=d.blackout();
    assert(site,'the first drive must supply a valid restart lane');
    const pose=windowReturnPose(county,site);
    if(site.hidden>172)assert.equal(pose.index,site.index,'retain a full-length entry');
    const start=path.find(p=>p.road===pose.roadId&&p.index===pose.index).metres;
    for (const back of [40,60,80,100,120]) {
      const returned=session(new Map(data));
      assert.deepEqual(returned.blackout(),site);
      assert(returned.restart());
      run(returned,start,back,true);
      assert.equal(returned.state.completed.final,'done');
      assert.equal(returned.state.completed.credits,'done');
      runs++;
    }
  }
  console.log('Validated both windows and rolling credits across '+runs+' sampled coastal speed combinations.');

  // A slow first pass can put even the entry station beyond a fast
  // return's last chance to lower the glass. Include the short reverse
  // saddles, the two-piece western bend and older station-only records.
  let short=0,early=0;
  for(const [road,direction,end] of [
    ...[8,48,68,88,108,128].map(i=>['coast-feeder-'+i,-1,i===68?22:1]),
    ['greywater-coast/part-82-1',-1,32],['greywater-coast/part-83-1',1,21],
    ['greywater-coast/part-85-1',-1,1],['greywater-coast/part-85-1',1,52],
    ['greywater-coast/part-102-1',-1,31],['greywater-coast/part-102-1',1,45],
    ['peninsula-sound',1,24]
  ]){
    const r=county.roads.get(road),station=i=>points[8*(r.start+i)+3];
    function drive(d,s,speed){
      const q=sampleCountyRoad(county,r,s),heading=Math.atan2(-q.tx*direction,-q.tz*direction);
      const position={x:q.x+1.8*direction*q.tz,z:q.z-1.8*direction*q.tx,y:q.y+.055};
      const frame={dt:.1,speed,position,heading,engineOn:true};
      frame.places=places.update(frame);
      d.update(frame);
      return frame.places;
    }
    const data=new Map(),out=session(data);
    places.interrupt();
    out.qa.jump('window');
    for(let n=0;n<180;n++)drive(out,station(end)-direction*(28-n*.11),1.1);
    assert.equal(out.state.completed.window,'done',road+' first pass');
    out.qa.force('disconnection');
    assert(out.blackout().hidden<30);
    for(const legacy of [false,true])for(const acceleration of [1.5,4.25,6]){
      const key=STORY_KEY+'.qa', raw=JSON.parse(data.get(key)), first=raw.memories.window;
      if(legacy){delete first.entry;delete first.approach.hidden;}
      const back=session(new Map([[key,JSON.stringify(raw)]]));
      const entry=back.blackout(),pose=windowReturnPose(county,entry);
      assert.equal(pose.roadId,road);
      assert.equal(pose.direction,direction);
      assert.ok((entry.index-pose.index)*direction>0,'allow room on the same lane');
      assert(back.restart());
      places.interrupt();
      let s=station(pose.index),opened=false;
      for(let n=1;n<=240&&!opened;n++){
        const speed=Math.min(27,n*.1*acceleration);
        s+=.1*speed*direction;
        const p=drive(back,s,speed);
        if(back.state.completed.final==='done'){
          assert(p.seaCanOpen&&p.seaApproach===first.coast&&p.direction===direction);
          if(n<50)early++;
          opened=true;
        }
        if((station(end)-s)*direction<0)break;
      }
      assert(opened,road+' overtook the window at '+acceleration+' m/s²');
      assert.deepEqual(back.state.memories.window,first);
      for(let n=0;n<560;n++)back.update({dt:.1,speed:14,engineOn:true,places:{}});
      assert.equal(back.state.phase,'continued');
      assert.equal(back.state.decline,0);
      short++;
    }
  }
  assert(early>0);
  console.log(short+' short approaches reached credits, '+early+' required glass during the return fade.');
  places.dispose();
}
