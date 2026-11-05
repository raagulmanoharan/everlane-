import fs from 'node:fs';
import {readAtlas} from './world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createWetRoadMask} from '../src/wet-road-mask.js';
import {warmAuthoredRoads} from '../src/authored-road-surfaces.js';

const dir='artifacts/fidelity-execution-2026-11-04',atlas=readAtlas();
const world=Object.assign(Object.create(World.prototype),{county:atlas,seed:atlas.manifest.seedNumber,route:createCountyRoute(atlas),size:64});
world.authored().all(); // The normal loading screen prepares these immutable plans.
await warmAuthoredRoads(world);
const inputs=JSON.parse(fs.readFileSync(`${dir}/replay-inputs.json`)).inputs,results=[];
for(const id of ['01-city-night','03-highway-exit','04-mountain-viaduct','08-wet-badlands']){
  const input=inputs.find(s=>s.id===id),atoms=[],diagnostics=process.env.MASK_ATOMS?{
    begin:()=>({wall:performance.now(),cpu:process.cpuUsage()}),
    end(mark,phase){const cpu=process.cpuUsage(mark.cpu);atoms.push({phase,wallMs:performance.now()-mark.wall,cpuMs:(cpu.user+cpu.system)/1000});}
  }:null;
  const mask=createWetRoadMask(world,{diagnostics}),runs=[];
  for(const offset of [0,32,64,32,0]){
    atoms.length=0;
    const position={x:input.camera.position[0]+offset,z:input.camera.position[2]},times=[],cpuTimes=[];
    do{const cpu=process.cpuUsage(),start=performance.now();mask.update(position);times.push(performance.now()-start);const used=process.cpuUsage(cpu);cpuTimes.push((used.user+used.system)/1000);}while(mask.state.pending);
    const sorted=times.slice().sort((a,b)=>a-b);
    runs.push({offset,wallMs:times.reduce((s,v)=>s+v,0),cpuMs:cpuTimes.reduce((s,v)=>s+v,0),slices:times.length,medianSliceMs:sorted[Math.floor(sorted.length*.5)],p95SliceMs:sorted[Math.floor((sorted.length-1)*.95)],maxSliceMs:sorted.at(-1),largestSlices:times.map((wallMs,i)=>({wallMs,cpuMs:cpuTimes[i]})).sort((a,b)=>b.wallMs-a.wallMs).slice(0,10),state:mask.state,...(diagnostics?{largestAtoms:atoms.sort((a,b)=>b.wallMs-a.wallMs).slice(0,15)}:{})});
  }
  mask.dispose();results.push({id,runs});
}
fs.mkdirSync(`${dir}/materials`,{recursive:true});
const report={atlasHash:atlas.manifest.sha256,hardwareGpuMeasured:false,scope:'CPU mask preparation only; shared container, warmed authored plans, no GPU texture upload/frame time measured. cpuMs is process-wide and includes concurrent V8 workers; it is not main-thread time. The harness runs slices consecutively without a render loop.',results};
fs.writeFileSync(`${dir}/materials/mask-cpu-${process.env.MASK_ATOMS?'atoms':'final'}.json`,JSON.stringify(report,null,2));
console.log(JSON.stringify(results.map(r=>({id:r.id,runs:r.runs.map(q=>({offset:q.offset,totalMs:q.wallMs,p95Ms:q.p95SliceMs,maxMs:q.maxSliceMs,cells:q.state.cachedCells}))})),null,2));
