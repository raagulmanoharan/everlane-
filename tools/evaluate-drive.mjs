// One command to collect evidence, check regressions and repeat the same drive.
// The CPU sweep must finish before WebGPU starts. Software GPU contention can
// otherwise dominate the exact scheduling spikes being measured.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {markingRows} from './evaluate-markings.mjs';

const {values:{label,against,collect,quick,native,traceCPU}}=parseArgs({options:{
 label:{type:'string',default:'candidate'},against:{type:'string'},
 collect:{type:'boolean'},quick:{type:'boolean'},native:{type:'boolean'},traceCPU:{type:'boolean'}
}});
if(quick&&(native||against))throw Error('A comparison or native run needs a full drive');
if(!/^[a-z0-9-]+$/.test(label))throw Error('Use a lowercase alphanumeric label with optional hyphens');
const root='artifacts/performance',dir=root+'/drive-'+label;
mkdirSync(dir,{recursive:true});
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const save=(name,result)=>writeFileSync(dir+'/'+name+'.json',JSON.stringify(result,null,2)+'\n');
const run=(script,args=[],env={})=>execFileSync(process.execPath,[script,...args],{env:{...process.env,...env},stdio:'inherit'});
if(!collect){
 for(const name of ['camera','road']){
  const result=JSON.parse(execFileSync(process.execPath,['tools/evaluate-'+name+'.mjs'],{encoding:'utf8'}));
  save(name,result);
 }
 run('tests/driving-handoff.mjs');
 if(!quick){
  run('tools/profile-county-streaming.cjs',[label],{
   PROFILE_SCENARIO:'drive-start',PROFILE_START_ID:'crosstown',PROFILE_DISTANCE:'1000',PROFILE_PHYSICS:'1',
   PROFILE_PACE_HZ:'60',PROFILE_SCENE_TIER:'1',PROFILE_DRAIN_UPDATES:'4000',PROFILE_CPU_TRACE:traceCPU?'1':'0',PROFILE_PHASE_TIMINGS:traceCPU?'1':'0',PROFILE_FRAME_PRESSURE_MS:'0'
  });
  run('tools/evaluate-view.cjs',[label]);
  if(native)run('tools/profile-native-drive.cjs',[label],{
   PROFILE_SCENARIO:'drive-start',PROFILE_START_ID:'crosstown',PROFILE_SCENE_TIER:'1',PROFILE_WIDTH:'1280',PROFILE_HEIGHT:'720',
   PROFILE_HEADLESS:'0',PROFILE_SOFTWARE:'0',PROFILE_CAPTURE:'none',PROFILE_DPR:'1',PROFILE_FRAMES:'720'
  });
 }
}
const camera=read(dir+'/camera.json'),road=read(dir+'/road.json'),failures=[];
const gate=(ok,what)=>{if(!ok)failures.push(what);};
const report={label,camera,road,failures};
const o=camera.obstructions;
gate(o.orbitSamples>=300&&o.shops>=9&&!o.blocked&&!o.shopClips,'Camera obstruction sweep');
gate([30,60,120].every(hz=>camera.motion.some(m=>m.hz===hz&&m.sideTravelM<=.1&&m.zoomTravelM<=.35&&m.yawRangeDeg<=4&&m.fovRangeDeg<=1.5&&m.cockpitRmsDegPerSec<=10)),'Camera motion');
gate(road.samples>=6600&&!road.missingPavement&&!road.missingStripe&&!road.buried&&road.maxPaintGapMm<=8,'Marking coverage and clearance');
if(!quick){
 const trace=read(root+'/county-streaming-'+label+'/report.json'),r=trace.result;
 const shots=read(root+'/views-'+label+'/view.json');
 const t=r.worldUpdateMs;
 report.sourceSha256=trace.sourceSha256;
 report.drive={metres:r.driving.length,recoveries:r.driving.recoveries,steps:r.driving.steps,missingRoad:r.roadMissingUpdates,
  missingGround:r.carMissingUpdates,missingNearSamples:r.nearCoverageMissingSamples,lateTiles:r.latePublications.length,
  tilesPublished:r.publications.length,closestTileM:Math.min(...r.publications.map(p=>p.nearestDistanceM)),
  peakTreeJobs:r.maxima.treeJobs,drainUpdates:r.drain.updates,drained:r.drain.completed};
 report.profiling={trace:trace.cpuTraceRequested,phaseTimers:trace.scenario.phaseTimings};
 report.residency={peakTreeMiB:r.finalVegetation.uploads.peakPageBytes/1048576,deferred:r.finalVegetation.uploads.deferredToCards};
 if(r.treeCoverage){
  report.trees=r.treeCoverage;
  gate(r.treeCoverage.roots>=100&&r.treeCoverage.samples>1000&&!r.treeCoverage.missing,'Roadside tree coverage lost');
  gate(!r.treeCoverage.lostNative,'A 3D tree ahead fell back to an impostor');
 }
 if(shots.opening){
  const {tasks,stages}=shots.opening;
  report.startup={longTasks:tasks.length,largestMs:Math.max(0,...tasks.map(t=>t.ms)),firstDrawMs:Math.max(0,...tasks.filter(t=>t.stage==='Checking the view…').map(t=>t.ms)),readyAtMs:stages.at(-1)?.at};
 }
 report.worldUpdateCpuMs={median:t.p50Ms,p95:t.p95Ms,p99:t.p99Ms,worst:t.maxMs,over16_67:t.over16Ms,over50:t.over50Ms};
 gate(trace.passed&&trace.continuousDrivePassed&&trace.drainCompleted&&trace.coverageCheckPassed&&trace.detailedGroundCoveragePassed,'Route completion or ground coverage');
 gate(r.publications.length>0&&r.latePublications.length===0,'Tile arrived inside 150 m');
 gate(trace.scenario.startId==='crosstown'&&r.driving.length>=999&&trace.scenario.sceneTier===1,'Wrong course or tier');
 report.paintPixels=markingRows(readFileSync(root+'/views-'+label+'/start.png'));
 gate(report.paintPixels.longestGap<=4&&report.paintPixels.empty<=10,'Yellow paint missing from the rendered road');
 for(const f of shots.frames)if(f.foreground){
  gate(f.foreground.length>0&&f.foreground.every(t=>t.full||t.far||t.card),'Foreground tree missing at '+f.name);
 }
 report.checkpoints=shots.frames.map(f=>({name:f.name,step:f.frame,kmh:f.speed,draws:f.stats.drawCalls,triangles:f.stats.triangles}));
 gate(!shots.errors.length&&['start','approach','windscreen'].every(name=>shots.frames.some(f=>f.name===name&&!f.recoveries&&f.stats.drawCalls>0&&f.stats.triangles>0&&(name==='start'||f.speed>45))),'WebGPU checkpoint missing or invalid');
 if(native){
  const hw=read(root+'/native-town-'+label+'/report.json');
  gate(hw.passed&&hw.basicHardwareConditionsMet,'Native frame run needs a visible window and confirmed hardware WebGPU');
  report.native={adapter:hw.initial.metrics.renderer.adapter,hardware:hw.basicHardwareConditionsMet,frameMs:hw.frameIntervals,
    framesOver33ms:hw.frameIntervalsRawMs.filter(ms=>ms>1000/30).length,cpuMs:hw.callbackCpu};
 }
 if(against){
  const base=read(against);
  gate(Math.abs(base.drive.steps-r.driving.steps)<=3,'Distance or drive timing changed');
  if(native&&base.native?.hardware){
   gate(JSON.stringify(base.native.adapter)===JSON.stringify(report.native.adapter),'Different GPUs');
   gate(report.native.frameMs.p95Ms<=base.native.frameMs.p95Ms*1.1,'Hardware frame p95 rose over 10%');
  }
  gate(t.p95Ms<=base.worldUpdateCpuMs.p95*1.1,'CPU p95 rose over 10%');
  gate(r.maxima.treeJobs<=base.drive.peakTreeJobs*1.35,'Tree queue grew over 35%');
  gate(t.over50Ms<=base.worldUpdateCpuMs.over50+1,'More than one additional 50 ms stall');
  gate(t.over16Ms<=base.worldUpdateCpuMs.over16_67*1.1,'Slow world updates rose over 10%');
  for(const f of report.checkpoints){
   const b=base.checkpoints.find(b=>b.name===f.name);
   gate(b&&b.step===f.step&&Math.abs(b.kmh-f.kmh)<.5,'Unmatched '+f.name);
   gate(b&&f.triangles<=b.triangles*1.05,'Triangle count rose over 5% at '+f.name);
  }
 }
}
const result=JSON.parse(JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(4):v));
save('report',result);
console.log(JSON.stringify(result,null,2));
if(failures.length)process.exitCode=1;
