const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const stage=process.env.GROVES_STAGE||'after',folder='artifacts/groves',report={errors:[],views:[]};fs.mkdirSync(folder,{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:1100,height:720}});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await page.route('https://**/*',r=>r.fulfill({status:503,body:'Radio offline for visual review'}));
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5421')+'/?qa=1&seed=evergreen&mood=neighborhood',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.botanyReady);await page.waitForSelector('#loading',{state:'detached'});
  await page.evaluate(async()=>{__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.78,weatherAmount:0,wetness:.4});await __everwild.botanyReady();});
  for(const name of ['neighborhood','woodland','grove']){
   const state=await page.evaluate(async name=>{
    if(name==='neighborhood'){__everwild.surveyNeighborhood('block');await __everwild.botanyReady();return __everwild.surveyNeighborhood('block');}
    if(name==='woodland'){__everwild.relocate(180);await __everwild.botanyReady();return await __everwild.surveyRoad();}
    __everwild.surveyField();await __everwild.botanyReady();return __everwild.surveyField();
   },name);
   await page.screenshot({path:folder+'/'+stage+'-'+name+'.png'});report.views.push({name,state});console.log('Captured',stage,name);
  }
  assert.deepEqual(report.errors,[]);report.passed=true;
 }finally{fs.writeFileSync(folder+'/'+stage+'.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
