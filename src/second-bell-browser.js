import {createSecondBell,secondBellAnchors,JUNE_LINES} from './second-bell-story.js';
import {createSecondBellLights} from './second-bell-lights.js';
import {createSecondBellFigure} from './second-bell-figure.js';
import {createJuneConversation} from './june-conversation.js';
import {createJuneCurtain} from './june-curtain.js';
import {createJuneDialogue,speechEnvelope} from './june-dialogue.js';
const sample='/assets/second-bell/bell.ogg';
const speechRoot='/assets/second-bell/voice/';

export function installSecondBell({world,params,scene,audio,cockpit,onConversationOpen=()=>{}}){
 const a=secondBellAnchors(world.authored().plan('echo_underpass'));if(!a)return null;
 const lights=scene?createSecondBellLights(scene,a.under):null;
 const curtain=createJuneCurtain();
 const figure=scene?createSecondBellFigure(scene,world,a,{cabin:cockpit?.cabin,door:cockpit?.passengerDoor,onOpacity:curtain.set}):null;
 const root=document.createElement('aside');root.setAttribute('aria-label','Return Crossing encounter');
 root.style.cssText='position:fixed;z-index:12;bottom:18%;left:0;right:0;text-align:center;color:#eee;pointer-events:none;font:14px system-ui';
 const text=document.createElement('p');text.setAttribute('aria-live','polite');text.style.cssText='display:none;background:#121612e8;color:#f6f6f2;max-width:min(80vw,450px);margin:0 auto 9px;padding:10px 14px;border-radius:5px;line-height:1.45';
 root.append(text);
 const serviceNote=document.createElement('small');serviceNote.style.cssText='display:none;color:#c3c9cc;font:11px system-ui;margin:4px auto';root.append(serviceNote);
 const buttons=[];
 const button=(label,click)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.hidden=true;b.style.cssText='pointer-events:auto;margin:4px;padding:9px 14px;background:#171b18e8;color:#f0f0eb;border:1px solid #656b64;border-radius:5px';b.addEventListener('click',click);root.append(b);buttons.push(b);return b;};
 const speechMode=params.get('speech')||'neural',clips=new Map(),dialogue=createJuneDialogue();
 let speechVersion=0,sceneContext={time:'dusk',weather:'rain',moving:false};
 let context,output,buffer,loading,voiceLoading,decoder,activeClip,captionUntil=0,t=0,lastCamera=null,voice=null,disposed=false,volume=.7,nearby=false,decodedBytes=0;
 const abort=new AbortController(),shots=new Set();
 const fetchClip=async url=>{
  const timeout=setTimeout(()=>abort.abort(),8000);
  try{const r=await fetch(url,{signal:abort.signal});if(!r.ok)throw Error('Encounter sound unavailable');const data=await r.arrayBuffer();
   if(data.byteLength>100000)throw Error('Encounter clip byte limit');
   decoder??=new OfflineAudioContext(1,1,24000);const clip=await decoder.decodeAudioData(data);
   if(clip.numberOfChannels!==1||clip.duration>20||decodedBytes+clip.length*4>6*1024*1024)throw Error('Encounter decode limit');
   decodedBytes+=clip.length*4;return clip;
  }finally{clearTimeout(timeout);}
 };
 const preloadVoice=()=>{
  if(speechMode!=='recorded'||voiceLoading)return;
  const ids=Object.keys(JUNE_LINES);let next=0;
  const lane=async()=>{while(!disposed&&next<ids.length){const id=ids[next++];try{const clip=await fetchClip(speechRoot+id+'.ogg?v=2.0.0');if(!disposed)clips.set(id,clip);}catch{}}};
  const face=fetch(speechRoot+'mouth-cues.json?v=2.0.0',{signal:abort.signal}).then(async r=>{
   if(!r.ok)throw Error('Speech cues unavailable');const text=await r.text();if(text.length>40000)throw Error('Speech cue limit');
   const cues=JSON.parse(text);if(!disposed)figure?.setSpeechData(cues);
  }).catch(()=>{});
  voiceLoading=Promise.all([lane(),lane(),face]);
 };
 const unlocked=()=>{
  if(disposed||!nearby)return;
  const bus=audio?.getBus();if(!bus)return;
  context=bus.context;
  if(!output){output=context.createGain();output.gain.value=1;output.connect(bus.destination);}
  loading??=fetchClip(sample).then(x=>{if(!disposed)buffer=x;}).catch(()=>{});
  preloadVoice();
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
  speechVersion++;dialogue.cancel();figure?.stopSpeech();
  if(voice){speechSynthesis.cancel();voice=null;}
  if(activeClip){try{activeClip.stop();}catch{}activeClip=null;}
 };
 const playVoice=(id,clip=clips.get(id),envelope=null)=>{
  if(!clip||context?.state!=='running'||!output)return false;
  const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),pan=context.createStereoPanner();
  source.buffer=clip;filter.type='lowpass';filter.frequency.value=7200;gain.gain.value=.78;pan.pan.value=-.16;
  source.connect(filter).connect(gain).connect(pan).connect(output);
  source.onended=()=>{if(activeClip===source){activeClip=null;figure?.stopSpeech();}source.disconnect();filter.disconnect();gain.disconnect();pan.disconnect();};
  activeClip=source;const start=context.currentTime;if(envelope)figure?.speakEnvelope(envelope,()=>context.currentTime-start);else figure?.speak(id,()=>context.currentTime-start);source.start(start);return true;
 };

 const playGenerated=async(data,version=speechVersion)=>{
  if(!data.audio||disposed||version!==speechVersion)return;
  try{
   const a=data.audio;if(a.mime!=='audio/mpeg'||typeof a.base64!=='string'||a.base64.length>512000)return;
   const raw=atob(a.base64),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
   decoder??=new OfflineAudioContext(1,1,24000);const clip=await decoder.decodeAudioData(bytes.buffer);
   if(disposed||version!==speechVersion||clip.duration>25||clip.numberOfChannels>2||clip.length*clip.numberOfChannels*4>Math.min(5*1024*1024,6*1024*1024-decodedBytes))return;
   playVoice(null,clip,speechEnvelope(clip));
  }catch{/* The generated subtitle remains usable if speech fails. */}
 };
 const clear=()=>{stopVoice();text.style.display='none';serviceNote.style.display='none';};
 const saveKey='elsewhere.second-bell.v1';
 let saved;try{saved=window.localStorage.getItem(saveKey);}catch{}
 const story=createSecondBell(a,e=>{
  if(e.type==='bell'){stopVoice();audible(e);if(e.id==='below')lights?.play(e.direction);caption(e.id==='above'?'[A bell rings overhead.]':'[A bell answers from below.]',2.5);return;}
  if(e.type==='quiet'){clear();return;}
  stopVoice();
  if(speechMode==='neural'){
   const version=speechVersion;
   void dialogue.request({beat:e.id,context:e.id==='pickup'||story.state.riding?'riding':'waiting',scene:sceneContext}).then(data=>{
    if(disposed||version!==speechVersion)return;
    caption('June: '+(data?.reply||e.text),Math.max(7,(data?.reply||e.text).length/15));
    serviceNote.textContent=data?.audio?'AI-generated dialogue and voice':data?'AI-generated dialogue · voice unavailable':'Online dialogue unavailable · subtitles only';serviceNote.style.display='block';
    if(data)void playGenerated(data,version);
   });
   return;
  }
  caption('June: '+e.text,e.id==='memory'?10:7);
  if(speechMode==='recorded')playVoice(e.id);
  if(speechMode==='device'&&globalThis.speechSynthesis&&globalThis.SpeechSynthesisUtterance){
   voice=new SpeechSynthesisUtterance(e.text);voice.lang='en-GB';voice.rate=.91;voice.volume=.62*volume;
   voice.onend=()=>{voice=null;};speechSynthesis.speak(voice);
  }
 },{saved,persist:phase=>{try{window.localStorage.setItem(saveKey,phase);}catch{}}});
 const lift=button('Offer a lift',()=>{if(!story.state.offer)return;stopVoice();unlocked();if(figure?.beginBoarding(()=>story.offerLift())){onConversationOpen();lift.hidden=true;}});
 const ask=button('Ask about her father',()=>story.askFather());
 const quiet=button('End the ride here',()=>{if(!story.state.parked||!story.state.riding)return;stopVoice();if(figure?.beginExit(()=>story.quiet()))onConversationOpen();});
 const conversation=createJuneConversation(root,{
  onOpen:()=>{stopVoice();text.style.display='none';onConversationOpen();},onClose:stopVoice,
  request:async(turn,signal)=>{stopVoice();const abort=()=>dialogue.cancel();signal.addEventListener('abort',abort,{once:true});try{return await dialogue.request({...turn,scene:sceneContext});}finally{signal.removeEventListener('abort',abort);}},
  onReply:data=>{void playGenerated(data);}
 });
 const talk=button('Talk to June',()=>conversation.open(story.state.riding?'riding':'waiting'));
 const early=(e)=>{if(e.isTrusted)unlocked();};
 const suspend=()=>{conversation.close();story.suspend();clear();for(const b of buttons)b.hidden=true;for(const src of shots)src.stop();shots.clear();};
 // Audio only borrows the already-unlocked driving bus near this encounter.
 window.addEventListener('pointerdown',early,{once:true,capture:true});
 window.addEventListener('keydown',early,{once:true,capture:true});
 const close=()=>{disposed=true;abort.abort();suspend();conversation.dispose();dialogue.dispose();output?.disconnect();clips.clear();buffer=null;decoder=null;figure?.dispose();curtain.dispose();lights?.dispose();root.remove();window.removeEventListener('pointerdown',early,true);window.removeEventListener('keydown',early,true);};
 window.addEventListener('pagehide',close,{once:true});document.body.append(root);
 return {anchors:a,suspend,resume:unlocked,get inputActive(){return conversation.isOpen||!!figure?.busy;},get boarding(){return !!figure?.busy;},cancelBoarding(){figure?.cancelBoarding();},
  setVolume(value){volume=Math.max(0,Math.min(1,Number.isFinite(value)?value:.7));/* shared driving master owns the actual gain */},
  update(dt,p,speed,cam,f,enabled,grounded,calm,weather={}){
   sceneContext={time:(weather.daylight??.5)<.12?'night':(weather.daylight??.5)<.45?'dusk':'day',weather:(weather.snowBlend||0)>.5?'snow':(weather.rainIntensity||0)>.05?'rain':'mist',moving:Math.abs(speed)>1};
   nearby=Math.hypot(p.x-a.bay.x,p.z-a.bay.z)<420;if(enabled)unlocked();
   if(enabled){t+=Math.max(0,Math.min(.1,dt));lastCamera={x:cam.x,z:cam.z,fx:f.x,fz:f.z};}
   if(t>captionUntil||!enabled){text.style.display='none';serviceNote.style.display='none';}
   story.update(dt,p,speed,{enabled,grounded,calm});if(enabled)lights?.update(dt);
   const s=story.state;figure?.update(p,s,dt,{enabled,speed});
   if(enabled&&s.nearby&&!s.offer&&t>captionUntil){text.textContent='June is waiting by the turnout. Pull in and stop to offer a lift.';text.style.display='block';}
   lift.hidden=!enabled||!s.offer||!figure?.state.ready||figure?.busy;ask.hidden=!enabled||!s.parked||!s.riding||!s.clue||s.asked;quiet.hidden=!enabled||!s.parked||!s.riding;
   const canTalk=!figure?.busy&&enabled&&grounded&&Math.abs(speed)<.5&&(s.riding||(s.nearby&&Math.hypot(p.x-a.figure.x,p.z-a.figure.z)<16))&&!s.quiet;
   talk.hidden=!canTalk||conversation.isOpen;
   if(figure?.busy){for(const b of buttons)b.hidden=true;text.style.display='none';serviceNote.style.display='none';}
   if(conversation.isOpen){if(!canTalk)conversation.close();else{for(const b of buttons)b.hidden=true;text.style.display='none';serviceNote.style.display='none';}}
  },get state(){return {...story.state,conversation:conversation.state,dialogue:dialogue.state,speechMode,figure:figure?.state,decodedBytes,sharedAudio:true,bellDecoded:!!buffer,afterimage:lights?.active??false,voiceClips:clips.size,audioState:context?.state??'locked',speaking:!!activeClip||!!voice};}};
}
