import {JUNE_SPEECH} from './june-lines.js';

export const JUNE_AUDIO_LIMITS=Object.freeze({compressed:160000,seconds:20,cacheBytes:2*1024*1024,cacheClips:2,queue:3,timeoutMs:8000});
export const JUNE_VOICE_VERSION='qwen-june-a-1';
const root='/assets/second-bell/journey-voice/';

/** One fetch/decode at a time and two LRU clips. Never loads the whole bank. */
export function createJuneVoiceBank({fetchImpl=fetch,decoderFactory=()=>new OfflineAudioContext(1,1,24000)}={}){
 const cache=new Map(),pending=new Map(),queue=[];let bytes=0,decoder=null,active=null,disposed=false,failures=0,loads=0,peakBytes=0;
 const size=b=>b.length*b.numberOfChannels*4;
 async function run(){
  if(active||disposed||!queue.length)return;
  const job=queue.shift(),abort=new AbortController();active={abort,job};
  const timer=setTimeout(()=>abort.abort(),JUNE_AUDIO_LIMITS.timeoutMs);let result=null;
  try{
   const response=await fetchImpl(root+job.id+'.mp3?v='+JUNE_VOICE_VERSION,{signal:abort.signal});
   if(!response.ok)throw Error('Voice asset unavailable');
   if(Number(response.headers.get('content-length'))>JUNE_AUDIO_LIMITS.compressed)throw Error('Voice byte limit');
   const reader=response.body.getReader(),chunks=[];let total=0;
   try{for(;;){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>JUNE_AUDIO_LIMITS.compressed)throw Error('Voice byte limit');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
   if(disposed||abort.signal.aborted)throw Error('Cancelled');
   const data=new Uint8Array(total);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
   decoder??=decoderFactory();const clip=await decoder.decodeAudioData(data.buffer);
   if(disposed||abort.signal.aborted||clip.numberOfChannels!==1||clip.duration>JUNE_AUDIO_LIMITS.seconds||size(clip)>JUNE_AUDIO_LIMITS.cacheBytes)throw Error('Voice decode limit');
   while(cache.size>=JUNE_AUDIO_LIMITS.cacheClips||bytes+size(clip)>JUNE_AUDIO_LIMITS.cacheBytes){const id=cache.keys().next().value;bytes-=size(cache.get(id));cache.delete(id);}
   cache.set(job.id,clip);bytes+=size(clip);peakBytes=Math.max(peakBytes,bytes);loads++;result=clip;
  }catch{if(!disposed)failures++;}
  finally{clearTimeout(timer);pending.delete(job.id);active=null;job.resolve(result);void run();}
 }
 return {
  get(id){
   if(disposed||!Object.hasOwn(JUNE_SPEECH,id))return Promise.resolve(null);
   if(cache.has(id)){const clip=cache.get(id);cache.delete(id);cache.set(id,clip);return Promise.resolve(clip);}
   if(pending.has(id))return pending.get(id);
   if(queue.length>=JUNE_AUDIO_LIMITS.queue)return Promise.resolve(null);
   const promise=new Promise(resolve=>queue.push({id,resolve}));pending.set(id,promise);void run();return promise;
  },
  dispose(){disposed=true;active?.abort.abort();for(const job of queue.splice(0))job.resolve(null);pending.clear();cache.clear();bytes=0;decoder=null;},
  get state(){return {clips:cache.size,bytes,queued:queue.length,inFlight:!!active,loads,failures,peakBytes};}
 };
}

/** One small envelope per playback; silence stays still. No live ML inference. */
export function speechEnvelope(buffer){
 const data=buffer.getChannelData(0),step=Math.max(1,Math.floor(buffer.sampleRate/60)),values=new Float32Array(Math.ceil(data.length/step));
 for(let n=0;n<values.length;n++){let sum=0,count=0;for(let i=n*step;i<Math.min(data.length,(n+1)*step);i+=4){sum+=data[i]*data[i];count++;}values[n]=Math.min(.65,Math.max(0,(Math.sqrt(sum/Math.max(1,count))-.008)*5));}
 return {values,hz:buffer.sampleRate/step};
}
