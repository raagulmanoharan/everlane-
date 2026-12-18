import { HOME_LINES } from './homecoming-script.js';

// Only active near this passenger. No new AudioContext or network TTS.
// At most one playing and one prepared sentence, plus three tiny transients.
export function homecomingAudio(audio,subtitlesOnly){
  const caption=document.createElement('div');
  caption.className='patrol-dialogue passenger-line';caption.hidden=true;
  caption.setAttribute('role','status');
  caption.setAttribute('aria-label','Passenger');
  document.querySelector('#app').append(caption);
  const pending=new AbortController(),buffers=new Map(),sources=new Set();
  let decoder;
  try{decoder=new OfflineAudioContext(1,1,24000);}catch{}
  const root='/assets/homecoming/';
  let lineTime=0,voice=null,starts=0,failures=0;
  const load=async(id,url)=>{
    if(!decoder||buffers.has(id)||pending.signal.aborted)return;
    try{
      const r=await fetch(url,{signal:pending.signal});
      if(!r.ok)throw Error('No clip');
      const raw=await r.arrayBuffer();
      if(raw.byteLength>110000)throw Error('Clip too long');
      const clip=await decoder.decodeAudioData(raw);
      if(clip.duration>8||pending.signal.aborted)return;
      buffers.set(id,clip);
    }catch{failures++;}
  };
  function prepare(i){
    if(!subtitlesOnly&&HOME_LINES[i])void load(HOME_LINES[i].id,root+HOME_LINES[i].id+'.mp3');
  }
  prepare(0);
  void load('latch','/assets/car-audio/gear-heavy-1.ogg');
  void load('door','/assets/impacts/metal-light-0.ogg');
  void load('thud','/assets/impacts/wood-heavy-2.ogg');
  // Leave the sixth slot available for the passenger during the closing door.
  function play(key,gain,pan,rate=1,delay=0,lowpass=12500,speech=false){
    const clip=buffers.get(key),bus=audio.getBus();
    if(!clip||bus?.context.state!=='running'||sources.size>=(speech?6:5))return null;
    const ctx=bus.context,src=ctx.createBufferSource(),level=ctx.createGain(),
      stereo=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
    src.buffer=clip;src.playbackRate.value=rate;
    filter.type='lowpass';filter.frequency.value=lowpass;
    level.gain.value=gain;stereo.pan.value=pan;
    src.connect(filter).connect(level).connect(stereo).connect(bus.destination);
    sources.add(src);src.onended=()=>{
      sources.delete(src);if(src===voice)voice=null;
      for(const node of [src,level,filter,stereo])node.disconnect();
    };
    src.start(ctx.currentTime+delay);return src;
  }
  function chime(){
    const bus=audio.getBus();
    if(bus?.context.state!=='running'||sources.size>=5)return;
    const ctx=bus.context,osc=ctx.createOscillator(),amp=ctx.createGain(),now=ctx.currentTime;
    osc.frequency.value=794;osc.connect(amp).connect(bus.destination);
    amp.gain.setValueAtTime(0,now);amp.gain.linearRampToValueAtTime(.008,now+.019);
    amp.gain.exponentialRampToValueAtTime(.00001,now+.59);
    osc.start();osc.stop(now+.62);sources.add(osc);
    osc.onended=()=>{sources.delete(osc);osc.disconnect();amp.disconnect();};
  }
  function cue(e){
    if(e.type==='line'){
      caption.textContent=e.text;caption.hidden=false;
      lineTime=Math.max(e.seconds+.53,e.text.length/15);
      const outside=e.id==='dunwich';
      voice=play(e.id,outside?.82:1.13,outside?-.36:-.19,1,0,outside?2750:10000,true);
      if(voice){
        voice.at=voice.context.currentTime;
        voice.samples=voice.buffer.getChannelData(0);
        starts++;
      }
      buffers.delete(e.id);prepare(HOME_LINES.findIndex(v=>v.id===e.id)+1);
    }
    if(e.type==='open')play('latch',.25,-.55,.94,.44);
    if(e.type==='weight')play('thud',.085,-.35,.72,0,560);
    if(e.type==='close'){
      play('door',.135,-.44,.85,0,1850);
      play('thud',.41,-.32,.83,.025,630);
      play('latch',.14,-.26,1.12,.047);
    }
    if(e.type==='seated')play('latch',.21,-.21,1.38,.27);
    if(e.type==='chime')chime();
  }
  return {cue,
    update(dt){
      if(lineTime>0){lineTime-=dt;if(lineTime<=0)caption.hidden=true;}
      if(!voice)return 0;
      const data=voice.samples,i=Math.floor((voice.context.currentTime-voice.at)*voice.buffer.sampleRate);
      let sum=0;
      for(let j=i;j<i+360;j+=6)sum+=(data[j]||0)**2;
      return Math.min(.93,Math.sqrt(sum/60)*6.4);
    },
    get speaking(){return !!voice;},
    get state(){return {starts,failures,prepared:[...buffers.keys()],caption:lineTime>0?caption.textContent:''};},
    hide(hidden){caption.hidden=hidden||lineTime<=0;},
    dispose(){
      pending.abort();buffers.clear();caption.remove();
      for(const s of sources)s.stop();sources.clear();voice=null;
    }
  };
}
