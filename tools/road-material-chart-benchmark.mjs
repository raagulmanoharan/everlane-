// CPU-only bounded chart preparation; does not launch a browser or change assets.
import {readAtlas} from './world/read-atlas.mjs';
import {prepareJunctionMaterialChart,junctionMaterialParameters,roadMaterialChartState} from '../src/surfaces.js';
const atlas=readAtlas(),main=atlas.roads.get('valley--24-3/turn-0-2');
const largest=[...atlas.roads.values()].filter(r=>r.junction).sort((a,b)=>b.count-a.count).slice(0,3);
const cases=[main,...largest],results=[];
for(const road of cases){
 const first=[...atlas.cellItemsForRoad(road.id,{profiled:false})].find(c=>c.markingPoints);if(!first)continue;
 for(const cache of ['cold-cell-cache','warm-cell-cache']){
  if(cache==='cold-cell-cache')atlas.clear();
  const county={points:atlas.points,roads:atlas.roads,cellItemsForRoad:atlas.cellItemsForRoad};
  const iterator=prepareJunctionMaterialChart(county,first),steps=[];
  for(;;){const cpu=process.cpuUsage(),start=performance.now(),next=iterator.next(),wall=performance.now()-start,used=process.cpuUsage(cpu);steps.push({wallMs:wall,processCpuMs:(used.user+used.system)/1000});if(next.done)break;await new Promise(r=>setImmediate(r));}
  const cpu=process.cpuUsage(),start=performance.now();let vertices=0;const vertexCells=[];
  for(const cell of atlas.cellItemsForRoad(road.id,{profiled:false})){
   const start=performance.now(),cpu=process.cpuUsage();let count=0;
   for(const p of (cell.pavement||[cell.points]).flat()){junctionMaterialParameters(county,cell,p[0],p[2]);vertices++;count++;}
   const used=process.cpuUsage(cpu);vertexCells.push({id:cell.id,vertices:count,wallMs:performance.now()-start,processCpuMs:(used.user+used.system)/1000});
  }
  const vertexWallMs=performance.now()-start,used=process.cpuUsage(cpu);
  results.push({road:road.id,roadPointCount:road.count,cache,steps,preparation:{wallMs:steps.reduce((n,s)=>n+s.wallMs,0),processCpuMs:steps.reduce((n,s)=>n+s.processCpuMs,0),maxStepWallMs:Math.max(...steps.map(s=>s.wallMs)),maxStepProcessCpuMs:Math.max(...steps.map(s=>s.processCpuMs))},vertexSampling:{vertices,wallMs:vertexWallMs,processCpuMs:(used.user+used.system)/1000,maxCellWallMs:Math.max(...vertexCells.map(s=>s.wallMs)),maxCellProcessCpuMs:Math.max(...vertexCells.map(s=>s.processCpuMs)),cells:vertexCells},state:roadMaterialChartState(county)});
 }
}
console.log(JSON.stringify({kind:'CPU-only chart preparation and vertex sampling',createdAt:new Date().toISOString(),limitations:['Wall measurements include scheduling and instrumentation. Process CPU includes V8 worker threads and is not main-thread time.','Cold cell cache still retains static rail-hazard classification. A fresh-atlas run may spend more time deriving that existing data.','Actual main-thread/GPU upload/desktop frame pacing are not measured. There are no per-frame or fragment chart queries.','Vertex sampling total is a deliberately consecutive diagnostic; production interleaves it with existing authored-cell construction yields.'],results},null,2));
