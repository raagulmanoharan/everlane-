// Freeze weather, camera, vegetation and film grain; only advance fog advection.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],views=[];fs.mkdirSync('artifacts/moving-mist',{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:800,height:480},ignoreHTTPSErrors:true});page.setDefaultTimeout(180000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE/.test(m.text()))errors.push(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5419')+'/?qa=1&seed=evergreen',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.mistFrame);
  await page.evaluate(()=>{__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.86,weatherAmount:0,wetness:.8});__everwild.view('third-person');});
  await page.waitForSelector('#loading',{state:'detached'});
  console.log('Game ready; sampling stationary mist');
  for(const view of ['road','slopes']){
   if(view==='slopes')await page.evaluate(()=>__everwild.surveyBoundary(-1));
   else await page.evaluate(()=>__everwild.surveyRoad());
   // Warm temporal postprocessing history, then keep its clock frozen.
   for(let i=0;i<3;i++)await page.evaluate(()=>__everwild.mistFrame(13320));
   const frames=[];
   for(const seconds of [0,6,12]){
    const state=await page.evaluate(t=>__everwild.mistFrame(13320+t),seconds);
    await page.screenshot({path:`artifacts/moving-mist/${view}-${seconds}.png`});
    frames.push({seconds,render:state.render,memory:state.memory});
   }
   assert.equal(new Set(frames.map(f=>f.render.calls)).size,1,'advection must not add draw calls');
   assert.equal(new Set(frames.map(f=>f.memory.geometries)).size,1,'advection must not allocate geometry');
   assert.equal(new Set(frames.map(f=>f.memory.textures)).size,1,'advection must not allocate textures');
   views.push({view,frames});console.log('Captured',view);
  }
  assert.deepEqual(errors,[]);fs.writeFileSync('artifacts/moving-mist/game.json',JSON.stringify({passed:true,errors,views},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
