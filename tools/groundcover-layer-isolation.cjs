// Actual frozen production replay. Every comparison removes one vegetation
// layer; it never replaces the world, changes weather or advances simulation.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const dir='artifacts/fidelity-closeout-2026-11-05',inputsPath=process.env.FIDELITY_INPUTS||dir+'/replay-inputs.json';
const source=JSON.parse(fs.readFileSync(inputsPath)),label=process.env.FIDELITY_LAYER_LABEL||'r4-layers';
if(!/^[\w-]+$/.test(label))throw Error('Unsafe evidence label');
const out=path.join(dir,'vegetation',label),reportFile=path.join(out,'isolation.json');
const names=(process.env.FIDELITY_LAYER_NAMES||'06-village-dusk').split(',');
const selected=names.map(id=>{const input=source.inputs.find(v=>v.id===id);if(!input)throw Error('Unknown view '+id);return input;});
const sweep=process.env.FIDELITY_GRASS_SWEEP==='1';
const controls=sweep?[
 {id:'all',options:{reset:true}},
 {id:'base40-near140',options:{baseNear:.4,nearHeight:1.4}},
 {id:'base40-near180',options:{baseNear:.4,nearHeight:1.8}},
 {id:'base60-near180',options:{baseNear:.6,nearHeight:1.8}},
 {id:'base60-near220',options:{baseNear:.6,nearHeight:2.2}},
 {id:'base75-near180',options:{baseNear:.75,nearHeight:1.8}},
 {id:'base75-near220',options:{baseNear:.75,nearHeight:2.2}},
 {id:'restored',options:{restore:true}},
]:['all','base-off','near-off','native-grass-off','native-fern-off','native-shrub-off','restored'].map(id=>({id,options:id==='all'?{reset:true}:id==='restored'?{restore:true}:{hide:[id.replace(/-off$/,'')]}}));
const config={url:process.env.FIDELITY_URL||null,buildRoot:process.env.FIDELITY_BUILD_ROOT||null,width:source.width,height:source.height,names,out,
 controls};
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
async function capture(){
 if(!config.url||!config.buildRoot)throw Error('Set root-approved FIDELITY_URL and FIDELITY_BUILD_ROOT');
 if(fs.existsSync(reportFile))throw Error('Evidence already exists; choose a new FIDELITY_LAYER_LABEL');
 fs.mkdirSync(out,{recursive:true});
 const report={kind:sweep?'Actual frozen game diagnostic height sweep; not production acceptance':'Actual unretouched game visibility-isolation controls',config,startedAt:new Date().toISOString(),inputsSha256:digest(inputsPath),views:[],errors:[],hardwareFpsMeasured:false};
 const save=()=>fs.writeFileSync(reportFile,JSON.stringify(report,null,2));save();
 const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:320,height:200},deviceScaleFactor:1});page.setDefaultTimeout(600000);
  page.on('pageerror',e=>{report.errors.push({kind:'page',message:e.message});save();});
  page.on('console',m=>{if(m.type()==='error'&&/THREE|shader|WebGL|GL_INVALID|ERROR:\s*0:/.test(m.text())){report.errors.push({kind:'shader-webgl',message:m.text()});save();}});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  const url=new URL(config.url);url.searchParams.set('qa','1');await page.goto(url.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.replayCapture||document.body.dataset.uiState==='error');
  if(!await page.evaluate(()=>!!window.__everwild?.groundcoverLayers))throw Error('Production QA groundcoverLayers hook unavailable');
  await page.waitForSelector('#loading',{state:'detached'});await page.addStyleTag({content:'#app > :not(#game){visibility:hidden!important}'});
  report.rendererInfo=await page.evaluate(()=>__everwild.rendererInfo());report.loadedScripts=await page.evaluate(()=>[...document.scripts].map(s=>s.src).filter(Boolean));save();
  for(const original of selected){
   let viewControls=config.controls;
   if(sweep&&report.views.length&&process.env.FIDELITY_SWEEP_PICK_FILE){
    const file=process.env.FIDELITY_SWEEP_PICK_FILE;console.log('LAYER WAITING FOR REVIEWED COMBINATIONS',file);
    const deadline=Date.now()+180000;
    while(!fs.existsSync(file)&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,500));
    if(!fs.existsSync(file))throw Error('No reviewed sweep choices supplied for the follow-up view');
    const picked=JSON.parse(fs.readFileSync(file)).controls;
    if(!Array.isArray(picked)||picked.length!==2||picked.some(id=>!controls.some(c=>c.id===id&&c.options.baseNear!==undefined)))throw Error('Choose exactly two captured height combinations');
    viewControls=[controls[0],...controls.filter(c=>picked.includes(c.id)),controls.at(-1)];
   }
   assert.equal(digest(original.baselineImage),original.baselineSha256,'Original baseline changed');
   const input={...original,weatherMode:'matched',settle:true},view={id:input.id,input,frames:[]};report.views.push(view);save();console.log('LAYER PREPARE',view.id);
   await page.setViewportSize({width:320,height:200});await page.evaluate(()=>window.dispatchEvent(new Event('resize')));await page.evaluate(s=>__everwild.replayCapture(s),input);
   // Playwright's viewport promise does not guarantee the application's resize
   // handler has run. Force that existing handler before preparing the replay;
   // otherwise the first control can capture a freshly cleared drawing buffer.
   await page.setViewportSize({width:config.width,height:config.height});await page.evaluate(()=>window.dispatchEvent(new Event('resize')));view.preparation=await page.evaluate(s=>__everwild.replayCapture(s),input);
   const fixed=await page.evaluate(()=>__everwild.captureState());
   try{
    for(const {id:variant,options} of viewControls){
     const layers=await page.evaluate(options=>__everwild.groundcoverLayers(options),options);
     const state=await page.evaluate(()=>({camera:__everwild.captureState(),snapshot:__everwild.snapshot()}));
     assert.deepEqual(state.camera,fixed,'Camera or weather changed during visibility control');
     const targets={ao:state.snapshot.post.softOcclusion.resolution,fog:state.snapshot.post.volumetricFog.resolution,bloom:state.snapshot.post.bloomResolution};
     if(!view.renderTargets)view.renderTargets=targets;
     else assert.deepEqual(targets,view.renderTargets,'Post-processing resolution changed during the frozen control');
     assert.equal(targets.ao[0],Math.round(config.width*.5),'Viewport resize has not reached post targets');
     const file=path.join(out,`${view.id}-${variant}.png`);await page.screenshot({path:file});
     view.frames.push({variant,file,sha256:digest(file),layers,...state,capturedAt:new Date().toISOString()});save();console.log('LAYER CAPTURED',view.id,variant);
     if(report.errors.length)throw Error('Page/shader errors recorded; aborting');
    }
   }finally{await page.evaluate(()=>__everwild.groundcoverLayers({restore:true}));}
   view.restoredImageMatches=view.frames[0].sha256===view.frames.at(-1).sha256;save();assert(view.restoredImageMatches,'Visibility/parameter controls did not restore the exact original image');
  }
 }catch(e){report.errors.push({kind:'harness',message:e.stack||e.message});throw e;}
 finally{report.completedAt=new Date().toISOString();save();await browser.close();console.log('LAYER BROWSER CLOSED');}
}
if(process.argv.includes('--plan'))console.log(JSON.stringify({...config,launchesBrowser:false},null,2));
else capture().catch(e=>{console.error(e);process.exitCode=1;});
