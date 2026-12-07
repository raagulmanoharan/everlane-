import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createJuneChatHandler} from '../api/june-chat.js';
import {synthesizeJune,JUNE_VOICE} from '../server/june-voice.js';
let calls=[],at=10000,voiceFails=false;
const env={JUNE_CHAT_ENABLED:'1',JUNE_VOICE_ENABLED:'1',OPENAI_API_KEY:'test-only'};
const fetchImpl=async(url,o)=>{
 const body=JSON.parse(o.body);calls.push({url,body,signal:o.signal});
 if(url.endsWith('/speech'))return voiceFails?new Response('',{status:503}):new Response(new Uint8Array(512),{headers:{'Content-Type':'audio/mpeg'}});
 return new Response(JSON.stringify({choices:[{message:{content:'A little further, if you have the time.'}}]}));
};
const server=createServer(createJuneChatHandler({env,fetchImpl,now:()=>at}));await new Promise(r=>server.listen(0,'127.0.0.1',r));
const request=body=>fetch('http://127.0.0.1:'+server.address().port,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
try{
 let r=await request({beat:'pickup',context:'riding',scene:{time:'night',weather:'rain',moving:false}});assert.equal(r.status,200);let d=await r.json();assert(d.generated&&d.audio.synthetic&&d.audio.voice==='marin');assert.equal(d.audio.base64.length,684);assert.equal(d.voiceStatus,'ready');
 assert.equal(calls[0].url,'https://api.openai.com/v1/chat/completions');assert.equal(calls[0].body.model,'gpt-4.1-mini');assert(calls[0].body.messages[0].content.includes('night, with rain'));assert(calls[0].body.messages.at(-1).content.includes('Thanks.'));assert.equal(calls[1].body.input,d.reply);assert.equal(calls[1].body.model,JUNE_VOICE.model);assert(!calls[1].body.instructions.includes('Marla'));
 at+=3000;voiceFails=true;r=await request({message:'How far?'});d=await r.json();assert.equal(r.status,200);assert.equal(d.audio,null);assert(d.generated&&d.reply);assert.equal(d.voiceStatus,'unavailable');
 at+=3000;assert.equal((await request({beat:'__proto__'})).status,400);
 const huge=await synthesizeJune('Hi',{env,signal:new AbortController().signal,fetchImpl:async()=>new Response(new Uint8Array(JUNE_VOICE.maxBytes+1),{headers:{'Content-Type':'audio/mpeg'}})});assert.equal(huge,null);
 const wrongType=await synthesizeJune('Hi',{env,signal:new AbortController().signal,fetchImpl:async()=>new Response('bad',{headers:{'Content-Type':'text/plain'}})});assert.equal(wrongType,null);
 console.log('PASS: contextual generated beats, direct provider and expressive voice request, voice failure retains text, invalid beats, bounded audio. Mock provider; no live voice audition.');
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
