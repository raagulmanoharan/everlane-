// Fixed camera/weather comparison of the low mist at a road and flyover cutting.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],views=[],prefix=process.env.FOG_PREFIX||'review';
 fs.mkdirSync('artifacts/fog-boundary',{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:800,height:500},ignoreHTTPSErrors:true});page.setDefaultTimeout(240000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE/.test(m.text()))errors.push(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5421')+'/?qa=1&seed=evergreen',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.mistFrame);
  await page.evaluate(()=>{__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.86,weatherAmount:0});__everwild.view('third-person');});
  await page.waitForSelector('#loading',{state:'detached'});console.log('Ready');
  for(const view of ['drive','flyover']){
   if(view==='flyover')await page.evaluate(async()=>{const p=__everwild.flyoverPlans()[0];await __everwild.surveyFlyover(p.id,'under');});
   await page.evaluate(()=>__everwild.surfaceFog(true));await page.screenshot({path:`artifacts/fog-boundary/${prefix}-${view}-on.png`});
   await page.evaluate(()=>__everwild.surfaceFog(false));await page.screenshot({path:`artifacts/fog-boundary/${prefix}-${view}-off.png`});
   const state=await page.evaluate(()=>__everwild.snapshot());views.push({view,position:state.position,camera:state.camera,memory:state.memory});console.log('Captured',view);
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(`artifacts/fog-boundary/${prefix}.json`,JSON.stringify({passed:true,errors,views},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
