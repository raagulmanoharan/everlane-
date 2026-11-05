// Actual production motion. Starts are explicitly after-only, road-centred
// probes validated by tools/fidelity-motion-inputs.mjs, not comparison poses.
// --plan never launches Chromium. Only run with a root-assigned browser slot.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const bounded=(name,fallback,min,max)=>{const v=Number(process.env[name]??fallback);if(!Number.isFinite(v)||v<min||v>max)throw Error(`${name} must be ${min}–${max}`);return Math.floor(v);};
async function deadline(p,ms,label){let timer;try{return await Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>{const e=Error(`${label} exceeded ${ms} ms; evidence remains UNVERIFIED`);e.code='FIDELITY_DEADLINE';reject(e);},ms);})]);}finally{clearTimeout(timer);}}
const directory=process.env.FIDELITY_DIR||'artifacts/fidelity-execution-2026-11-04';
const inputFile=process.env.FIDELITY_MOTION_INPUTS||path.join(directory,'motion-inputs.json');
const source=JSON.parse(fs.readFileSync(inputFile));
const names=(process.env.FIDELITY_MOTION_NAMES||'01-city-night,02-flyover-under,07-forest-arrival').split(',');
const inputs=names.map(id=>{const s=source.scenes.find(v=>v.id===id);if(!s?.validation?.passed)throw Error('Missing validated motion corridor: '+id);return s;});
const modes=(process.env.FIDELITY_MOTION_MODES||'native,functional').split(',');
if(modes.some(m=>!['native','functional'].includes(m)))throw Error('Modes must be native and/or functional');
const phases=(process.env.FIDELITY_MOTION_PHASES||'forward,reverse,reentry').split(',');
if(phases.some(p=>!['forward','reverse','reentry'].includes(p)))throw Error('Unknown motion phase');
const label=process.env.FIDELITY_MOTION_LABEL||'motion';
if(!/^[\w-]+$/.test(label))throw Error('Unsafe evidence label');
const config={url:process.env.FIDELITY_URL||null,inputFile,names,modes,phases,
 width:bounded('FIDELITY_MOTION_WIDTH',480,240,960),height:bounded('FIDELITY_MOTION_HEIGHT',300,150,600),
 nativeFrames:bounded('FIDELITY_MOTION_NATIVE_FRAMES',400,20,1800),functionalFrames:bounded('FIDELITY_MOTION_FUNCTIONAL_FRAMES',1200,20,1800),
 phaseMs:bounded('FIDELITY_MOTION_PHASE_MS',180000,1000,180000),startupMs:bounded('FIDELITY_MOTION_STARTUP_MS',420000,1000,600000),
 screenshotMs:bounded('FIDELITY_MOTION_SCREENSHOT_MS',90000,1000,180000),
 frameMs:bounded('FIDELITY_MOTION_FRAME_MS',90000,1000,90000),
 sampleEvery:bounded('FIDELITY_MOTION_SAMPLE_EVERY',12,1,120),output:path.join(directory,'captures',label),
 stopSpeed:.12,stoppedFrames:8,stoppedMs:700,weatherMode:'native',settle:false,browserSlots:1};

// Installed inside the actual game page. Samples lightweight QA state every
// rendered frame; full quality/material state is sampled only every N frames.
function phaseCollector(spec){
 const api=__everwild,start=performance.now(),samples=[],coverageEvents=[],structuralEvents=[],lastOwner=new Map();
 let coverageKey=null,targetReached=false,stopStart=null,stopped=0,seenHandoff=false,initial=null,aux=null,handoffFrame=null;
 let structuralFrame=null;
 const probes=spec.candidate.structuralProbes||[];
 function project(point,camera){
  const x=point[0]-camera.position[0],y=point[1]-camera.position[1],z=point[2]-camera.position[2];
  const [qx,qy,qz,qw]=camera.quaternion,ix=qw*x-qy*z+qz*y,iy=qw*y-qz*x+qx*z,iz=qw*z-qx*y+qy*x,iw=qx*x+qy*y+qz*z;
  const vx=ix*qw+iw*qx+iy*qz-iz*qy,vy=iy*qw+iw*qy+iz*qx-ix*qz,vz=iz*qw+iw*qz+ix*qy-iy*qx,m=camera.projection;
  const w=m[3]*vx+m[7]*vy+m[11]*vz+m[15],ndc=[(m[0]*vx+m[4]*vy+m[8]*vz+m[12])/w,(m[1]*vx+m[5]*vy+m[9]*vz+m[13])/w,(m[2]*vx+m[6]*vy+m[10]*vz+m[14])/w];
  return{ndc,inFrustum:w>0&&ndc.every(v=>v>=-1&&v<=1),distance:Math.hypot(x,y,z)};
 }
 function sample(){
  const s=api.motionSnapshot(),now=performance.now();
  if(samples.length%spec.sampleEvery===0){const full=api.snapshot();aux=structuredClone({quality:full.quality,reflections:full.post?.wetReflections,
    weather:{elapsed:full.weather.elapsed,snowBlend:full.weather.snowBlend,snowOverride:full.weather.snowOverride,wetness:full.weather.wetness},
    grass:full.scenery?.understory?.groundDetail,drivetrain:full.drivetrain});}
  const key=s.coverage.chunkKeys.slice().sort().join('|');
  const changed=key!==coverageKey;if(changed){coverageKey=key;coverageEvents.push({frame:s.frame,atMs:now-start,...s.coverage});}
  const rawCamera=api.captureState(),camera={position:rawCamera.position,quaternion:rawCamera.quaternion,projection:rawCamera.projection};
  const keys=new Set(s.coverage.chunkKeys),structuralProbes=probes.map(probe=>{
    const residentOwner=keys.has(probe.owner.join(',')),center=project(probe.center,camera),corners=probe.points.map(p=>project(p,camera));
    const state={id:probe.id,structure:probe.structure,owner:probe.owner,residentOwner,center,
      projectedBounds:{min:[0,1,2].map(k=>Math.min(...corners.map(q=>q.ndc[k]))),max:[0,1,2].map(k=>Math.max(...corners.map(q=>q.ndc[k])))},
      geometricallyInFrustum:center.inFrustum||corners.some(p=>p.inFrustum),visibility:'UNVERIFIED: frustum membership does not test buildings, occlusion or fog'};
    if(lastOwner.has(probe.id)&&lastOwner.get(probe.id)!==residentOwner)structuralEvents.push({frame:s.frame,atMs:now-start,fromDetailed:lastOwner.get(probe.id),toDetailed:residentOwner,...state,camera});
    lastOwner.set(probe.id,residentOwner);return state;
  });
  const dx=s.position[0]-spec.origin[0],dz=s.position[2]-spec.origin[2];
  const value={...s,coverage:{origin:s.coverage.origin,size:s.coverage.size,keyCount:s.coverage.chunkKeys.length,
    publication:coverageEvents.length-1,changed},atMs:now-start,along:dx*spec.heading.x+dz*spec.heading.z,
    lateral:dx*spec.heading.z-dz*spec.heading.x,aux,camera,structuralProbes,holdingBrake:targetReached};
  initial ||= value;samples.push(value);
  const travelDirection=spec.name==='reverse'?-1:1;
  const newlyReached=!targetReached&&travelDirection*(value.along-spec.along)>=0;
  if(newlyReached)targetReached=true;
  if(targetReached&&Math.abs(s.speed)<spec.stopSpeed){stopStart??=now;stopped++;}else{stopStart=null;stopped=0;}
  const stationary=stopped>=spec.stoppedFrames&&stopStart!==null&&now-stopStart>=spec.stoppedMs;
  const publication=coverageEvents.length>1,forestRebuilt=(s.forest?.rebuilds??0)>(initial.forest?.rebuilds??0);
  seenHandoff ||= forestRebuilt&&!!s.forest?.handoff;
  // One actual framebuffer readback per phase, immediately after a rendered
  // handoff frame. Its synchronous cost is recorded, never treated as FPS.
  if(!handoffFrame&&forestRebuilt&&s.forest?.handoff){
    const begin=performance.now(),canvas=document.querySelector('#game canvas');
    try{handoffFrame={frame:s.frame,atMs:now-start,position:s.position,forest:s.forest,width:canvas.width,height:canvas.height,
      dataUrl:canvas.toDataURL('image/png'),kind:'Actual unretouched framebuffer during first observed forest replacement',requiresImageInspection:true};}
    catch(error){handoffFrame={frame:s.frame,error:error.message,usable:false};}
    handoffFrame.readbackMs=performance.now()-begin;
  }
  if(!structuralFrame&&structuralEvents.length){
    const begin=performance.now(),canvas=document.querySelector('#game canvas');
    try{structuralFrame={frame:s.frame,atMs:now-start,position:s.position,camera,probes:structuralProbes,width:canvas.width,height:canvas.height,
      dataUrl:canvas.toDataURL('image/png'),kind:'Actual unretouched framebuffer during first structural owner transition',requiresImageInspection:true,
      visualGate:'PARTIAL until the actual deck/pier/cap is inspectable; geometric projection and residency do not establish visibility'};}
    catch(error){structuralFrame={frame:s.frame,error:error.message,usable:false};}
    structuralFrame.readbackMs=performance.now()-begin;
  }
  const forestReady=forestRebuilt&&seenHandoff&&!s.forest?.pending&&!s.forest?.handoff;
  const proxyReady=!spec.requireCityProxy||((s.proxies?.builds??0)>(initial.proxies?.builds??0)&&!s.proxies?.pending);
  const pendingClear=s.streaming.pending===0&&s.vegetation.pending===0&&s.vegetation.uploads.queued===0;
  const coordinate=s.position[spec.candidate.axis==='x'?0:2],startCoordinate=initial.position[spec.candidate.axis==='x'?0:2];
  const crossed=boundary=>(coordinate-boundary)*(startCoordinate-boundary)<0;
  const boundaries=crossed(spec.candidate.detailBoundary)&&crossed(spec.candidate.reserveBoundary);
  const unsafe=s.recovery.pending||s.recovery.count!==initial.recovery.count||!Number.isFinite(value.along)
    ||Math.abs(value.lateral)>Math.max(2.5,spec.candidate.width*.5-.4)||!!s.vegetation.error;
  const eventChecks={targetReached,stationary,detailAndReserveBoundaryCrossed:boundaries,chunkPublicationChanged:publication,
    forestRebuilt,forestHandoffSampled:seenHandoff,forestReplacementComplete:forestReady,
    cityProxyReplacementComplete:proxyReady,structuralOwnerTransition:probes.length?structuralEvents.length>0:null,pendingClear};
  return {value,newlyReached,unsafe,eventChecks,complete:targetReached&&stationary&&boundaries&&publication&&forestReady&&proxyReady&&pendingClear&&(!probes.length||structuralEvents.length>0)};
 }
 return{sample,result:()=>({samples,coverageEvents,handoffFrame,structuralFrame,structuralEvents,wallMs:performance.now()-start})};
}

function summarize(phase,heading,origin){
 const first=phase.samples[0],last=phase.samples.at(-1),diff=get=>get(last)-get(first);
 const signed=(last.position[0]-first.position[0])*heading.x+(last.position[2]-first.position[2])*heading.z;
 return{status:phase.stopReason==='target-and-residency-observed'?'OBSERVED':'UNVERIFIED',
  requestedDirectionObserved:phase.name==='reverse'?signed<-.15:signed>.15,signedTravelMetres:signed,
  finalAlongMetres:last.along,targetAlongMetres:phase.targetAlong,finalSignedSpeedMetresPerSecond:last.speed,
  distanceFromSequenceStartMetres:Math.hypot(last.position[0]-origin[0],last.position[2]-origin[2]),
  chunkPublicationChanges:Math.max(0,phase.coverageEvents.length-1),generationRevisionDelta:diff(s=>s.streaming.revision),
  forestRebuildDelta:diff(s=>s.forest.rebuilds),forestHandoffSampled:phase.samples.some(s=>s.forest.handoff),
  proxyBuildDelta:diff(s=>s.proxies.builds),treeUploadDelta:diff(s=>s.vegetation.uploads.completed),
  reflectionPublicationDelta:diff(s=>s.aux.reflections.mask.updates),
  recoveryCountDelta:diff(s=>s.recovery.count),eventChecks:phase.eventChecks,
  structuralOwnerTransitions:phase.structuralEvents.length,structuralVisualAcceptance:phase.structuralEvents.length?'PARTIAL: inspect actual transition PNG against projected deck/pier/cap; visibility is not inferred':null,
  visualAcceptance:'Requires inspection of actual endpoint PNGs. Sparse images cannot prove every transient frame or opaque handoff.',
  hardwarePerformanceAcceptance:'UNVERIFIED: SwiftShader, QA sampling and screenshots are diagnostic, not desktop GPU timing'};
}

async function run(){
 if(!config.url)throw Error('Set the root-approved production FIDELITY_URL');
 const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
 fs.mkdirSync(config.output,{recursive:true});const reportFile=path.join(config.output,'motion-report.json');
 if(fs.existsSync(reportFile))throw Error('Evidence exists; choose a fresh label');
 const report={config,startedAt:new Date().toISOString(),kind:'AFTER-ONLY actual production road-centred motion probes',
  renderer:'Chromium WebGL2 / SwiftShader',hardwareFpsMeasured:false,inputSha256:hash(inputFile),inputMetadata:source,
  scenes:[],errors:[],captureWarnings:[],limitations:[
   'These validated road-centred positions and headings differ from the ten primary comparison cameras; forest probe uses the adjoining West Coast Road.',
   'Native mode runs ordinary RAF physics/render/quality/streaming. Functional mode renders driveFrames(1) and yields the browser event loop after each frame; it does not validate ordinary pacing.',
   'Travel targets are relative to the sequence start. Forward/reverse/reentry are continuous within a mode, with actual braking and no teleports between phases.',
  'Selected phases run in original order from the prepared start. Omitted preceding phases are not silently simulated; phase selection is recorded and an incomplete sequence cannot pass round-trip acceptance.',
   'Each mode replays a validated stationary pose. settle:false leaves streaming/vegetation work active. Later modes retain warm shared caches.',
   'Frame and wall caps produce explicit UNVERIFIED results if travel, replacement or stability is not observed. No synthetic fast-forward or hidden settle call completes a gate.',
   'Lightweight counters are recorded every frame; full quality/reflective state is sampled sparsely and may remain unchanged between samples.',
   'Native QA timing trace retains at most its last360frames; lightweight per-frame motion samples are retained for the whole phase.',
   'Initial/endpoint PNGs are actual unretouched game images. A single same-frame canvas readback captures a sampled forest handoff; its synchronous cost is recorded. Black/cleared readbacks must be rejected after image inspection. Sparse images cannot prove every intermediate transition.'
  ]};
 try{report.workingTree={commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),status:execFileSync('git',['status','--short'],{encoding:'utf8'}).trim()};}catch{}
 const save=()=>fs.writeFileSync(reportFile,JSON.stringify(report,null,2));
 const error=(kind,message)=>{report.errors.push({kind,message,at:new Date().toISOString()});save();};
 async function screenshot(page,file,kind){
  const startedAt=new Date().toISOString(),start=performance.now();
  try{await page.screenshot({path:file,timeout:config.screenshotMs});return{file,sha256:hash(file),width:config.width,height:config.height,kind,
    startedAt,capturedAt:new Date().toISOString(),callWallMs:performance.now()-start,timingLimit:'GPU drain and capture overhead; not frame rate'};}
  catch(e){if(e.name!=='TimeoutError')throw e;
   const warning={kind:'screenshot-timeout',file,message:e.message,startedAt,completedAt:new Date().toISOString(),callWallMs:performance.now()-start};
   report.captureWarnings.push(warning);save();return{...warning,usable:false,visualAcceptance:'UNVERIFIED: actual PNG missing'};}
 }
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:config.width,height:config.height},deviceScaleFactor:1});page.setDefaultTimeout(config.startupMs);
  page.on('pageerror',e=>error('pageerror',e.stack||e.message));page.on('crash',()=>error('pagecrash','Chromium page crashed'));
  page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader|GL_INVALID|ERROR:\s*0:/.test(m.text()))error('shader-webgl',m.text());if(m.text().startsWith('MOTION SAMPLE'))console.log(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  const url=new URL(config.url);url.searchParams.set('qa','1');report.actualUrl=url.href;save();
  await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.motionSnapshot||document.body.dataset.uiState==='error');
  if(!await page.evaluate(()=>!!window.__everwild?.motionSnapshot&&!!window.__everwild?.setNativeControls))throw Error('Production build lacks required motion QA hooks');
  await page.waitForSelector('#loading',{state:'detached'});await page.addStyleTag({content:'#app > :not(#game){visibility:hidden!important}'});
  await page.evaluate('window.__fidelityPhaseCollector = '+phaseCollector.toString());
  report.rendererInfo=await page.evaluate(()=>__everwild.rendererInfo());report.county=await page.evaluate(()=>__everwild.county());
  report.loadedScripts=await page.evaluate(()=>[...document.scripts].map(s=>s.src).filter(Boolean));save();console.log('MOTION READY',report.rendererInfo.renderer);
  for(const corridor of inputs){
   if(hash(corridor.input.baselineImage)!==corridor.input.baselineSha256)throw Error('Immutable baseline changed');
   const scene={id:corridor.id,corridor,modes:[]};report.scenes.push(scene);save();
   for(const mode of modes){
    const input={...corridor.input,weatherMode:'native',settle:false};console.log('MOTION PREPARE',scene.id,mode);
    const preparation=await deadline(page.evaluate(s=>__everwild.replayCapture(s),input),config.startupMs,'Motion replay');
    const sequence={mode,startedAt:new Date().toISOString(),preparation,phases:[]};scene.modes.push(sequence);save();
    const initialFile=path.join(config.output,`${scene.id}-${mode}-initial.png`);
    sequence.initialImage=await screenshot(page,initialFile,'Actual unretouched after-only prepared start');save();
    const origin=preparation.snapshot.position,heading=corridor.candidate.heading;
    for(const target of corridor.targets.filter(t=>phases.includes(t.name))){
     const spec={...target,origin,heading,candidate:corridor.candidate,requireCityProxy:/^(01|02)/.test(scene.id),
      sampleEvery:config.sampleEvery,stopSpeed:config.stopSpeed,stoppedFrames:config.stoppedFrames,stoppedMs:config.stoppedMs,
      frameLimit:mode==='native'?config.nativeFrames:config.functionalFrames,wallLimit:config.phaseMs};
     const began=new Date().toISOString();console.log('MOTION PHASE',scene.id,mode,target.name,'target',target.along,'m');
     let phase;
     if(mode==='native'){
      phase=await deadline(page.evaluate(spec=>new Promise(resolve=>{
       const api=__everwild,collector=__fidelityPhaseCollector(spec),start=performance.now();let done=false,raf=0,count=0,last;
       api.startNativeLoop(spec.controls);last=collector.sample();
       function finish(reason){if(done)return;done=true;cancelAnimationFrame(raf);clearTimeout(timer);const end=api.stopNativeLoop();
        resolve({...collector.result(),stopReason:reason,eventChecks:last.eventChecks,nativeTrace:api.nativeTrace(),endSnapshot:end,camera:api.captureState(),watcherFrames:count});}
       const timer=setTimeout(()=>finish('wall-limit'),spec.wallLimit);
       function watch(){if(done)return;count++;last=collector.sample();if(last.newlyReached)api.setNativeControls(['brake']);
        if(count%24===0)console.log('MOTION SAMPLE',spec.name,count,last.value.along.toFixed(2),last.value.speed.toFixed(2));
        if(last.unsafe)finish('unsafe-or-recovery');else if(last.complete)finish('target-and-residency-observed');
        else if(count>=spec.frameLimit)finish('frame-limit');else if(performance.now()-start>=spec.wallLimit)finish('wall-limit');else raf=requestAnimationFrame(watch);}
       raf=requestAnimationFrame(watch);
      }),spec),config.phaseMs+5000,'Native motion phase');
     }else{
      await page.evaluate(spec=>{__everwild.stopNativeLoop();window.__fidelityFunctional={collector:__fidelityPhaseCollector(spec),controls:spec.controls};__fidelityFunctional.last=__fidelityFunctional.collector.sample();},spec);
      const start=performance.now();let count=0,stopReason='frame-limit',frameTimeout=null;const steps=[];
      while(count<spec.frameLimit){
       const remaining=config.phaseMs-(performance.now()-start);if(remaining<=0){stopReason='wall-limit';break;}
       let step;try{step=await deadline(page.evaluate(async()=>{
        const state=__fidelityFunctional,start=performance.now();__everwild.driveFrames(1,state.controls);const rendered=performance.now()-start;
        state.last=state.collector.sample();if(state.last.newlyReached)state.controls=['brake'];
        await new Promise(resolve=>setTimeout(resolve,0));
        return{renderMs:rendered,eventLoopMs:performance.now()-start,unsafe:state.last.unsafe,complete:state.last.complete,
         along:state.last.value.along,speed:state.last.value.speed};
       }),config.frameMs,'Single rendered functional frame');}
       catch(e){if(e.code!=='FIDELITY_DEADLINE')throw e;stopReason='single-frame-timeout';frameTimeout={message:e.message,at:new Date().toISOString(),submittedFrames:count+1,completedSubmissions:count};break;}
       count++;steps.push(step);if(count%24===0)console.log('MOTION FRAME',scene.id,mode,target.name,count,step.along.toFixed(2));
       if(step.unsafe){stopReason='unsafe-or-recovery';break;}if(step.complete){stopReason='target-and-residency-observed';break;}
       if(report.errors.length){stopReason='shader-or-page-error';break;}
      }
      try{phase=await deadline(page.evaluate(()=>({...__fidelityFunctional.collector.result(),eventChecks:__fidelityFunctional.last.eventChecks,endSnapshot:__everwild.snapshot(),camera:__everwild.captureState()})),frameTimeout?10000:config.frameMs,'Retrieve functional partial trace');}
      catch(e){sequence.phases.push({name:target.name,stopReason,functionalFrames:count,steps,frameTimeout,collectorUnavailable:e.message,
        observations:{status:'UNVERIFIED',visualAcceptance:'UNVERIFIED: bounded trace retrieval failed'}});save();throw e;}
      Object.assign(phase,{stopReason,functionalFrames:count,simulationSeconds:count/60,steps,frameTimeout,
       inFlightFrameWallLimitMs:config.frameMs,phaseWallOvershootMs:Math.max(0,performance.now()-start-config.phaseMs),
       timingLimit:'The wall cap stops new submissions; one already submitted frame may finish afterward. Timed-out submission may appear in retrieved collector samples; only completed Node submissions are counted in functionalFrames.'});
     }
     for(const [key,suffix]of [['handoffFrame','handoff'],['structuralFrame','structural-transition']])if(phase[key]?.dataUrl){
      const frame=phase[key],file=path.join(config.output,`${scene.id}-${mode}-${target.name}-${suffix}.png`);
      fs.writeFileSync(file,Buffer.from(frame.dataUrl.split(',')[1],'base64'));delete frame.dataUrl;
      Object.assign(frame,{file,sha256:hash(file),timingLimit:'Synchronous framebuffer readback; no hardware pacing conclusion'});
     }
     Object.assign(phase,{name:target.name,targetAlong:target.along,controls:target.controls,startedAt:began,completedAt:new Date().toISOString(),limits:{frames:spec.frameLimit,wallMs:spec.wallLimit}});
     phase.observations=summarize(phase,heading,origin);sequence.phases.push(phase);save();
     const file=path.join(config.output,`${scene.id}-${mode}-${target.name}.png`);
     phase.image=await screenshot(page,file,'Actual unretouched after-only endpoint');save();
     console.log('MOTION DONE',scene.id,mode,target.name,JSON.stringify(phase.observations));
     if(report.errors.length)throw Error('Shader/page error recorded');
     if(phase.stopReason==='unsafe-or-recovery'){sequence.aborted=true;break;}
    }
    sequence.completedAt=new Date().toISOString();save();
   }
  }
 }catch(e){error('harness',e.stack||e.message);throw e;}
 finally{report.completedAt=new Date().toISOString();save();await browser.close();console.log('MOTION BROWSER CLOSED');}
}
if(process.argv.includes('--plan'))console.log(JSON.stringify({...config,launchesBrowser:false,corridors:inputs.map(s=>({id:s.id,candidate:s.candidate,targets:s.targets,validatedPhysics:s.validation.passed}))},null,2));
else run().catch(e=>{console.error(e);process.exitCode=1;});
