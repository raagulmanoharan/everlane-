// Run against a served build. Use Chrome's local debugging endpoint to
// measure a connected browser. A new page is used and closed on completion.
// node tools/drive-pacing.cjs URL [http://127.0.0.1:9222]
const {chromium,devices}=require('playwright');
const {writeFileSync}=require('node:fs');
const {strict:assert}=require('node:assert');

async function drive(){
 const [url,endpoint]=process.argv.slice(2);
 const mobile=!endpoint&&process.env.PROFILE==='mobile';
 assert(url,'Expected the URL of a served game build');
 const browser=endpoint?await chromium.connectOverCDP(endpoint):await chromium.launch({
   executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
   args:['--enable-unsafe-swiftshader','--disable-gpu-watchdog','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl-egl']
 });
 let page;
 try{
   const context=endpoint?browser.contexts()[0]:await browser.newContext({
     ...mobile?devices['iPhone 13 landscape']:{},
     viewport:mobile?{width:844,height:390}:{width:1024,height:576},deviceScaleFactor:1
   });
   page=await context.newPage();
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(/Shader Error|GL_INVALID|INVALID_OPERATION|WebGPU validation:/.test(m.text()))errors.push(m.text().slice(0,400));});
   page.setDefaultTimeout(180000);
   await page.addInitScript(()=>{
     const calls=[];
     window.measureLinks=calls;
     const gl=window.WebGL2RenderingContext?.prototype;
     if(gl){
       const link=gl.linkProgram;
       gl.linkProgram=function(program){
         calls.push(performance.now());
         return link.call(this,program);
       };
     }
   });
   await page.goto(url,{waitUntil:'domcontentloaded'});
   const driveButton='.menu-navigation [data-menu-action="drive"]';
   await page.waitForFunction(selector=>window.__everwild&&document.querySelector(selector),driveButton);
   await page.locator(driveButton).click({timeout:15000});
   await page.waitForFunction(()=>document.body.dataset.uiState==='playing');
   const ready=await page.evaluate(()=>{
     const canvas=document.querySelector('#game canvas');
     const context=window.__everwild.driveMetrics().backend==='WebGL2'?canvas?.getContext('webgl2'):null;
     const ext=context?.getExtension('WEBGL_debug_renderer_info');
     return {playingMs:performance.now(),renderer:ext?context.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,
       build:performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname).find(n=>/\/main-.*\.js$/.test(n)),
       profile:document.documentElement.dataset.device,viewport:[innerWidth,innerHeight,devicePixelRatio]};
   });
   await page.keyboard.down('ArrowUp');
   await page.waitForFunction(()=>window.__everwild.driveMetrics().speed>=125,null,{polling:200,timeout:90000});
   const report=await page.evaluate(ready=>{
     const result=window.__everwild.driveMetrics();
     const {quality,post,renderProfile}=window.__everwild.snapshot();
     return {...ready,...result,quality,renderProfile,presentation:post.presentation,linksDuringDrive:result.backend==='WebGL2'?window.measureLinks.filter(t=>t>ready.playingMs):null};
   },ready);
   await page.keyboard.up('ArrowUp');
   console.log(JSON.stringify({...report,errors},null,2));
   if(process.env.CAPTURE)writeFileSync(process.env.CAPTURE,await page.screenshot({type:'jpeg',quality:94}));
   assert.deepEqual(errors,[]);
   assert.equal(report.queue.failed,null);
   assert.equal(report.lateGround,0);
   if(report.linksDuringDrive)assert.deepEqual(report.linksDuringDrive,[]);
   const target=report.profile==='mobile'?30:60;
   assert(report.intervals>0&&report.firstMotion,'No driving samples');
   if(report.submittedFPS<target||report.p95>1500/target||report.over100){
     console.error('Frame pacing target missed at '+target+' FPS.');
     process.exitCode=2;
   }
 }finally{
   await page?.close();
   await browser.close();
 }
}
drive().catch(error=>{console.error(error);process.exitCode=1;});
