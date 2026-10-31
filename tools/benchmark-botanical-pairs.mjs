import {createHash} from 'node:crypto';
import {generateBotanical} from '../src/botanical-geometry.js';
import {variation} from '../src/botanical-plan.js';

// Measures worker-side geometry creation, not rendering or frame rate.
const presets=['Oak Small','Oak Medium','Oak Large','Ash Small','Ash Medium','Aspen Medium','Pine Medium','Pine Large'];
const options=presets.map((preset,i)=>variation(preset,41+i));
const mode=process.argv[2]||'separate';
if(!['separate','paired'].includes(mode))throw new Error('Expected separate or paired');
function run(){
 const digest=createHash('sha256');
 for(const option of options){
  const pair=mode==='paired'?generateBotanical(option,'both'):{full:generateBotanical(option,'full'),far:generateBotanical(option,'far')};
  for(const detail of ['full','far'])for(const part of ['bark','foliage'])for(const attribute of ['position','normal','uv','index']){
   const data=pair[detail][part][attribute];digest.update(Buffer.from(data.buffer,data.byteOffset,data.byteLength));
  }
 }
 return digest.digest('hex');
}
run();const times=[];let checksum;
for(let i=0;i<3;i++){const start=performance.now();checksum=run();times.push(performance.now()-start);}
times.sort((a,b)=>a-b);console.log(JSON.stringify({mode,trees:options.length,runs:times.length,medianMs:times[1],minMs:times[0],maxMs:times[2],checksum}));
