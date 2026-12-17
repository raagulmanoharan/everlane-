import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
// The boundary has both passes and independent summits. A perimeter
// mountain range would exceed the low-saddle threshold on every strip.
const atlas=readAtlas(),bounds=atlas.manifest.bounds;
for(const side of ['north','south','east']){
 const peaks=[];
 for(let j=side==='east'?-70000:-30000;j<=(side==='east'?1600:28000);j+=250){
   let peak=-Infinity;
   for(let depth=0;depth<=3200;depth+=100){
     const x=side==='east'?bounds.maxX-depth:j;
     const z=side==='north'?bounds.maxZ-depth:side==='south'?bounds.minZ+depth:j;
     peak=Math.max(peak,atlas.terrainAt(x,z));
   }
   peaks.push(peak);
 }
 const low=peaks.filter(p=>p<620).length/peaks.length;
 const high=peaks.filter(p=>p>1250).length/peaks.length;
 console.log(side,{low,high});
 assert(low>.25&&high>.15,side+' skyline should include low saddles and high crests');
}
// Sample rolling 1 km neighbourhoods, excluding the perimeter, ocean
// centres and outer alpine apron. Protect both valleys and foothills.
const deltas=[];
for(let x=-29600;x<27300;x+=500)for(let z=-69200;z<1000;z+=500){
 if(atlas.terrainAt(x,z)<=0)continue;
 let bottom=Infinity,top=-Infinity;
 for(let u=-500;u<=500;u+=100)for(let v=-500;v<=500;v+=100){
   const y=atlas.terrainAt(x+u,z+v);
   bottom=Math.min(bottom,y);top=Math.max(top,y);
 }
 deltas.push(top-bottom);
}
deltas.sort((a,b)=>a-b);
const median=deltas[deltas.length>>1];
const foothills=deltas.filter(d=>d>150).length/deltas.length;
const lowland=deltas.filter(d=>d<55).length/deltas.length;
console.log({samples:deltas.length,median,foothills,lowland});
assert(median>105&&median<135&&foothills>.25&&lowland>.09,'Lost the transition from lowlands to foothills');
