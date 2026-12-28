// Fast, silent browser integration. Exercise the real media files, MP3 decoder,
// audio graph, dialogue scheduling, caption DOM, mute and interruption. No WebGL.
// The bus is deliberately disconnected from the speakers for this test.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
import {priority,score,speakingRider} from '../src/narrative/v7/score.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const lines=new Map();
const still=process.argv.includes('--still');
if(still){
  const {score:drive,asides}=await import('../src/narrative/still/director.js');
  for(const line of drive.concat(...Object.values(asides))){
    if(line.text)lines.set(line.id,{...line,duration:line.seconds,rider:!!line.seated});
  }
  assert.equal(lines.size,100);
}else{
  for(const local of ['station','west','port','town','hill','garden'])
    for(const memory of priority)
      for(const first of ['Arthur','Clara'])
        for(const take of ['radio','full']){
          const cues=score({local,memory,first,lifts:{B1:{who:first,take,at:810}},
            cinema:{take:take==='radio'?'radio':'field',at:1925}});
          for(const line of cues)lines.set(line.id,{...line,rider:!!speakingRider(line)});
        }
  assert.equal(lines.size,200);
}

const host=await openMapHost();
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--autoplay-policy=no-user-gesture-required']});
  const page=await browser.newPage();
  await page.goto(host.url);
  const result=await page.evaluate(async lines=>{
    const {createNarrativeSound}=await import('/src/narrative/sound.js');
    const context=new AudioContext();
    await context.resume();
    const destination=context.createGain();
    const audio={getBus:()=>({context,destination}),setNarrativeMix(){}};
    const sound=createNarrativeSound({app:document.body,audio});
    let maxDelta=0,minGap=Infinity,requests=0,jaws=0;
    const decode=context.decodeAudioData.bind(context);
    let decoded;
    context.decodeAudioData=async bytes=>{
      requests++;
      const buffer=await decode(bytes);
      decoded=buffer.duration;
      return buffer;
    };
    for(const line of lines){
      await sound.prepare(line);
      if(sound.state.failures)throw Error('failed to decode '+line.id);
      maxDelta=Math.max(maxDelta,Math.abs(line.duration-decoded));
      minGap=Math.min(minGap,line.seconds-decoded);
      sound.schedule(line,.08);
      await Promise.resolve();
      sound.say(line.captionSeconds?{...line,seconds:line.captionSeconds}:line);
      const caption=document.querySelector('.story-voice');
      if(caption.hidden||caption.firstChild.textContent!==line.role||caption.lastChild.textContent!==line.text)
        throw Error('caption '+line.id);
      if(line.rider){
        if(!Number.isFinite(sound.speechLevel))throw Error('no jaw envelope '+line.id);
        jaws++;
      }
      if(line.captionSeconds){
        sound.update(line.seconds-.01);
        if(caption.hidden)throw Error('premature caption end '+line.id);
        sound.update(line.captionSeconds-line.seconds);
        if(caption.hidden)throw Error('missing reading time '+line.id);
        sound.update(.02);
      }else sound.update(line.seconds+.01);
      if(!caption.hidden)throw Error('overhang '+line.id);
    }
    const starts=sound.state.starts;
    const line=lines.find(l=>l.id==='E5-02'||l.id==='m094');
    await sound.prepare(line);
    sound.schedule(line,1);
    await Promise.resolve();
    sound.stop();
    await sound.prepare(line);
    sound.say(line,'dialogue',.33);
    if(sound.state.caption!==line.text)throw Error('resume');
    sound.stop();
    sound.setVolume('dialogue',0);
    const before=requests;
    sound.say(line);
    if(sound.state.caption!==line.text||requests!==before)throw Error('mute');
    sound.dispose();
    const absent=createNarrativeSound({app:document.body,audio,fetcher:async()=>new Response(null,{status:404})});
    await absent.prepare(line);
    absent.say(line);
    if(absent.state.caption!==line.text||absent.state.starts||absent.state.failures!==1)throw Error('missing');
    absent.dispose();
    await context.close();
    return {starts,maxDelta,minGap,jaws,interrupted:true,muted:true,missing:true};
  },[...lines.values()]);
  console.log(JSON.stringify(result));
  assert.equal(result.starts,lines.size);
  assert.ok(result.maxDelta<.05);
  // Still uses gapless PCM lengths. The pauses between turns are external.
  if(still)assert.ok(result.minGap>-.001);
  else assert.ok(result.minGap>0);
  assert.equal(result.jaws,[...lines.values()].filter(l=>l.rider).length);
}finally{
  await browser?.close();
  await host.close();
}
