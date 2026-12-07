import {createSecondBell,secondBellAnchors,JUNE_LINES} from './second-bell-story.js';
import {createSecondBellLights} from './second-bell-lights.js';
import {createJunePassenger,JUNE_SEAT} from './second-bell-passenger.js';
const sample='/assets/second-bell/bell.ogg';
const speechRoot='/assets/second-bell/voice/';

export function installSecondBell({world,params,scene,cabin,poseSource,driverX=.4,onRearView}){
 const a=secondBellAnchors(world.authored().plan('echo_underpass'));if(!a)return null;
 const lights=scene?createSecondBellLights(scene,a.under):null;
 const actor=scene&&cabin&&poseSource&&a.bench?createJunePassenger({scene,cabin,poseSource,bench:a.bench}):null;
 const root=document.createElement('aside');root.setAttribute('aria-label','Return Crossing encounter');
 root.style.cssText='position:fixed;z-index:12;bottom:18%;left:0;right:0;text-align:center;color:#eee;pointer-events:none;font:14px system-ui';
 const text=document.createElement('p');text.setAttribute('aria-live','polite');text.style.cssText='display:none;background:#121612e8;color:#f6f6f2;max-width:min(80vw,450px);margin:0 auto 9px;padding:10px 14px;border-radius:5px;line-height:1.45';
 root.append(text);
 const shade=document.createElement('div');shade.setAttribute('aria-hidden','true');
 shade.style.cssText='position:fixed;inset:0;z-index:12;background:#0b0e0d;pointer-events:none;opacity:0;transition:opacity 150ms linear';
 let cut=0,rearLook=false;
 const releaseLook=()=>{if(rearLook){rearLook=false;onRearView?.(null);}};
 const cutTo=fn=>{
  if(cut||!window.matchMedia||window.matchMedia('(prefers-reduced-motion: reduce)').matches){fn();return;}
  shade.style.opacity='1';
  cut=window.setTimeout(()=>{cut=0;try{fn();}finally{shade.style.opacity='0';}},165);
 };
 const buttons=[];
 const button=(label,click)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.hidden=true;b.style.cssText='pointer-events:auto;margin:4px;padding:9px 14px;background:#171b18e8;color:#f0f0eb;border:1px solid #656b64;border-radius:5px';b.addEventListener('click',click);root.append(b);buttons.push(b);return b;};
 const speechMode=params.get('speech')||'recorded',clips=new Map();
 let context,output,buffer,loading,voiceLoading,activeClip,captionUntil=0,t=0,lastCamera=null,voice=null,disposed=false,volume=.7;
 const fetchClip=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Encounter sound unavailable');return context.decodeAudioData(await r.arrayBuffer());};
 const preloadVoice=()=>{
  if(speechMode!=='recorded'||voiceLoading)return;
  const ids=Object.keys(JUNE_LINES);let next=0;
  const lane=async()=>{while(!disposed&&next<ids.length){const id=ids[next++];try{const clip=await fetchClip(speechRoot+id+'.ogg');if(!disposed)clips.set(id,clip);}catch{}}};
  voiceLoading=Promise.all([lane(),lane()]);
 };
 const unlocked=()=>{
  if(!globalThis.AudioContext||disposed)return;
  try{
   if(!context){context=new AudioContext();output=context.createGain();output.gain.value=volume;output.connect(context.destination);}
   void context.resume().catch(()=>{});
   loading??=fetchClip(sample).then(x=>{buffer=x;}).catch(()=>{});
   preloadVoice();
  }catch{}
 };
 const audible=(event)=>{
  if(!buffer||context?.state!=='running'||!lastCamera)return;
  const now=context.currentTime,src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),pan=context.createStereoPanner();
  const dx=event.position.x-lastCamera.x,dz=event.position.z-lastCamera.z,d=Math.hypot(dx,dz);
  src.buffer=buffer;filter.type='lowpass';filter.frequency.value=event.id==='below'?960:3100;
  pan.pan.value=Math.max(-.62,Math.min(.62,(lastCamera.fx*dz-lastCamera.fz*dx)/Math.max(8,d)));
  gain.gain.value=(event.id==='below'?.44:.68)/Math.max(1,d/15);
  src.connect(filter).connect(gain).connect(pan).connect(output);
  src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect();pan.disconnect();};src.start(now);
 };
 const caption=(value,seconds)=>{text.textContent=value;text.style.display='block';captionUntil=t+seconds;};
 const stopVoice=()=>{
  if(voice){speechSynthesis.cancel();voice=null;}
  if(activeClip){try{activeClip.stop();}catch{}activeClip=null;}
 };
 const playVoice=(id)=>{
  const clip=clips.get(id);
  if(!clip||context?.state!=='running'||!output)return false;
  const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),pan=context.createStereoPanner();
  source.buffer=clip;filter.type='lowpass';filter.frequency.value=4550;gain.gain.value=.80;pan.pan.value=driverX>0?-.30:.30;
  source.connect(filter).connect(gain).connect(pan).connect(output);
  source.onended=()=>{if(activeClip===source)activeClip=null;source.disconnect();filter.disconnect();gain.disconnect();pan.disconnect();};
  activeClip=source;source.start();return true;
 };
 const clear=()=>{stopVoice();text.style.display='none';};
 const saveKey='elsewhere.second-bell.v1';
 let saved;try{saved=window.localStorage.getItem(saveKey);}catch{}
 const story=createSecondBell(a,e=>{
  if(e.type==='bell'){stopVoice();audible(e);if(e.id==='below')lights?.play(e.direction);caption(e.id==='above'?'[A bell rings overhead.]':'[A bell answers from below.]',2.5);return;}
  if(e.type==='quiet'){clear();return;}
  caption('June: '+e.text,e.id==='memory'?10:7);
  stopVoice();
  if(speechMode==='recorded')playVoice(e.id);
  if(speechMode==='device'&&globalThis.speechSynthesis&&globalThis.SpeechSynthesisUtterance){
   voice=new SpeechSynthesisUtterance(e.text);voice.lang='en-GB';voice.rate=.91;voice.volume=.62*volume;
   voice.onend=()=>{voice=null;};speechSynthesis.speak(voice);
  }
 },{saved,persist:phase=>{try{window.localStorage.setItem(saveKey,phase);}catch{}}});
 const lift=button('Offer a lift',()=>{unlocked();if(actor&&!actor.state.ready)return;cutTo(()=>story.offerLift());lift.hidden=true;});
 const ask=button('Ask about her father',()=>story.askFather());
 const quiet=button('End the ride here',()=>{releaseLook();cutTo(()=>story.quiet());});
 const look=button('Look in the back seat',()=>{if(!story.state.parked||!story.state.riding)return;
  if(rearLook){releaseLook();return;}
  rearLook=onRearView?.({yaw:JUNE_SEAT.lookYaw,pitch:JUNE_SEAT.lookPitch})===true;
 });
 const early=(e)=>{if(e.isTrusted)unlocked();};
 const suspend=()=>{if(cut){window.clearTimeout(cut);cut=0;}shade.style.opacity='0';releaseLook();story.suspend();clear();context?.suspend().catch(()=>{});};
 // Stay locked until the first genuine input; load only in this opt-in build.
 window.addEventListener('pointerdown',early,{once:true,capture:true});
 window.addEventListener('keydown',early,{once:true,capture:true});
 const close=()=>{disposed=true;suspend();context?.close().catch(()=>{});lights?.dispose();actor?.dispose();root.remove();shade.remove();window.removeEventListener('pointerdown',early,true);window.removeEventListener('keydown',early,true);};
 window.addEventListener('pagehide',close,{once:true});document.body.append(shade,root);
 return {anchors:a,suspend,resume:unlocked,
  setVolume(value){volume=Math.max(0,Math.min(1,Number.isFinite(value)?value:.7));if(output)output.gain.setTargetAtTime(volume,context.currentTime,.06);},
  update(dt,p,speed,cam,f,enabled,grounded,calm){
   if(enabled){t+=Math.max(0,Math.min(.1,dt));lastCamera={x:cam.x,z:cam.z,fx:f.x,fz:f.z};}
   if(t>captionUntil||!enabled)text.style.display='none';
   story.update(dt,p,speed,{enabled,grounded,calm});if(enabled)lights?.update(dt);
   const s=story.state,close=Math.hypot(p.x-a.bay.x,p.z-a.bay.z)<145;
   actor?.update(enabled?dt:0,{riding:s.riding,close,left:s.quiet});
   if(rearLook&&(!enabled||!s.parked||!s.riding))releaseLook();
   look.hidden=!enabled||!s.parked||!s.riding||!actor?.state.ready;
   look.textContent=rearLook?'Look ahead':'Look in the back seat';
   lift.hidden=!enabled||!s.offer||cut!==0||Boolean(actor&&!actor.state.ready);ask.hidden=!enabled||!s.parked||!s.riding||!s.clue||s.asked;quiet.hidden=!enabled||!s.parked||!s.riding;
  },get state(){return {...story.state,passenger:actor?.state??null,bellDecoded:!!buffer,afterimage:lights?.active??false,voiceClips:clips.size,audioState:context?.state??'locked',speaking:!!activeClip||!!voice};}};
}
