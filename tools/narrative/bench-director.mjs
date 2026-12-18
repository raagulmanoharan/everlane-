// Synthetic CPU probe, not an end-to-end drive. Sample real county points and
// run the actual indexed places and director updates separately, without a
// renderer, audio device, Jolt, network requests, scene actor or user saves.
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {readAtlas} from '../world/read-atlas.mjs';
import {parentDrive} from '../world/drive-path.mjs';
import {World} from '../../src/world.js';
import {createCountyRoute} from '../../src/county-route.js';
import {createPlaces} from '../../src/narrative/places.js';
import {createDirector} from '../../src/narrative/director.js';
import {narrativeFlags} from '../../src/narrative/flags.js';
import {FOLEY,makeFoley} from '../../src/narrative/foley.js';

const label=process.argv[2];
assert(/^[\w-]+$/.test(label ?? ''));
const output=resolve('artifacts/narrative/bench',label);
mkdirSync(output,{recursive:true});
const county=readAtlas(), world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)
});
const path=parentDrive(county,world,'greywater-coast');
const flags=narrativeFlags(new URLSearchParams());
const segments=[];
for (let i=1;i<path.length;i++) {
  const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z;
  const length=Math.hypot(dx,dz);
  if(length>.03 && length<30) segments.push({a,dx,dy:b.y-a.y,dz,length,heading:Math.atan2(-dx,-dz)});
}
assert(segments.length>1000);
function summary(samples) {
  samples.sort();
  const count=samples.length,q=p=>samples[Math.ceil(p*count)-1];
  return {count,mean:samples.reduce((a,b)=>a+b,0)/count,p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),
    over50:samples.reduce((n,v)=>n+(v>50),0)};
}
function probe(rider) {
  const count=(rider?104:7200)*60;
  const frame={dt:1/60,position:{},speed:10,mode:'third-person',active:true,grounded:true,engineOn:true,
    input:true,driving:true,weather:'rain',rain:.83,wetness:.94,daylight:.6};
  let index=0,progress=0,priorPlaces,queries=0,saved='',writes=0;
  const storage={getItem:()=>saved,setItem(key,value){saved=value; writes++;}};
  const heard=[];
  const sound={say(line){heard.push(line.id);},cancel(){}};
  const idle={phase:'idle'},aboard={phase:'riding'},missed={phase:'missed'};
  const passenger={update:f=>f.offer ? (rider ? aboard : missed) : idle};
  const places=createPlaces({world,flags});
  const director=createDirector({flags,storage,passenger,sound,qa:rider});
  if(rider) assert(director.qa.pickup('photographer',places.site('greywater')));
  const contextMs=new Float64Array(count),directorMs=new Float64Array(count);
  const checkpoints=[],slow=[];
  for(let i=0;i<count;i++) {
    let seg=segments[index];
    while(progress>=seg.length) {
      progress-=seg.length;
      index=(index+1)%segments.length;
      seg=segments[index];
    }
    const t=progress/seg.length;
    frame.position.x=seg.a.x+t*seg.dx;
    frame.position.z=seg.a.z+t*seg.dz;
    frame.position.y=seg.a.y+t*seg.dy+.9;
    frame.heading=seg.heading;
    progress+=frame.dt*frame.speed;
    const start=performance.now();
    frame.places=places.update(frame);
    const tick=performance.now();
    director.update(frame);
    const end=performance.now();
    contextMs[i]=tick-start;
    directorMs[i]=end-tick;
    if(end-start>50)slow.push({i,road:frame.places.road,contextMs:contextMs[i],directorMs:directorMs[i]});
    if(frame.places!==priorPlaces) queries++;
    priorPlaces=frame.places;
    if((i+1)%(30*60*60)===0 || i+1===count) {
      director.save();
      // Sample after collection outside the measured intervals. The process
      // includes the atlas, test coordinates, JIT and fixed sample buffers.
      globalThis.gc?.();
      checkpoints.push({seconds:(i+1)/60,roads:director.state.memories.roads.length,
        saveBytes:Buffer.byteLength(saved),postGcHeap:globalThis.gc ? process.memoryUsage().heapUsed : undefined});
    }
  }
  if(rider) assert(heard.includes('B05') && heard.includes('B11'),'expected photographer scheduler to run');
  assert(checkpoints.every(s=>s.roads<=32 && s.saveBytes<65536));
  director.dispose();
  places.dispose();
  return {mode:rider?'seated photographer stub':'ordinary, any offers passed',queries,writes,heard,checkpoints,
    contextMs:summary(contextMs),directorMs:summary(directorMs),slow};
}
// First-use sample synthesis only. Measure allocation and DSP into a typed
// array without implying that Node can time a live Web Audio graph.
function foleyGeneration() {
  const context={createBuffer(channels,length){
    assert.equal(channels,1);
    const samples=new Float32Array(length);
    return {getChannelData:()=>samples};
  }};
  return Object.keys(FOLEY).map(id=>{
    const start=performance.now();
    const buffer=makeFoley(context,id);
    return {id,ms:performance.now()-start,bytes:buffer.getChannelData(0).byteLength};
  });
}
// Actual play starts after terrain has been loaded around the car. Also
// support a cold control to distinguish the first-ever ground query from
// subsequent lazy turnout position queries.
const warm=process.env.BENCH_COLD_GROUND!=='1';
const start=performance.now();
if(warm)world.groundHeightAt(path[0].x,path[0].z);
const terrainSetupMs=performance.now()-start;
const report={label,node:process.version,warm,terrainSetupMs,scope:'Synthetic Greywater coordinates at 10 m/s, 60 Hz. In-memory saves. Timings exclude actual passengers, audio, physics and drawing.',runs:[],foleySynthesis:[]};
for(let i=0;i<3;i++) {
  for (const rider of [false,true]) {
    const run=probe(rider);
    report.runs.push(run);
    console.log(i+1,run.mode,run.directorMs.mean,run.contextMs.mean,run.checkpoints.at(-1));
  }
  report.foleySynthesis.push(foleyGeneration());
}
writeFileSync(resolve(output,'director.json'),JSON.stringify(report,null,2)+'\n');
