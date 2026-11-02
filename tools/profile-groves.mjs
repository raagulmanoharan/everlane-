import {World} from '../src/world.js';
import {writeFileSync,mkdirSync} from 'node:fs';
const seed=[...'evergreen'].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261)|0;
const samples=[];
for(const z of [180,-2000,-4000,-6000,12930]){
 const w=Object.assign(Object.create(World.prototype),{seed,size:64}),cx=Math.round(w.roadCenter(z)/64),cz=Math.round(z/64),trees=[],start=performance.now();
 for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++)trees.push(...w.treesAt(cx+dx,cz+dz));
 const ms=performance.now()-start,core=trees.filter(t=>Math.abs(t.wx-cx*64)<192&&Math.abs(t.wz-cz*64)<192),nearest=core.map(t=>Math.min(...trees.filter(v=>v!==t).map(v=>Math.hypot(t.wx-v.wx,t.wz-v.wz)))).sort((a,b)=>a-b);
 samples.push({z,trees:trees.length,core:core.length,isolatedBeyond10m:nearest.filter(d=>d>10).length,medianNearest:nearest[Math.floor(nearest.length*.5)],placementMs:ms,groveCache:w.groveCache?.size||0});
}
mkdirSync('artifacts/groves',{recursive:true});writeFileSync(`artifacts/groves/${process.env.GROVES_STAGE||'after'}-placement.json`,JSON.stringify(samples,null,2));console.log(JSON.stringify(samples));
