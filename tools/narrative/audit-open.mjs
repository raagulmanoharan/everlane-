// Read-only probes, not a replacement for the positive director tests.
// This feeds the real scheduler synthetic road inputs. No DOM, GPU, Jolt or audio.
// Run from the game root with node tools/narrative/audit-open.mjs.
import {createDirector} from '../../src/narrative/director.js';

function session(data=new Map(), flags={}, actor) {
  const cues=[], events=[];
  const storage={getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v)};
  const director=createDirector({flags, storage, passenger:actor,qa:!!actor, sound:{
    say(line){ cues.push(line.id); }, cancel(){ events.push("cancel"); }
  }, onEvent(type,detail){events.push(detail?.final ? 'last window' : type);}});
  const frame={dt:.1,input:true,active:true,grounded:true,position:{x:0,z:0},
    places:{road:'0', direction:1},speed:12};
  function step(seconds){
    for(let i=0;i<Math.round(seconds*10);i++) director.update(frame);
  }
  return {data,frame,director,state:director.state,cues,events,step};
}

// Both drivers head inland for 130 minutes and never take a passenger, stop
// for scenery or visit the dome. Their speed varies on the same route.
// Only one briefly stops during the passenger-seat observation.
function inland(stop) {
  const v=session();
  let stopped=false;
  for(let i=0;i<130*60*10;i++) {
    v.frame.places.road=String(Math.floor(i/1200));
    v.frame.speed=(i%160<80)?13:9;
    if(stop && !stopped && v.state.line==='R05d'){
      stopped=true;
      v.frame.speed=0;
      v.step(1);
    }
    v.step(.1);
  }
  return {briefStop:stopped, phase:v.state.phase, observed:!!v.state.evidence.observed,
    activeMinutes:+(v.state.elapsed/60).toFixed(2), r05:v.cues.filter(c=>c.startsWith('R05'))};
}

// Isolate a legally reached phase to examine persistence around the last ride.
// These are targeted fixtures, not evidence of an end-to-end playthrough.
function coast(){
  const v=session();
  Object.assign(v.state,{elapsed:8300,phase:'reversal',reversed:true,reversedAt:7750});
  v.director.save();
  return v.data;
}
function finalWindow(flags,reloadAt) {
  const first=session(coast(),flags);
  first.frame.places.seaApproach='crest';
  first.step(reloadAt);
  first.director.save();
  const next=session(first.data, flags);
  next.frame.places.seaApproach='crest';
  next.step(45);
  return {memoryEnabled:flags.memory!==false,reloadAt, before:first.events,
    after:next.events,phase:next.state.phase};
}

function parked() {
  const v=session();
  Object.assign(v.state,{elapsed:3280,distance:39000,evidence:{familiar:true},
    heard:{window:true,R05:true,R01:true,R02:true}});
  v.step(1);
  Object.assign(v.frame,{speed:0,driving:false,input:false});
  v.frame.places.view=null;
  v.step(31);
  return {view:v.frame.places.view,cues:v.cues,observed:!!v.state.evidence.observed};
}

function amber() {
  const v=session();
  Object.assign(v.state,{elapsed:3280,distance:39000});
  v.frame.speed=0;
  Object.assign(v.frame.places,{dome:true});
  v.step(.3);
  return {armed:v.state.variants.amber,markedInconsistent:v.state.evidence.inconsistent};
}
function approach(seconds) {
  const v=session();
  v.step(24);
  v.frame.places.seaApproach='crest';
  v.step(seconds);
  v.frame.places.seaApproach=null;
  v.step(12);
  return {seconds,cues:v.cues,heard:!!v.state.heard.window,events:v.events};
}

// Director boundary only. The adapter feeds the same phase names as the rig.
function ride(data,phase) {
  const actor={phase,update(){return {phase:this.phase};}};
  return {...session(data,{},actor),actor};
}
const site={id:'wharf',x:4,z:6,heading:0};
function detour() {
  const v=ride(new Map(),'riding');
  v.director.qa.pickup('fisherman',site);
  v.step(280);
  v.actor.phase='departed';
  v.step(.1);
  return {cues:v.cues,counted:!!v.state.rides.fisherman,
    heard:!!v.state.heard.fisherman,house:!!v.state.variants.house};
}
function pickup() {
  const v=ride(new Map(),'asking');
  v.director.qa.pickup('photographer',site);
  v.frame.speed=0;
  v.step(.1);
  v.frame.paused=true;
  v.step(.5);
  v.frame.paused=false;
  v.step(4);
  v.actor.phase='entry';
  v.step(6);
  v.actor.phase='riding';
  v.frame.speed=12;
  v.step(9);
  v.director.save();
  const snapshot=s=>({rider:s.ride?.id??null,nextLine:s.sequence?.index??null});
  const next=ride(v.data,'missed');
  const before=snapshot(next.state);
  next.step(.2);
  return {cues:v.cues,events:v.events,before,afterMissed:snapshot(next.state)};
}

export function auditOpen() {
  return {inland:[inland(false),inland(true)],
  coast:[finalWindow({},5),finalWindow({},26),finalWindow({memory:false},26)],
  stopWithoutView:parked(),domeBeforeRendererConfirmation:amber(),
  interval:[approach(6.5),approach(19.9)],detour:detour(),pickup:pickup()};
}

if (import.meta.main) console.log(JSON.stringify(auditOpen(),null,2));
