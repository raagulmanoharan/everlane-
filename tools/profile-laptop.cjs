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
const outputFile=path.resolve(process.env.PROFILE_OUTPUT||'artifacts/laptop-profile.json');
const duration=Number(process.env.PROFILE_SECONDS||12);
if(!Number.isFinite(duration)||duration<2||duration>120)throw new Error('PROFILE_SECONDS must be between 2 and 120');
const width=Number(process.env.PROFILE_WIDTH||1280),height=Number(process.env.PROFILE_HEIGHT||720);
if(!Number.isInteger(width)||!Number.isInteger(height)||width<320||height<240||width>3840||height>2160)throw new Error('PROFILE_WIDTH/HEIGHT outside supported range');
const dpr=Number(process.env.PROFILE_DPR||(process.platform==='darwin'?2:1));
if(!Number.isFinite(dpr)||dpr<.5||dpr>4)throw new Error('PROFILE_DPR must be between 0.5 and 4');
const headless=process.env.PROFILE_HEADLESS==='1';
const software=process.env.PROFILE_SOFTWARE==='1';
const expectedBackend=process.env.PROFILE_BACKEND||'webgpu';
if(!['webgpu','webgl2'].includes(expectedBackend))throw Error('PROFILE_BACKEND must be webgpu or webgl2');
const adapterText=g=>[g?.renderer,g?.vendor,g?.adapter?.vendor,g?.adapter?.architecture,g?.adapter?.device,g?.adapter?.description].filter(Boolean).join(' ');
const softwareAdapter=g=>g?.adapter?.isFallbackAdapter===true||/swiftshader|llvmpipe|software|lavapipe/i.test(adapterText(g));
const namedAdapter=g=>adapterText(g).replace(/\b(webgl2?|webgpu|webkit|angle|unknown)\b/gi,'').replace(/[\s()[\],]/g,'').length>0;
const executablePath=process.env.CHROMIUM_PATH||(process.platform==='linux'&&fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const launch={headless};
if(browserName==='chromium'){
  if(executablePath)launch.executablePath=executablePath;
  if(software){
    launch.args=expectedBackend==='webgpu'?['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=swiftshader','--disable-vulkan-surface']:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
    if(expectedBackend==='webgpu'&&fs.existsSync('/usr/lib/chromium/vk_swiftshader_icd.json'))launch.env={...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'};
  }
}
function stats(values){
  const sorted=values.slice().sort((a,b)=>a-b),at=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]??null;
  return {count:sorted.length,medianMs:at(.5),p95Ms:at(.95),p99Ms:at(.99),maxMs:sorted.at(-1)??null};
}
(async()=>{
  fs.mkdirSync(path.dirname(outputFile),{recursive:true});
  const browser=await playwright[browserName].launch(launch),errors=[],externalServices=[];
  try{
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr});
    if(process.env.PROFILE_HARDWARE_ONLY==='1'){
      // WebGPU is secure-context-only. Probe a fulfilled page on the game's
      // origin without downloading or starting the world.
      const probe=new URL('/__profile_adapter_only',base).href;
      await page.route(probe,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><title>Adapter probe</title>'}));
      await page.goto(probe);const gpu=await page.evaluate(async backend=>{
        if(backend==='webgpu'){
          const a=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});if(!a)return null;const i=a.info;
          return{backend:'WebGPU',adapter:i?{vendor:i.vendor,architecture:i.architecture,device:i.device,description:i.description,isFallbackAdapter:i.isFallbackAdapter??a.isFallbackAdapter}:null,timerAvailable:a.features.has('timestamp-query')};
        }
        const c=document.createElement('canvas'),gl=c.getContext('webgl2');if(!gl)return null;const ext=gl.getExtension('WEBGL_debug_renderer_info'),name=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);return{backend:'WebGL2',renderer:name,timerAvailable:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')};
      },expectedBackend);await page.unroute(probe);
      if(software||!gpu||softwareAdapter(gpu)||!namedAdapter(gpu)){
        const report={status:'hardware-unavailable-or-unclassified',expectedBackend,softwareRequested:software,browserVersion:browser.version(),targetPixels:[width*dpr,height*dpr],gpu,hardware60FpsEstablished:false,note:'Stopped before loading the game: software or unclassified adapters cannot establish hardware parity.'};
        fs.writeFileSync(outputFile,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));return;
      }
    }
    await page.addInitScript(()=>{
      window.__profileLongTasks=[];window.__profileLongTasksSupported=false;
      try{new PerformanceObserver(list=>{for(const event of list.getEntries())window.__profileLongTasks.push({startMs:event.startTime,durationMs:event.duration});}).observe({type:'longtask',buffered:true});window.__profileLongTasksSupported=true;}catch{}
    });
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error'){const url=message.location().url;if(url&&/^https?:/.test(url)&&new URL(url).origin!==new URL(base).origin)externalServices.push({url,message:message.text()});else errors.push(message.text());}});
    page.on('requestfailed',request=>{if(/^https?:/.test(request.url())&&new URL(request.url()).origin!==new URL(base).origin)externalServices.push({url:request.url(),failure:request.failure()?.errorText});});
    const url=new URL(base);url.searchParams.set('qa','1');url.searchParams.set('seed',seed);
    const navigation=Date.now();await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
    await page.waitForFunction(()=>!!window.__everwild||document.body.dataset.uiState==='error',null,{timeout:300000});
    if(await page.evaluate(()=>document.body.dataset.uiState==='error'))throw Error('Game initialization failed: '+await page.locator('#error').innerText());
    await page.waitForSelector('#loading',{state:'detached',timeout:300000});
    if(await page.evaluate(()=>__everwild.snapshot().paused))await page.locator('[data-menu-action="drive"]').click();
    await page.locator('#game canvas').focus();
    if(await page.evaluate(()=>__everwild.snapshot().camera.mode!=='cockpit'))await page.keyboard.press('c');
    await page.waitForTimeout(3000);
    await page.evaluate(()=>window.__everwild.gpuTiming?.(true));
    const before=await page.evaluate(expected=>{
      const canvas=document.querySelector('#game canvas'),native=window.__everwild.rendererInfo?.();
      let gpu=native;
      if(!native&&expected==='webgl2'){const gl=canvas.getContext('webgl2'),ext=gl?.getExtension('WEBGL_debug_renderer_info');gpu={backend:gl?'WebGL2':'unavailable',renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER),vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):gl?.getParameter(gl.VENDOR)};}
      return{state:window.__everwild.snapshot(),gpu,pixelWidth:canvas.width,pixelHeight:canvas.height};
    },expectedBackend);
    if(before.gpu?.backend?.toLowerCase()!==expectedBackend)throw Error('Unexpected active renderer: '+before.gpu?.backend+'; expected '+expectedBackend);
    await page.keyboard.down('w');
    let sample;
    try{
      sample=await page.evaluate(ms=>new Promise(resolve=>{
        const frames=[],start=performance.now();let last=null,hidden=false,done=false,raf;
        const finish=(reason,now=performance.now())=>{if(done)return;done=true;clearTimeout(timer);cancelAnimationFrame(raf);resolve({reason,frames,hidden:hidden||document.hidden,startedMs:start,endedMs:now,elapsedMs:now-start});};
        const timer=setTimeout(()=>finish('wall-limit'),ms+5000);
        function tick(now){if(done)return;if(document.hidden)hidden=true;if(last!==null)frames.push(now-last);last=now;if(now-start>=ms)finish('duration',now);else raf=requestAnimationFrame(tick);}
        raf=requestAnimationFrame(tick);
      }),duration*1000);
    }finally{await page.keyboard.up('w');}
    const after=await page.evaluate(({start,end})=>{
      const state=window.__everwild.snapshot();window.__everwild.stop();
      const canvas=document.querySelector('#game canvas');return {state,gpu:window.__everwild.rendererInfo?.()||null,pixels:[canvas.width,canvas.height],longTasksSupported:window.__profileLongTasksSupported,longTasks:window.__profileLongTasks.filter(x=>x.startMs<end&&x.startMs+x.durationMs>start)};
    },{start:sample.startedMs,end:sample.endedMs});
    const softwareDetected=softwareAdapter(before.gpu);
    const distance=Math.hypot(after.state.position[0]-before.state.position[0],after.state.position[2]-before.state.position[2]);
    const output={
      scenario:`fixed seed, cockpit, ${width}x${height} CSS pixels, acceleration held`,
      seed,durationSeconds:duration,browser:browserName,browserVersion:browser.version(),headless,
      platform:process.platform,architecture:process.arch,osRelease:os.release(),cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,
      backend:before.gpu.backend,gpu:before.gpu,deviceAfter:after.gpu,renderer:adapterText(before.gpu)||null,softwareRequested:software,softwareDetected,
      deviceScaleFactor:dpr,pixels:[before.pixelWidth,before.pixelHeight],finalPixels:after.pixels,startupAndWarmupMs:Date.now()-navigation-sample.elapsedMs,
      frameIntervals:stats(sample.frames),sampleElapsedMs:sample.elapsedMs,sampleCompletion:sample.reason,tabHidden:sample.hidden,
      gpuTiming:after.state.post.gpuTiming??null,gpuTimingScope:expectedBackend==='webgpu'?'sampled complete game render callback':'legacy main render only; not comparable to native full-callback timing',
      drivenDistanceMeters:distance,recoveries:after.state.recovery.count-before.state.recovery.count,
      initialSpeedKmh:before.state.speed,finalSpeedKmh:after.state.speed,
      initialDrawCalls:before.state.render.calls,finalDrawCalls:after.state.render.calls,
      initialTriangles:before.state.render.triangles,finalTriangles:after.state.render.triangles,
      renderedFrames:after.state.frames-before.state.frames,
      initialQuality:before.state.quality,finalQuality:after.state.quality,initialLighting:before.state.lighting.night,finalLighting:after.state.lighting.night,longTasksSupported:after.longTasksSupported,longTasks:after.longTasks,externalServices,errors,
    };
    output.basicConditionsMet=namedAdapter(before.gpu)&&!softwareDetected&&!software&&!headless&&!sample.hidden&&sample.reason==='duration'&&sample.frames.length>=30&&output.renderedFrames>=30&&output.recoveries===0&&output.pixels.join()===output.finalPixels.join()&&!after.gpu?.lost&&!after.gpu?.errors?.length&&errors.length===0;
    output.evidenceNote='A named renderer and these basic conditions do not prove GPU timing accuracy or hardware comparability.';
    fs.writeFileSync(outputFile,JSON.stringify(output,null,2)+'\n');
    await page.screenshot({path:outputFile.replace(/\.json$/i,'')+'.png',timeout:180000});
    console.log(JSON.stringify(output,null,2));
    if(errors.length)process.exitCode=1;
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
