import * as THREE from 'three';
import fs from 'node:fs';
import {generateBotanical} from '../src/botanical-geometry.js';
import {variation} from '../src/botanical-plan.js';
const label=process.argv[2]||'candidate';
const {BotanicalBatches}=await import(label==='baseline'?'../artifacts/spawn-baseline-runtime.mjs':'../src/botanical-runtime.js');
const samples=Array.from({length:12},(_,i)=>generateBotanical(variation('Oak Medium',41+i)).foliage);
const scene=new THREE.Scene(),batches=new BotanicalBatches(scene),material=new THREE.MeshStandardMaterial(),handles=[],times=[],events=[];
for(const method of ['optimize','setGeometrySize']){const original=THREE.BatchedMesh.prototype[method];THREE.BatchedMesh.prototype[method]=function(...args){const t=performance.now(),result=original.apply(this,args);events.push({method,ms:performance.now()-t,vertices:this.geometry.attributes.position.count});return result;};}
const matrix=new THREE.Matrix4();
for(let i=0;i<96;i++)handles.push(batches.add(samples[i%12],material,matrix,true));
events.length=0;let peakBytes=batches.bytes,peakBatches=scene.children.length;
for(let i=0;i<576;i++){
 const index=i%handles.length;batches.remove(handles[index]);
 const start=performance.now();handles[index]=batches.add(samples[(i*7+5)%12],material,matrix.makeTranslation(i,0,0),true);times.push(performance.now()-start);
 peakBytes=Math.max(peakBytes,batches.bytes);peakBatches=Math.max(peakBatches,scene.children.length);
}
times.sort((a,b)=>a-b);
const result={label,scenario:'96 unique full Oak Medium crowns, 576 streaming replacements; CPU handoff only, no GPU/FPS claim',count:times.length,p50:times[Math.floor(times.length*.5)],p95:times[Math.floor(times.length*.95)],p99:times[Math.floor(times.length*.99)],max:times.at(-1),over16:times.filter(t=>t>16.67).length,peakBytes,peakBatches,events};
batches.dispose();material.dispose();fs.writeFileSync('artifacts/tree-handoff-'+label+'.json',JSON.stringify(result,null,2));console.log(JSON.stringify({...result,events:events.length}));
