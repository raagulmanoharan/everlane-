// Actual game captures, including the shared atmosphere, clouds and film pass.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],views=[],stage=process.env.STAGE||'after',folder=process.env.DETAIL?'artifacts/mountain-detail':'artifacts/mountains';fs.mkdirSync(folder,{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:1000,height:650},ignoreHTTPSErrors:true});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.type()==='error'&&/THREE|shader|WebGL/.test(m.text()))errors.push(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5422')+'/?qa=1&seed=evergreen',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.surveyBoundary);await page.waitForSelector('#loading',{state:'detached'});
  await page.evaluate(async()=>{__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.78,weatherAmount:0,wetness:.65});await __everwild.botanyReady();});
  for(const name of process.env.DETAIL?['west','east','crag']:['west','east','road']){
   if(name==='crag')await page.evaluate(async()=>{__everwild.relocate(-2500);await __everwild.botanyReady();});
   const state=await page.evaluate(name=>name==='crag'?__everwild.surveyCrag():name==='road'?__everwild.surveyRoad():__everwild.surveyBoundary(name==='west'?-1:1),name);
   await page.screenshot({path:`${folder}/${stage}-${name}.png`});views.push({name,state});console.log('Captured',stage,name);
  }
  fs.writeFileSync(`${folder}/${stage}-game.json`,JSON.stringify({errors,views},null,2));if(errors.length)throw new Error(errors.join('\n'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
