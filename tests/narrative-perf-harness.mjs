// Deterministic checks only. Browser and hardware evidence comes from bench-pairs.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {controls,expectedMode,fixture,hardwareAdapter,launchMetrics,phases,stats,verifyMode} from '../tools/narrative/bench-browser.mjs';
import {checkManifests,compareVisits,evidence,summarize} from '../tools/narrative/bench-pairs.mjs';
import {readNarrativeState,STORY_KEY} from '../src/narrative/director.js';

test('Pinned baseline tolerates the standalone V3 checks but rejects runtime or build drift',()=>{
  const source={type:'module',scripts:{build:'vite build'},dependencies:{three:'1'}};
  const revision={...source,scripts:{...source.scripts,'test:exploration':'node test.mjs'}};
  checkManifests(source,revision);
  for(const delta of [{scripts:{...revision.scripts,build:'different'}},{type:'commonjs'},
    {engines:{node:24}},{dependencies:{three:'2'}},{scripts:{...revision.scripts,postinstall:'other'}}])
    assert.throws(()=>checkManifests(source,{...revision,...delta}));
});

test('Journey identity is independent of the camera and the pre-V3 narrative switch',()=>{
  const mode=(q,scenario='route')=>expectedMode(new URLSearchParams(q),scenario);
  assert.equal(mode('qa=1&route=keeper'),'elsewhere');
  assert.equal(mode('qa=1&route=keeper&mode=free'),'free');
  assert.equal(mode('qa=1&narrative=0'),'legacy');
  assert.throws(()=>mode('qa=1&mode=free','seated'));
  assert.throws(()=>mode('qa=1&mode=free','launch'));
  const old={mode:'cockpit'};
  verifyMode('elsewhere',old);
  assert.equal(old.gameMode,'elsewhere');
  assert.equal(old.mode,'cockpit');
  assert.throws(()=>verifyMode('free',{mode:'cockpit'}));
  assert.throws(()=>verifyMode('elsewhere',{mode:'cockpit',gameMode:'free'}));
  verifyMode('free',{mode:'third-person',gameMode:'free'});
});

test('Unknown and software adapters cannot certify hardware frame pacing',()=>{
  assert(!hardwareAdapter(null));
  assert(!hardwareAdapter({vendor:'intel'}));
  assert(!hardwareAdapter({isFallbackAdapter:false}));
  assert(!hardwareAdapter({isFallbackAdapter:true}));
  assert(!hardwareAdapter({isFallbackAdapter:false,architecture:'swiftshader'}));
  assert(!hardwareAdapter({isFallbackAdapter:false,description:'Mesa llvmpipe'}));
  for(const description of ['Microsoft Basic Render Driver','Swift Shader','Vulkan CPU','softpipe'])
    assert(!hardwareAdapter({isFallbackAdapter:false,description}));
  assert(hardwareAdapter({isFallbackAdapter:false,vendor:'apple'}));
  const protocol={scenario:'route',software:false,profile:'desktop',frames:240,visits:['cold','warm']};
  const sample={hardwareRenderer:true,phaseIntervals:{ordinary:{count:240}}};
  const pair={visits:protocol.visits.map(cache=>({cache,baseline:sample,candidate:sample}))};
  const check=()=>evidence(protocol,[pair,pair,pair],{cold:{matched:3},warm:{matched:3}});
  assert(!check().diagnosticOnly);
  assert(check().visitsComplete&&check().phaseP99Resolved);
  pair.visits[1].cache='cold';
  assert(check().diagnosticOnly&&!check().visitsComplete);
  pair.visits[1].cache='warm';
  sample.phaseIntervals.ordinary.count=1;
  assert(check().diagnosticOnly&&check().phaseEvidence&&!check().phaseP99Resolved);
  sample.phaseIntervals.ordinary.count=240;
  protocol.software=true;
  assert(!check().hardwareEvidence&&check().diagnosticOnly);
  protocol.software=false;
  pair.visits[1].baseline={...sample,hardwareRenderer:false};
  assert(!check().hardwareEvidence&&check().diagnosticOnly);
  pair.visits[1].baseline={...sample,phaseIntervals:null};
  assert(!check().phaseEvidence&&check().diagnosticOnly);
});

test('Real input schedule and custom route guards',()=>{
  assert.deepEqual(controls('route',240),[[0,'w'],[30,'wd'],[40,'w']]);
  assert.deepEqual(controls('exit',240),[[0,' '],[160,'w']]);
  assert.deepEqual(controls('transition',3),[[0,'w'],[1,'wc'],[2,'w']]);
  assert.deepEqual(controls('route',4,'[[0,"w"],[2," "]]'),[[0,'w'],[2,' ']]);
  for(const bad of ['[[0,"x"]]','[[1,"w"]]','[[0,"w"],[0,"d"]]','[[0,"w"],[4,"s"]]'])
    assert.throws(()=>controls('route',4,bad));
});

test('QA state fixtures survive the real save reader and leave normal gameplay unseeded',()=>{
  for(const scenario of ['route','launch','transition','legacy'])assert.equal(fixture(scenario),null);
  for(const scenario of ['arrival','seated','exit','reconstruction']){
    const save=fixture(scenario),storage={getItem:key=>key===STORY_KEY+'.qa'?JSON.stringify(save):null};
    const state=readNarrativeState(storage,true);
    assert.equal(readNarrativeState(storage).elapsed,0);
    assert.equal(state.elapsed,save.elapsed);
    assert.equal(state.phase,save.phase);
    if(scenario==='arrival')assert(state.elapsed>=state.offerAt&&!state.ride);
    if(scenario==='seated'||scenario==='exit')assert.equal(state.ride.exit,scenario==='exit');
    if(scenario==='reconstruction')assert(state.reversed);
  }
});

test('Opening excludes menu waiting and only deliberate playback, including a skip',()=>{
  const marks={home:1200,drive:1500,intro:1700,control:34000,loading:[2,3],introduction:[10],ordinary:[]};
  const full=launchMetrics(marks);
  assert.equal(full.controlExcludingStoryAndMenuMs,1700);
  assert.equal(full.callbackGapsMs.ordinary.p99,null);
  const skipped=launchMetrics({...marks,skip:1800,control:1880});
  assert.equal(skipped.deliberateMs,100);
  assert.equal(skipped.controlExcludingStoryAndMenuMs,1480);
  assert.throws(()=>launchMetrics({...marks,drive:undefined}));
});

test('Disjoint sampled phases preserve frame counts and exact >50 ms threshold',()=>{
  const rows=['idle','loading','retry','approach','riding','departed','idle','idle'].map((riderPhase,i)=>({
    riderPhase,storyPhase:i===6?'reversal':'solitude',transitioning:i===7,
    elapsedMs:49+i,callbackMs:8,drawCalls:120,triangles:17
  }));
  const phasesByName=phases(rows);
  assert.deepEqual(Object.keys(phasesByName),['ordinary','loading','arrival','seated','exit','reconstruction','transition']);
  assert.equal(phasesByName.loading.intervalMs.over50,1);
  assert.equal(Object.values(phasesByName).reduce((n,s)=>n+s.intervalMs.count,0),rows.length);
  const cuts=phases([{...rows[0],frame:8},{...rows[0],frame:9}],[{frame:9}]);
  assert.equal(cuts.transition.intervalMs.count,1);
  assert.equal(cuts.ordinary.intervalMs.count,1);
});

function report(ms){
  const frames=Array.from({length:200},(_,i)=>({elapsedMs:i===5?ms*3:ms}));
  const ready={seed:'evergreen',position:[0,0,0],weather:.83,quality:{ratio:1},scene:{tier:1}};
  const drive={...ready,sampleEnd:[5,0,0],metres:5,frames,intervalMs:stats(frames.map(f=>f.elapsedMs))};
  return {completed:true,scenario:'route',runs:[{ready,drive,cache:'cold',bodyBytes:100,
    device:{cores:8},inputs:[{at:0,actual:0,keys:'w'}],errors:[]}]};
}

test('The interleaved V3 comparison varies only mode, and checks observed game state',()=>{
  const a=report(15),b=report(16);
  for(const [r,gameMode] of [[a,'free'],[b,'elsewhere']]){
    Object.assign(r,{profile:'desktop',gameMode,query:'qa=1&route=keeper&weather=rain&mode='+gameMode});
    for(const key of ['ready','drive'])r.runs[0][key].gameMode=gameMode;
  }
  assert(compareVisits(a,b,'cold').mismatches.includes('protocol'));
  assert.deepEqual(compareVisits(a,b,'cold',true).mismatches,[]);
  b.query=b.query.replace('keeper','other');
  assert(compareVisits(a,b,'cold',true).mismatches.includes('protocol'));
  b.runs[0].drive.gameMode='free';
  assert.throws(()=>compareVisits(a,b,'cold',true));
});

test('A stable non-fallback WebGPU renderer is required at both boundaries',()=>{
  const a=report(15);
  const {ready,drive}=a.runs[0];
  const renderer={backend:'WebGPU',adapter:{isFallbackAdapter:false,vendor:'apple'}};
  const measured=()=>compareVisits(a,a,'cold').candidate.hardwareRenderer;
  ready.renderer=renderer;
  assert(!measured());
  drive.renderer=structuredClone(renderer);
  assert(measured());
  drive.renderer.adapter.vendor='intel';
  assert(!measured());
  drive.renderer.adapter.vendor='apple';
  drive.renderer.backend='WebGL';
  assert(!measured());
});

test('Matched comparisons identify changes to driving, settings, inputs and phase coverage',()=>{
  const a=report(15),b=report(17);
  b.runs[0].bodyBytes+=1000000;
  const pair=compareVisits(a,b,'cold');
  assert.deepEqual(pair.mismatches,[]);
  const summary=summarize([pair,pair,pair]);
  assert.equal(summary.matched,3);
  assert.deepEqual(summary.repeatStalls,[5]);
  assert.equal(summary.investigate.length,4);
  b.gaze=[-.52,-.08];
  assert.deepEqual(compareVisits(a,b,'cold').mismatches,['protocol']);
  a.gaze=[...b.gaze];
  assert.deepEqual(compareVisits(a,b,'cold').mismatches,[]);
  b.runs[0].drive.sampleEnd[0]+=4;
  b.runs[0].inputs[0].actual=3;
  b.runs[0].ready.quality.ratio=.6;
  b.runs[0].ready.weather=.71;
  a.scenario=b.scenario='seated';
  const bad=compareVisits(a,b,'cold').mismatches;
  for(const reason of ['start settings','path diverged','late input','ready weather','candidate missing seated phase'])
    assert(bad.includes(reason));
  assert.throws(()=>compareVisits(a,b,'warm'));
});

test('Additional bytes through audio unlock and exact timing thresholds',()=>{
  const a=report(20),b=report(21);
  b.runs[0].afterReadyRequests=[{bodyBytes:73}];
  b.runs[0].drive.intervalMs.p99=22;
  b.runs[0].drive.tracePhaseFields=true;
  b.runs[0].drive.segments={ordinary:{intervalMs:b.runs[0].drive.intervalMs}};
  const result=summarize([compareVisits(a,b,'cold')]);
  assert.equal(result.bodyBytes.difference,0);
  assert.equal(result.throughInputBytes.difference,73);
  assert.equal(result.intervalMs.p95.percent,5);
  assert.equal(result.intervalMs.p99.percent,10);
  assert.equal(result.phases.ordinary.p95,null);
  assert.deepEqual(result.investigate,[]);
});

test('Phone-only handoffs and normal launch visits cannot manufacture drive frame stats',()=>{
  const screen={completed:true,scenario:'launch',runs:[{mobile:{ms:600},errors:[],cache:'cold',bodyBytes:300}]};
  const mobile=summarize([compareVisits(screen,screen,'cold')]);
  assert.equal(mobile.intervalMs.p95,null);
  assert.equal(mobile.controlExcludingStoryAndMenuMs,null);
  const play=report(17);
  play.scenario='launch';
  const r=play.runs[0];
  r.launch={controlExcludingStoryAndMenuMs:1200};
  r.drive={};
  const launch=summarize([compareVisits(play,play,'cold')]);
  assert.equal(launch.intervalMs.p95,null);
  assert.equal(launch.controlExcludingStoryAndMenuMs.baseline,1200);
});
