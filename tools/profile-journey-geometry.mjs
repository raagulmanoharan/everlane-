import fs from 'node:fs';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {buildAuthoredApproaches} from '../src/authored-approaches.js';
import {sitePoint} from '../src/authored-sites.js';
const w=Object.assign(Object.create(World.prototype),{seed:-379914100,size:64});
const material=new THREE.MeshStandardMaterial();Object.assign(w,{pavements:{asphalt:material,concrete:material},vergeMaterial:material,roadsideMetal:material,roadsideLamp:material,buildingKit:{wood:material,brick:material,dark:material,trim:material}});
// Terrain generation runs before approach geometry in the real chunk pipeline.
// Warm planning separately rather than mixing its first-use cost into streaming slices.
const planningStart=performance.now();w.authored().all();w.groundHeightAt(0,-1800);const planningMs=performance.now()-planningStart;
const slices=[],samples=[];for(const p of w.authored().all()){
 const cells=new Map();for(const e of p.journey.edges)for(const q of e.points){const v=sitePoint(p,q.x,q.z),x=Math.floor((v.x+32)/64),z=Math.floor((v.z+32)/64);cells.set(x+','+z,{x:x*64,z:z*64});}
 for(const c of cells.values()){
  // The renderer first samples the 4 m ground grid before adding this tile's road.
  for(let x=c.x-32;x<=c.x+32;x+=4)for(let z=c.z-32;z<=c.z+32;z+=4)w.groundHeightAt(x,z);
  const group=new THREE.Group();group.userData.ownedGeometries=[];const start=performance.now(),task=buildAuthoredApproaches(w,group,c.x,c.z);let result;do{const before=performance.now();result=task.next();slices.push(performance.now()-before);}while(!result.done);const ms=performance.now()-start;samples.push({site:p.id,x:c.x,z:c.z,ms,draws:group.children.length});for(const g of group.userData.ownedGeometries)g.dispose();}
}
const times=samples.map(s=>s.ms).sort((a,b)=>a-b);const sortedSlices=slices.sort((a,b)=>a-b);const report={planningMs,slices:{count:slices.length,p95:sortedSlices[Math.floor(slices.length*.95)],p99:sortedSlices[Math.floor(slices.length*.99)],max:sortedSlices.at(-1)},scope:'CPU geometry preparation without rendering, single host; no GPU/frame-rate claim',tiles:times.length,p50:times[Math.floor(times.length*.5)],p95:times[Math.floor(times.length*.95)],p99:times[Math.floor(times.length*.99)],max:times.at(-1),worst:samples.sort((a,b)=>b.ms-a.ms).slice(0,10)};fs.writeFileSync('artifacts/journey-geometry-profile.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));material.dispose();
