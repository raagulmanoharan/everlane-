// Matched gameplay cameras, weather and seeds; concept art is never a result.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const output='artifacts/visual-fidelity',stage=process.env.STAGE||'after';
const base=process.env.GAME_URL||'http://127.0.0.1:5440';
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.SOFTWARE_GL==='0'?[]:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])]});
 const errors=[],views=[];
 try{
  const fullHD=process.env.FULL_HD==='1';
  // Compile/load at a smaller viewport on the software validation host, then
  // render the unchanged scene at the full requested resolution for capture.
  const page=await browser.newPage({viewport:{width:800,height:450}});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.type()==='error'&&/THREE|shader|WebGL/.test(m.text())){errors.push(m.text());console.error(m.text());}});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto(base+'/?qa=1&seed=evergreen',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.climate);await page.waitForSelector('#loading',{state:'detached'});
  const captureWidth=Number(process.env.CAPTURE_WIDTH)||(fullHD?1920:1280);await page.setViewportSize({width:captureWidth,height:Math.round(captureWidth*9/16)});
  await page.evaluate(async()=>{await __everwild.botanyReady();__everwild.view('third-person');});
  await page.addStyleTag({content:'#hud,#start-screen,#pause-menu,#game-ui,.game-ui,#speedometer,.tools,.hud-actions,.controls{visibility:hidden!important}'});
  for(const name of (process.env.VIEWS||'wet,dry,night').split(',')){
   const state=await page.evaluate(name=>{
    __everwild.climate({elapsed:13320,solarElapsed:name==='night'?23000:13320,mist:.78,weatherAmount:name==='dry'?.3:.76,wetness:name==='dry'?0:.95});
    __everwild.settleFilm();return __everwild.view('third-person');
   },name);
   await page.screenshot({path:`${output}/${stage}-${name}.png`});views.push({name,state});console.log('Captured',stage,name);
  }
  const gpu=await page.evaluate(()=>{const gl=document.querySelector('canvas').getContext('webgl2'),e=gl?.getExtension('WEBGL_debug_renderer_info');return gl?{renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),timerAvailable:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')}:null;});
  const profile=process.env.PROFILE==='1'?await page.evaluate(async()=>{
   const gl=document.querySelector('canvas').getContext('webgl2'),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),samples=[];
   for(let i=0;i<4;i++){
    const q=ext?gl.createQuery():null;
    if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q);
    const start=performance.now(),state=__everwild.view('third-person'),cpuSubmitMs=performance.now()-start;
    if(q)gl.endQuery(ext.TIME_ELAPSED_EXT);
    let gpuMs=null;
    if(q){const deadline=performance.now()+60000;while(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&performance.now()<deadline)await new Promise(r=>setTimeout(r,30));if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(ext.GPU_DISJOINT_EXT))gpuMs=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q);}
    samples.push({cpuSubmitMs,gpuMs,render:state.render,memory:state.memory});
   }
   return {samples,note:'Software GPU timings describe this test host, not capable desktop GPU FPS.'};
  }):null;
  fs.writeFileSync(`${output}/${stage}.json`,JSON.stringify({errors,gpu,views,profile},null,2));if(errors.length)throw Error(errors.join('\n'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
