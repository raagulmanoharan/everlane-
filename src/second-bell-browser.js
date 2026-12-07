import {createSecondBell,secondBellAnchors} from './second-bell-story.js';
const sample='/assets/second-bell/bell.ogg';

export function installSecondBell({world,params}){
 const a=secondBellAnchors(world.authored().plan('echo_underpass'));if(!a)return null;
 const root=document.createElement('aside');root.setAttribute('aria-label','Return Crossing encounter');
 root.style.cssText='position:fixed;z-index:12;bottom:18%;left:0;right:0;text-align:center;color:#eee;pointer-events:none;font:14px system-ui';
 const text=document.createElement('p');text.setAttribute('aria-live','polite');text.style.cssText='display:none;background:#121612e8;color:#f6f6f2;max-width:min(80vw,450px);margin:0 auto 9px;padding:10px 14px;border-radius:5px;line-height:1.45';
 root.append(text);
 const buttons=[];
 const button=(label,click)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.hidden=true;b.style.cssText='pointer-events:auto;margin:4px;padding:9px 14px;background:#171b18e8;color:#f0f0eb;border:1px solid #656b64;border-radius:5px';b.addEventListener('click',click);root.append(b);buttons.push(b);return b;};
 let context,buffer,loading,captionUntil=0,t=0,lastCamera=null,voice=null,disposed=false;
 const unlocked=()=>{
  if(!globalThis.AudioContext||disposed)return;
  try{context??=new AudioContext();void context.resume().catch(()=>{});
   loading??=fetch(sample).then(r=>r.ok?r.arrayBuffer():Promise.reject(Error('Bell sample unavailable'))).then(x=>context.decodeAudioData(x)).then(x=>{buffer=x;}).catch(()=>{});
  }catch{}
 };
 const audible=(event)=>{
  if(!buffer||context?.state!=='running'||!lastCamera)return;
  const now=context.currentTime,src=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain(),pan=context.createStereoPanner();
  const dx=event.position.x-lastCamera.x,dz=event.position.z-lastCamera.z,d=Math.hypot(dx,dz);
  src.buffer=buffer;filter.type='lowpass';filter.frequency.value=event.id==='below'?960:3100;
  pan.pan.value=Math.max(-.62,Math.min(.62,(lastCamera.fx*dz-lastCamera.fz*dx)/Math.max(8,d)));
  gain.gain.value=(event.id==='below'?.44:.68)/Math.max(1,d/15);
  src.connect(filter).connect(gain).connect(pan).connect(context.destination);
  src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect();pan.disconnect();};src.start(now);
 };
 const caption=(value,seconds)=>{text.textContent=value;text.style.display='block';captionUntil=t+seconds;};
 const clear=()=>{if(voice){speechSynthesis.cancel();voice=null;}text.style.display='none';};
 const saveKey='elsewhere.second-bell.v1';
 let saved;try{saved=window.localStorage.getItem(saveKey);}catch{}
 const story=createSecondBell(a,e=>{
  if(e.type==='bell'){if(voice){speechSynthesis.cancel();voice=null;}audible(e);caption(e.id==='above'?'[A bell rings overhead.]':'[A bell answers from below.]',2.5);return;}
  if(e.type==='quiet'){clear();return;}
  caption('June: '+e.text,e.id==='memory'?10:7);
  if(params.get('speech')==='device'&&globalThis.speechSynthesis&&globalThis.SpeechSynthesisUtterance){
   if(voice)speechSynthesis.cancel();voice=new SpeechSynthesisUtterance(e.text);voice.lang='en-GB';voice.rate=.91;voice.volume=.62;
   voice.onend=()=>{voice=null;};speechSynthesis.speak(voice);
  }
 },{saved,persist:phase=>{try{window.localStorage.setItem(saveKey,phase);}catch{}}});
 const lift=button('Offer a lift',()=>{unlocked();story.offerLift();lift.hidden=true;});
 const ask=button('Ask about her father',()=>story.askFather());
 const quiet=button('End the ride here',()=>story.quiet());
 const early=(e)=>{if(e.isTrusted)unlocked();};
 const suspend=()=>{story.suspend();clear();context?.suspend().catch(()=>{});};
 // Stay locked until the first genuine input; load only in this opt-in build.
 window.addEventListener('pointerdown',early,{once:true,capture:true});
 window.addEventListener('keydown',early,{once:true,capture:true});
 const close=()=>{disposed=true;suspend();context?.close().catch(()=>{});root.remove();window.removeEventListener('pointerdown',early,true);window.removeEventListener('keydown',early,true);};
 window.addEventListener('pagehide',close,{once:true});document.body.append(root);
 return {anchors:a,suspend,resume:unlocked,update(dt,p,speed,cam,f,enabled,grounded,calm){
   if(enabled){t+=Math.max(0,Math.min(.1,dt));lastCamera={x:cam.x,z:cam.z,fx:f.x,fz:f.z};}
   if(t>captionUntil||!enabled)text.style.display='none';
   story.update(dt,p,speed,{enabled,grounded,calm});
   const s=story.state;lift.hidden=!enabled||!s.offer;ask.hidden=!enabled||!s.parked||!s.riding||!s.clue||s.asked;quiet.hidden=!enabled||!s.parked||!s.riding;
  },get state(){return {...story.state,bellDecoded:!!buffer};}};
}
