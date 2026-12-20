// From the candidate checkout, with its normal dependencies installed:
// BASE=$(node tools/narrative/bench-pairs.mjs --prepare-baseline)
// BENCH_SCENARIO=route BENCH_HARDWARE=1 BENCH_PAIRS=3 BENCH_FRAMES=240 \
//   node tools/narrative/bench-pairs.mjs LABEL "$BASE" .
// Repeat with unique labels for arrival, seated, exit, transition and
// reconstruction. Use --prepare-baseline --pristine for the byte-exact old
// sources when measuring normal entry with BENCH_SCENARIO=launch.
// For a separate same-build comparison across the two V3 modes:
// BENCH_COMPARE_MODES=1 BENCH_HARDWARE=1 node tools/narrative/bench-pairs.mjs modes . .
// Run each side from its own project root in a fresh process. Retain the
// original per-visit traces under LABEL-N-baseline and LABEL-N-candidate.
import {execFileSync,spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {hardwareAdapter,stats} from './bench-browser.mjs';

const baselineCommit='e6a87fff3e09bde0341c6aa28c1200c076442714';
const probes=[
  ['src/main.js','      qaNativeFrames.push({frame:frames,elapsedMs:elapsed*1000,simulationDt:dt,physicsSteps,callbackMs,\n',
   '        storyPhase:story?.phase,riderPhase:story?.riderPhase,transitioning:cameras.transitioning,\n'],
  ['src/narrative/index.js','  return {update,interrupt,save,\n',
   "    get phase(){return director.state.phase;},\n    get riderPhase(){return passenger?.status.phase??'idle';},\n"]
];

// The baseline archive keeps its original package.json. V3 added standalone
// test commands. Permit only test script differences while protecting all
// runtime fields, build/lifecycle scripts, the lockfile and public assets.
export function checkManifests(before,after){
  function comparable({scripts,...rest}){
    return {...rest,scripts:Object.fromEntries(Object.entries(scripts).filter(([k])=>!k.startsWith('test:')))};
  }
  assert.deepEqual(comparable(before),comparable(after),'Runtime or build manifest changed');
}

// No checkout, patch application, copied asset tree or caller-provided write
// path. Expand only the pinned inputs needed by bench-build's write:false
// build. Links are created after the two isolated files are instrumented.
function prepareBaseline(pristine){
  const repo=fileURLToPath(new URL('../../',import.meta.url));
  const git=(...args)=>execFileSync('git',args,{cwd:repo,maxBuffer:16*1024*1024});
  git('diff','--quiet',baselineCommit,'--','public','package-lock.json');
  checkManifests(JSON.parse(git('show',baselineCommit+':package.json')),
    JSON.parse(readFileSync(resolve(repo,'package.json'),'utf8')));
  assert(!git('ls-files','--others','--exclude-standard','--','public').length,
    'Untracked public assets prevent a shared baseline');
  const files=['src','assets/source/controller-console/design.json','index.html','controller.html',
    'style.css','package.json','package-lock.json','vite.config.js'];
  const archive=git('archive','--format=tar',baselineCommit,'--',...files);
  const root=mkdtempSync(resolve(tmpdir(),'elsewhere-e6a87ff-'));
  execFileSync('tar',['-xf','-','-C',root],{input:archive});
  if(!pristine)for(const [path,anchor,extra] of probes){
    const target=resolve(root,path),source=readFileSync(target,'utf8');
    assert.equal(source.split(anchor).length,2,'Ambiguous baseline probe in '+path);
    assert(readFileSync(resolve(repo,path),'utf8').includes(anchor+extra),'Candidate probe mismatch in '+path);
    writeFileSync(target,source.replace(anchor,anchor+extra));
  }
  for(const name of ['public','node_modules'])symlinkSync(realpathSync(resolve(repo,name)),resolve(root,name),'dir');
  const provenance={baselineCommit,probes:pristine?[]:probes.map(([path,,lines])=>({path,lines}))};
  writeFileSync(resolve(root,'bench-provenance.json'),JSON.stringify(provenance,null,2)+'\n');
  return root;
}

const pick=(o,keys)=>Object.fromEntries(keys.map(k=>[k,o?.[k]]));
const settings=s=>s&&({
  ...pick(s,['seed','mode','pixels']),
  quality:pick(s.quality,['ratio','baseRatio','minRatio','targetMs','reflectionTier']),
  scene:s.scene?.tier,adapter:s.renderer?.adapter
});
const modeBySide={baseline:'free',candidate:'elsewhere'};
const routeQuery='qa=1&route=keeper&weather=rain&stream-trace=1';
function protocol(r,side){
  const result=pick(r,['browser','software','viewport','dpr','profile','scenario','gameMode','query','gaze','instructions','frames','skip','visits']);
  if(!side)return result;
  const query=new URLSearchParams(r.query);
  assert(r.scenario==='route'&&r.profile==='desktop'&&query.get('qa')==='1');
  assert.deepEqual(query.getAll('mode'),[modeBySide[side]]);
  assert.equal(r.gameMode,modeBySide[side]);
  for(const v of r.runs){
    assert.equal(v.ready.gameMode,r.gameMode,'Unexpected mode at launch');
    assert.equal(v.drive.gameMode,r.gameMode,'Unexpected mode at end');
  }
  query.delete('mode');
  return {...result,query:query.toString(),gameMode:modeBySide};
}
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);

function sample(run){
  const d=run.drive;
  return {
    hardwareRenderer:[run.ready,d].every(s=>s?.renderer?.backend==='WebGPU'&&hardwareAdapter(s.renderer.adapter))&&
      isDeepStrictEqual(run.ready.renderer.adapter,d.renderer.adapter),
    gameMode:run.ready?.gameMode,
    bodyBytes:run.bodyBytes,readyMs:run.mobile?.ms??run.ready.ms,
    throughInputBytes:(run.requests?.reduce((n,r)=>n+r.bodyBytes,0)??run.bodyBytes)+
      (run.afterReadyRequests??[]).reduce((n,r)=>n+r.bodyBytes,0),
    controlMs:run.launch?.controlExcludingStoryAndMenuMs,
    intervalMs:d?.intervalMs,callbackMs:d?.callbackMs,metres:d?.metres,
    stalls:d?.frames?.flatMap((f,i)=>f.elapsedMs>50?[i]:[]),
    phaseIntervals:run.launch?.callbackGapsMs??(d?.segments?
      Object.fromEntries(Object.entries(d.segments).filter(([k])=>d.tracePhaseFields||k==='transition')
        .map(([k,v])=>[k,v.intervalMs])):null),
    physicsSteps:d?.frames?.reduce((n,f)=>n+(f.physicsSteps??0),0),streaming:d?.streaming,
    heapBytes:[run.ready?.heapBytes,d?.heapBytes],memory:d?.memory,sourceBufferBytes:d?.sourceBufferBytes,
    textures:d?.sceneTextures,render:d?.render,audio:d?.audio
  };
}

export function compareVisits(before,after,cache,compareModes=false){
  const a=before.runs.find(r=>r.cache===cache),b=after.runs.find(r=>r.cache===cache);
  assert(before.completed&&after.completed&&a&&b,'Incomplete benchmark pair');
  const mismatches=[];
  function same(k,x,y){if(!isDeepStrictEqual(x,y))mismatches.push(k);}
  same('protocol',protocol(before,compareModes&&'baseline'),protocol(after,compareModes&&'candidate'));
  if(!compareModes)for(const stage of ['ready','drive'])same(stage+' mode',a[stage]?.gameMode,b[stage]?.gameMode);
  same('device',a.device,b.device);
  same('start settings',settings(a.ready),settings(b.ready));
  same('end settings',settings(a.drive),settings(b.drive));
  // Same preset and seed required. Continuous weather advances fractionally
  // with the render clock while Playwright samples the two snapshots.
  for(const stage of ['ready','drive'])for(const key of ['weather','wetness']){
    const x=a[stage]?.[key],y=b[stage]?.[key];
    if(x!==y&&!(Math.abs(x-y)<=.002))mismatches.push(stage+' '+key);
  }
  if(a.ready&&b.ready&&distance(a.ready.position,b.ready.position)>1)mismatches.push('start position');
  if(a.drive?.sampleEnd&&b.drive?.sampleEnd&&distance(a.drive.sampleEnd,b.drive.sampleEnd)>
    Math.max(2,a.drive.metres*.05))mismatches.push('path diverged');
  if(a.inputs&&b.inputs){
    same('controls',a.inputs.map(({at,keys})=>[at,keys]),b.inputs.map(({at,keys})=>[at,keys]));
    if([...a.inputs,...b.inputs].some(i=>Math.abs(i.actual-i.at)>1))mismatches.push('late input');
  }
  if(a.errors.length||b.errors.length)mismatches.push('page errors');
  const scenario=after.scenario;
  if(scenario&&!['launch','legacy','route'].includes(scenario)){
    for(const [side,r] of [['baseline',a],['candidate',b]]){
      if(!r.drive?.segments?.[scenario]||(!r.drive.tracePhaseFields&&scenario!=='transition'))
        mismatches.push(side+' missing '+scenario+' phase');
    }
  }
  return {cache,mismatches,baseline:sample(a),candidate:sample(b)};
}

export function summarize(rows){
  const delta=(fn)=>{
    const a=rows.map(r=>fn(r.baseline)),b=rows.map(r=>fn(r.candidate));
    if(![...a,...b].every(Number.isFinite))return null;
    const baseline=stats(a).p50,candidate=stats(b).p50;
    return {baseline,candidate,difference:candidate-baseline,percent:baseline>0?100*(candidate-baseline)/baseline:null};
  };
  // A repeat is a new stall at the same submitted-frame index on two or
  // more paired drives. Keep exact indices in each pair for follow-up.
  const counts=new Map();
  for(const {baseline,candidate} of rows){
    const prior=new Set(baseline.stalls);
    for(const i of candidate.stalls??[])if(![-2,-1,0,1,2].some(offset=>prior.has(i+offset))){
      counts.set(i,(counts.get(i)??0)+1);
    }
  }
  const repeatStalls=[...counts].filter(([,count])=>count>1).map(([i])=>i);
  const bodyBytes=delta(s=>s.bodyBytes),throughInputBytes=delta(s=>s.throughInputBytes);
  const p95=delta(s=>s.intervalMs?.p95),p99=delta(s=>s.intervalMs?.p99);
  const names=new Set(rows.flatMap(r=>[...Object.keys(r.baseline.phaseIntervals??{}),...Object.keys(r.candidate.phaseIntervals??{})]));
  const phases=Object.fromEntries([...names].map(phase=>[phase,Object.fromEntries(
    ['count','p50','p95','p99','over50'].map(k=>[k,delta(s=>s.phaseIntervals?.[phase]?.[k])])
  )]));
  return {pairs:rows.length,matched:rows.filter(r=>!r.mismatches.length).length,
    bodyBytes,throughInputBytes,controlExcludingStoryAndMenuMs:delta(s=>s.controlMs),readyMs:delta(s=>s.readyMs),phases,
    intervalMs:{p50:delta(s=>s.intervalMs?.p50),p95,p99,over50:delta(s=>s.intervalMs?.over50)},
    callbackMs:{p50:delta(s=>s.callbackMs?.p50),p95:delta(s=>s.callbackMs?.p95),p99:delta(s=>s.callbackMs?.p99)},
    repeatStalls,investigate:[
      ...(bodyBytes?.difference>=1000000||throughInputBytes?.difference>=1000000?['transfer increase >= 1 MB']:[]),
      ...(p95?.percent>5?['P95 increase > 5%']:[]),...(p99?.percent>10?['P99 increase > 10%']:[]),
      ...(repeatStalls.length?['repeat new frames > 50 ms']:[])
    ]};
}

export function evidence(protocol,pairs,summary){
  const samples=pairs.flatMap(p=>p.visits.flatMap(v=>[v.baseline,v.candidate]));
  const phase=['legacy','route'].includes(protocol.scenario)?'ordinary':protocol.scenario;
  const hardwareEvidence=protocol.software===false&&protocol.profile==='desktop'&&samples.length>0&&
    samples.every(s=>s.hardwareRenderer);
  const phaseEvidence=samples.length>0&&samples.every(s=>s.phaseIntervals?.[phase]?.count>0);
  // With the nearest-rank estimator and <100 observations P99 is simply
  // the maximum. Never present a single camera cut as a measured tail.
  const phaseP99Resolved=phaseEvidence&&samples.every(s=>s.phaseIntervals[phase].count>=100);
  const visitsComplete=isDeepStrictEqual(protocol.visits,['cold','warm'])&&pairs.every(p=>
    isDeepStrictEqual(p.visits.map(v=>v.cache),protocol.visits))&&
    protocol.visits.every(cache=>summary[cache]?.matched===pairs.length);
  const diagnosticOnly=!hardwareEvidence||!phaseP99Resolved||pairs.length<3||protocol.frames<240||!visitsComplete;
  return {hardwareEvidence,phaseEvidence,phaseP99Resolved,visitsComplete,diagnosticOnly};
}

export function runPairs([label,base,project='.']){
  assert(/^[\w-]+$/.test(label??'')&&base,'Usage: bench-pairs.mjs LABEL BASELINE [CANDIDATE]');
  const dir=resolve('artifacts/narrative/bench'),out=resolve(dir,label);
  mkdirSync(out,{recursive:true});
  const hardware=process.env.BENCH_HARDWARE==='1',phone=process.env.BENCH_PROFILE==='phone';
  const count=Number(process.env.BENCH_PAIRS??(hardware?3:1));
  assert(Number.isInteger(count)&&count>0);
  const scenario=process.env.BENCH_SCENARIO??(phone?'launch':'route');
  const compareModes=process.env.BENCH_COMPARE_MODES==='1';
  if(compareModes){
    assert(!phone&&scenario==='route'&&realpathSync(base)===realpathSync(project),
      'Compare modes using the same desktop project root and route');
    assert(!process.env.BENCH_QUERY,'Use the fixed QA route for a mode comparison');
  }
  const report={label,scenario,compareModes,roots:{baseline:resolve(base),candidate:resolve(project)},sources:{},
    completed:false,pairs:[],notes:[
      'Each side starts in a fresh browser context. A warm visit retains the HTTP cache and clears localStorage.',
      'Report uses medians across runs. Treat software, mismatched and short runs as diagnostics.',
      'Phase summaries are absent when not observed. Normal launch samples rAF, native QA samples submitted frames.',
      'Comparisons allow 1 frame input jitter, 0.002 weather drift, 1 m start drift and 2 m or 5% endpoint drift.',
      'Heap samples and source buffer bytes do not measure total GPU memory. No GPU timer queries.',
      'P99 for fewer than 100 phase frames is the maximum. Retain those observations as diagnostics.',
      'Mobile entry is a desktop link. It cannot establish device gameplay performance.'
    ]};
  const save=()=>writeFileSync(resolve(out,'pairs.json'),JSON.stringify(report,null,2)+'\n');
  let device;
  const marker=resolve(report.roots.baseline,'bench-provenance.json');
  if(existsSync(marker))report.baselineProvenance=JSON.parse(readFileSync(marker,'utf8'));
  try{
    for(let i=0;i<count;i++){
      const runs={},order=i%2?['candidate','baseline']:['baseline','candidate'];
      const pair={order,labels:{},visits:[]};report.pairs.push(pair);
      for(const side of order){
        const id=pair.labels[side]=label+'-'+(i+1)+'-'+side;save();
        const build=fileURLToPath(new URL('./bench-build.mjs',import.meta.url));
        const result=spawnSync(process.execPath,[build,id,report.roots[side],'browser'],{
          stdio:'inherit',env:{...process.env,BENCH_PAIRS:'1',BENCH_SCENARIO:scenario,
            ...compareModes&&{BENCH_QUERY:routeQuery+'&mode='+modeBySide[side]}}
        });
        if(result.error)throw result.error;
        assert.equal(result.status,0,'Failed '+id+' (see its build and browser reports)');
        const read=name=>JSON.parse(readFileSync(resolve(dir,id,name+'.json'),'utf8'));
        const {sourceSha256,node,vite,desktopCode}=read('build');
        const source={sourceSha256,node,vite,desktopCode};
        report.sources[side]??=source;
        assert.deepEqual(report.sources[side],source,'Source changed during interleaved pairs');
        runs[side]=read('browser');
        const observed=protocol(runs[side],compareModes&&side);
        report.protocol??=observed;
        assert.deepEqual(report.protocol,observed,'Mixed benchmark protocols');
        for(const visit of runs[side].runs){
          const host={device:visit.device,adapter:visit.ready?.renderer?.adapter};
          device??=host;
          assert.deepEqual(device,host,'Device or renderer changed during interleaved pairs');
        }
      }
      if(compareModes)assert.deepEqual(report.sources.baseline,report.sources.candidate,'Mode comparison needs one unchanged game build');
      for(const cache of report.protocol.visits)pair.visits.push(compareVisits(runs.baseline,runs.candidate,cache,compareModes));
      save();
    }
    report.summary=Object.fromEntries(report.protocol.visits.map(cache=>[cache,
      summarize(report.pairs.map(p=>p.visits.find(r=>r.cache===cache)))]));
    Object.assign(report,evidence(report.protocol,report.pairs,report.summary));
    report.completed=true;
    console.log('Comparison',resolve(out,'pairs.json'),JSON.stringify(report.summary));
  }catch(e){report.failure=e.stack;throw e;}finally{save();}
}
if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  if(args[0]==='--prepare-baseline'){
    assert(args.length===1||args.length===2&&args[1]==='--pristine');
    console.log(prepareBaseline(args[1]==='--pristine'));
  }else runPairs(args);
}
