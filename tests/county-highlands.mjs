import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyHighlands,countyExteriorDistance,extendCountyEdgeSlope,COUNTY_HIGHLANDS} from '../src/county-highlands.js';

const atlas=readAtlas(),bounds=atlas.manifest.bounds,highlands=createCountyHighlands(atlas.manifest.seedNumber,bounds),join=[];
let maxJoinStep=0,maxSlopeMismatch=0;
for(let i=0;i<320;i++)for(const side of ['north','south','east','west']){
 const t=(i+.5)/320,x=side==='east'?bounds.maxX:side==='west'?bounds.minX:bounds.minX+(bounds.maxX-bounds.minX)*t,z=side==='north'?bounds.maxZ:side==='south'?bounds.minZ:bounds.minZ+(bounds.maxZ-bounds.minZ)*t;
 const nx=side==='east'?1:side==='west'?-1:0,nz=side==='north'?1:side==='south'?-1:0,e=.01;
 const a=atlas.terrainAt(x-nx*e,z-nz*e),b=atlas.terrainAt(x,z),c=atlas.terrainAt(x+nx*e,z+nz*e),step=Math.max(Math.abs(a-b),Math.abs(c-b)),slopeMismatch=Math.abs((b-a)/e-(c-b)/e);
 maxJoinStep=Math.max(maxJoinStep,step);maxSlopeMismatch=Math.max(maxSlopeMismatch,slopeMismatch);
 if(slopeMismatch>.05)join.push({side,x,z,step,slopeMismatch});
 assert(step<.05,`${side} boundary must not step at ${x},${z}`);
}
assert(maxSlopeMismatch<.01,'the full terrain derivative must continue across the county boundary');
// The finite continuation's derivative starts at the real edge gradient.
for(const d of [0,.001,.1,100,2048,10000,100000]){
 const h=extendCountyEdgeSlope(bounds.maxX+d,0,100,.2,0,bounds);
 assert(Number.isFinite(h)&&Math.abs(h-100)<=.2*COUNTY_HIGHLANDS.edgeSlopeReach/Math.E+.001);
 if(d===0)assert.equal(h,100);
}
let roadSamples=0,maxNatural=-Infinity;
for(const r of atlas.manifest.roads)for(let i=r.start;i<r.start+r.count;i++){
 const k=i*8,x=atlas.points[k],z=atlas.points[k+2],h=atlas.terrainAt(x,z);
 assert.equal(countyExteriorDistance(x,z,bounds),0,'every admitted road remains inside the unchanged county');
 assert(h<COUNTY_HIGHLANDS.start,`${r.id} road terrain must remain below the independent massif gate`);
 assert.equal(highlands(x,z,h),h,'lowland elevations must stay exactly unchanged, not approximately');
 maxNatural=Math.max(maxNatural,h);roadSamples++;
}
const columns=[];
for(const x of [-30000,-26000,-22000,-18000,-14000,-10000]){
 const samples=[11000,14000,17000,20000,23000,26000].map(z=>atlas.terrainAt(x,z)),range=Math.max(...samples)-Math.min(...samples);
 assert(range>500,'outside terrain must vary in both dimensions instead of extruding the atlas edge');columns.push({x,range,samples});
}
const durations=[],startedCpu=process.threadCpuUsage(),startedWall=performance.now();let maxFieldStep=0;
for(let i=0;i<512;i++){
 const start=performance.now(),cpu=process.threadCpuUsage();
 for(let k=0;k<16;k++){
  const x=-32000+((i*16+k)*137.21)%64000,z=7000+((i*16+k)*387.17)%40000,h=atlas.terrainAt(x,z);
  assert(Number.isFinite(h)&&h>-200&&h<8000);maxFieldStep=Math.max(maxFieldStep,Math.abs(atlas.terrainAt(x+.001,z)-h));
 }
 const used=process.threadCpuUsage(cpu);durations.push({wallMs:performance.now()-start,cpuMs:(used.user+used.system)/1000});
}
assert(maxFieldStep<.03,'the exterior field must be continuous, without noisy height jumps');
const aggregateCpu=process.threadCpuUsage(startedCpu),aggregateMs=performance.now()-startedWall;
function geometry(segments){const g=new THREE.PlaneGeometry(65536,65536,segments,segments);g.setAttribute('mountainConcavity',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count),1));const result={vertices:g.attributes.position.count,triangles:g.index.count/3,indexType:g.index.array.constructor.name,bytes:Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+g.index.array.byteLength};g.dispose();return result;}
const before=geometry(192),after=geometry(256),sorted=k=>durations.map(v=>v[k]).sort((a,b)=>a-b),cpu=sorted('cpuMs'),wall=sorted('wallMs');
const report={passed:true,roadHash:atlas.manifest.sha256,roadSamples,maxNatural,joins:{samples:1280,maxJoinStep,maxSlopeMismatch,outliers:join},columns,maxFieldStep,geometry:{before,after,addedTriangles:after.triangles-before.triangles,addedBytesForTwoBuffers:(after.bytes-before.bytes)*2},cold16VertexPairs:{samples:durations.length,aggregateCpuMs:(aggregateCpu.user+aggregateCpu.system)/1000,aggregateWallMs:aggregateMs,cpuMs:{median:cpu[256],p95:cpu[Math.floor(512*.95)],max:cpu.at(-1)},wallMs:{median:wall[256],p95:wall[Math.floor(512*.95)],max:wall.at(-1)},note:'Each sample includes 16 terrain evaluations plus 16 continuity neighbours; isolated JS CPU, not browser frame/GPU performance. Per-slice CPU clock is quantized; aggregate CPU is the more stable cost measurement.'},visualGate:'Actual 06 screenshot still required'};
fs.writeFileSync('artifacts/fidelity-execution-2026-11-04/terrain-highlands-tests.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
