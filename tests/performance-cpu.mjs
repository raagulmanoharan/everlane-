import * as THREE from 'three';import fs from 'node:fs';
const results={};
for(const [name,path] of [['before','../artifacts/perf-baseline-src/'],['after','../src/']]){
 const {World}=await import(path+'world.js'),{createPhysics}=await import(path+'physics.js');let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
 const w=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64,treeCache:new Map(),buildingCache:new Map()});
 const terrain=[];for(let i=0;i<25;i++){const t=performance.now(),g=w.terrainGeometry(0,180+i*64,64,name==='before'?32:16);terrain.push(performance.now()-t);g.dispose();}
 const physics=await createPhysics(w,w.roadCenter(180)-1.8,180),steps=[];const controls=new Set(['gas']);for(let i=0;i<2400;i++){const t=performance.now();physics.step(1/60,controls);steps.push(performance.now()-t);}physics.dispose();
 const stats=a=>{a.sort((a,b)=>a-b);return{median:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],max:a.at(-1),total:a.reduce((a,b)=>a+b,0)}};
 results[name]={terrainMs:stats(terrain),physicsStepMs:stats(steps)};
}
fs.writeFileSync('artifacts/performance-cpu.json',JSON.stringify(results,null,2));console.log(results);
