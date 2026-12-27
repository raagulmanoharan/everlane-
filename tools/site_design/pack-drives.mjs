// Run after the physical drive checks, from the repository root.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {sites,keyFor,hz,scales,decodeTrace} from './field-records.js';

const output='docs/art-direction/site-design/replay';
mkdirSync(output,{recursive:true});
let count=0,bytes=0;

// Arrival traces store speed magnitude. Recover the signed speed needed for
// wheel spin from measured translation along the recorded chassis direction.
function encode(frames){
  const previous=scales.map(()=>0);
  return frames.flatMap(({t,position,quaternion,speed},i)=>{
    assert(Math.abs(t-frames[0].t-i/hz)<1e-6,'irregular sampling');
    const before=frames[i-1]||frames[i],after=frames[i+1]||frames[i];
    const [dx,,dz]=after.position.map((v,k)=>v-before.position[k]);
    const [x,y,z,w]=quaternion;
    const reversing=dx*2*(x*z+w*y)+dz*(1-2*(x*x+y*y))>0;
    const values=[...position,...quaternion,reversing?-speed:speed];
    return values.map((v,k)=>{
      const n=Math.round(v*scales[k]),difference=n-previous[k];
      previous[k]=n;
      return difference;
    });
  });
}

for(const site of sites)for(const clip of site.clips){
  if(process.argv.includes('--parking')&&clip!=='parking')continue;
  const crossing=clip==='parking'&&site.id==='echo_underpass';
  const dir=clip==='drive'||clip==='street'?'latest':clip==='approach'?'paths':crossing?'return':'parking';
  const [drive]=JSON.parse(readFileSync(`artifacts/field-drives/${dir}/${site.id}.json`));
  assert.equal(drive.id,site.id);
  // The junction is 60 m from each start. Return Crossing's parking was
  // recorded in its road-to-road run, from first turn through rejoining.
  const source=drive.frames;
  const frames=clip==='approach'?source.slice(0,30*hz+1):crossing?source.slice(94*hz,181*hz+1):source;
  const data=encode(frames);
  const decoded=decodeTrace(data);
  for(const [i,f] of decoded.entries()){
    const original=frames[i];
    assert(f.position.every((v,k)=>Math.abs(v-original.position[k])<.000501));
    assert(Math.abs(Math.abs(f.speed)-original.speed)<.005001);
    assert(f.quaternion.every((v,k)=>Math.abs(v-original.quaternion[k])<.00002));
  }
  const json=JSON.stringify(data)+'\n';
  writeFileSync(output+'/'+keyFor(site,clip)+'.json',json);
  bytes+=json.length;
  count++;
}
console.log('Packed',count,'recordings in',bytes,'bytes.');
