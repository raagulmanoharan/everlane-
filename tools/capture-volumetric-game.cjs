// Bounded actual-game review: road approach, mountain layers, clouds and cabin.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const output='artifacts/volumetric-atmosphere',base=process.env.GAME_URL||'http://127.0.0.1:5438';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],views=[];
 try{
  const page=await browser.newPage({viewport:{width:1000,height:650},ignoreHTTPSErrors:true});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.type()==='error'&&/THREE|shader|WebGL/.test(m.text())){errors.push(m.text());console.error(m.text());}});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto(base+'/?qa=1&seed=evergreen',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.surveySky);await page.waitForSelector('#loading',{state:'detached'});
  await page.evaluate(async()=>{__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.78,weatherAmount:0,wetness:.65});await __everwild.botanyReady();});
  for(const name of (process.env.VOLUME_VIEWS||'drive,sky,mountain,night,cockpit').split(',')){
   const state=await page.evaluate(name=>{
    if(name==='drive')return __everwild.view('third-person');
    if(name==='mountain')return __everwild.surveyBoundary(-1);
    if(name==='night')__everwild.climate({elapsed:13320,solarElapsed:23000,weatherAmount:.6});
    if(name==='cockpit'){__everwild.climate({elapsed:13320,solarElapsed:23000,weatherAmount:.6});return __everwild.view('cockpit');}
    return __everwild.surveySky();
   },name);
   await page.screenshot({path:output+'/after-'+name+'.png'});views.push({name,state});console.log('Captured',name);
  }
  fs.writeFileSync(output+'/game-verification.json',JSON.stringify({errors,views},null,2));if(errors.length)throw Error(errors.join('\n'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
