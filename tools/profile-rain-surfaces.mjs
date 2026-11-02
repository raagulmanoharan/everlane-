// CPU-only production surface queries. This is not a GPU/FPS benchmark.
import fs from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {createRainSplashes} from '../src/rain-splashes.js';
let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
const world=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64,treeCache:new Map(),buildingCache:new Map()});
const rain=createRainSplashes(world),anchor=new THREE.Vector3(),times=[],spikes=[];let maxQueries=0,coldFirstUpdateMs=0;
try{
 for(let i=0;i<2400;i++){
  const z=180-i*.5;anchor.set(world.roadCenter(z)-1.8,world.roadHeight(z)+.4,z);
  const t=performance.now();rain.update(i/60,anchor,.8);const elapsed=performance.now()-t;if(i===0)coldFirstUpdateMs=elapsed;else times.push(elapsed);if(elapsed>5)spikes.push({update:i,z,ms:elapsed});maxQueries=Math.max(maxQueries,rain.state.surfaceQueries);
 }
 times.sort((a,b)=>a-b);const report={scope:'CPU receiving-surface queries only; no renderer',coldFirstUpdateMs,coldNote:'Fresh prototype World; first query includes lazy authored-site planning, normally prepared beneath game loading. Kept separate, never hidden.',distanceMetres:1199.5,steadyUpdates:times.length,p50Ms:times[Math.floor(times.length*.5)],p95Ms:times[Math.floor(times.length*.95)],p99Ms:times[Math.floor(times.length*.99)],maxMs:times.at(-1),spikes,maxQueries,capacity:rain.state.capacity};
 fs.mkdirSync('artifacts/realism-completion',{recursive:true});fs.writeFileSync('artifacts/realism-completion/rain-cpu.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{rain.dispose();}
