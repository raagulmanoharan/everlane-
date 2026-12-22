// Compact the QA runs without shipping recordings, per-tick car data or
// browser state. Require successful checks, even for a focused section.
import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const round=n=>Number(n.toFixed(3));
const load=(name,file='result')=>{
  assert(/^[a-z0-9-]+$/.test(name));
  const dir=process.env.STORY_RUN_DIR||'artifacts/v6/'+name;
  const report=JSON.parse(readFileSync(dir+'/'+file+'.json'));
  assert(report.passed&&!report.errors.length,name+' failed');
  return report;
};
const evidence=(name,value)=>writeFileSync('docs/story/evidence/'+name+'.json',JSON.stringify(value,null,2)+'\n');
for(const name of process.argv.slice(2)){
  if(name==='pre'||name==='post'||name==='phase5'){
    const {profile,browser,start,frames,resources,loadMs,errors,noRaster}=load(name,'run');
    assert(!noRaster);
    evidence(name,{profile,browser,start,resources,loadMs:round(loadMs),errors,frames:frames.map(f=>({
      ...f,cpu:round(f.cpu),readback:round(f.readback),eye:undefined,angle:undefined
    }))});
    continue;
  }
  const {trace,frames,errors,audio,section,speed}=load(name);
  if(name.startsWith('replay-')){
    assert(speed>3);
    evidence(name,{run:name,errors,speed,operation:'Seen opening, touch replay from title, skip, ignition and keyboard throttle',audio});
    continue;
  }
  const final=trace?.at(-1);
  const active=trace?.flatMap(t=>t.log.map(l=>[l.at,l.km,l.road,l.station,l.rider,l.line]));
  const events=trace?.filter(t=>t.mark).map(t=>[round(t.at),round(t.km),t.mark,t.phase]);
  const approaches=trace?.flatMap(t=>t.log.filter(l=>l.automatic));
  evidence(name,{run:name,errors,section,speed,approaches,
    interpretation:trace?'Active seconds, station kilometres, road, atlas index, rider, speaking cue. Accelerated fixed-step Jolt. Kilometres are route stations, including the final coastal return.':'Live browser menu, opening and accelerator input',
    end:final&&{active:round(final.at),phase:final.phase,completed:final.completed,effects:final.effects,rides:final.rides},
    responses:audio.length,missing:audio.filter(([,s])=>s!==200),
    frames:frames.map(f=>({id:f.id,elapsed:round(f.elapsed),speed:round(f.speed),off:f.off,window:f.window?.open,caption:f.voice?.caption})),
    events,active
  });
}
