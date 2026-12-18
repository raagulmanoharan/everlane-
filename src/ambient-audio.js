import {soundscape} from './soundscape.js';

const levels={surf:.26,river:.21,lake:.22,leaves:.18,wind:.13,works:.175};
const fadeIn=Float32Array.from({length:48},(_,i)=>Math.sin(Math.PI*.5*i/47));
const fadeOut=fadeIn.slice().reverse();
const limit=3,blend=1.45;

// Short field recordings, played as overlapping, independently offset takes.
// One low-frequency clock keeps crossfades running even between slow frames.
export function createAmbientAudio(context,destination,world){
  const cache=new Map(),voices=new Map(),retry=new Map(),abort=new AbortController();
  let clock=null,speed=0,weather,spatial,loading=null,closed=false,decoder,starts=0;
  async function load(kind){
    loading=kind;
    try{
      const r=await fetch('/assets/ambience/'+kind+'.ogg',{signal:abort.signal,priority:'low'});
      if(!r.ok)throw Error(String(r.status));
      const bytes=await r.arrayBuffer();
      if(closed)return;
      // Keep the bank mono at 24 kHz even on a 96 kHz output device.
      decoder??=new OfflineAudioContext(1,1,24000);
      const buffer=await decoder.decodeAudioData(bytes);
      if(closed)return;
      if(buffer.duration<8||buffer.duration>23||buffer.numberOfChannels!==1)throw Error('Unexpected ambience format');
      cache.set(kind,buffer);
      retry.delete(kind);
    }catch{
      if(!closed)retry.set(kind,context.currentTime+45);
    }finally{loading=null;}
  }
  function make(kind){
    const low=context.createBiquadFilter(),gain=context.createGain(),pan=context.createStereoPanner();
    low.type='lowpass';low.Q.value=-3;gain.gain.value=0;
    low.connect(gain);gain.connect(pan);pan.connect(destination);
    const v={kind,low,gain,pan,takes:new Set(),next:0,offset:-1,level:0,retire:0};
    voices.set(kind,v);return v;
  }
  function release(v){
    for(const {source,env} of v.takes){source.onended=null;source.stop();source.disconnect();env.disconnect();}
    v.takes.clear();v.low.disconnect();v.pan.disconnect();v.gain.disconnect();
    voices.delete(v.kind);
  }
  function play(v,now){
    if(v.takes.size>=2||now+.65<v.next)return;
    const start=Math.max(now+.015,v.next),buffer=cache.get(v.kind);
    const rate=1+(Math.random()-.5)*(v.kind==='works'?.014:.094);
    const length=Math.min(buffer.duration*.66,9.5)*(.83+Math.random()*.16);
    const room=buffer.duration-length*rate-.2;
    // Force a different part of the recording at every overlap.
    const u=v.offset<0?Math.random():(v.offset+.3+Math.random()*.4)%1;
    const env=context.createGain(),source=context.createBufferSource(),take={source,env};
    source.buffer=buffer;source.playbackRate.value=rate;
    source.connect(env);env.connect(v.low);
    env.gain.setValueCurveAtTime(fadeIn,start,blend);
    env.gain.setValueCurveAtTime(fadeOut,start+length-blend,blend);
    source.onended=()=>{source.disconnect();env.disconnect();v.takes.delete(take);};
    source.start(start,.1+room*u);source.stop(start+length);
    v.offset=u;v.next=start+length-blend;v.takes.add(take);starts++;
  }
  function tick(){
    if(closed||context.state!=='running')return;
    const now=context.currentTime;
    const mix=spatial.position?soundscape(world,spatial,weather,now):{};
    const weight=k=>levels[k]*mix[k].strength*(voices.has(k)?1.2:1);
    const wanted=Object.keys(mix).filter(k=>weight(k)>.006&&(retry.get(k)??0)<=now)
      .sort((a,b)=>weight(b)-weight(a)).slice(0,limit);
    // Fade and reclaim a departing voice before admitting a replacement.
    for(const v of voices.values()){
      if(wanted.includes(v.kind))continue;
      if(!v.retire){v.retire=now+1.15;v.level=0;v.gain.gain.setTargetAtTime(0,now,.17);}
      if(now>=v.retire)release(v);
    }
    const inside=spatial.cockpit!==false;
    const moving=.22+.78/(1+(speed/25)**2);
    for(const k of wanted){
      if(!cache.has(k)){
        if(!loading)void load(k);
        continue;
      }
      if(!voices.has(k)&&voices.size>=limit)continue;
      const v=voices.get(k)||make(k),a=mix[k];
      v.retire=0;v.level=levels[k]*a.strength*moving*(inside?.57:1);
      v.gain.gain.setTargetAtTime(v.level,now,.38);
      v.low.frequency.setTargetAtTime(inside?Math.min(1550,a.cutoff*.58):a.cutoff,now,.23);
      v.pan.pan.setTargetAtTime(a.pan*(inside?.63:1),now,.23);
      play(v,now);
    }
  }
  return {
    update(kmh,state,listener){
      if(closed)return;
      speed=kmh;weather=state;spatial=listener;
      if(clock===null){clock=setInterval(tick,205);tick();}
    },
    sleep(){
      clearInterval(clock);clock=null;
    },
    get state(){
      return {loading,starts,cached:[...cache.keys()],bytes:[...cache.values()].reduce((n,b)=>n+b.length*4,0),
        layers:[...voices.values()].map(v=>({kind:v.kind,level:v.level,takes:v.takes.size,pan:v.pan.pan.value}))};
    },
    dispose(){
      closed=true;clearInterval(clock);abort.abort();for(const v of voices.values())release(v);
      cache.clear();decoder=null;
    }
  };
}
