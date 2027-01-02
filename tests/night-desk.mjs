import assert from 'node:assert/strict';
import {createWorldRadio} from '../src/world-radio.js';
import {INITIAL_STATIONS} from '../src/radio-directory.js';
import {radioReadout} from '../src/radio-readout.js';

class Media extends EventTarget {
 src='';currentTime=0;volume=0;
 play(){return Promise.resolve();}
 pause(){}
 load(){this.currentTime=0;}
 removeAttribute(){this.src='';}
 getAttribute(){return this.src;}
 signal(type){this.dispatchEvent(new Event(type));}
}

const prefs=new Map(),requests=[],media=[];
let time=0,lookups=0;
const options={
 nightDesk:true,clock:()=>time,autoTick:false,random:()=>.97,
 storage:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)},
 mediaFactory:()=>{const m=new Media();media.push(m);return m;},
 receiverFactory:()=>({scan(){},stop(){},lock(){},dispose(){}}),
 contextFactory:()=>({resume:async()=>{},suspend:async()=>{},close:async()=>{}}),
 directory:async()=>{lookups++;return{stations:INITIAL_STATIONS,server:'https://test.invalid',source:'mock'};}
};
const fetch=globalThis.fetch;
globalThis.fetch=async url=>requests.push(url);
const radio=createWorldRadio(options);
function lock(player,m){
 m.signal('playing');
 time+=5;
 player.update();
 assert.equal(player.state.status,'live');
}
try{
 assert.equal(media.length,0);
 assert.equal(radio.enabled,false);
 assert.equal(radio.state.count,INITIAL_STATIONS.length+1);
 assert.deepEqual(radioReadout(radio.state.station),{name:'Mere FM',frequency:'107.8 FM',genre:'Night Desk'});
 radio.power();
 assert.equal(media[0].src,'/assets/night-desk/episode.mp3');
 lock(radio,media[0]);
 assert.equal(lookups,0,'local playback requires no public-directory refresh');
 radio.setVolume(0);
 assert.equal(media[0].volume,0);
 radio.setVolume(1);radio.update();
 assert.equal(media[0].volume,.24);
 media[0].currentTime=17;
 radio.suspend();radio.suspend();
 assert.equal(radio.state.activeStreams,0);
 radio.power();
 assert.equal(media[0].currentTime+radio.state.scan.duration,17);
 lock(radio,media[0]);
 media[0].signal('ended');
 assert.equal(radio.state.activeStreams,0);
 assert.equal(radio.state.status,'off');
 radio.power();assert.equal(media[0].currentTime,0);
 radio.tune(1);await Promise.resolve();
 assert.equal(lookups,1);
 assert.equal(radio.state.station.id,INITIAL_STATIONS[0].id);
 assert.equal(radio.state.station.dial,INITIAL_STATIONS[0].dial);
 lock(radio,media[1]);
 assert.deepEqual(requests,['https://test.invalid/json/url/'+INITIAL_STATIONS[0].id]);
 const saved=createWorldRadio(options);
 assert.equal(saved.state.station.id,INITIAL_STATIONS[0].id);
 assert.equal(saved.enabled,false);saved.dispose();
 radio.tune(-1);assert.equal(radio.state.station.name,'Mere FM');
 assert(radio.state.scan.duration<2,'the longest scan must fit within the episode lead-in');
 lock(radio,media[0]);
 assert.equal(requests.length,1,'no click report for the local episode');
 radio.tune(-1);assert.equal(radio.state.station.id,INITIAL_STATIONS.at(-1).id);
 media[0].signal('ended');
 assert.equal(radio.enabled,true,'the old local tail cannot power off a new station');
 radio.off();assert.equal(radio.state.activeStreams,0);
 console.log('Mere FM preset, opt-in playback, pause, mute, station memory, dial and end checks passed');
}finally{globalThis.fetch=fetch;radio.dispose();}
