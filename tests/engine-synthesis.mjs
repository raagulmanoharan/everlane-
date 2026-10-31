import assert from 'node:assert/strict';
import fs from 'node:fs';
import {EngineSynth} from '../src/engine-synthesis.js';
fs.mkdirSync('artifacts/engine-audio',{recursive:true});
function render(rate,rpm,load,seconds=6,inside=1){const synth=new EngineSynth(rate,731);synth.set({rpm,load,inside});synth.process(new Float32Array(rate*2));const data=new Float32Array(rate*seconds);const before=synth.firings;for(let i=0;i<data.length;i+=128)synth.process(data.subarray(i,i+128));return{data,firings:synth.firings-before};}
function stats(data){let peak=0,sum=0,jump=0;for(let i=0;i<data.length;i++){assert(Number.isFinite(data[i]));peak=Math.max(peak,Math.abs(data[i]));sum+=data[i]**2;if(i)jump=Math.max(jump,Math.abs(data[i]-data[i-1]));}return{peak,rms:Math.sqrt(sum/data.length),jump};}
function wav(file,data,rate){const b=Buffer.alloc(44+data.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(data.length*2,40);data.forEach((v,i)=>b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+i*2));fs.writeFileSync(file,b);}
// Average short spectra: a steady narrow firing note must not dominate cruise.
function dominantBandFraction(data,rate){
 const n=8192,bins=Math.floor(1000*n/rate),power=new Float64Array(bins),window=Float64Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(n-1)));
 for(let k=3;k<bins;k++){const c=2*Math.cos(2*Math.PI*k/n);for(let start=0;start+n<=data.length;start+=n){let a=0,b=0;for(let i=0;i<n;i++){const next=data[start+i]*window[i]+c*a-b;b=a;a=next;}power[k]+=a*a+b*b-c*a*b;}}
 return Math.max(...power)/power.reduce((sum,v)=>sum+v,0);
}
const report=[];
for(const rate of [24000,44100,48000])for(const [name,rpm,load]of [['idle',850,0],['cruise',2200,.22],['acceleration',4000,1]]){
 const {data,firings}=render(rate,rpm,load),s=stats(data);assert(s.peak<.5&&s.rms>.003&&s.rms<.10,'quiet, audible output with ample headroom');assert(s.jump<.03,'no sample discontinuities');assert(Math.abs(data.reduce((sum,v)=>sum+v,0)/data.length)<.0003,'DC offset must be removed');assert(Math.abs(firings-rpm/30*6)<4,'combustion cadence follows native RPM');
 assert(s.rms<({idle:.018,cruise:.022,acceleration:.035}[name]),'persistent engine stays behind the ambience');
 if(rate===48000)assert(dominantBandFraction(data,rate)<.18,'engine must not regress to a dominant synthetic tone');
 report.push({rate,name,...s,firings});if(rate===48000)wav(`artifacts/engine-audio/${name}.wav`,data.map(v=>v*.42),rate);
}
const synth=new EngineSynth(48000),drive=new Float32Array(48000*16);
for(let i=0;i<drive.length;i+=128){const t=i/48000;const rpm=t<3?850:t<7?850+(t-3)*850:t<11?2350+(t-7)*350:2200;const load=t<3?0:t<11?.75:.12;synth.set({rpm,load,inside:1});synth.process(drive.subarray(i,i+128));}
assert(stats(drive).jump<.03,'load/gear transitions are smooth');wav('artifacts/engine-audio/driving-preview.wav',drive.map(v=>v*.42),48000);
synth.set({rpm:NaN,load:Infinity,inside:NaN});synth.process(drive.subarray(0,48000));stats(drive.subarray(0,48000));
fs.writeFileSync('artifacts/engine-audio/metrics.json',JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,report}));
