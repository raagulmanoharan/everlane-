import * as THREE from 'three';
import {createNightLighting} from '../src/night-lighting.js';

// Fixed synthetic CPU workload, not an FPS or hardware GPU benchmark.
const chunks=new Map();
for(let i=0;i<81;i++){
  const buildings=[],streetLamps=[];
  for(let j=0;j<8;j++){
    const x=(i%9-4)*64+j*5,z=(Math.floor(i/9)-4)*64;
    buildings.push({
      id:`${i}:${j}`,type:j%2?'house':'cafe',housing:j%2?{halfWidth:8}:null,
      width:16,depth:12,height:5,x,y:0,z,angle:0,near:12,offset:22,
    });
    streetLamps.push({id:`lamp:${i}:${j}`,headX:x,headY:6,y:0,z,inside:1});
  }
  chunks.set(i,{group:{userData:{buildings,streetLamps}}});
}
const scene=new THREE.Scene(),world={chunks,streamRevision:1};
const lighting=createNightLighting(scene,world),position=new THREE.Vector3();
const weather={daylight:0,mist:.8,elapsed:12};
try{
  for(let i=0;i<30;i++)lighting.update(.21,position,weather);
  const samples=[];
  for(let i=0;i<200;i++){
    position.x=Math.sin(i*.1)*10;
    const start=performance.now();
    lighting.update(.21,position,weather);
    samples.push(performance.now()-start);
  }
  samples.sort((a,b)=>a-b);
  console.log(JSON.stringify({
    workload:'local light selection, unchanged chunk membership; CPU only',
    medianMs:samples[100],p95Ms:samples[190],chunks:chunks.size,
    lights:lighting.state.totalCapacity,samples:samples.length,
  },null,2));
}finally{
  lighting.dispose();
}
