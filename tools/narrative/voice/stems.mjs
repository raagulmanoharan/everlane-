// Offline reference mix only. Reuse the game's actual deterministic DSP.
import {FOLEY,makeFoley} from '../../../src/narrative/foley.js';
import {WeatherSynth} from '../../../src/weather-synthesis.js';
import {LINES,OPENING_LINES} from '../../../src/narrative/lines.js';
import {BEATS,openingCue} from '../../../src/narrative/opening.js';
import {writeFileSync} from 'node:fs';

const which=process.argv[2];
const ctx={createBuffer(_,length,rate){
  const data=new Float32Array(length);
  return {getChannelData:()=>data,rate};
}};
if(which==='clock'){
  // Sample the same clock that owns the dolly, shade and voice in play.
  const fps=24;
  const frames=Array.from({length:BEATS.at(-1)*fps},(_,i)=>{
    const {time,beat,shade,line}=openingCue(i/fps+.00008);
    return {time,beat,shade,line:line?.id};
  });
  console.log(JSON.stringify({fps,frames}));
}else if(which==='inventory'){
  const sounds={};
  for(const id of Object.keys(FOLEY)){
    const buffer=makeFoley(ctx,id);
    sounds[id]={rate:buffer.rate,pan:FOLEY[id].pan,pcm:Buffer.from(buffer.getChannelData().buffer).toString('base64')};
  }
  // ASS uses centiseconds. A spoken thought may span two subtitle cards.
  const captions=[];
  let current;
  for(let i=0;i<BEATS.at(-1)*100;i++){
    const {caption}=openingCue(i/100);
    if(caption && current?.text!==caption){
      current={text:caption,start:i/100};
      captions.push(current);
    }
    if(caption)current.end=(i+1)/100;
    else current=undefined;
  }
  console.log(JSON.stringify({opening:OPENING_LINES,captions,lines:Object.values(LINES).filter(line=>line.recorded),sounds}));
}else{
  const sr=24000,seconds=104;
  const weather=new WeatherSynth(sr,239);
  const left=new Float32Array(240),right=new Float32Array(240),block=new Float32Array(480);
  const pcm=new Float32Array(sr*seconds*2);
  for(let j=-100;j<seconds*100;j++){
    const t=j/100;
    const door=Math.max(0,Math.min(1,(t-13.33)/.9,(18.17-t)/.45));
    weather.set({wind:.28,rain:.52+.06*Math.cos(t*.28),canopy:.17,gloom:.73,door,inside:1});
    weather.process(left,right);
    if(j<0)continue;
    for(let k=0;k<240;k++){block[k*2]=left[k];block[k*2+1]=right[k];}
    pcm.set(block,j*480);
  }
  writeFileSync(1,Buffer.from(pcm.buffer));
}
