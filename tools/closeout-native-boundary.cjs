// Bounded, actual RAF diagnostic. Never fast-forwards simulation or teleports
// during a sequence. It cannot replace full cold/warm or hardware acceptance.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const inputFile=process.env.BOUNDARY_INPUTS||'artifacts/fidelity-closeout-2026-11-05/reviewer/native-boundary-inputs.json';
const input=JSON.parse(fs.readFileSync(inputFile));
const selected=(process.env.BOUNDARY_IDS||input.probes.map(p=>p.id).join(',')).split(',');
const probes=selected.map(id=>{const p=input.probes.find(p=>p.id===id);if(!p?.validation?.passed)throw Error('Unvalidated probe '+id);return p;});
if(probes.length>3)throw Error('At most three sequences');
const phaseMs=Math.min(90000,Math.max(1000,Number(process.env.BOUNDARY_PHASE_MS||90000)));
const output=process.env.BOUNDARY_OUTPUT||'artifacts/fidelity-closeout-2026-11-05/reviewer/native-boundary';
const config={inputFile,inputSha256:hash(inputFile),ids:selected,phaseMs,width:320,height:200,output};
async function deadline(p,ms,label){let timer;try{return await Promise.race([p,new Promise((_,r)=>{timer=setTimeout(()=>r(Error(label+' exceeded wall limit')),ms);})]);}finally{clearTimeout(timer);}}

function nativePhase(spec){return new Promise(resolve=>{
 const api=__everwild,index=spec.axis==='x'?0:2,initial=api.motionSnapshot(),samples=[],frames=[];
 const firstCell=Math.round(initial.position[index]/(spec.kind==='chunk'?64:128));
 const start=performance.now();let done=false,raf,timer,crossed=false,publication=false,completed=false,lastFrame=-1,readbacks=0;
 const initialKeys=initial.coverage.chunkKeys.slice().sort().join('|');
 const initialBuilds=spec.kind==='forest'?initial.forest.rebuilds:initial.streaming.revision;
 const getFrame=label=>{
  const canvas=document.querySelector('#game canvas'),before=performance.now();
  try{frames.push({label,frame:api.motionSnapshot().frame,width:canvas.width,height:canvas.height,dataUrl:canvas.toDataURL('image/png'),readbackMs:performance.now()-before,requiresInspection:true});}
  catch(error){frames.push({label,error:error.message,usable:false});}
  readbacks++;
 };
 function finish(reason){if(done)return;done=true;cancelAnimationFrame(raf);clearTimeout(timer);api.stopNativeLoop();
  resolve({reason,wallMs:performance.now()-start,initial,samples,frames,nativeTrace:api.nativeTrace(),crossed,publication,completed,
   acceptance:'UNVERIFIED until actual frames are inspected; narrow boundary diagnostic only',hardwareFpsMeasured:false});}
 api.startNativeLoop([spec.direction>0?'gas':'reverse']);
 function watch(){if(done)return;const s=api.motionSnapshot();
  if(s.frame!==lastFrame){lastFrame=s.frame;
   const cell=Math.round(s.position[index]/(spec.kind==='chunk'?64:128));
   const distance=(s.position[index]-spec.boundary)*spec.axisSign*spec.direction;
   const currentKeys=s.coverage.chunkKeys.slice().sort().join('|');
   const published=spec.kind==='forest'?s.forest.rebuilds>initialBuilds:
    cell!==firstCell&&s.streaming.revision>initialBuilds&&currentKeys!==initialKeys;
   const firstPublication=published&&!publication;publication ||= published;
   const firstCrossing=!crossed&&cell!==firstCell;
   crossed ||= firstCrossing;
   samples.push({...s,atMs:performance.now()-start,coordinate:s.position[index],distancePastBoundary:distance,cell,crossed,publication});
   if(firstCrossing&&readbacks<3)getFrame('first-crossing');
   if(firstPublication&&readbacks<3)getFrame(spec.kind==='forest'&&s.forest.handoff?'forest-handoff':'first-publication');
   // Brake only after clearing the boundary; retain the native loop while the
   // cooperative publication completes. No settling helper is called here.
   if(distance>.7)api.setNativeControls(['brake']);
   const settled=Math.abs(s.speed)<.12;
   completed=crossed&&publication&&settled&&(spec.kind==='forest'?!s.forest.pending&&!s.forest.handoff:s.streaming.pending===0);
   if(s.recovery.pending||s.recovery.count!==initial.recovery.count||s.vegetation.error)return finish('unsafe-or-error');
   if(completed){if(readbacks<3)getFrame('replacement-complete');return finish('boundary-publication-complete');}
  }
  if(performance.now()-start>=spec.phaseMs)return finish('wall-limit');
  raf=requestAnimationFrame(watch);
 }
 timer=setTimeout(()=>finish('wall-limit'),spec.phaseMs);raf=requestAnimationFrame(watch);
});}

async function run(){
 if(!process.env.FIDELITY_URL)throw Error('Root-approved FIDELITY_URL required');
 fs.mkdirSync(output,{recursive:true});const reportFile=path.join(output,'report.json');if(fs.existsSync(reportFile))throw Error('Use a fresh output directory');
 const report={config,startedAt:new Date().toISOString(),sourceInputs:input,kind:'AFTER-ONLY short native boundary diagnostic',sequences:[],errors:[],limitations:[
  'Three independently prepared starts; no teleport between phases within a sequence.',
  'Preparation preloads initial ground and forest. settle:false leaves detailed vegetation work pending; this is not an empty-cache launch or proof of all cold streaming paths.',
  'Each phase uses actual RAF and actual physics with a 90 s cap. Timer callbacks may wait for an in-flight render; actual overshoot is recorded.',
  'A short boundary probe does not establish the original 42 m full cold/warm round-trip requirement or desktop GPU performance.',
  'Framebuffer reads add cost; images require visual inspection and cannot establish every intermediate frame.'
 ]};
 const save=()=>fs.writeFileSync(reportFile,JSON.stringify(report,null,2)+'\n');
 const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:320,height:200},deviceScaleFactor:1});
  page.on('pageerror',e=>{report.errors.push(e.message);save();});
  page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader|GL_INVALID|ERROR:\s*0:/.test(m.text())){report.errors.push(m.text());save();}});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  const url=new URL(process.env.FIDELITY_URL);url.searchParams.set('qa','1');
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__everwild?.motionSnapshot,null,{timeout:420000});
  await page.waitForSelector('#loading',{state:'detached',timeout:420000});
  await page.addStyleTag({content:'#app > :not(#game){visibility:hidden!important}'});
  report.renderer=await page.evaluate(()=>__everwild.rendererInfo());
  await page.evaluate('window.__closeoutNativePhase = '+nativePhase.toString());save();
  async function screenshot(file,label){const start=performance.now();await page.screenshot({path:file,timeout:90000});return{file,sha256:hash(file),label,callWallMs:performance.now()-start,requiresInspection:true};}
  for(const probe of probes){
   const sequence={id:probe.id,probe,phases:[]};report.sequences.push(sequence);save();
   sequence.preparation=await deadline(page.evaluate(s=>__everwild.replayCapture(s),probe.input),420000,'Preparation');
   sequence.before=await screenshot(path.join(output,probe.id+'-before.png'),'Actual prepared native-view start');save();
   for(const [name,direction]of[['forward',1],['reverse',-1],['reentry',1]]){
    const phase=await deadline(page.evaluate(spec=>__closeoutNativePhase(spec),{...probe,axisSign:probe.direction,direction,phaseMs}),phaseMs+15000,'Native phase');
    phase.name=name;phase.wallOvershootMs=Math.max(0,phase.wallMs-phaseMs);
    for(const frame of phase.frames)if(frame.dataUrl){const file=path.join(output,`${probe.id}-${name}-${frame.label}.png`);fs.writeFileSync(file,Buffer.from(frame.dataUrl.split(',')[1],'base64'));delete frame.dataUrl;Object.assign(frame,{file,sha256:hash(file)});}
    sequence.phases.push(phase);save();
    phase.after=await screenshot(path.join(output,`${probe.id}-${name}-after.png`),'Actual stopped endpoint');save();
    console.log('BOUNDARY',probe.id,name,phase.reason,phase.samples.length);
    if(phase.reason!=='boundary-publication-complete'){sequence.remainingPhases='NOT ATTEMPTED: preceding phase did not complete';break;}
   }
   sequence.completedAt=new Date().toISOString();save();
  }
 }catch(error){report.errors.push(error.stack||error.message);throw error;}
 finally{report.completedAt=new Date().toISOString();save();await browser.close();}
}
if(process.argv.includes('--plan'))console.log(JSON.stringify({...config,launchesBrowser:false,probes:probes.map(p=>({id:p.id,kind:p.kind,boundary:p.boundary,distance:p.startDistanceToBoundary,passed:p.validation.passed}))},null,2));
else run().catch(e=>{console.error(e);process.exitCode=1;});
