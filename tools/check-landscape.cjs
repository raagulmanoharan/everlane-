// Compare real release URLs. Accept private share URLs on stdin only.
// echo "$PREVIEW_URL" | node tools/check-landscape.cjs phone
// echo "$PREVIEW_URL" | node tools/check-landscape.cjs gl
const {chromium,devices}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const {readFileSync}=require('node:fs');
const mode=process.argv[2]||'desktop';
if(!['desktop','gl','phone'].includes(mode))throw Error('Choose desktop, gl or phone');
const target=new URL(readFileSync(0,'utf8').trim());
if(mode==='gl')target.searchParams.set('renderer','gl');

async function measure(){
 const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,headless:true,
  args:process.env.LIBGL_ALWAYS_SOFTWARE==='1'
    ?['--disable-background-networking','--disable-gpu-watchdog','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']:[]
 });
 try{
  const page=await browser.newPage(mode==='phone'?{...devices['Pixel 7 landscape'],viewport:{width:844,height:390}}:{viewport:{width:1024,height:576}});
  page.setDefaultTimeout(200000);
  let errors=0;
  page.on('pageerror',()=>errors++);
  page.on('console',m=>{if(/Shader Error|INVALID_OPERATION|WebGPU validation/.test(m.text()))errors++;});
  if(process.env.LIBGL_ALWAYS_SOFTWARE==='1'&&mode==='phone')await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
  const start=Date.now();
  await page.goto(target.href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.body.dataset.uiState==='home');
  const homeMs=Date.now()-start;
  await page.evaluate(()=>document.querySelector('.menu-navigation [data-menu-action="drive"]').click());
  await page.waitForFunction(()=>document.body.dataset.uiState==='playing');
  if(mode==='phone'&&process.env.TOUCH==='1'){
   await page.locator(".touch-drive .pedals .touch-scale").waitFor({state:"visible"});
   const rail=await page.locator('.touch-drive .pedals .touch-scale').boundingBox();
   await page.touchscreen.tap(rail.x+rail.width/2,rail.y+5);
  }else await page.keyboard.down('ArrowUp');
  const driveMs=Date.now()-start;
  const measure=()=>page.evaluate(()=>{
   const {renderProfile,position}=window.__everwild.snapshot();
   return {t:performance.now(),renderProfile,position,...window.__everwild.driveMetrics()};
  });
  const a=await measure();
  await page.waitForTimeout(Number(process.env.DRIVE_MS||15000));
  const b=await measure();
  await page.keyboard.up('ArrowUp');
  if(errors||b.frames<=a.frames||b.speed<1||b.firstMotion===null||b.queue.failed||
    b.renderProfile!==(mode==='phone'?'mobile':'desktop'))throw Error('Drive failed');
  const data={mode,homeMs,driveMs,motionMs:b.firstMotion,errors,a,b,
    submittedPerSecond:(b.queue.submitted-a.queue.submitted)*1000/(b.t-a.t),
    completedPerSecond:(b.queue.completed-a.queue.completed)*1000/(b.t-a.t)};
  console.log(JSON.stringify(data,null,2));
 }finally{await browser.close();}
}
// Playwright error messages may contain the private link.
measure().catch(e=>{console.error('Preview test failed',e.name);process.exitCode=1;});
