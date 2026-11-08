import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createWorldRadio} from '../src/world-radio.js';
import {RadioScanSynth} from '../src/radio-synthesis.js';
import {INITIAL_STATIONS,scanJourney,refreshedStations,refreshRadioDirectory,publicStream} from '../src/radio-directory.js';

class Media extends EventTarget {
 constructor(){super();this.src='';this.volume=0;this.error=null;this.plays=0;}
 play(){this.plays++;return this.rejection?Promise.reject(this.rejection):Promise.resolve();}
 pause(){} load(){} removeAttribute(){this.src='';} getAttribute(){return this.src;}
 signal(type){this.dispatchEvent(new Event(type));}
}
function receiverTest(options={}){
 let time=0;const media=[],commands=[];
 const radio=createWorldRadio({autoTick:false,storage:null,random:()=>.3,clock:()=>time,
  mediaFactory:()=>{const m=new Media();media.push(m);return m;},
  contextFactory:()=>({resume:async()=>{},suspend:async()=>{},close:async()=>{}}),
  receiverFactory:()=>({scan:p=>commands.push(['scan',p]),lock:()=>commands.push(['lock']),stop:()=>commands.push(['stop']),dispose(){},status:'ready'}),
  directory:async()=>({stations:INITIAL_STATIONS,source:'test',server:null}),...options});
 return{radio,media,commands,advance(t){time+=t;radio.update();}};
}
const a=receiverTest();
assert.equal(a.media.length,0,'No stream/audio creation before gesture');
assert.equal(a.radio.enabled,false);
a.radio.power();assert.equal(a.media.length,2);assert.equal(a.radio.state.status,'scanning');
assert.equal(a.radio.enabled,a.radio.state.enabled);
const detachedState=a.radio.state;detachedState.enabled=false;assert.equal(a.radio.enabled,true,'the lightweight flag does not cache or expose a mutable public snapshot');
a.media[0].signal('waiting');assert.equal(a.radio.state.status,'scanning','Initial buffer must preserve full dial scan');
assert.equal(a.commands.filter(c=>c[0]==='scan').length,1);
a.media[0].signal('playing');a.advance(1.5);assert.equal(a.radio.state.status,'live');assert.equal(a.media[0].volume,.24);
a.radio.tune(1);assert.equal(a.radio.state.activeStreams,2,'Only incoming and brief outgoing tail');
a.media[1].signal('playing');a.advance(.2);assert.equal(a.radio.state.activeStreams,1);
a.advance(5);assert.equal(a.radio.state.status,'live');
a.media[1].signal('waiting');assert.equal(a.radio.state.status,'buffering');a.advance(.1);assert.equal(a.media[1].volume,0);
a.media[1].signal('playing');a.advance(.3);assert.equal(a.radio.state.status,'live');
for(let i=0;i<150;i++){a.radio.tune(i%2?1:-1);assert(a.radio.state.activeStreams<=2);}
assert.equal(a.media.length,2,'Rapid seeking reuses exactly two media elements');
a.radio.off();a.media.forEach(m=>m.signal('playing'));a.advance(20);
assert.equal(a.radio.enabled,false);
assert.equal(a.radio.state.status,'off');assert.equal(a.radio.state.activeStreams,0,'Off releases both streams');
a.radio.power();a.radio.suspend();assert.equal(a.radio.state.status,'suspended');assert.equal(a.radio.state.activeStreams,0);
assert.equal(a.radio.enabled,true,'suspended radio remains powered as in the public snapshot');
a.radio.power();assert.equal(a.radio.state.status,'scanning');a.radio.dispose();
assert.equal(a.radio.state.status,'disposed');
assert.equal(a.radio.enabled,false);

const b=receiverTest();b.radio.power();
for(let i=0;i<3;i++)b.advance(13);
assert.equal(b.radio.state.status,'no-signal');assert.equal(b.radio.state.activeStreams,0,'Unavailable stations stop after three attempts');
b.radio.dispose();
const c=receiverTest();c.radio.power();c.radio.off();c.media.forEach(m=>m.rejection=Object.assign(Error('gesture'),{name:'NotAllowedError'}));c.radio.power();
await new Promise(r=>setImmediate(r));assert.equal(c.radio.state.status,'blocked');assert.equal(c.radio.state.activeStreams,0);c.radio.off();

const start={location:[51,0],dial:90},near={location:[51.1,.1],dial:90.3},far={location:[-37,175],dial:98};
assert(scanJourney(start,far,1,()=>.5).duration>scanJourney(start,near,1,()=>.5).duration+1);
assert(scanJourney(start,far,1,()=>1).duration<=4.5);
assert.equal(publicStream('http://example.com/live'),null);assert.equal(publicStream('https://127.0.0.1/live'),null);
const now=Date.now(),row=s=>({stationuuid:s.id,lastcheckok:1,ssl_error:0,hls:0,codec:'MP3',lastcheckoktime_iso8601:new Date(now).toISOString(),url_resolved:'https://cdn.example.com/expiring-token'});
const rows=INITIAL_STATIONS.map(row);rows[0].lastcheckok=0;rows[1].lastcheckoktime_iso8601='2020-01-01T00:00:00Z';rows[2].hls=1;
const fresh=refreshedStations(rows,now);assert.equal(fresh.length,INITIAL_STATIONS.length-3);assert(fresh.every(s=>!s.url.includes('expiring-token')),'Keep reviewed stable broadcaster entry URLs');
const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};let requests=0;
const result=await refreshRadioDirectory({storage,now,fetcher:async url=>{requests++;return{ok:true,json:async()=>url.endsWith('/servers')?[{name:'de1.api.radio-browser.info'},{name:'evil.example.com'}]:rows};}});
assert.equal(result.source,'radio-browser');assert.equal(requests,2);
const cached=await refreshRadioDirectory({storage,now,fetcher:()=>assert.fail('Cache should avoid network')});assert.equal(cached.source,'cached-directory');
const fallback=await refreshRadioDirectory({storage:null,fetcher:async()=>{throw Error('offline');}});assert.equal(fallback.stations.length,INITIAL_STATIONS.length);
// A directory entry cannot replace a reviewed broadcaster with an arbitrary
// stream, homepage, executable URL or unfamiliar station identity.
const hostileRows=INITIAL_STATIONS.map(s=>({...row(s),name:'Impersonated station',url:'javascript:alert(1)',url_resolved:'https://unreviewed.example/live',homepage:'https://unreviewed.example/'}));
hostileRows.push({...row(INITIAL_STATIONS[0]),stationuuid:'unknown-station'});
const reviewed=refreshedStations(hostileRows,now);
assert.equal(reviewed.length,INITIAL_STATIONS.length);
for(const station of reviewed){const original=INITIAL_STATIONS.find(s=>s.id===station.id);assert.equal(station.url,original.url);assert.equal(station.homepage,original.homepage);assert.equal(station.name,original.name);}
const failedRows=INITIAL_STATIONS.map(s=>({...row(s),lastcheckok:0}));
const failedResult=await refreshRadioDirectory({storage:null,now,fetcher:async url=>({ok:true,json:async()=>url.endsWith('/servers')?[{name:'de1.api.radio-browser.info'}]:failedRows})});
assert.equal(failedResult.source,'radio-browser');assert.equal(failedResult.stations.length,0,'Known failed checks must not fall back to the bundled stations');
storage.setItem('everwild.radio.directory.v1',JSON.stringify({...JSON.parse(memory.values().next().value),savedAt:now,rows:failedRows,server:'https://unreviewed.example/'}));
const cachedFailures=await refreshRadioDirectory({storage,now,fetcher:()=>assert.fail('Use fresh cached checks')});
assert.equal(cachedFailures.stations.length,0);assert.equal(cachedFailures.server,null,'Cached telemetry endpoint stays on the directory allowlist');
// A new release must invalidate a fresh cache made for an older station list.
for(const catalog of [undefined,INITIAL_STATIONS.slice(8).map(s=>s.id).join(',')]){
 storage.setItem('everwild.radio.directory.v1',JSON.stringify({savedAt:now,rows:INITIAL_STATIONS.slice(8).map(row),catalog,server:'https://de1.api.radio-browser.info'}));
 let calls=0;
 const upgraded=await refreshRadioDirectory({storage,now,fetcher:async url=>{calls++;return{ok:true,json:async()=>url.endsWith('/servers')?[{name:'de1.api.radio-browser.info'}]:INITIAL_STATIONS.map(row)};}});
 assert.equal(upgraded.source,'radio-browser');assert.equal(calls,2);
 assert.equal(upgraded.stations.length,INITIAL_STATIONS.length,'New curated stations remain available after catalogue upgrade');
}
// Remember by UUID, even when new stations have been inserted ahead of it.
const remembered=INITIAL_STATIONS.find(s=>s.name==='Groove Salad');
const restored=receiverTest({storage:{getItem:()=>remembered.id,setItem(){}}});
assert.equal(restored.radio.state.station.id,remembered.id);restored.radio.dispose();
assert.equal(new Set(INITIAL_STATIONS.map(s=>s.id)).size,INITIAL_STATIONS.length);
assert.equal(new Set(INITIAL_STATIONS.map(s=>s.url)).size,INITIAL_STATIONS.length,'No duplicate streams on the dial');
assert.equal(INITIAL_STATIONS.filter(s=>s.mood).length,8);
assert(INITIAL_STATIONS.every(s=>publicStream(s.url)&&s.homepage.startsWith('https://')));

assert.equal(refreshedStations([{...row(INITIAL_STATIONS[0]),lastcheckoktime_iso8601:new Date(now+86400000).toISOString()}],now).length,0,'Future dates are not verification');
const d=receiverTest({directory:async()=>failedResult});d.radio.power();await new Promise(r=>setImmediate(r));d.radio.tune(1);
assert.equal(d.radio.state.status,'no-signal');assert.equal(d.radio.state.activeStreams,0);d.radio.power();assert.equal(d.radio.state.activeStreams,0);d.radio.dispose();

function render(duration,seed){
 const synth=new RadioScanSynth(48000);synth.scan({duration,seed});const samples=new Float32Array(Math.ceil((duration+.4)*48000/128)*128);
 for(let i=0;i<samples.length;i+=128){if(i>=duration*48000)synth.lock();synth.process(samples.subarray(i,i+128));}return samples;
}
const short=render(.9,1874),long=render(3.8,934);let peak=0,energy=0;
for(const value of long){assert(Number.isFinite(value));peak=Math.max(peak,Math.abs(value));energy+=value*value;}
const rms=Math.sqrt(energy/long.length);assert(peak<.25&&peak>.02);assert(rms>.003&&rms<.05);
assert(long.slice(-2048).every(v=>Math.abs(v)<.00001),'Receiver quiets completely after locking');
assert.notDeepEqual(render(.9,2),short,'New scans do not repeat');
const silence=new RadioScanSynth();const zeros=new Float32Array(128);silence.process(zeros);assert(zeros.every(v=>v===0));
// An original synthesized example: short scan, pause, distant-station scan.
const combined=new Float32Array(short.length+24000+long.length);combined.set(short);combined.set(long,short.length+24000);
const wav=Buffer.alloc(44+combined.length*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(48000,24);wav.writeUInt32LE(96000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(combined.length*2,40);combined.forEach((v,i)=>wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+i*2));
fs.writeFileSync('artifacts/radio-static-preview.wav',wav);
console.log(JSON.stringify({passed:true,stations:INITIAL_STATIONS.length,countries:new Set(INITIAL_STATIONS.map(s=>s.country)).size,peak,rms,maxMediaElements:2,preview:'artifacts/radio-static-preview.wav'}));
