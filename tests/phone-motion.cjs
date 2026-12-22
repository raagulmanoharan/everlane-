// Fixed input optical regression on the shipping iPhone WebGL path. Reading
// the composited GL image deliberately serializes the test, never the game.
// The resulting software throughput is not representative of handset FPS.
const {chromium,devices}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {PNG}=require('pngjs');
const {performance}=require('node:perf_hooks');
const reference=process.argv.includes('--reference');
const out=(reference?'artifacts/v6/':'artifacts/phone-motion/')+(process.argv[2]||'check');
const count=Number(process.env.TEST_FRAMES||32);
const noRaster=process.argv.includes('--simulation');
const save=report=>fs.writeFileSync(out+'/run.json',JSON.stringify(report,null,2)+'\n');
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const {preview}=await import('vite');
  const local=await preview({build:{outDir:process.env.GAME_DIST||'dist-game'},preview:{host:'127.0.0.1',port:0}});
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    env:{...process.env,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'},
    args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-watchdog','--enable-unsafe-swiftshader',
      '--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']});
  const report={profile:'iPhone 13 landscape',browser:browser.version(),noRaster,errors:[],frames:[]};
  try{
    const page=await browser.newPage({...devices[report.profile],viewport:{width:844,height:390},deviceScaleFactor:3});
    page.setDefaultTimeout(400000);
    page.on('pageerror',e=>{report.errors.push(e.message);console.log(e.message.slice(0,180));});
    page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text().slice(0,190));console.log(m.text().slice(0,190));}});
    await page.addInitScript(({noRaster})=>{
      if(!noRaster)return;
      const gl=WebGL2RenderingContext.prototype,ext=gl.getExtension;
      gl.getExtension=function(key){
        const e=ext.call(this,key);
        if(key==='WEBGL_multi_draw'&&e)for(const k of ['multiDrawElementsWEBGL','multiDrawArraysWEBGL','multiDrawArraysInstancedWEBGL','multiDrawElementsInstancedWEBGL'])e[k]=()=>{};
        return e;
      };
      for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements','blitFramebuffer','clear','generateMipmap','clearBufferfv','clearBufferiv'])gl[k]=()=>{};
    },{noRaster});
    await page.addInitScript(()=>performance.setResourceTimingBufferSize(5000));
    const start=performance.now();
    await page.goto('http://127.0.0.1:'+local.httpServer.address().port+'/?qa=1&menu=1&opening=1&view=chase'+(reference?'&referenceStart=1':''));
    await page.waitForFunction(()=>window.__everwild?.driveFrames&& !document.querySelector('#loading'));
    report.loadMs=performance.now()-start;
    report.start=await page.evaluate(()=>{
      const e=window.__everwild,s=e.stopNativeLoop();
      const c=document.getElementById('mobile-surface'),gl=c.getContext('webgl2'),dbg=gl.getExtension('WEBGL_debug_renderer_info');
      return {position:s.position,canvas:[c.width,c.height],scene:s.post.presentation,graphics:s.memory.total,backend:s.post.backend,
        renderer:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):null,mode:s.mode,safe:s.safeGraphics};
    });
    console.log('start',report.start);save(report);
    assert(report.start.safe&&report.start.backend==='WebGL2');
    for(let i=0;i<count;i++){
      const frame=await page.evaluate(noRaster=>{
        const e=window.__everwild,c=document.getElementById('mobile-surface'),gl=c.getContext('webgl2');
        const t=performance.now();
        const s=e.driveFrames(1,['gas']);
        const cpu=performance.now()-t;
        if(!noRaster){
          const one=new Uint8Array(4);
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,one);
        }
        const readback=performance.now()-t;
        const result={cpu,readback,calls:s.render.calls,triangles:s.render.triangles,speed:s.speed,graphics:s.memory.total,
          position:s.position,eye:e.captureState().position,angle:e.captureState().quaternion};
        if(!noRaster)result.img=c.toDataURL('image/png').split(',')[1];
        return result;
      },noRaster);
      if(!noRaster){
        const pixels=Buffer.from(frame.img,'base64');
        if(!i)assert(PNG.sync.read(pixels).data.some((b,j)=>j%4===0&&b>64),'blank frame');
        if(reference){if(i===count-1)fs.writeFileSync(out+'/last.png',pixels);}
        else fs.writeFileSync(out+'/'+String(i).padStart(3,'0')+'.png',pixels);
        delete frame.img;
      }
      report.frames.push(frame);
      if(i%5===0){save(report);console.log(i,frame.cpu,frame.readback,frame.calls,frame.triangles,frame.speed);}
    }
    assert.deepEqual(report.errors,[]);
    assert(report.frames.at(-1).speed>report.frames[0].speed);
    report.resources=await page.evaluate(()=>{
      const entries=performance.getEntriesByType('resource');
      return {transferred:entries.reduce((n,e)=>n+e.transferSize,0),count:entries.length,characters:entries.filter(e=>e.name.includes('/people/')).length};
    });
    report.passed=true;
  }finally{save(report);await browser.close();await new Promise(r=>local.httpServer.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
