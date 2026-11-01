import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {RoadSynth,ROAD_SURFACES} from '../src/road-synthesis.js';
const directory='artifacts/road-audio';mkdirSync(directory,{recursive:true});
function render(synth,seconds){const l=new Float32Array(Math.round(synth.rate*seconds)),r=new Float32Array(l.length);for(let i=0;i<l.length;i+=128)synth.process(l.subarray(i,i+128),r.subarray(i,i+128));return [l,r];}
function stats(data){let peak=0,sum=0,mean=0;for(const v of data){assert(Number.isFinite(v));peak=Math.max(peak,Math.abs(v));sum+=v*v;mean+=v;}return {peak,rms:Math.sqrt(sum/data.length),mean:mean/data.length};}
function wav(name,channels,rate){const [l,r]=channels,b=Buffer.alloc(44+l.length*4);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(l.length*4,40);for(let i=0;i<l.length;i++)for(let c=0;c<2;c++)b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,channels[c][i]*.42))*32767),44+i*4+c*2);writeFileSync(`${directory}/${name}.wav`,b);}
const report=[];
for(const rate of [24000,48000]){
  for(const surface of ROAD_SURFACES){
    const s=new RoadSynth(rate,731);s.set({speed:15,inside:0,[surface]:1});render(s,1);
    const before=performance.now(),out=render(s,2),elapsed=performance.now()-before,levels=stats(out[0]);
    assert(levels.rms>.003&&levels.rms<.04,'audible tyre texture with room for the engine and radio');assert(levels.peak<.4);assert(Math.abs(levels.mean)<.0003);
    s.set({inside:1});render(s,1);const cabin=stats(render(s,2)[0]);assert(cabin.rms<levels.rms*.8,'cabin muffles contact texture');
    s.set({speed:0,slip:0});render(s,3);assert(stats(render(s,1)[0]).rms<.000001,'stationary wheels become silent');
    report.push({rate,surface,...levels,cabinRms:cabin.rms,renderMs:elapsed});if(rate===48000)wav(surface,out,rate);
  }
  const s=new RoadSynth(rate,13);s.set({inside:0});
  for(const material of ['metal','rock','concrete']){
    const body=new RoadSynth(rate,17),tyre=new RoadSynth(rate,17);
    body.set({inside:0});tyre.set({inside:0});
    body.impact({material,strength:.8});tyre.impact({material,strength:.8,kind:'tyre'});
    const normal=stats(render(body,2)[0]),quiet=stats(render(tyre,2)[0]);
    assert(quiet.rms<normal.rms*.08&&quiet.rms>0,'tyre impacts must be over 22 dB quieter while remaining audible');
    assert(quiet.peak<normal.peak*.09,'tyre transients must stay subdued');
  }
  for(const material of ['metal','rock','concrete','wood']){
    assert(s.impact({material,strength:.7,pan:.8}));const out=render(s,2),level=stats(out[0]);assert(level.peak>.01&&level.peak<.5);assert(stats(out[1]).rms>level.rms*2,'right contact pans right');
    if(rate===48000)wav(`impact-${material}`,out,rate);
  }
  for(let i=0;i<6;i++)assert(s.impact({material:'metal',strength:1}));assert.equal(s.impact({strength:1}),false,'impact voice count stays bounded');assert(stats(render(s,2)[0]).peak<.8,'overlapping impacts retain headroom');
  s.set({speed:NaN,slip:Infinity,wet:NaN,scrape:-10});stats(render(s,.5)[0]);
  s.set({scrape:12,metal:1,pan:-.7});const out=render(s,2);assert(stats(out[0]).rms>.005);if(rate===48000)wav('railing-scrape',out,rate);
  s.reset();render(s,3);assert(stats(render(s,.1)[0]).rms<.000001);s.disposed=true;assert.equal(stats(render(s,.1)[0]).peak,0);
}
// A single take: gentle acceleration, left/right verge mixture, grass, loose
// stone, wet road, brake scrub, stop. No loop seams or downloaded recordings.
const s=new RoadSynth(48000,233),l=new Float32Array(48000*18),r=new Float32Array(l.length);
for(let i=0;i<l.length;i+=128){const t=i/48000,values=Object.fromEntries(ROAD_SURFACES.map(k=>[k,0]));
  Object.assign(values,{speed:t<3?t*5:t>15?Math.max(0,15-(t-15)*10):15,inside:1,slip:t>14&&t<15?.8:0,wet:t>12?1:0});
  if(t<5)values.asphalt=1;else if(t<7){values.asphalt=.5;values.grass=.5;}else if(t<10)values.grass=1;else if(t<13)values.gravel=1;else values.asphalt=1;
  s.set(values);s.process(l.subarray(i,i+128),r.subarray(i,i+128));
}
wav('surface-drive-preview',[l,r],48000);writeFileSync(`${directory}/metrics.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,report}));
