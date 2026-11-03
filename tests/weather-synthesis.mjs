import assert from 'node:assert/strict';
import fs from 'node:fs';
import {WeatherSynth} from '../src/weather-synthesis.js';
import {createStorm,flashEnvelope,rainfall,SOUND_SPEED,MIN_STORM_GAP} from '../src/storm.js';
const rate=24000;
function render(name,values,{seconds=18,thunder}={}){
 const synth=new WeatherSynth(rate,71935),left=new Float32Array(128),right=new Float32Array(128),frames=rate*seconds,pcm=new Int16Array(frames*2),windows=[];synth.set(values);if(thunder)synth.thunder(thunder);
 let peak=0,sum=0,dc=0,cross=0,ll=0,rr=0,windowSum=0;const started=performance.now();
 for(let at=0;at<frames;at+=128){synth.process(left,right);for(let i=0;i<Math.min(128,frames-at);i++){const l=left[i]*.42,r=right[i]*.42;assert(Number.isFinite(l)&&Number.isFinite(r));peak=Math.max(peak,Math.abs(l),Math.abs(r));sum+=l*l+r*r;dc+=l+r;cross+=l*r;ll+=l*l;rr+=r*r;windowSum+=l*l+r*r;pcm[(at+i)*2]=Math.round(l*32767);pcm[(at+i)*2+1]=Math.round(r*32767);if((at+i+1)%rate===0){windows.push(Math.sqrt(windowSum/(rate*2)));windowSum=0;}}}
 const ms=performance.now()-started,header=Buffer.alloc(44);header.write('RIFF');header.writeUInt32LE(pcm.byteLength+36,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);header.writeUInt32LE(rate,24);header.writeUInt32LE(rate*4,28);header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.byteLength,40);
 fs.writeFileSync(`artifacts/weather-${name}.wav`,Buffer.concat([header,Buffer.from(pcm.buffer)]));
 const result={name,peak,rms:Math.sqrt(sum/(frames*2)),dc:dc/(frames*2),stereoCorrelation:cross/Math.sqrt(ll*rr),windows,renderMs:ms,audioSeconds:seconds};
 assert(peak<.8,'headroom for engine and infrastructure');assert(Math.abs(result.dc)<.0002,'no DC buildup');return result;
}
const cases=[render('empty-valley',{wind:.38,gloom:.9,canopy:.05,inside:0}),render('pine-wind',{wind:.75,gloom:.7,canopy:1,inside:0}),render('rain-outside',{wind:.5,rain:.95,gloom:.9,canopy:.5,inside:0}),render('rain-cabin',{wind:.5,rain:.95,gloom:.9,canopy:.5,inside:1}),render('thunder',{wind:.25,rain:.48,gloom:.9,inside:0},{thunder:{id:'test',seed:1227,distance:960,energy:.95,pan:-.45,when:3}}),render('snow',{wind:.4,rain:rainfall({weatherAmount:1,seasonIndex:3}),gloom:.9,inside:0})];
assert(cases[2].rms>cases[0].rms*2&&cases[2].rms<.006,'rain remains audible without dominating the mix');
assert(cases[3].rms<cases[2].rms*.3&&cases[3].rms<.001,'cabin atmosphere remains very quiet');
assert(cases[3].peak<.015,'no loud cabin impacts');
assert(cases[0].rms>.0001&&cases[0].rms<.002,'empty-space wind is present but very low');
assert(Math.abs(cases[2].stereoCorrelation)<.3,'rain channels are decorrelated');
const gustOutside=render('approaching-front',{wind:.75,front:.8,gloom:.9,canopy:.5,inside:0});
const gustCabin=render('approaching-front-cabin',{wind:.75,front:.8,gloom:.9,canopy:.5,inside:1});
assert(gustOutside.rms>cases[0].rms&&gustOutside.rms<.003,'front adds a restrained low rumble');
assert(gustCabin.rms<gustOutside.rms*.55&&gustCabin.peak<.015,'cabin keeps the gust quiet');
cases.push(gustOutside,gustCabin);
const storm=createStorm('test',{sessionSeed:'repeatable-qa'}),again=createStorm('test',{sessionSeed:'repeatable-qa'}),strikes=[];let previous=null;
for(let i=0;i<10*3600;i++){
 const weather={elapsed:i/10,seasonIndex:1,weatherAmount:.98,cloudCover:.98},position={x:0,y:10,z:-i/3};const a=storm.update(.1,weather,position),b=again.update(.1,weather,position);assert.deepEqual(a,b);
 if(a.event&&a.event.id!==previous){strikes.push(a.event);previous=a.event.id;}
}
assert(strikes.length>=35&&strikes.length<=130,'sustained storms strike regularly without strobing');
assert(strikes.filter(e=>!e.cloudOnly).length>strikes.length*.4,'rainstorms include visible channels');
assert(strikes[0].time>=MIN_STORM_GAP,'no strike immediately on entering rain');
assert(strikes.every((e,i)=>!i||e.time-strikes[i-1].time>=MIN_STORM_GAP));
for(const weather of [{seasonIndex:0,weatherAmount:.2},{seasonIndex:3,weatherAmount:1},{seasonIndex:1,weatherAmount:.55}]){
 const quiet=createStorm('dry',{sessionSeed:1});for(let i=0;i<36000;i++)assert.equal(quiet.update(.1,{elapsed:i/10,cloudCover:1,...weather},{x:0,y:0,z:0}).event,null);
}
const origin={x:0,y:0,z:0},freshA=createStorm('same-world'),freshB=createStorm('same-world');
assert.notDeepEqual(freshA.strike(0,origin),freshB.strike(0,origin),'same route gets fresh storm entropy each load');
const variants=Array.from({length:40},(_,i)=>storm.strike(i*600,origin));
assert.equal(new Set(variants.map(e=>JSON.stringify(e.pulses))).size,40,'each flash has a fresh envelope');
assert(new Set(variants.map(e=>e.pulses.length)).size>1,'single and multi-pulse flashes vary');
assert.equal(new Set(variants.map(e=>e.seed)).size,40,'thunder and channel seeds vary');
assert.equal(flashEnvelope(1),0);assert(flashEnvelope(.04)>.3);assert.equal(SOUND_SPEED,343);
const bounded=new WeatherSynth(rate);for(let i=0;i<4;i++)assert(bounded.thunder({id:i,when:0,distance:400}));assert.equal(bounded.thunder({id:5,when:0,distance:400}),false);assert.equal(bounded.voices.length,4);
// Identical atmospheres diverge only once the scheduled thunder reaches the listener.
const scheduled=new WeatherSynth(48000,42),control=new WeatherSynth(48000,42);
scheduled.thunder({id:'arrival',seed:33,distance:1029,when:3,energy:1});
const a=new Float32Array(128),b=new Float32Array(128),c=new Float32Array(128),d=new Float32Array(128);let difference=0;
for(let frame=0;frame<48000*5;frame+=128){scheduled.process(a,b);control.process(c,d);for(let i=0;i<128;i++){if(frame+i<144000)assert.equal(a[i],c[i],'no thunder before propagation delay');else difference+=Math.abs(a[i]-c[i]);}}
assert(difference>1,'thunder arrives after the flash');
fs.writeFileSync('artifacts/weather-synthesis.json',JSON.stringify({passed:true,cases,strikes:strikes.map(e=>({id:e.id,time:e.time,distance:e.distance,delay:e.distance/SOUND_SPEED}))},null,2));console.log(JSON.stringify({passed:true,cases:cases.map(({windows,...c})=>c),strikes:strikes.length},null,2));
