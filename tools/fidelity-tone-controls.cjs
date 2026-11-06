// Actual production grading controls. No world, exposure, lighting or game
// source changes. --plan only writes the plan to stdout; it never opens a browser.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const dir=process.env.FIDELITY_DIR||'artifacts/fidelity-closeout-2026-11-05';
const inputsPath=process.env.FIDELITY_INPUTS||path.join(dir,'replay-inputs.json');
const inputs=JSON.parse(fs.readFileSync(inputsPath));
const original=inputs.inputs.find(v=>v.id==='01-city-night');
if(!original)throw Error('Recorded 01-city-night input missing');
const label=process.env.FIDELITY_TONE_LABEL||'r8-tone-controls';
if(!/^[\w-]+$/.test(label))throw Error('Unsafe output label');
const config={url:process.env.FIDELITY_URL||null,buildRoot:process.env.FIDELITY_BUILD_ROOT||null,
 buildManifest:process.env.FIDELITY_BUILD_MANIFEST||path.join(dir,'production-build-r8.json'),
 width:inputs.width,height:inputs.height,id:original.id,weatherMode:'matched',settle:true,label};
const out=path.join(dir,'captures',label),reportFile=path.join(out,'tone-controls.json');
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const lockState=({camera,snapshot})=>({
 camera:{position:camera.position,quaternion:camera.quaternion,projection:camera.projection},
 weather:Object.fromEntries(['elapsed','solarElapsed','timeOfDay','daylight','weatherAmount','wetness','snowBlend','wind','mood','mist','cloudCover','fogDensity','rainIntensity','snowIntensity'].map(k=>[k,camera.weather[k]])),
 post:Object.fromEntries(['enabled','exposure','saturation','mood','warmth','bloomStrength','bloomRadius','bloomThreshold','grain','grainFrame','halation','chromatic','vignette','pixelRatio','softOcclusion','headlampScatter','depthOfField'].map(k=>[k,snapshot.post[k]])),
 fog:{resolution:snapshot.post.volumetricFog.resolution,steps:snapshot.post.volumetricFog.steps},
 ssr:{enabled:snapshot.post.wetReflections.enabled,resolution:snapshot.post.wetReflections.resolution,steps:snapshot.post.wetReflections.steps},
});
const assertResolution=(snapshot,canvas)=>{
 assert.deepEqual(canvas,[config.width,config.height],'Canvas must match capture pixels');
 assert.equal(snapshot.post.pixelRatio,1,'Controls require the recorded device pixel ratio');
 assert.deepEqual(snapshot.post.softOcclusion.resolution,[Math.ceil(config.width*.5),Math.ceil(config.height*.5)],'AO target must resize');
 assert.deepEqual(snapshot.post.volumetricFog.resolution,[Math.ceil(config.width*.25),Math.ceil(config.height*.25)],'Fog target must resize');
};
async function capture(){
 if(!config.url||!config.buildRoot)throw Error('Set root-approved FIDELITY_URL and FIDELITY_BUILD_ROOT');
 if(fs.existsSync(reportFile))throw Error('Evidence exists; choose a new output label');
 assert.equal(digest(original.baselineImage),original.baselineSha256,'Baseline is immutable');
 const build=JSON.parse(fs.readFileSync(config.buildManifest));
 assert.equal(path.resolve(build.outputDirectory),path.resolve(config.buildRoot),'Production manifest must match the served build');
 fs.mkdirSync(out,{recursive:true});
 const report={config,kind:'Actual unretouched production contrast-on/neutral/restored controls',startedAt:new Date().toISOString(),
  inputsSha256:digest(inputsPath),buildManifestSha256:digest(config.buildManifest),sourceShaders:Object.fromEntries(['src/main.js','src/film-settings.js',...(build.source['src/postprocessing-shaders.js']?['src/postprocessing-shaders.js']:['src/render/grade-stage.js','src/render/film-stage.js'])].map(p=>[p,build.source[p]])),
  rendererToneMappingExposure:{value:.62,provenance:'Frozen production src/main.js constant; this harness never calls reviewExposure'},
  hardwareFpsMeasured:false,frames:[],errors:[],limitations:['contrast=1 disables only the existing contrast curve; other cinematic effects remain unchanged.','Counts describe final display pixels and cannot by themselves distinguish physically dark objects from lost detail.','No hardware performance claim.']};
 const save=()=>fs.writeFileSync(reportFile,JSON.stringify(report,null,2));save();
 const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:320,height:200},deviceScaleFactor:1});page.setDefaultTimeout(900000);
  page.on('pageerror',e=>{report.errors.push({kind:'page',message:e.message});save();});
  page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader|GL_INVALID|ERROR:\s*0:/.test(m.text())){report.errors.push({kind:'shader-webgl',message:m.text()});save();}});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  const url=new URL(config.url);url.searchParams.set('qa','1');await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.replayCapture||document.body.dataset.uiState==='error');
  assert(await page.evaluate(()=>!!window.__everwild?.reviewTone),'Production QA tone controls must be available');
  await page.waitForSelector('#loading',{state:'detached'});await page.addStyleTag({content:'#app > :not(#game){visibility:hidden!important}'});
  report.rendererInfo=await page.evaluate(()=>__everwild.rendererInfo());
  report.loadedScripts=await page.evaluate(()=>[...document.scripts].map(s=>s.src).filter(Boolean));
  const input={...original,weatherMode:'matched',settle:true};report.input=input;save();console.log('TONE PREPARE',input.id);
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
  await page.evaluate(s=>__everwild.replayCapture(s),input);
  await page.setViewportSize({width:config.width,height:config.height});
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
  await page.waitForFunction(({width,height})=>{const c=document.querySelector('#game canvas');return c?.width===width&&c?.height===height;},{width:config.width,height:config.height});
  report.preparation=await page.evaluate(s=>__everwild.replayCapture(s),input);
  const canvas=await page.evaluate(()=>{const c=document.querySelector('#game canvas');return[c.width,c.height];});
  assertResolution(report.preparation.snapshot,canvas);
  const initial=await page.evaluate(()=>__everwild.reviewTone({}));
  const nativeContrast=initial.reviewTone.contrast;assert(nativeContrast>1&&nativeContrast<=1.2,'Native contrast must be bounded and active');
  report.nativeContrast=nativeContrast;report.captureCanvas=canvas;save();
  let locked;
  for(const [variant,contrast]of [['contrast-on',nativeContrast],['contrast-neutral',1],['contrast-restored',nativeContrast]]){
   const snapshot=await page.evaluate(contrast=>__everwild.reviewTone({contrast}),contrast);
   const camera=await page.evaluate(()=>__everwild.captureState());assert.equal(snapshot.reviewTone.contrast,contrast);
   assertResolution(snapshot,canvas);const lock=lockState({camera,snapshot});
   if(locked)assert.deepEqual(lock,locked,'Only the contrast uniform may change');else locked=lock;
   const file=path.join(out,`${input.id}-${variant}.png`);await page.screenshot({path:file});
   report.frames.push({variant,contrast,file,sha256:digest(file),camera,snapshot,lockedState:lock,capturedAt:new Date().toISOString()});save();console.log('TONE CAPTURED',variant);
   if(report.errors.length)throw Error('Page/shader error recorded');
  }
  report.exactRestoredHash=report.frames[0].sha256===report.frames[2].sha256;
  assert(report.exactRestoredHash,'Restoring contrast must restore the exact screenshot hash');report.metadataLocked=true;save();
 }catch(e){report.errors.push({kind:'harness',message:e.stack||e.message});save();throw e;}
 finally{report.completedAt=new Date().toISOString();save();await browser.close();console.log('TONE BROWSER CLOSED');}
 execFileSync('python3',['tools/fidelity-tone-metrics.py',reportFile],{stdio:'inherit'});
}
if(process.argv.includes('--plan'))console.log(JSON.stringify({...config,launchesBrowser:false,frames:['contrast-on','contrast-neutral','contrast-restored']},null,2));
else capture().catch(e=>{console.error(e);process.exitCode=1;});
