import Alea from 'alea';

export const HIT_CLIPS=['metal-heavy-0','metal-heavy-1','metal-light-0','metal-light-6',
  'metal-heavy-2','metal-heavy-3','wood-heavy-2','rock-heavy-0','snap-heavy-1','loop-scrape'];
const LIMIT=6;
const sat=x=>Math.min(1,Math.max(0,x));

// Use the same device, gesture, pause and limiter as the other recordings.
// A missing sample falls back to the existing AudioWorklet for that strike.
export function createImpactAudio(context,destination,seed){
  const buffers=new Map(),active=new Set(),random=Alea('impact',seed),abort=new AbortController();
  const tone=context.createBiquadFilter();
  tone.type='lowpass';tone.frequency.value=9000;tone.Q.value=.45;tone.connect(destination);
  let scrape,decoder,disposed=false,index=0,sequence=0,epoch=-1,lastId=0,lastScrape=-Infinity;
  let plays=0,lastClip=null,bytes=0,decodedBytes=0,scrapeLevel=0,failures=0;
  async function load(){
    while(!disposed && index<HIT_CLIPS.length){
      const file=HIT_CLIPS[index++];
      try{
        const response=await fetch('/assets/impacts/'+file+'.ogg',{signal:abort.signal});
        if(!response.ok)throw Error('Unavailable audio');
        const data=await response.arrayBuffer();
        if(disposed)return;
        const encoded=data.byteLength;
        if(encoded>30000)throw Error('Impact sample too large');
        decoder??=new OfflineAudioContext(1,1,32000);
        const buffer=await decoder.decodeAudioData(data);
        if(disposed)return;
        if(buffer.duration>3||buffer.numberOfChannels!==1)throw Error('Unexpected impact format');
        bytes+=encoded;decodedBytes+=buffer.length*4;buffers.set(file,buffer);
      }catch{if(!disposed)failures++;}
    }
  }
  const ready=Promise.all([load(),load()]).then(()=>{decoder=null;});
  function voice(file,loop=false){
    const source=context.createBufferSource(),gain=context.createGain(),pan=context.createStereoPanner();
    source.buffer=buffers.get(file);source.loop=loop;gain.gain.value=0;
    source.connect(gain);gain.connect(pan);pan.connect(tone);
    const v={source,gain,pan};
    source.onended=()=>{active.delete(v);source.disconnect();pan.disconnect();gain.disconnect();};
    return v;
  }
  function shot(file,volume,pan,rate,delay=0){
    if(!buffers.has(file)||active.size>=LIMIT)return false;
    const v=voice(file);
    v.source.playbackRate.value=rate*(.96+.08*random());
    v.gain.gain.value=volume;v.pan.pan.value=pan;active.add(v);
    v.source.start(context.currentTime+delay);plays++;
    return true;
  }
  function reset(){
    for(const v of active)v.source.stop();
    active.clear();
    if(scrape){scrape.source.stop();scrape=null;}
    scrapeLevel=0;lastId=0;
  }
  function hit(event,inside){
    if(disposed||event.kind==='tyre')return false;
    if(event.id&&event.id<=lastId)return true;
    lastId=event.id||0;
    const speed=event.normalSpeed??12*event.strength;
    const level=(inside?.78:1)*(.12+.62*sat(speed/15)**.72);
    const pan=(event.pan||0)*(inside?.74:.48);
    const major=speed>=9;
    const take=(sequence++)%2;
    const clip=major?'metal-heavy-'+take:speed>3.2?'metal-heavy-'+(take+2):take?'metal-light-6':'metal-light-0';
    if(!shot(clip,level*(major&&take?1.35:.96),pan,major?.94:1.01))return false;
    lastClip=clip;
    if(speed>3.2){
      const hard=event.material==='metal',wood=event.material==='wood';
      const layer=wood?'wood-heavy-2':hard?'metal-light-0':'rock-heavy-0';
      shot(layer,level*.55,pan,.89,.012);
      if(major)shot(wood?'snap-heavy-1':'metal-heavy-3',level*.29,pan*.6,.82,.09+.08*random());
    }
    return true;
  }
  function update(contact,inside){
    if(epoch!==contact.epoch){reset();epoch=contact.epoch;}
    const now=context.currentTime;
    tone.frequency.setTargetAtTime(inside?2400:10500,now,.06);
    const speed=contact.suppressed?0:contact.scrape?.speed||0;
    if(!buffers.has('loop-scrape'))return false;
    if(speed>.5)lastScrape=now;
    if(scrape&&now-lastScrape>.4){scrape.source.stop();scrape=null;}
    if(speed>.5&&!scrape){
      scrape=voice('loop-scrape',true);
      scrape.source.start(now,random()*scrape.source.buffer.duration);
    }
    if(scrape){
      scrapeLevel=sat((speed-.5)/11)*(inside?.26:.47);
      const g=scrape.gain.gain;
      g.cancelScheduledValues(now);g.setTargetAtTime(scrapeLevel,now,speed>.5?.025:.08);
      g.setTargetAtTime(0,now+.18,.065);
      scrape.pan.pan.setTargetAtTime((contact.scrape?.pan||0)*.7,now,.034);
      scrape.source.playbackRate.setTargetAtTime(.61+sat(speed/17)*.65,now,.04);
    }
    return true;
  }
  return {ready,hit,update,reset,
    get state(){return {clips:buffers.size,failures,bytes,decodedBytes,plays,lastClip,voices:active.size,limit:LIMIT,scrapeLevel};},
    dispose(){disposed=true;abort.abort();reset();buffers.clear();tone.disconnect();},
  };
}
