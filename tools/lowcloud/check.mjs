// Measure the join in the actual H.264 streams after compression.
// Compare average absolute luma changes with the adjacent quiet frames.
import {execFileSync} from 'node:child_process';
import {statSync} from 'node:fs';
import assert from 'node:assert/strict';
const values=[];
for(const name of ['greywater-rain-mobile.mp4','greywater-rain.mp4']){
  const path='public/assets/ui/'+name;
  const frames=execFileSync('ffmpeg',['-loglevel','error','-threads','2','-i',path,
    '-vf','scale=320:180:flags=area','-f','rawvideo','-pix_fmt','gray','-'],{maxBuffer:16*1024*1024});
  const stride=320*180,n=frames.length/stride;
  assert.equal(n,240);
  const diff=(i,j)=>{
    let d=0;
    for(let k=0;k<stride;k++)d+=Math.abs(frames[i*stride+k]-frames[j*stride+k]);
    return Number((d/stride).toFixed(4));
  };
  const deltas=Array.from({length:n-1},(_,i)=>diff(i,i+1));
  const median=a=>a.toSorted((x,y)=>x-y)[a.length>>1];
  values.push({name,bytes:statSync(path).size,frames:n,loop:diff(n-1,0),
    adjacentMedian:median(deltas.slice(0,14).concat(deltas.slice(-14))),
    maximum:Math.max(...deltas),maximumFrame:1+deltas.indexOf(Math.max(...deltas))});
}
console.log(JSON.stringify(values,null,2));
