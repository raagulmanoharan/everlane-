import { HOME_LINES } from './homecoming-script.js';

// Only active near this passenger. No new AudioContext or network TTS.
// At most one playing and one prepared sentence, plus short one-shots.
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
  let lineTime=0,voice=null,starts=0,failures=0,door=0,photo=false,hidden=false,sleeveIn=0;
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
  // Bake the two short envelopes into 48 kB of mono samples. This lets the
  // same playback clock hold every sound, including a half-finished chime.
  function makeEffect(key,bus){
    const rate=12000,clip=bus.context.createBuffer(1,rate*.5,rate);
    const out=clip.getChannelData(0);
    if(key==='sleeve'){
      // A short brush against wool, then a lighter fold as his wrist settles.
      bus.noise.copyFromChannel(out,0);
      let low=0;
      for(let i=0;i<out.length;i++){
        const t=i/rate;
        low+=.19*(out[i]-low);
        const first=(t-.107)/.064,second=(t-.263)/.055;
        out[i]=(out[i]-low)*Math.min(1,t/.05)*(Math.exp(-first*first)+.43*Math.exp(-second*second));
      }
    }else{
      for(let i=0;i<out.length;i++){
        const t=i/rate;
        out[i]=Math.sin(2*Math.PI*740*t)*(t<.034?t/.034:Math.exp(-13*(t-.034)));
      }
    }
    buffers.set(key,clip);
    return clip;
  }
  // Leave the sixth slot available for the passenger during the closing door.
  function play(key,gain,pan,rate=1,delay=0,lowpass=12500,speech=false){
    const bus=audio.getBus();
    if(photo||bus?.context.state!=='running'||sources.size>=(speech?6:5))return null;
    let clip=buffers.get(key);
    if(!clip&&(key==='chime'||key==='sleeve'&&bus.noise))clip=makeEffect(key,bus);
    if(!clip)return null;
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
    src.at=ctx.currentTime+delay;
    let heldAt=0;
    src.hold=held=>{
      const now=ctx.currentTime;
      // Freeze only this encounter. A paused buffer can output a constant
      // sample, so fade its gain too. Preserve pending latch delays on resume.
      src.playbackRate.cancelScheduledValues(now);
      if(held)heldAt=now;
      else src.at+=now-heldAt;
      const when=held?now:Math.max(now,src.at);
      src.playbackRate.setValueAtTime(held?0:rate,when);
      level.gain.cancelScheduledValues(now);
      level.gain.setTargetAtTime(held?0:gain,when,.003);
    };
    src.start(src.at);
    return src;
  }
  function cue(e){
    if(e.type==='line'){
      caption.textContent=e.text;caption.hidden=hidden||photo;
      lineTime=Math.max(e.seconds+.53,e.text.length/15);
      const outside=e.id==='dunwich';
      voice=play(e.id,outside?.82:1.13,outside?-.36:-.19,1,0,outside?2750:10000,true);
      if(voice){
        voice.samples=voice.buffer.getChannelData(0);
        starts++;
      }
      if(e.id==='years')sleeveIn=e.seconds+.42;
      buffers.delete(e.id);prepare(HOME_LINES.findIndex(v=>v.id===e.id)+1);
    }
    if(e.type==='open')play('latch',.25,-.55,.94,.44);
    if(e.type==='weight')play('thud',.085,-.35,.72,0,560);
    if(e.type==='close'){
      play('door',.135,-.44,.85,0,1850);
      play('thud',.41,-.32,.83,.025,630);
      play('latch',.14,-.26,1.12,.047);
    }
    if(e.type==='chime')play('chime',.0062,0);
  }
  return {cue,
    update(dt,rain=0,doorAngle=0,cover=0){
      if(photo)return 0;
      const opening=rain>0&&cover<1?Math.max(0,Math.sin(doorAngle)):0;
      if(door!==opening){door=opening;audio.setPassengerDoor?.(door);}
      if(sleeveIn>0){
        sleeveIn-=dt;
        if(sleeveIn<=0)play('sleeve',.014,-.31,1,0,2200);
      }
      if(lineTime>0){lineTime-=dt;if(lineTime<=0)caption.hidden=true;}
      if(!voice)return 0;
      const data=voice.samples,i=Math.floor((voice.context.currentTime-voice.at)*voice.buffer.sampleRate);
      let sum=0;
      for(let j=i;j<i+360;j+=6)sum+=(data[j]||0)**2;
      return Math.min(.93,Math.sqrt(sum/60)*6.4);
    },
    get speaking(){return !!voice;},
    get state(){return {starts,failures,prepared:[...buffers.keys()],caption:lineTime>0?caption.textContent:''};},
    hide(value){hidden=value;caption.hidden=hidden||photo||lineTime<=0;},
    photo(held){
      if(photo===held)return;
      photo=held;
      caption.hidden=hidden||photo||lineTime<=0;
      for(const src of sources)src.hold(held);
    },
    dispose(){
      if(door)audio.setPassengerDoor?.(0);
      pending.abort();buffers.clear();caption.remove();
      for(const s of sources)s.stop();sources.clear();voice=null;
    }
  };
}
