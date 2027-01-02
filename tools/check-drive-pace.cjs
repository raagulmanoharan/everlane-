// Run against a local, built game with its normal static assets.
// node tools/check-drive-pace.cjs http://127.0.0.1:4173/
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');

async function check(url){
 const target=new URL(url);
 target.search='?graphics=safe&qa=1&entry=drive&mode=free&view=cockpit';
 const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,headless:true,
  args:process.env.LIBGL_ALWAYS_SOFTWARE==='1'
    ?['--disable-background-networking','--disable-gpu-watchdog','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']:[]
 });
 try{
  const page=await browser.newPage({viewport:{width:832,height:468}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(510000);
  await page.goto(target.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.__everwild?.startNativeLoop||document.body.dataset.uiState==='error');
  assert(await page.evaluate(()=>!!window.__everwild?.startNativeLoop),await page.locator('body').innerText());
  await page.keyboard.press('Shift');
  await page.locator('#game canvas').first().focus();
  const data=await page.evaluate(async()=>{
   const qa=window.__everwild,results=[];
   qa.stop();
   const gl=document.querySelector('#game canvas').getContext('webgl2');
   if(!gl)throw Error('This workload requires WebGL2');
   const bytes=new Uint8Array(4);
   const wait=()=>new Promise(r=>setTimeout(r,1));
   function draw(input){
    const start=performance.now(),s=qa.tick(1/30,input),callback=performance.now()-start;
    // Force completion of the submitted WebGL work. This is elapsed cost
    // including readback, not display frame time.
    gl.readPixels(8,8,1,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    return {ms:performance.now()-start,callback,speed:s.speed,pos:s.position,draws:s.render.drawCalls,triangles:s.render.triangles,recovery:s.recovery.count};
   }
   for(const mode of ['cockpit','third-person']){
    qa.view(mode);
    for(let i=0;i<19;i++){draw(['brake']);await wait()}
    const batch=[];
    for(let i=0;i<30;i++){batch.push(draw(['brake']));await wait()}
    results.push({mode,batch});
   }
   const pull=[];
   for(let i=0;i<36;i++){pull.push(draw(['gas']));await wait()}
   return {results,pull};
  });
  assert.deepEqual(errors,[]);
  assert(data.pull.at(-1).speed>10);
  for(const sample of [...data.results.flatMap(r=>r.batch),...data.pull])assert.equal(sample.recovery,0);
  console.log(JSON.stringify({...data,errors}));
 }finally{await browser.close()}
}
check(process.argv[2]||'http://127.0.0.1:4173/').catch(error=>{console.error(error);process.exitCode=1});
