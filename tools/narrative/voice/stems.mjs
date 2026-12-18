// Offline reference mix only. Reuse the game's actual deterministic DSP.
import {FOLEY,makeFoley} from '../../../src/narrative/foley.js';
import {WeatherSynth} from '../../../src/weather-synthesis.js';
import {LINES} from '../../../src/narrative/lines.js';
import {writeFileSync} from 'node:fs';

const which=process.argv[2];
const ctx={createBuffer(_,length,rate){
  const data=new Float32Array(length);
  return {getChannelData:()=>data,rate};
}};
if(which==='inventory'){
  const sounds={};
  for(const id of Object.keys(FOLEY)){
    const buffer=makeFoley(ctx,id);
    sounds[id]={rate:buffer.rate,pan:FOLEY[id].pan,pcm:Buffer.from(buffer.getChannelData().buffer).toString('base64')};
  }
  console.log(JSON.stringify({lines:Object.values(LINES).filter(line=>line.recorded),sounds}));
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
