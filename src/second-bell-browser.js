import {createSecondBell,secondBellAnchors} from './second-bell-story.js';
import {createSecondBellLights} from './second-bell-lights.js';
import {createSecondBellFigure} from './second-bell-figure.js';
import {createJuneCurtain} from './june-curtain.js';
import {createJuneJourney} from './june-journey.js';
import {createJuneVoiceBank,speechEnvelope} from './june-voice-bank.js';
const sample='/assets/second-bell/bell.ogg';

export function installSecondBell({world,params,scene,audio,cockpit,onTransition=()=>{}}){
 const a=secondBellAnchors(world.authored().plan('echo_underpass'));if(!a)return null;
 const lights=scene?createSecondBellLights(scene,a.under):null;
 const curtain=createJuneCurtain();
 const figure=scene?createSecondBellFigure(scene,world,a,{cabin:cockpit?.cabin,door:cockpit?.passengerDoor,onOpacity:curtain.set}):null;
 const root=document.createElement('aside');root.setAttribute('aria-label','Return Crossing encounter');
 root.style.cssText='position:fixed;z-index:12;bottom:clamp(36px,8vh,86px);left:0;right:0;text-align:center;pointer-events:none;font:14px system-ui';
 const text=document.createElement('p');text.dataset.juneSubtitle='';text.setAttribute('aria-live','polite');text.setAttribute('aria-atomic','true');
 text.style.cssText='display:none;color:#f3d778;max-width:min(80vw,64ch);margin:0 auto 9px;padding:3px 12px;font:500 clamp(12px,1vw,14px)/1.5 system-ui;text-shadow:0 1px 2px #000,0 0 6px #000,0 0 12px #0009;text-wrap:pretty';
 root.append(text);
 const buttons=[];
 const button=(label,click)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.hidden=true;b.style.cssText='pointer-events:auto;margin:4px;padding:9px 14px;background:#171b18e8;color:#f0f0eb;border:1px solid #656b64;border-radius:5px';b.addEventListener('click',click);root.append(b);buttons.push(b);return b;};
 const speechMode=params.get('speech')==='off'?'subtitles':'journey',voiceBank=createJuneVoiceBank();
 let speechVersion=0,sceneContext={time:'dusk',weather:'rain',moving:false},playbackEnabled=false;
 let context,output,buffer,loading,activeClip,activeBytes=0,pendingVoice=false,captionUntil=0,t=0,lastCamera=null,disposed=false,nearby=false,decodedBytes=0;
 const abort=new AbortController(),shots=new Set();
 const fetchBell=async()=>{
  const timeout=setTimeout(()=>abort.abort(),8000);
  try{const r=await fetch(sample,{signal:abort.signal});if(!r.ok)throw Error('Encounter sound unavailable');const data=await r.arrayBuffer();
   if(data.byteLength>100000)throw Error('Encounter clip byte limit');
   const clip=await new OfflineAudioContext(1,1,24000).decodeAudioData(data);
   if(clip.numberOfChannels!==1||clip.duration>3)throw Error('Encounter decode limit');
   decodedBytes=clip.length*4;return clip;
  }finally{clearTimeout(timeout);}
 };
 const unlocked=()=>{
  if(disposed||!nearby)return;
  const bus=audio?.getBus();if(!bus)return;
  context=bus.context;
  if(!output){output=context.createGain();output.gain.value=1;output.connect(bus.destination);}
  loading??=fetchBell().then(x=>{if(!disposed)buffer=x;}).catch(()=>{});
 };
 const audible=(event)=>{
  if(!buffer||context?.state!=='running'||!lastCamera||shots.size>=2)return;
  const now=context.currentTime,src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),pan=context.createStereoPanner();
  const dx=event.position.x-lastCamera.x,dz=event.position.z-lastCamera.z,d=Math.hypot(dx,dz);
  src.buffer=buffer;filter.type='lowpass';filter.frequency.value=event.id==='below'?960:3100;
  pan.pan.value=Math.max(-.62,Math.min(.62,(lastCamera.fx*dz-lastCamera.fz*dx)/Math.max(8,d)));
  gain.gain.value=(event.id==='below'?.44:.68)/Math.max(1,d/15);
  src.connect(filter).connect(gain).connect(pan).connect(output);
  shots.add(src);src.onended=()=>{shots.delete(src);src.disconnect();filter.disconnect();gain.disconnect();pan.disconnect();};src.start(now);
 };
 const caption=(value,seconds)=>{text.textContent=value;text.style.display='block';captionUntil=t+seconds;};
 const stopVoice=()=>{
  speechVersion++;pendingVoice=false;figure?.stopSpeech();
  if(activeClip){const old=activeClip;activeClip=null;activeBytes=0;try{old.stop();}catch{}}
 };
 const playVoice=clip=>{
  if(!clip||context?.state!=='running'||!output)return false;
  const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),pan=context.createStereoPanner();
  source.buffer=clip;filter.type='lowpass';filter.frequency.value=9500;gain.gain.value=.78;pan.pan.value=-.16;
  source.connect(filter).connect(gain).connect(pan).connect(output);
  source.onended=()=>{if(activeClip===source){activeClip=null;activeBytes=0;figure?.stopSpeech();}source.disconnect();filter.disconnect();gain.disconnect();pan.disconnect();};
  activeClip=source;activeBytes=clip.length*4;const start=context.currentTime;figure?.speakEnvelope(speechEnvelope(clip),()=>context.currentTime-start);source.start(start);return true;
 };
 const clear=()=>{stopVoice();text.style.display='none';};
 const recentKey='elsewhere.june.recent.v1';let recent=[];
 try{recent=JSON.parse(window.localStorage.getItem(recentKey)||'[]');}catch{}
 const director=createJuneJourney({saved:recent,persist:ids=>{try{window.localStorage.setItem(recentKey,JSON.stringify(ids));}catch{}},emit:entry=>{
  stopVoice();const version=speechVersion;
  caption('June: '+entry.text,Math.max(7,entry.text.length/15));
  if(speechMode==='subtitles')return;
  pendingVoice=true;
  void voiceBank.get(entry.id).then(clip=>{
   if(disposed||version!==speechVersion)return;
   pendingVoice=false;
   if(!playbackEnabled)return;
   if(clip&&playVoice(clip))caption('June: '+entry.text,clip.duration+.8);
  });
 }});
 const saveKey='elsewhere.second-bell.v1';
 let saved;try{saved=window.localStorage.getItem(saveKey);}catch{}
 const story=createSecondBell(a,e=>{
  if(e.type==='bell'){stopVoice();director.interrupt();audible(e);if(e.id==='below')lights?.play(e.direction);caption(e.id==='above'?'[A bell rings overhead.]':'[A bell answers from below.]',2.5);return;}
  if(e.type==='quiet'){clear();director.interrupt();return;}
  director.beat(e.id);
 },{saved,persist:phase=>{try{window.localStorage.setItem(saveKey,phase);}catch{}}});
 const lift=button('Offer a lift',()=>{if(!story.state.offer)return;stopVoice();unlocked();if(figure?.beginBoarding(()=>story.offerLift())){onTransition();lift.hidden=true;}});
 const quiet=button('End the ride here',()=>{if(!story.state.parked||!story.state.riding)return;stopVoice();if(figure?.beginExit(()=>story.quiet()))onTransition();});
 const early=(e)=>{if(e.isTrusted)unlocked();};
 const suspend=()=>{playbackEnabled=false;story.suspend();director.interrupt();clear();for(const b of buttons)b.hidden=true;for(const src of shots)src.stop();shots.clear();};
 // Audio only borrows the already-unlocked driving bus near this encounter.
 window.addEventListener('pointerdown',early,{once:true,capture:true});
 window.addEventListener('keydown',early,{once:true,capture:true});
 const close=()=>{disposed=true;abort.abort();suspend();voiceBank.dispose();output?.disconnect();buffer=null;figure?.dispose();curtain.dispose();lights?.dispose();root.remove();window.removeEventListener('pointerdown',early,true);window.removeEventListener('keydown',early,true);};
 window.addEventListener('pagehide',close,{once:true});document.body.append(root);
 return {anchors:a,suspend,resume:unlocked,get inputActive(){return !!figure?.busy;},get boarding(){return !!figure?.busy;},cancelBoarding(){figure?.cancelBoarding();},
  setVolume(){/* shared driving master owns the gain */},
  update(dt,p,speed,cam,f,enabled,grounded,calm,weather={}){
   sceneContext={time:(weather.daylight??.5)<.12?'night':(weather.daylight??.5)<.45?'dusk':'day',weather:(weather.snowBlend||0)>.5?'snow':(weather.rainIntensity||0)>.05?'rain':'mist',moving:Math.abs(speed)>1};
   // Ordinary steering/braking should not cut off a sentence. New reflections
   // wait for calm driving; losing ground contact or pausing interrupts playback.
   const canPlay=enabled&&grounded;
   if(!canPlay&&playbackEnabled){stopVoice();director.interrupt();text.style.display='none';}
   playbackEnabled=canPlay;
   nearby=Math.hypot(p.x-a.bay.x,p.z-a.bay.z)<420;if(enabled)unlocked();
   if(enabled){t+=Math.max(0,Math.min(.1,dt));lastCamera={x:cam.x,z:cam.z,fx:f.x,fz:f.z};}
   if(t>captionUntil||!enabled){text.style.display='none';}
   story.update(dt,p,speed,{enabled,grounded,calm});if(enabled)lights?.update(dt);
   const s=story.state;figure?.update(p,s,dt,{enabled,speed});
   if(enabled&&s.nearby&&!s.offer&&t>captionUntil){text.textContent='June is waiting by the turnout. Pull in and stop to offer a lift.';text.style.display='block';}
   lift.hidden=!enabled||!s.offer||!figure?.state.ready||figure?.busy;quiet.hidden=!enabled||!s.parked||!s.riding;
   if(figure?.busy){for(const b of buttons)b.hidden=true;text.style.display='none';}
   director.update(dt,{enabled:enabled&&!figure?.busy,riding:s.riding,quiet:s.quiet,grounded,calm:calm||Math.abs(speed)<.5,speed,busy:pendingVoice||!!activeClip||t<captionUntil,nearCrossing:Math.hypot(p.x-a.under.x,p.z-a.under.z)<185,...sceneContext});
  },get state(){return {...story.state,journey:director.state,speechMode,figure:figure?.state,decodedBytes:decodedBytes+voiceBank.state.bytes+activeBytes,voiceBank:voiceBank.state,sharedAudio:true,bellDecoded:!!buffer,afterimage:lights?.active??false,voiceClips:voiceBank.state.clips,audioState:context?.state??'locked',speaking:!!activeClip,pendingVoice};}};
}
