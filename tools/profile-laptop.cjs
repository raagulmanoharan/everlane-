// Fixed-seed end-to-end browser run. For a Mac, run locally on the target
// machine; a software renderer or hidden/minimized tab is not hardware proof.
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
let playwright;
try{playwright=require(process.env.PLAYWRIGHT_PATH||'playwright');}
catch(error){
  if(!process.env.PLAYWRIGHT_PATH&&fs.existsSync('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
    playwright=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
  else throw error;
}
const browserName=process.env.PROFILE_BROWSER||'chromium';
if(!['chromium','webkit'].includes(browserName))throw new Error('PROFILE_BROWSER must be chromium or webkit');
const seed=process.env.PROFILE_SEED||'evergreen';
const base=process.env.PROFILE_URL||'http://127.0.0.1:5410/';
const duration=Number(process.env.PROFILE_SECONDS||12);
if(!Number.isFinite(duration)||duration<2||duration>120)throw new Error('PROFILE_SECONDS must be between 2 and 120');
const width=Number(process.env.PROFILE_WIDTH||1280),height=Number(process.env.PROFILE_HEIGHT||720);
if(!Number.isInteger(width)||!Number.isInteger(height)||width<320||height<240||width>3840||height>2160)throw new Error('PROFILE_WIDTH/HEIGHT outside supported range');
const dpr=Number(process.env.PROFILE_DPR||(process.platform==='darwin'?2:1));
if(!Number.isFinite(dpr)||dpr<.5||dpr>4)throw new Error('PROFILE_DPR must be between 0.5 and 4');
const headless=process.env.PROFILE_HEADLESS==='1';
const software=process.env.PROFILE_SOFTWARE==='1';
const executablePath=process.env.CHROMIUM_PATH||(process.platform==='linux'&&fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const launch={headless};
if(browserName==='chromium'){
  if(executablePath)launch.executablePath=executablePath;
  if(software)launch.args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
}
function stats(values){
  const sorted=values.slice().sort((a,b)=>a-b),at=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]??null;
  return {count:sorted.length,medianMs:at(.5),p95Ms:at(.95),p99Ms:at(.99),maxMs:sorted.at(-1)??null};
}
(async()=>{
  fs.mkdirSync('artifacts',{recursive:true});
  const browser=await playwright[browserName].launch(launch),errors=[];
  try{
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr});
    if(process.env.PROFILE_HARDWARE_ONLY==='1'){
      const gpu=await page.evaluate(()=>{const c=document.createElement('canvas'),gl=c.getContext('webgl2');if(!gl)return null;const ext=gl.getExtension('WEBGL_debug_renderer_info'),name=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);return {renderer:name,timerAvailable:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')};});
      if(!gpu||/swiftshader|llvmpipe|software/i.test(gpu.renderer)){
        const report={status:'hardware-unavailable',targetPixels:[width*dpr,height*dpr],gpu,hardware60FpsEstablished:false,note:'Stopped before loading the game: a software renderer cannot validate desktop GPU FPS.'};
        fs.writeFileSync(path.join('artifacts','laptop-profile.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));return;
      }
    }
    await page.addInitScript(()=>{
      window.__profileLongTasks=[];window.__profileLongTasksSupported=false;
      try{new PerformanceObserver(list=>{for(const event of list.getEntries())window.__profileLongTasks.push({startMs:event.startTime,durationMs:event.duration});}).observe({type:'longtask',buffered:true});window.__profileLongTasksSupported=true;}catch{}
    });
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    const url=new URL(base);url.searchParams.set('qa','1');url.searchParams.set('seed',seed);
    const navigation=Date.now();await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>!!window.__everwild,null,{timeout:300000});
    await page.waitForSelector('#loading',{state:'detached',timeout:300000});
    await page.waitForTimeout(3000);
    await page.evaluate(()=>window.__everwild.gpuTiming?.(true));
    const before=await page.evaluate(()=>{
      const canvas=document.querySelector('#game canvas'),gl=canvas.getContext('webgl2');
      const ext=gl?.getExtension('WEBGL_debug_renderer_info');
      return {state:window.__everwild.snapshot(),renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER),vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):gl?.getParameter(gl.VENDOR),pixelWidth:canvas.width,pixelHeight:canvas.height};
    });
    await page.keyboard.down('KeyW');
    let sample;
    try{
      sample=await page.evaluate(ms=>new Promise(resolve=>{
        const frames=[],start=performance.now();let last=null,hidden=false;
        function tick(now){if(document.hidden)hidden=true;if(last!==null)frames.push(now-last);last=now;if(now-start>=ms)resolve({frames,hidden,startedMs:start,endedMs:now,elapsedMs:now-start});else requestAnimationFrame(tick);}
        requestAnimationFrame(tick);
      }),duration*1000);
    }finally{await page.keyboard.up('KeyW');}
    const after=await page.evaluate(({start,end})=>{
      const state=window.__everwild.snapshot();window.__everwild.stop();
      return {state,longTasksSupported:window.__profileLongTasksSupported,longTasks:window.__profileLongTasks.filter(x=>x.startMs<end&&x.startMs+x.durationMs>start)};
    },{start:sample.startedMs,end:sample.endedMs});
    const softwareDetected=/swiftshader|llvmpipe|software/i.test(before.renderer||'');
    const distance=Math.hypot(after.state.position[0]-before.state.position[0],after.state.position[2]-before.state.position[2]);
    const output={
      scenario:`fixed seed, cockpit, ${width}x${height} CSS pixels, acceleration held`,
      seed,durationSeconds:duration,browser:browserName,browserVersion:browser.version(),headless,
      platform:process.platform,architecture:process.arch,osRelease:os.release(),cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,
      renderer:before.renderer??null,vendor:before.vendor??null,softwareRequested:software,softwareDetected,
      deviceScaleFactor:dpr,pixels:[before.pixelWidth,before.pixelHeight],startupAndWarmupMs:Date.now()-navigation-sample.elapsedMs,
      frameIntervals:stats(sample.frames),sampleElapsedMs:sample.elapsedMs,tabHidden:sample.hidden,
      gpuMainRender:after.state.post.gpuTiming??null,
      drivenDistanceMeters:distance,recoveries:after.state.recovery.count-before.state.recovery.count,
      initialSpeedKmh:before.state.speed,finalSpeedKmh:after.state.speed,
      initialDrawCalls:before.state.render.calls,finalDrawCalls:after.state.render.calls,
      initialTriangles:before.state.render.triangles,finalTriangles:after.state.render.triangles,
      initialQuality:before.state.quality,finalQuality:after.state.quality,initialLighting:before.state.lighting.night,finalLighting:after.state.lighting.night,longTasksSupported:after.longTasksSupported,longTasks:after.longTasks,errors,
    };
    output.basicConditionsMet=!!output.renderer&&!softwareDetected&&!software&&!headless&&!sample.hidden&&sample.frames.length>=30&&errors.length===0;
    output.evidenceNote='A named renderer and these basic conditions do not prove GPU timing accuracy or hardware comparability.';
    fs.writeFileSync(path.join('artifacts','laptop-profile.json'),JSON.stringify(output,null,2)+'\n');
    await page.screenshot({path:path.join('artifacts','laptop-profile.png'),timeout:180000});
    console.log(JSON.stringify(output,null,2));
    if(errors.length)process.exitCode=1;
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
