import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {RecordedEngineSynth,ENGINE_RPMS} from '../src/engine-sample-synthesis.js';
const rate=24000;
const samples=ENGINE_RPMS.map((_,i)=>{const b=execFileSync('ffmpeg',['-v','error','-i',`public/assets/car-audio/engine-rally-${i}.ogg`,'-f','f32le','-ar',String(rate),'-ac','1','pipe:1']);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));});
const report=[];
function correlation(data,lag){let xy=0,xx=0,yy=0;for(let i=rate;i<data.length-lag;i++){const x=data[i],y=data[i+lag];xy+=x*y;xx+=x*x;yy+=y*y;}return xy/Math.sqrt(xx*yy);}
for(const index of [0,1,3]){
 const synth=new RecordedEngineSynth(samples,rate),out=new Float32Array(rate*20);let peak=0,sum=0,maxStep=0;
 const start=performance.now();
 for(let i=0;i<out.length;i+=128)synth.process(out.subarray(i,i+128),ENGINE_RPMS[index],.15);
 for(let i=0;i<out.length;i++){const s=out[i];assert(Number.isFinite(s));peak=Math.max(peak,Math.abs(s));sum+=s*s;if(i)maxStep=Math.max(maxStep,Math.abs(s-out[i-1]));}
 const rms=Math.sqrt(sum/out.length),repeatCorrelation=correlation(out,samples[index].length);
 const original=Float32Array.from({length:out.length},(_,i)=>samples[index][i%samples[index].length]);
 assert(correlation(original,samples[index].length)>.9999,'baseline really repeats the clip');
 assert(Math.abs(repeatCorrelation)<.75,'recording must not recur as a phrase');
 assert(rms>.002&&rms<.12);assert(peak<.35);assert(maxStep<.18,'no reset clicks');assert(synth.grains>50);
 report.push({rpm:ENGINE_RPMS[index],rms,peak,maxStep,repeatCorrelation,grains:synth.grains,renderMs:performance.now()-start});
}
// Abrupt telemetry changes and silence requests must remain finite/smoothed.
const synth=new RecordedEngineSynth(samples,rate),block=new Float32Array(128);
for(let i=0;i<1000;i++){synth.process(block,i<200?500:i<600?6500:850,i<800?.16:0);assert(block.every(Number.isFinite));}
assert(Math.max(...block.map(Math.abs))<.00001,'pause fades to silence');
fs.mkdirSync('artifacts/road-character',{recursive:true});fs.writeFileSync('artifacts/road-character/engine-synthesis.json',JSON.stringify({passed:true,rate,report},null,2));console.log(JSON.stringify(report));
