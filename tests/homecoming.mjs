import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {homecomingStory,homecomingClock,delayFor} from '../src/homecoming.js';
import {HOME_LINES} from '../src/homecoming-script.js';

const bank=JSON.parse(readFileSync('public/assets/homecoming/voice.json'));
assert.equal(HOME_LINES.length,5);
let dialogueBytes=0;
for(const {id,seconds,text} of HOME_LINES){
  const meta=bank.files[id],clip=readFileSync('public/assets/homecoming/'+id+'.mp3');
  assert.equal(createHash('sha256').update(clip).digest('hex'),meta.sha256);
  assert.equal(text,meta.text);
  assert.equal(seconds,meta.seconds);
  assert.ok(clip.length<110000&&seconds<8);
  assert.equal(clip.length,meta.bytes);
  dialogueBytes+=clip.length;
  assert.equal(Math.round((meta.cut[1]-meta.cut[0])*24000),Math.round(seconds*24000));
}
assert.ok(dialogueBytes<=188380,'Keep the five lines within the previous download size');
assert.equal(HOME_LINES[1].pause,20);
assert.equal(delayFor(()=>0),1800);
assert.equal(delayFor(()=>1),2700);
let value;
const storage={getItem(){return value;},setItem(_,v){value=v;}};
const clock=homecomingClock(storage,false,()=>.45);
clock.drive(1800,0);
assert.equal(clock.remaining,2205);
clock.drive(17,15);
assert.equal(homecomingClock(storage).remaining,2188);
const preview=homecomingClock(storage,true);
assert.equal(preview.eligible,true);
preview.finish();
assert.equal(homecomingClock(storage).spent,false);
clock.drive(2188,12);
assert.equal(homecomingClock(storage).eligible,true);

function session(timer=homecomingClock(null,true)){
  const log=[];
  let time=0;
  const story=homecomingStory(timer,e=>log.push({...e,time}));
  function run(seconds,changes={}){
    const view={enabled:true,grounded:true,speed:0,approach:true,ready:true,
      beside:true,walk:3.41,distance:3,cover:0,hidden:true,...changes};
    for(let i=0;i<Math.round(seconds*60);i++){time+=1/60;story.tick(1/60,view);}
  }
  return {story,log,run};
}
{
  const {story,run,log}=session(clock);
  run(1,{ready:false});run(1,{approach:false});
  assert.equal(story.phase,'alone');
  run(2,{speed:2.4});run(1.2);run(3,{grounded:false});run(1.2);
  assert.equal(story.phase,'waiting');
  run(.2,{passed:true});assert.equal(story.phase,'alone');
  assert.deepEqual(log.map(e=>e.type),['missed']);
  assert.equal(homecomingClock(storage).remaining,2205);
  run(2);
  assert.equal(story.phase,'alone');
}
{
  clock.drive(2205,12);
  const {story,run,log}=session(clock);
  run(2);assert.equal(story.boarding,true);
  const before=story.state;
  run(5,{enabled:false});assert.deepEqual(story.state,before);
  run(72);assert.equal(story.phase,'riding');
  assert.equal(homecomingClock(storage).spent,false,'interrupted story can be encountered again');
  assert.deepEqual(log.map(e=>e.type),['approach','line','open','weight','close','seated','line']);
  run(60,{speed:13});
  assert.equal(story.phase,'riding','do not disappear before the crossing');
  run(5,{speed:18,cover:1,hidden:false});assert.equal(story.phase,'riding');
  run(.56,{speed:18,cover:1});run(.25,{speed:18,cover:1,hidden:false});
  run(.6,{speed:18,cover:1});
  assert.equal(story.phase,'riding');
  run(.19,{speed:18,cover:1});assert.equal(story.phase,'gone');
  assert.equal(homecomingClock(storage).spent,true);
  const count=log.length;
  run(200,{speed:18});assert.equal(log.length,count);
}
{
  const {story,run,log}=session();
  run(14);run(5,{speed:14,cover:1});assert.equal(story.phase,'riding');
  run(48,{speed:15,hidden:false});
  assert.equal(story.phase,'riding');
  const lines=log.filter(e=>e.type==='line');
  assert.deepEqual(lines.map(e=>e.text),HOME_LINES.map(l=>l.text));
  const gap=lines[2].time-lines[1].time-lines[1].seconds;
  assert.ok(gap>=20&&gap<20.03);
  const warning=log.find(e=>e.type==='chime');
  assert.ok(warning && warning.time >= lines[4].time+lines[4].seconds+3,
    'The seatbelt warning must leave at least three seconds after the final line');
  run(3,{speed:15,speaking:true});assert.equal(story.phase,'riding');
  run(1,{speed:15});assert.equal(story.phase,'gone');
}
{
  const {story,run,log}=session();
  run(14);run(223,{speed:13,bending:true});
  assert.equal(story.phase,'riding');
  run(5,{speed:13});assert.equal(story.phase,'riding');
  run(1,{speed:13,bending:true});assert.equal(story.phase,'gone');
  assert.equal(log.at(-1).type,'gone');
}
for(const when of [1,3,9,17]){
  const {run,story,log}=session();
  run(when);story.cancel();story.cancel();
  assert.equal(story.boarding,false);
  assert.equal(log.at(-1).type,when===1?'missed':'cancel');
}
{
  const {story,run}=session();
  run(15);run(60,{speed:14});
  const dark={speed:14,cover:1,pool:0};
  run(2,{...dark,pool:.74}); // Working service light
  run(.56,dark);
  run(.2,{...dark,pool:.31});
  run(.6,dark);
  story.interrupt(); // Photograph or pause
  run(.55,dark);
  assert.equal(story.phase,'riding','separate glimpses of darkness cannot add up');
  run(.18,dark);
  assert.equal(story.phase,'gone');
}
{
  const {story,run}=session();
  run(16);
  run(227,{speed:15,bending:true,hidden:false});
  assert.equal(story.phase,'riding');
  run(1,{speed:15,hidden:true});
  assert.equal(story.phase,'gone','a bend before a safe view should count');
}
{
  let state='{"left":0,"spent":false}';
  const shared={getItem:()=>state,setItem:(_,s)=>{state=s;}};
  const earlier=homecomingClock(shared),other=homecomingClock(shared);
  const roadside=session(other);
  roadside.run(1);
  const {run,story}=session(earlier);
  run(17);story.cancel();earlier.save();
  assert.equal(homecomingClock(shared).eligible,true,'recovery must not complete the story');
  earlier.finish();
  other.sync({key:'elsewhere.west-reach.1',newValue:state});
  roadside.run(2);
  assert.equal(roadside.story.phase,'waiting','a second tab must not start a completed ride');
  other.save();
  assert.equal(homecomingClock(shared).spent,true,'a stale tab must not allow a replay');
}
console.log('West Reach timing, isolation, five recordings, optional stop, gaze, detour and cancellation passed.');
