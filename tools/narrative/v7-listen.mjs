// Isolated V7 interview stems for listening and timing reviews. No vehicle,
// weather, output limiter or visuals. Requires Chromium, Playwright and ffmpeg.
// Usage: node tools/narrative/v7-listen.mjs <output directory>
import {createRequire} from 'node:module';
import {mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {openMapHost} from './bench-v3.mjs';
import {score} from '../../src/narrative/v7/score.js';

const out=process.argv[2];
assert.ok(out,'Please provide a destination for the stems.');
mkdirSync(out,{recursive:true});
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const lines=score({first:'Arthur',local:'garden',memory:'rain',lifts:{
  B1:{who:'Arthur',take:'full',at:724},B3:{who:'Clara',take:'full',at:1114}
},cinema:{take:'radio',at:1925}});
const host=await openMapHost();
let browser;
try{
  browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  });
  const page=await browser.newPage();
  await page.goto(host.url);
  for(const [name,cues] of Object.entries({first:['A0'],pier:['B1'],sheet:['B3'],work:['E1'],home:['E3'],bay:['E4','E5']})){
    const section=lines.filter(line=>cues.includes(line.cue));
    const stem=await page.evaluate(async records=>{
      const {createNarrativeSound}=await import('/src/narrative/sound.js');
      const from=records[0].at-.28,rate=24000;
      const offline=new OfflineAudioContext(2,Math.ceil((records.at(-1).end-from+.36)*rate),rate);
      // Offline Web Audio starts suspended by design. Present the active
      // scheduling interface to the dialogue player without a live speaker.
      const context={state:'running',get currentTime(){return offline.currentTime;}};
      for(const k of ['decodeAudioData','createGain','createBufferSource','createStereoPanner','createBiquadFilter'])
        context[k]=offline[k].bind(offline);
      const audio={getBus:()=>({context,destination:offline.destination}),setNarrativeMix(){}};
      const voices=[];
      for(const line of records){
        const voice=createNarrativeSound({app:document.body,audio});
        await voice.prepare(line);
        voice.schedule(line,line.at-from);
        await Promise.resolve();
        if(voice.state.starts!==1||voice.state.failures)throw Error('Cannot schedule '+line.id);
        voices.push(voice);
      }
      const buffer=await offline.startRendering();
      const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
      const pcm=new Int16Array(2*buffer.length);
      let peak=0;
      for(let i=0;i<buffer.length;i++){
        peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
        pcm[2*i]=Math.round(left[i]*32767);
        pcm[2*i+1]=Math.round(right[i]*32767);
      }
      if(peak>1||peak<.02)throw Error('Invalid peak '+peak);
      const array=new Uint8Array(pcm.buffer),parts=[];
      for(let i=0;i<array.length;i+=24576)
        parts.push(btoa(String.fromCharCode(...array.subarray(i,i+24576))));
      return {encoded:parts.join(''),rate,peak,seconds:buffer.duration};
    },section);
    execFileSync('ffmpeg',['-v','error','-f','s16le','-ar',String(stem.rate),'-ac','2','-i','pipe:0',
      '-c:a','libmp3lame','-b:a','96k','-y',join(out,name+'.mp3')],{input:Buffer.from(stem.encoded,'base64')});
    console.log(name,section.length,stem.seconds,stem.peak);
  }
}finally{
  await browser?.close();
  await host.close();
}
