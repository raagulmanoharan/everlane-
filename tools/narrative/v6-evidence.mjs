// Compact the QA runs without shipping recordings, per-tick car data or
// browser state. Require successful checks, even for a focused section.
import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {CAST_VERSION, LINES, OPENING_LINES} from '../../src/narrative/v6-lines.js';
const round=n=>Number(n.toFixed(3));
const load=(name,file='result')=>{
  assert(/^[a-z0-9-]+$/.test(name));
  const dir=process.env.STORY_RUN_DIR||'artifacts/v6/'+name;
  const report=JSON.parse(readFileSync(dir+'/'+file+'.json'));
  assert(report.passed&&!report.errors.length,name+' failed');
  return report;
};
const evidence=(name,value)=>writeFileSync('docs/story/evidence/'+name+'.json',JSON.stringify(value,null,2)+'\n');
// Verify what the listeners received, including MP3 priming and padding.
// Peaks here are decoded mono sample peaks. They are not speaker levels.
function listen(name){
  const base=process.env.LISTEN_DIR||'artifacts/direction/final-mix';
  const {count,length,method,clips}=JSON.parse(readFileSync(base+'/cues.json'));
  const seen=new Set(),rate=24000;
  let silence=0;
  const output=clips.map(({name,cues,start,end})=>{
    assert(/^\d+\.mp3$/.test(name));
    const raw=execFileSync('ffmpeg',['-v','error','-i',base+'/'+name,'-ac','1','-ar',String(rate),
      '-f','f32le','-'],{maxBuffer:16*1024*1024});
    const pcm=new Float32Array(raw.buffer,raw.byteOffset,raw.length/4);
    const index=t=>Math.max(0,Math.round(rate*(t-start)));
    let peak=0;
    for(const value of pcm)peak=Math.max(peak,Math.abs(value));
    assert(peak>0&&peak<1);
    const speech=[];
    for(const cue of cues){
      if(cue.kind==='say'){
        assert(!seen.has(cue.id)&&LINES[cue.id]);
        seen.add(cue.id);
        speech.push(cue.id);
      }
      if(cue.kind==='hold'&&cue.id==='black'){
        // Exclude both transient boundaries of the codec's synthesis filter.
        const still=pcm.subarray(index(cue.at+4.2),index(cue.at+11.8));
        assert.equal(still.length,7.6*rate);
        assert(still.every(x=>x===0));
        silence=still.length/rate;
      }
    }
    return {name,start:round(start),end:round(end),peak:round(peak),speech};
  });
  if(['wr-rides','wr2-rides'].includes(name)){
    for(const role of ['photographer','stranger']){
      const ride=clips.flatMap(c=>c.cues).filter(c=>c.kind==='say'&&c.id.startsWith(role));
      assert.deepEqual(ride.map(c=>c.id),Object.keys(LINES).filter(id=>id.startsWith(role)));
      for(const cue of ride){
        assert(Math.abs(cue.at-ride[0].at-(cue.t-ride[0].t))<.002,'shortened ride near '+cue.id);
      }
    }
  }
  assert.equal(seen.size,count);
  assert.equal(count,Object.keys(LINES).length);
  assert(silence);
  evidence(name,{count,seconds:round(length),method,verifiedSilentInteriorSeconds:silence,clips:output});
}
for(const name of process.argv.slice(2)){
  if(['listening','wr-listening','wr-rides','wr2-rides'].includes(name)){listen(name);continue;}
  if(['pre','post','phase5','directionperf','directionrepeat','p5lastperf','wrprev','wrnext','wrrepeat','wr2perf','wr2repeat','wr2control','wr2after'].includes(name)){
    const {profile,browser,start,frames,resources,loadMs,errors,noRaster}=load(name,'run');
    assert(!noRaster);
    evidence(name,{profile,browser,start,resources,loadMs:round(loadMs),errors,frames:frames.map(f=>({
      ...f,cpu:round(f.cpu),readback:round(f.readback),eye:undefined,angle:undefined
    }))});
    continue;
  }
  const {trace,frames,errors,audio,section,speed,cast,profile,secondIgnition,mapReturn,desktop,shots,captions,openingClock}=load(name);
  if(name.startsWith('replay-')){
    assert(speed>3);
    evidence(name,{run:name,errors,speed,operation:'Seen opening, touch replay from title, skip, ignition and keyboard throttle',audio});
    continue;
  }
  const final=trace?.at(-1);
  const active=trace?.flatMap(t=>t.log.map(l=>[l.at,l.km,l.road,l.station,l.rider,l.line]));
  // A successful ending may omit optional encounters. When the full
  // survey was requested, require every later cue in script order and
  // an HTTP 200 for every role, including all 15 opening recordings.
  let fullCast;
  if(process.env.EXPECT_FULL_CAST==='1'){
    assert.equal(cast,CAST_VERSION);
    assert.equal(final.phase,'continued');
    assert.equal(Object.keys(final.completed).length,18);
    assert(Object.values(final.completed).every(state=>state==='done'));
    const spoken=active.map(row=>row[5]).filter(Boolean);
    assert.deepEqual(spoken,Object.keys(LINES).slice(OPENING_LINES.length));
    const loaded=new Set(audio.filter(([,status])=>status===200).map(([file])=>file));
    for(const cue of Object.values(LINES))assert(loaded.has(cue.file.split('/').pop()),cue.id);
    if(desktop)assert.deepEqual(captions,Object.values(LINES).map(line=>line.text));
    fullCast={opening:OPENING_LINES.length,orderedAfterOpening:spoken.length,uniqueFiles:loaded.size,
      captionsInOrder:desktop?captions.length:undefined};
  }
  const events=trace?.filter(t=>t.mark).map(t=>[round(t.at),round(t.km),t.mark,t.phase]);
  const approaches=trace?.flatMap(t=>t.log.filter(l=>l.automatic));
  evidence(name,{run:name,errors,section,speed,profile,approaches,cast,secondIgnition,mapReturn,fullCast,desktop,shots,openingClock,uniqueAudio:new Set(audio.map(([name])=>name)).size,
    interpretation:trace?'Active seconds, station kilometres, road, atlas index, rider, speaking cue. Accelerated fixed-step Jolt. Kilometres are route stations, including the final coastal return.':'Live browser menu, opening and accelerator input',
    end:final&&{active:round(final.at),phase:final.phase,completed:final.completed,effects:final.effects,rides:final.rides},
    responses:audio.length,missing:audio.filter(([,s])=>s!==200),
    frames:frames.map(f=>({id:f.id,elapsed:round(f.elapsed),speed:round(f.speed),off:f.off,window:f.window?.open,
      draw:f.graphics&&{calls:f.graphics.draws,tier:f.graphics.tier,scene:f.graphics.presentation.scenePixels},caption:f.voice?.caption,contactEdit:f.voice?.boarding||undefined})),
    events,active
  });
}
