import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPatrolOpening,CUTS} from '../src/patrol-opening.js';

const b=readFileSync(new URL('../public/assets/patrol/memory.mp4',import.meta.url));
assert.equal(b.subarray(4,8).toString(),'ftyp');
assert.ok(b.indexOf('moov')<b.indexOf('mdat'),'metadata before payload for streaming');
assert.ok(b.includes(Buffer.from('avc1')));
assert.ok(b.length<12*1024**2,'Keep media within the one-time streaming budget');
const mvhd=b.indexOf('mvhd');
assert.ok(mvhd>0);
assert.equal(b.readUInt32BE(mvhd+20)/b.readUInt32BE(mvhd+16),CUTS[11]);
assert.equal(b.includes(Buffer.from('soun')),false,'Use game audio, leaving muted autoplay available');

const noop=()=>{};
const element=()=>({
  dataset:{},style:{},setAttribute:noop,focus:noop,
  addEventListener(type,fn){this[type]=fn;},
  removeAttribute(k){delete this[k];},
  remove(){this.removed=true;}
});
const listeners=new Map();
globalThis.document={
  addEventListener:(type,fn)=>listeners.set(type,fn),
  removeEventListener:type=>listeners.delete(type),
  createElement:element
};
function run(){
  const video=Object.assign(element(),{currentTime:0,readyState:4,play(){this.playing=true;return Promise.resolve();},
    pause(){this.playing=false;},load(){this.released=true;}});
  const dialogue={hidden:true,firstChild:{},lastChild:{}};
  const children=[video,element(),element(),dialogue,element(),element()];
  const layer=Object.assign(element(),{children});
  const calls={starts:0,finishes:0,closed:0,cuts:0,holds:0,lines:[]};
  document.createElement=()=>layer;
  document.hidden=false;
  const film=createPatrolOpening({
    app:{classList:{add:noop,remove:noop},append:noop},cut(){calls.cuts++;},
    reducedMotion:{matches:false},finish(){calls.closed++;},
    audio:{running:true,opening(){},holdOpening(){calls.holds++;},startEngine(){calls.starts++;},finishIgnition(){calls.finishes++;}}
  });
  film.start();
  assert.ok(video.playing&&video.muted);
  assert.equal(layer.dataset.shot,1);
  document.hidden=true;listeners.get('visibilitychange')();
  assert.ok(!video.playing);
  film.advance(23);assert.equal(film.time,0,'a hidden tab cannot skip ahead');
  document.hidden=false;listeners.get('visibilitychange')();
  assert.ok(video.playing);
  const close=()=>{
    film.stop();
    assert.ok(video.released&&video.removed&&!video.src&&!video.playing);
    assert.ok(layer.removed&&!film.active&&!listeners.size);
    assert.equal(calls.finishes,1);assert.equal(calls.closed,1);
  };
  return {video,film,calls,dialogue,close,skip:children[5].click};
}
for(const to of [0,6.8,26.5,29.1,34.2,37]){
  const {video,film,calls,dialogue,close,skip}=run();
  for(let i=1;i<=Math.round(to*24);i++){
    video.currentTime=Math.min(34,i/24);
    video.ended=i>=34*24;
    film.advance(i/24-film.time);
    if(!dialogue.hidden&&!calls.lines.includes(dialogue.lastChild.textContent))calls.lines.push(dialogue.lastChild.textContent);
    if(i>=34*24)assert.ok(video.released&&!film.plate);
  }
  if(to===37){assert.equal(calls.closed,1);assert.equal(calls.lines.length,3);}
  else skip();
  assert.equal(calls.starts,to>=26?1:0);assert.equal(calls.cuts,to>=34?1:0);
  close();
}
for(const failure of ['stall','error']){
  const {video,film,calls,close}=run();
  if(failure==='stall'){
    film.advance(.42);
    assert.equal(film.time,0);assert.equal(calls.holds,1);
    film.advance(3.7);
  }else{video.error();film.advance(.016);}
  assert.equal(calls.closed,1);close();
}
console.log('Opening media, tab changes, stalls, skips and camera handoff OK',b.length);
