// Server-side speech only: the browser downloads a short compressed clip, never
// a speech model or provider credential. No pitch shifting or voice imitation.
export const JUNE_VOICE=Object.freeze({model:'gpt-4o-mini-tts',voice:'marin',format:'mp3',maxBytes:384000,timeoutMs:12000});
export const JUNE_DELIVERY='An adult woman speaking quietly to the driver from the back seat of a rain-soaked car. Natural conversational British English, a warm low register with a slightly dry texture. Understated and thoughtful, with small irregular pauses and gentle changes in emphasis. Let uncertainty sound human. No announcer cadence, no theatrical whisper, no singing, no exaggerated breathiness. Read only the supplied words, without additions.';
export async function synthesizeJune(text,{env,fetchImpl,signal}){
 if(env.JUNE_VOICE_ENABLED!=='1'||!env.OPENAI_API_KEY)return null;
 const abort=AbortSignal.any([signal,AbortSignal.timeout(JUNE_VOICE.timeoutMs)]);
 try{
  const response=await fetchImpl('https://api.openai.com/v1/audio/speech',{method:'POST',signal:abort,headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:JUNE_VOICE.model,voice:JUNE_VOICE.voice,input:text,instructions:JUNE_DELIVERY,response_format:JUNE_VOICE.format})});
  if(!response.ok||!response.headers.get('content-type')?.startsWith('audio/'))return null;
  const size=Number(response.headers.get('content-length')||0);if(size>JUNE_VOICE.maxBytes){await response.body?.cancel();return null;}
  // Bound the stream while reading; content-length may be missing or incorrect.
  let bytes=0;const chunks=[];for await(const chunk of response.body){bytes+=chunk.length;if(bytes>JUNE_VOICE.maxBytes)throw Error('voice size');chunks.push(Buffer.from(chunk));}
  if(bytes<64)return null;
  return {mime:'audio/mpeg',base64:Buffer.concat(chunks).toString('base64'),synthetic:true,voice:JUNE_VOICE.voice};
 }catch{return null;}
}
