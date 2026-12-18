import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {createPatrolAudio} from '../src/patrol-audio.js';
import {createDrivingAudio} from '../src/drive-audio.js';
import {readyAt} from '../src/ignition.js';
import {DIALOGUE} from '../src/patrol-script.js';

const size=file=>statSync(new URL('../public/assets/patrol/'+file+'.mp3',import.meta.url)).size;
assert.ok(size('reel')<215000&&size('patrol')<120000);

const bus=createDrivingAudio();
await bus.pause();
assert.equal(bus.ignitionTime(),-1,'home screen must not pre-start the car');
bus.finishIgnition();
assert.ok(bus.ignitionTime()>=readyAt,'skip releases the settled car');
bus.rearmIgnition();
await bus.pause();
assert.equal(bus.ignitionTime(),-1,'engine stays off in the menu');
await bus.startEngine();
assert.ok(bus.ignitionTime()>=0&&bus.ignitionTime()<readyAt);
bus.dispose();

const calls=[],shots=[];
const fetcher=async(url,{signal})=>{
  calls.push({url,signal});
  return {ok:true,arrayBuffer:async()=>new ArrayBuffer(512)};
};
const context={
  currentTime:0,state:'running',
  decodeAudioData:async()=>({duration:2.5,numberOfChannels:1}),
  createBufferSource:()=>({
    connect(node){this.node=node;},disconnect(){},stop(){this.stopped=true;},
    start(at,offset,duration){shots.push({voice:this,offset,duration});}
  }),
  createBiquadFilter:()=>({frequency:{},Q:{},connect(){},disconnect(){}})
};
const ready=()=>new Promise(resolve=>setImmediate(resolve));
const tape=createPatrolAudio(context,{},{
  fetcher,voiceClips:{ferry:'test-ferry',power:'test-driver'}
});
assert.equal(calls.length,0);
tape.opening(0);
await ready();
assert.equal(calls.length,3,'one reel and just the assigned lines');
tape.opening(.16);
assert.equal(shots[0].offset,.16,'seek after decode');
context.currentTime=.1;tape.opening(.26);
assert.equal(shots.length,1,'do not restart on every frame');
tape.opening(DIALOGUE[0][0]+.5);
assert.equal(shots[0].voice.stopped,true);
assert.equal(shots[1].voice.node.type,'bandpass');
assert.equal(shots[1].offset,.5);
tape.pause();
assert.equal(tape.state.playing,0);
tape.opening(DIALOGUE[2][0]+.3);
assert.equal(shots[2].voice.node.type,undefined,'driver is inside the car');
tape.opening(null);
assert.ok(calls.every(c=>c.signal.aborted));
assert.equal(tape.state.playing,0);
assert.equal(tape.state.reelLoaded,false);
tape.opening(1);tape.opening(null);await ready();
assert.equal(shots.length,3,'skip while loading must stay silent');

const routine=tape.echo('dispatch');
assert.match(routine,/swell/);
assert.equal(tape.echo('radio'),null,'prevent overlapping callers');
await ready();
shots.at(-1).voice.onended();
const weather=tape.echo('radio');
assert.ok(weather&&weather!==routine);
await ready();
assert.equal(tape.state.echo,true);
tape.pause();
assert.equal(tape.state.echo,false);
tape.echo('cinema');tape.dispose();await ready();
assert.equal(shots.length,5,'no late crackle when disposed');
assert.equal(calls.filter(c=>c.url.endsWith('/patrol.mp3')).length,1);

const missing=createPatrolAudio(context,{},{
  fetcher:async()=>{throw Error('offline');}
});
missing.opening(0);await ready();missing.opening(1);
assert.equal(missing.state.failures,1);
assert.equal(missing.state.playing,0);
missing.dispose();
console.log('Overnight patrol audio, skip, restart, fallback and optional voices passed');
