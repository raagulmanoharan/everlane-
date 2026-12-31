import {INITIAL_STATIONS,refreshRadioDirectory,scanJourney,radioStorage} from './radio-directory.js';

// This preset occupies the gap between the last world station and the dial wrap.
// Keep it outside the public directory and never resolve or report it there.
const MERE_FM={id:'mere-fm-night-desk',name:'Mere FM',mood:'Night Desk',country:'Mere County',
 dial:107.8,location:[57,-6],url:'/assets/night-desk/episode.mp3',local:true};

function createReceiver(context){
 let node,pending={type:'stop'},disposed=false,status='loading';
 const gain=context.createGain();gain.connect(context.destination);
 const send=data=>{pending=data;node?.port.postMessage(data);};
 const ready=context.audioWorklet.addModule(new URL('./radio-synthesis.js',import.meta.url)).then(()=>{
  if(disposed)return;node=new AudioWorkletNode(context,'everwild-radio-receiver',{numberOfInputs:0,outputChannelCount:[1]});node.connect(gain);node.port.postMessage(pending);status='ready';
 }).catch(()=>{status='unavailable';});
 return{ready,scan:data=>send({type:'scan',...data}),lock:()=>send({type:'lock'}),stop:()=>send({type:'stop'}),setVolume(value){gain.gain.value=value;},get status(){return status;},dispose(){disposed=true;node?.port.postMessage({type:'dispose'});node?.disconnect();gain.disconnect();}};
}

export function createWorldRadio({stations=INITIAL_STATIONS,nightDesk=false,mediaFactory=()=>new Audio(),contextFactory=()=>new(globalThis.AudioContext||globalThis.webkitAudioContext)(),receiverFactory=createReceiver,directory=refreshRadioDirectory,clock=()=>performance.now()/1000,random=Math.random,storage=radioStorage(),autoTick=true,onChange=()=>{}}={}){
 let catalog=stations.map(s=>({...s})),index=0,enabled=false,status='off',generation=0,context,receiver,slots=[],current,tail,timer,disposed=false,directoryStarted=false,directorySource='verified-fallback',apiServer=null,message='';
 if(nightDesk)catalog.unshift({...MERE_FM});
 let volume=1,resumeAt=0;
 let failures=0,lastDirection=1,lastPlan={duration:0,kilometres:0,dialGap:0};const bad=new Set(),listeners=new Set([onChange]);
 try{const id=storage?.getItem('everwild.radio.station');index=Math.max(0,catalog.findIndex(s=>s.id===id));}catch{}
 function emit(){for(const listener of listeners)listener(api.state);}
 function setStatus(next){if(status!==next){status=next;emit();}}
 function stopSlot(slot){if(!slot)return;slot.cleanup?.();slot.cleanup=null;slot.audio.pause();slot.audio.volume=0;slot.audio.removeAttribute('src');slot.audio.load();slot.ready=false;}
 function initialize(){
  if(autoTick&&!timer)timer=setInterval(update,25);
  if(slots.length)return;
  slots=[0,1].map(()=>{const audio=mediaFactory();audio.preload='none';audio.volume=0;return{audio,ready:false};});
  try{context=contextFactory();receiver=receiverFactory(context);receiver?.setVolume?.(volume);}catch{message='Tuning effect unavailable';}
 }
 function refresh(){
  if(!directoryStarted){directoryStarted=true;void directory().then(result=>{
   if(disposed)return;directorySource=result.source;apiServer=result.server;
   const refreshed=new Map(result.stations.map(s=>[s.id,s]));
   // Stable slots and dial positions; directory failures do not shuffle controls.
   catalog=catalog.map(s=>s.local?s:({...s,...(refreshed.get(s.id)||{}),dial:s.dial,available:refreshed.has(s.id)}));emit();
  }).catch(()=>{});}
 }
 function nextIndex(direction){for(let i=1;i<=catalog.length;i++){const candidate=(index+direction*i+catalog.length*2)%catalog.length;if(!bad.has(catalog[candidate].id)&&catalog[candidate].available!==false)return candidate;}return -1;}
 function failure(token,error){
  if(!current||token!==generation||!enabled||disposed)return;
  if(error?.name==='NotAllowedError'){message='Press play to listen';receiver?.stop();stopSlot(current.slot);setStatus('blocked');return;}
  bad.add(catalog[index].id);stopSlot(current.slot);receiver?.stop();
  if(++failures<3&&bad.size<catalog.length){message='No signal · trying next station';begin(nextIndex(lastDirection),lastDirection);}
  else{message='No signal · try another station';current=null;setStatus('no-signal');}
 }
 function begin(next,direction=1){
  if(next<0){off();enabled=true;message='No available station · try again later';setStatus('no-signal');return lastPlan;}
  initialize();const from=enabled?catalog[index]:null,previous=current;
  enabled=true;index=next;lastDirection=direction;const station=catalog[index],now=clock(),token=++generation;
  const slot=slots.find(s=>s!==previous?.slot)||slots[0];stopSlot(slot);
  if(tail&&tail.slot!==previous?.slot)stopSlot(tail.slot);
  tail=previous?.slot.audio.volume>0?{slot:previous.slot,start:now,volume:previous.slot.audio.volume}:null;
  if(previous&&!tail)stopSlot(previous.slot);
  if(!station.local)refresh();
  lastPlan=scanJourney(from,station,direction,random);
  // The local programme has two seconds of lead-in even when tuning from afar.
  if(station.local)lastPlan.duration=Math.min(1.45,lastPlan.duration);
  current={slot,start:now,deadline:now+12,readyAt:0,token,plan:lastPlan,locked:false,reported:false};status='scanning';
  try{storage?.setItem('everwild.radio.station',station.id);}catch{}
  // Resume and play originate in the user's button/key gesture. Broadcast media
  // stays native: routing a non-CORS stream into Web Audio would silently mute it.
  void context?.resume().catch(()=>{});receiver?.scan({duration:lastPlan.duration,seed:Math.floor(random()*4294967295)||1});
  const playing=()=>{if(token!==generation||!enabled)return;slot.ready=true;current.readyAt=clock();};
  const waiting=()=>{if(token!==generation||!enabled||!slot.ready)return;slot.ready=false;current.deadline=clock()+10;if(current.locked){current.locked=false;receiver?.scan({duration:.5,seed:Math.floor(random()*4294967295)||1});setStatus('buffering');}};
  const error=()=>failure(token,slot.audio.error);
  const ended=station.local?()=>{if(token===generation)off();}:error;
  slot.audio.addEventListener('playing',playing);slot.audio.addEventListener('waiting',waiting);slot.audio.addEventListener('error',error);slot.audio.addEventListener('ended',ended);
  slot.cleanup=()=>{slot.audio.removeEventListener('playing',playing);slot.audio.removeEventListener('waiting',waiting);slot.audio.removeEventListener('error',error);slot.audio.removeEventListener('ended',ended);};
  slot.audio.src=station.url;slot.audio.volume=0;
  // Reacquire a little before the last word so the tuning fade never clips it.
  if(station.local&&resumeAt>0)slot.audio.currentTime=Math.max(0,resumeAt-lastPlan.duration);
  resumeAt=0;
  try{Promise.resolve(slot.audio.play()).catch(e=>failure(token,e));}catch(e){failure(token,e);}
  emit();return lastPlan;
 }
 function update(){
  if(disposed)return;const now=clock();
  if(tail){const fade=Math.max(0,1-(now-tail.start)/.18);tail.slot.audio.volume=tail.volume*fade;if(!fade){stopSlot(tail.slot);tail=null;}}
  if(!enabled||!current||status==='blocked'||status==='suspended')return;
  const elapsed=now-current.start,remaining=current.plan.duration-elapsed;
  if(current.slot.ready){
   const capture=Math.max(0,Math.min(1,1-remaining/.38)),warm=Math.min(1,(now-current.readyAt)/.25);
   current.slot.audio.volume=.24*volume*capture*Math.max(0,warm);
   if(remaining<=0&&!current.locked){current.locked=true;receiver?.lock();message='';failures=0;bad.delete(catalog[index].id);catalog[index].available=true;setStatus('live');
    if(apiServer&&!catalog[index].local&&!current.reported){current.reported=true;void fetch(apiServer+'/json/url/'+catalog[index].id,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(3500)}).catch(()=>{});}
   }
  }else{current.slot.audio.volume=0;if(now>current.deadline){failure(current.token,Error('Stream timeout'));return;}if(remaining<=0)setStatus('buffering');}
 }
 function off(){resumeAt=0;generation++;enabled=false;current=null;tail=null;receiver?.stop();for(const slot of slots)stopSlot(slot);clearInterval(timer);timer=null;message='';setStatus('off');}
 function power(){if(disposed)return false;if(enabled&&status!=='blocked'&&status!=='no-signal'&&status!=='suspended')off();else{failures=0;message='';begin(catalog[index].available===false?nextIndex(1):index);}return enabled;}
 function tune(direction=1){if(disposed)return;failures=0;message='';return begin(nextIndex(direction<0?-1:1),direction<0?-1:1);}
 function suspend(){
  if(!enabled||status==='suspended')return;
  if(catalog[index].local&&current)resumeAt=current.slot.audio.currentTime||0;
  generation++;receiver?.stop();for(const slot of slots)stopSlot(slot);current=null;tail=null;clearInterval(timer);timer=null;void context?.suspend().catch(()=>{});setStatus('suspended');
 }
 const api={power,tune,update,off,suspend,setVolume(value){volume=Math.max(0,Math.min(1,Number.isFinite(value)?value:1));receiver?.setVolume?.(volume);for(const slot of slots)slot.audio.volume=Math.min(slot.audio.volume,.24*volume);if(tail)tail.volume=Math.min(tail.volume,.24*volume);},subscribe(listener){listeners.add(listener);listener(api.state);return()=>listeners.delete(listener);},select(i){failures=0;return begin(Math.max(0,Math.min(catalog.length-1,i)));},
  get enabled(){return enabled;},
  get state(){return{enabled,status,message,volume,index,count:catalog.length,station:{...catalog[index]},directorySource,staticStatus:receiver?.status||'idle',scan:{...lastPlan,progress:current?Math.max(0,Math.min(1,(clock()-current.start)/current.plan.duration)):0},activeStreams:slots.filter(s=>!!s.audio.getAttribute('src')).length};},
  dispose(){off();disposed=true;clearInterval(timer);receiver?.dispose();void context?.close().catch(()=>{});listeners.clear();status='disposed';}
 };return api;
}
