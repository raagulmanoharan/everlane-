import {CUTS,DIALOGUE} from './patrol-script.js';

// Add dry, mono takes here when cast recordings are ready. Unassigned lines
// intentionally have only their subtitles and the recorded receiver squelch.
const voices={ferry:null,lights:null,power:null};
const fragments=[
  [4,2.42,'…swell height five feet…'],
  [6.5,2.71,'…swell period fourteen seconds…'],
  [9.25,2.83,'…air temperature fifty-nine degrees…']
];
const effects={cinema:[0,1.45],baths:[1.65,2.08],radio:[12.1,3.52,'…1,014.1 millibars…']};
const reels='/assets/patrol/';

// Both the archival reel and the optional dialogue seek against the film
// clock. Never delay a cut for the network or play a line after its subtitle.
// No polling timers, separate audio context, or sources in an idle county.
export function createPatrolAudio(context,output,{voiceClips=voices,fetcher=globalThis.fetch?.bind(globalThis)}={}){
  let film,bank,echo,fragment=0,failures=0;
  const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  async function read(url,signal,seconds){
    try{
      const response=await fetcher(url,{signal});
      if(!response.ok)throw Error('Missing recording');
      const data=await response.arrayBuffer();
      if(signal.aborted)return;
      if(data.byteLength>500000)throw Error('Recording too large');
      // Resampling at device rate can otherwise quadruple memory on a DAC.
      const decoder=Offline?new Offline(1,1,24000):context;
      const buffer=await decoder.decodeAudioData(data);
      if(buffer.numberOfChannels!==1||buffer.duration>seconds)throw Error('Invalid recording');
      if(!signal.aborted)return buffer;
    }catch{
      if(!signal.aborted)failures++;
    }
  }

  function silence(slot){
    const source=slot?.source;
    if(!source)return;
    source.stop();source.onended=null;source.disconnect();
    slot.filter?.disconnect();slot.source=slot.filter=null;
  }
  function play(slot,buffer,offset,duration){
    silence(slot);
    const source=context.createBufferSource();
    source.buffer=buffer;
    let sink=output;
    if(slot.dispatch){
      const filter=context.createBiquadFilter();
      filter.type='bandpass';filter.frequency.value=1350;filter.Q.value=.52;
      filter.connect(output);slot.filter=filter;sink=filter;
    }
    source.connect(sink);
    source.onended=()=>{
      source.disconnect();
      if(slot.source===source){slot.source=null;slot.filter?.disconnect();slot.filter=null;}
      if(slot===echo)echo=null;
    };
    slot.source=source;
    source.start(0,offset,duration);
  }
  function openFilm(){
    const controller=new AbortController();
    const cues=[{start:0,end:CUTS[11],url:reels+'reel.mp3'}];
    ['ferry','lights','power'].forEach((id,i)=>{
      const [start,end,speaker]=DIALOGUE[i];
      if(voiceClips[id])cues.push({start,end,url:voiceClips[id],dispatch:speaker==='Dispatch'});
    });
    for(const cue of cues){
      read(cue.url,controller.signal,1+cue.end-cue.start).then(buffer=>{cue.buffer=buffer;});
    }
    return {controller,cues};
  }
  function opening(t){
    if(t==null||t>=CUTS[11]){
      if(film){
        film.controller.abort();
        for(const cue of film.cues)silence(cue);
        film=null;
      }
      return;
    }
    film??=openFilm();
    for(const cue of film.cues){
      if(!cue.buffer)continue;
      const offset=t-cue.start,remaining=Math.min(cue.end-t,cue.buffer.duration-offset);
      if(offset<0||remaining<=0){silence(cue);continue;}
      const origin=context.currentTime-offset;
      if(cue.origin!=null&&Math.abs(cue.origin-origin)<.18)continue;
      cue.origin=origin;
      play(cue,cue.buffer,offset,remaining);
    }
  }

  function playEcho(kind){
    if(echo||film)return null;
    const clip=kind==='dispatch'?fragments[fragment]:Object.hasOwn(effects,kind)?effects[kind]:null;
    if(!clip)return null;
    if(kind==='dispatch')fragment=(fragment+1)%fragments.length;
    const [offset,duration,caption]=clip;
    const slot=echo={time:context.currentTime};
    if(!bank){
      const controller=new AbortController();
      bank={controller,ready:read(reels+'patrol.mp3',controller.signal,16)};
    }
    bank.ready.then(buffer=>{
      if(echo!==slot)return;
      // Never let a delayed response trail the player to a different site.
      if(!buffer||context.currentTime-slot.time>.65||context.state!=='running'){
        if(!buffer)bank=null;
        echo=null;
        return;
      }
      play(slot,buffer,offset,duration);
    });
    return caption??null;
  }
  function pause(){
    silence(echo);echo=null;
    if(film)for(const cue of film.cues){silence(cue);cue.origin=null;}
  }
  return {opening,echo:playEcho,pause,
    dispose(){pause();opening(null);bank?.controller.abort();bank=null;},
    get state(){return {playing:film?.cues.filter(c=>c.source).length??0,
      echo:!!echo?.source,reelLoaded:!!film?.cues[0].buffer,failures};}
  };
}
