import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {countyRailSideRequired,COUNTY_RAIL_CURVATURE} from '../src/county-rail-safety.js';
import {roadCurvature} from '../src/road-guardrails.js';

assert(!countyRailSideRequired({dropNear:1.8,dropFar:2.2}),'a mild straight embankment is not a fenced causeway');
assert(countyRailSideRequired({deck:true,urban:true}),'city bridges retain protection');
assert(countyRailSideRequired({curvature:1/500}),'bends remain guarded even on flat land');
assert(countyRailSideRequired({dropNear:4}),'close steep drops require a barrier');
assert(countyRailSideRequired({dropFar:8}),'longer embankment drops require a barrier');
assert(countyRailSideRequired({water:true}),'water-side ground roads remain protected');
assert(!countyRailSideRequired({urban:true,dropFar:8}),'ordinary city streets retain their separate street-edge treatment');

const atlas=readAtlas(),p=atlas.points;
const point=i=>({x:p[i*8],y:p[i*8+1],z:p[i*8+2]});
const at=(r,i,profiled=false)=>atlas.cellsNear(p[i*8],p[i*8+2],4,false,{profiled}).find(c=>c.edge===r.id&&c.index===i-r.start);
// Detour 5 now bends at the old sample. Keep an equally long survey
// on the open straight 4 km NW in the same basin.
const fixture=atlas.manifest.peninsula
 ? {road:'regional-158/part-4-1',position:[18156.1543,115.9474,-56868.8477]}
 : JSON.parse(fs.readFileSync(new URL('./fixtures/badlands-regression.json',import.meta.url)));
const q=atlas.nearest(fixture.position[0],fixture.position[2],{ground:true,radius:32});
assert.equal(q.edge,fixture.road,'fixture remains on its declared badlands road');
const near=atlas.cellsNear(q.x,q.z,170,false,{profiled:false}).filter(c=>c.edge===q.edge);
assert(near.length>=30,'test a substantial length of the actual straight badland road');
assert(near.every(c=>c.rails.every(v=>!v)),'grade-only rails must be removed from the actual flat badland sides');

const surveyed=new Set(atlas.manifest.peninsula?.changed);
for(const link of atlas.manifest.peninsula?.links||[])surveyed.add(link.id);
let decks=0,bends=0,openings=0,probes=[];
for(const r of atlas.manifest.roads){
 if(r.urban&&r.kind!=='flyover')continue;
 const step=Math.max(1,Math.floor(r.count/3));
 for(let local=2;local<r.count-2;local+=step){
  const i=r.start+local,k=i*8,flags=p[k+6];
  const a=point(i),b=point(i+1),curve=Math.max(roadCurvature(point(i-1),a,b),roadCurvature(a,b,point(i+2)));
  const wanted=flags&4?decks<300:curve>COUNTY_RAIL_CURVATURE?bends<300:(flags&24)&&openings<200;
  if(!wanted)continue;
  const start=process.cpuUsage(),threadStart=process.threadCpuUsage(),wall=performance.now(),c=at(r,i),cpu=process.cpuUsage(start),thread=process.threadCpuUsage(threadStart);
  probes.push({road:r.id,cpuMs:(cpu.user+cpu.system)/1000,threadCPUms:(thread.user+thread.system)/1000,wallMs:performance.now()-wall});
  assert(c,'physical rail cell exists');
  for(let side=0;side<2;side++){
   const open=!!(flags&(side?16:8));
   if(open){assert(!c.rails[side],'actual connection stays open');openings++;}
   else if((flags&4)||curve>COUNTY_RAIL_CURVATURE){
     const outside=p[k+4]*p[k+13]-p[k+5]*p[k+12]>0?0:1;
     if((flags&4)||!surveyed.has(r.id)||outside===side)assert(c.rails[side],'deck and outside bend hazards retain barriers');
   }
  }
  if(flags&4)decks++;else if(curve>COUNTY_RAIL_CURVATURE)bends++;
 }
 if(decks>=300&&bends>=300&&openings>=200)break;
}
assert(decks>=100&&bends>=100&&openings>=50,'cover diverse real decks, curves and connection apertures');
// The per-cell four-metre queries can reach a few segments just outside the
// earlier 170 m circle. Warm these exact query footprints before comparing.
for(const c of near){const r=atlas.roads.get(c.edge);at(r,r.start+c.index,false);}
const before=atlas.railSafety;
for(const c of near){const r=atlas.roads.get(c.edge);at(r,r.start+c.index,true);at(r,r.start+c.index,false);}
assert.equal(atlas.railSafety.terrainProbes,before.terrainProbes,'render/collision/raw cells share cached hazard probes');
assert.equal(atlas.railSafety.bytes,p.length/8,'classification storage is fixed by the finite atlas');

// Measure classification on previously unqueried straight rural stretches;
// deck/bend cases take the fast path and cannot establish terrain-probe cost.
const straight=[];
for(const r of atlas.manifest.roads){
 if(r.urban||r.count<6)continue;
 const i=r.start+Math.floor(r.count*.6),k=i*8;if(p[k+6]&4)continue;
 const a=point(i),b=point(i+1),curve=Math.max(roadCurvature(point(i-1),a,b),roadCurvature(a,b,point(i+2)));
 if(curve>COUNTY_RAIL_CURVATURE)continue;
 const start=process.cpuUsage(),threadStart=process.threadCpuUsage(),wall=performance.now();at(r,i);const cpu=process.cpuUsage(start),thread=process.threadCpuUsage(threadStart);
 straight.push({road:r.id,cpuMs:(cpu.user+cpu.system)/1000,threadCPUms:(thread.user+thread.system)/1000,wallMs:performance.now()-wall});
 if(straight.length===250)break;
}
const summarize=values=>{const cpu=values.map(v=>v.cpuMs).sort((a,b)=>a-b),thread=values.map(v=>v.threadCPUms).sort((a,b)=>a-b),wall=values.map(v=>v.wallMs).sort((a,b)=>a-b);return{queries:values.length,medianCPUms:cpu[Math.floor(cpu.length*.5)],p95CPUms:cpu[Math.floor(cpu.length*.95)],maxCPUms:cpu.at(-1),medianThreadCPUms:thread[Math.floor(thread.length*.5)],p95ThreadCPUms:thread[Math.floor(thread.length*.95)],maxThreadCPUms:thread.at(-1),maxWallMs:wall.at(-1),worst:values.reduce((a,b)=>a.cpuMs>b.cpuMs?a:b)};};
const steps=[];let maximumStepProbes=0,terrainSteps=0;
for(const r of [...atlas.manifest.roads].reverse()){
 if(r.urban||r.count<8)continue;
 const i=r.start+Math.floor(r.count*.45),k=i*8;if(p[k+6]&4)continue;
 const a=point(i),b=point(i+1),curve=Math.max(roadCurvature(point(i-1),a,b),roadCurvature(a,b,point(i+2)));
 if(curve>COUNTY_RAIL_CURVATURE)continue;
 const iterator=atlas.cellItemsNear(p[k],p[k+2],4,false,{profiled:false});
 while(true){
  const probesBefore=atlas.railSafety.terrainProbes,start=process.cpuUsage(),threadStart=process.threadCpuUsage(),wall=performance.now(),next=iterator.next(),cpu=process.cpuUsage(start),thread=process.threadCpuUsage(threadStart);
  const elapsed=performance.now()-wall;if(next.done)break;
  const added=atlas.railSafety.terrainProbes-probesBefore;maximumStepProbes=Math.max(maximumStepProbes,added);
  if(added)terrainSteps++;
  assert(added<=28,'one yielded cell has at most seven cached neighbouring hazard samples, four terrain probes each');
  steps.push({road:next.value.edge,cpuMs:(cpu.user+cpu.system)/1000,threadCPUms:(thread.user+thread.system)/1000,wallMs:elapsed,terrainProbes:added});
 }
 if(steps.length>=1000&&terrainSteps>=100)break;
}
const result={passed:true,atlas:atlas.manifest.sha256,nearBadlandCells:near.length,decks,bends,openings,safety:atlas.railSafety,
 decodeCost:{deckBendQueries:summarize(probes),straightGroundQueries:summarize(straight),iteratorSteps:summarize(steps),iteratorTerrainSteps:summarize(steps.filter(s=>s.terrainProbes>0)),maximumStepProbes},
 note:'Process CPU includes V8 background threads; thread CPU isolates this JS thread. Both timings include spatial query/raw pavement decode as well as rail classification. No browser frame-rate claim'};
console.log(JSON.stringify(result,null,2));
fs.mkdirSync('artifacts/regression',{recursive:true});
fs.writeFileSync('artifacts/regression/county-rail-safety.json',JSON.stringify(result,null,2));
