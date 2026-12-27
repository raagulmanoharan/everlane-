// Production director, script and cast. Position, passenger and audio signals
// are fixtures. This cannot verify real sightlines, lip movement or the mix.
// Run alongside story-v6-sequence.mjs (canonical text) and narrative-sound.mjs
// (clip hashes, lengths, role assignments, cue envelopes and sample reuse).
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createDirector, STORY_KEY, validStoryRecord} from '../src/narrative/v6-director.js';
import {LINES, OPENING_LINES} from '../src/narrative/v6-lines.js';
import {EVENTS} from '../src/narrative/v6-sequence.js';

const file = path => new URL('../'+path,import.meta.url);
const sheet = readFileSync(file('docs/story/SCRIPT.md'),'utf8');
const recorded = [...sheet.matchAll(/^\| (\w+\d\d) \| (\w+) \| ([\d.—]+) \| (.+?) \|$/gm)]
  .map(([,id,speaker,at,text])=>[id,speaker,at==='—'?null:Number(at),text]);
const spoken = EVENTS.flatMap(scene=>scene.beats.filter(b=>b.id).map(b=>b.id));
const ids = [...OPENING_LINES.map(c=>c.id),...spoken];
assert.equal(new Set(ids).size,122);
assert.deepEqual(Object.keys(LINES).sort(),ids.toSorted());
assert.deepEqual(recorded, ids.map(id=>{
  const {speaker,start,text}=LINES[id];
  return [id,speaker,start??null,text];
}));
assert.deepEqual(readdirSync(file('public/audio/story-v6/')).filter(f=>f.endsWith('.mp3')).sort(),
  ids.map(id=>id+'.mp3').sort());
const roles = {};
for (const id of ids) {
  const {voice} = LINES[id];
  roles[voice]=(roles[voice]||0)+1;
}
assert.deepEqual(roles,{researcher:36,june:51,driver:8,photographer:13,stranger:14});

// Optional unlabelled reading copies for an independent first pass. Include
// the opening in both and leave the room, glass and other silent effects out.
function transcript(name,cues,when) {
  const directory=process.env.STORY_TRANSCRIPTS;
  if(!directory)return;
  const rows=[...OPENING_LINES,...cues.map(id=>LINES[id])].map(line=>{
    const t=line.start??when[line.id];
    const time=new Date(Math.round(t*1000)).toISOString().slice(14,22);
    return time+'  '+line.text;
  });
  mkdirSync(directory,{recursive:true});
  writeFileSync(join(directory,name+'.txt'),rows.join('\n')+'\n');
}

const coast={road:'coast',direction:1,seaApproach:'coast',seaCanStart:true,seaCanOpen:true,
  approach:{road:'coast',direction:1,index:69,heading:.8,position:{x:1,y:3,z:2}}};
const bay={id:'test',road:'shoulder',direction:1,x:1,y:2,z:3,heading:0};
function play({photographer,stranger,skipped,coastAt=160,alternate=false}) {
  const detour=coastAt===Infinity, when={};
  const slots=new Map(), cues=[], effects=[], events=[], witnesses=[];
  const storage={getItem:k=>slots.get(k),setItem:(k,v)=>slots.set(k,v)};
  let d, active, offer, at, resets=0;
  const sound={
    say(line) {
      assert.equal(active,undefined,'overlap before '+line.id);
      when[line.id]=d.state.elapsed;
      if (line.id==='window01') {
        assert.ok(d.state.elapsed>=coastAt,'a coastal recollection needs a real approach');
        if (d.state.heard.destination) assert.ok(d.state.drivingSeconds-d.state.destinationDrive>=60,
          'parked time cannot replace the drive after the destination exchange');
      }
      if (line.id==='reveal01' && !detour) {
        assert.ok(d.state.drivingSeconds-d.state.destinationDrive>=60);
        assert.ok(d.state.elapsed-d.state.memories.window.at>=60,
          'leave at least a minute after a late first window');
      }
      active=line.id;
      cues.push(line.id);
    },
    cancel(){active=undefined;},
    foley(id) {effects.push(id);}
  };
  const passenger={
    update(frame) {
      if (!frame.offer) return {phase:'idle'};
      const id=frame.offer.id;
      if (offer!==id) {offer=id;at=d.state.elapsed;}
      if (frame.exit) return {phase:'departed'};
      const age=d.state.elapsed-at;
      if (age<2) return {phase:'waiting'};
      if (!(id==='photographer'?photographer:stranger)) return {phase:'missed'};
      return {phase:age<8?'entry':'riding'};
    },
    reset(){resets++;}
  };
  function create() {
    return createDirector({storage,passenger,sound,
      knowledge:{setStory(){},firstTraversal:name=>name==='new',witness:id=>witnesses.push(id)},
      onEvent:(id,p)=>events.push([id,!!p?.final])});
  }
  function resume(){
    assert.equal(active,undefined);
    d.save();
    assert.ok(validStoryRecord(slots.get(STORY_KEY)));
    const before=JSON.parse(slots.get(STORY_KEY));
    d=create();
    assert.deepEqual(JSON.parse(JSON.stringify(d.state)),before);
  }
  d=create();
  d.openingComplete(skipped?0:45);
  assert.equal(d.state.completed.opening,skipped?'skipped':'done');
  const tick=(places,speed=14,extras={})=>d.update({dt:.2,elapsed:.2,grounded:true,engineOn:true,
    driving:speed>0,braking:speed===0,speed,places,...extras});
  // Supply surveyed conditions only in their normal time windows. No QA
  // jumps, forced offers or assignment to the clock or scene completion.
  const reloads=[355,870,1100,2170,2790,3220];
  for(let frame=0;frame<20000 && d.state.phase!=='disconnection';frame++){
    const t=d.state.elapsed;
    if (t>=reloads[0] && !active) {resume();reloads.shift();}
    const p={road:t>=2401?'new':'inland',direction:1};
    // Position is sampled for the incoming tick, just like the game host.
    if (t+.2>=coastAt && t+.2<coastAt+160) Object.assign(p,coast);
    if (t>=419 && t<470) p.bendAhead=p.bendVisible='bend';
    if (t>=598 && t<700) p.firstBay=bay;
    if (t>=1198 && t<1240) p.houseAhead=true;
    if (!alternate && t>=1240 && t<1280) {p.housePassed=true;p.houseNear=false;}
    if (t>=1379 && t<1410) p.cinema=p.screenFacing=true;
    if (t>=1798 && t<1900) p.strangerBay=bay;
    if (t>=2639 && t<2680) p.meridianApproach=true;
    // A late arrival parks for 40 s. The later coast gate depends on
    // actual driving after the destination answer, not a wall-clock delay.
    const stopped=t>=2510 && t<2526 || coastAt===2900 && t>=2900 && t<2940;
    tick(p,stopped?0:14);
  }
  assert.equal(d.state.phase,'disconnection');
  assert.equal(reloads.length,0);
  const expected=spoken.filter(id=>!(id.startsWith('stranger')&&!stranger ||
    id.startsWith('photographer')&&!photographer || id.startsWith('window')&&detour));
  if (!detour && coastAt>=2820) {
    const window=expected.splice(0,4);
    expected.splice(expected.indexOf(coastAt===2820?'destination01':'reveal01'),0,...window);
  }
  assert.deepEqual(cues,expected);
  if(photographer && stranger)transcript('02',cues,when);
  assert.equal(d.state.completed.photographer,photographer?'done':'missed');
  assert.equal(d.state.completed.stranger,stranger?'done':'missed');
  assert.equal(effects.filter(id=>id==='shutter').length,photographer?2:0);
  assert.equal(effects.filter(id=>id==='page').length,stranger?2:1);
  if(photographer)assert.ok(d.state.effects.echo-d.state.rides.photographer>=120);
  assert.equal(d.state.variants.house,!alternate);
  assert.ok(witnesses.includes('road') && witnesses.includes('stop'));
  assert.equal(d.state.room,0);
  assert.equal(d.restart(),false);
  for(let i=0;i<20;i++)tick({},0);
  const address=d.blackout();
  assert.deepEqual(address,detour?null:coast.approach);
  assert.equal(resets,1);
  for(let i=0;i<40;i++)tick({},0);
  resume();
  assert.equal(d.state.phase,'disconnection');
  assert.equal(d.restart(),true);
  assert.equal(d.restart(),false);
  const pre=[cues.length,effects.length];
  for(let i=0;i<350;i++)tick(coast);
  assert.equal(d.state.phase,'continued');
  assert.deepEqual(events,[...(detour?[]:[['window',false]]),['restart',false],['window',true],['credits',false]]);
  resume();
  for(let i=0;i<650;i++)tick({...coast,firstBay:bay,strangerBay:bay,housePassed:true,houseNear:false});
  assert.deepEqual([cues.length,effects.length],pre);
  assert.ok(!d.state.ride && !d.state.waiting && !d.state.room);
  assert.equal(d.state.variants.house,!alternate,'no new house after the second ignition');
  return {lines:cues.length,returnAddress:!!address,firstWindow:when.window01?.toFixed(1),
    destination:when.destination01.toFixed(1),reveal:when.reveal01.toFixed(1)};
}

console.log('Verified cast and script',roles);
for(const photographer of [true,false]) for(const stranger of [true,false]){
  const result=play({photographer,stranger,skipped:!photographer});
  console.log({photographer,stranger,...result});
}
for(const coastAt of [2820,2900,Infinity]) {
  const result=play({photographer:false,stranger:false,skipped:true,coastAt,alternate:true});
  console.log({coastAt,...result});
}

// Ignore every stop, rider, poster, local sightline and new-road prompt.
// Even a real coast during the interview must not introduce a new scene.
{
  const cues=[], windows=[], when={};
  const d=createDirector({
    sound:{say(line){cues.push(line.id);when[line.id]=d.state.elapsed;}},
    onEvent:(id,p)=>{if(id==='window')windows.push(p.final);}
  });
  const tick=(places={road:'inland'},extras={})=>d.update({
    dt:.2,elapsed:.2,grounded:true,speed:13,engineOn:true,places,...extras
  });
  d.openingComplete(45);
  for(let i=0;i<18000 && d.state.phase!=='disconnection';i++) {
    tick(d.state.elapsed>3000?coast:undefined);
  }
  assert.equal(d.state.phase,'disconnection');
  assert.deepEqual(cues,spoken.filter(id=>/^(driver|destination|reveal|loss)/.test(id)));
  transcript('01',cues,when);
  assert.deepEqual(windows,[]);
  assert.equal(d.blackout(),null);
  assert.ok(d.restart());
  for(const flag of ['hidden','paused','loading','collision']) {
    const before=d.state.elapsed;
    for(let i=0;i<50;i++)tick(coast,{[flag]:true});
    assert.equal(d.state.elapsed,before,flag);
  }
  for(let i=0;i<350;i++)tick(coast);
  assert.deepEqual(windows,[true]);
  assert.equal(d.state.phase,'continued');
  console.log('All optional sites bypassed. Reached continued play with',cues.length,'lines.');
}

// A six-second detour used to replay the first three phrases and could
// record mismatched lanes if it happened during the last phrase.
for (const departure of ['turn inland','reverse briefly','change direction']) {
  const slots=new Map(), lines=[], openings=[];
  const create=()=>createDirector({
    storage:{setItem:(k,v)=>slots.set(k,v),getItem:k=>slots.get(k)},
    sound:{say:line=>lines.push(line.id)},
    onEvent:(type,data)=>{if(type==='window')openings.push(data);}
  });
  let d=create();
  const tick=(places,speed=14)=>d.update({dt:.1,engineOn:true,grounded:true,places,speed});
  d.openingComplete();
  for(let i=0;i<1500 && d.state.line!==(departure==='turn inland'?'window03':'window04');i++)tick(coast);
  assert.equal(lines.length,departure==='turn inland'?3:4);
  if(departure==='turn inland') {
    for(let i=0;i<60;i++)tick({road:'inland'});
  } else if(departure==='reverse briefly')tick(coast,-5);
  else tick({...coast,direction:-1});
  for(let i=0;i<150;i++)tick(departure==='turn inland'?{road:'inland'}:coast);
  assert.deepEqual(lines,['window01','window02','window03','window04']);
  assert.ok(d.state.heard.window && d.state.windowPending);
  assert.equal(openings.length,0,'cannot open the pane on an interrupted approach');
  d.save();
  d=create();
  const next={...coast,road:'new',seaApproach:'other',approach:{...coast.approach,road:'new',index:8}};
  for(let i=0;i<800;i++)tick({...next,seaCanOpen:false,seaCanStart:false});
  assert.equal(openings.length,0,'ocean is already visible');
  for(let i=0;i<50;i++)tick(next);
  assert.equal(lines.length,4,'the interview played once');
  assert.equal(openings.length,1);
  assert.deepEqual(openings[0].entry,next.approach);
  assert.deepEqual(d.state.memories.window.approach,next.approach);
  assert.equal(d.state.completed.window,'done');
}
console.log('First window survives a detour, a reversal or a turn without repeating its lines.');
