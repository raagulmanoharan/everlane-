// Matched real game views: only AO changes; time, exposure, fog and pose stay fixed.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const folder=process.env.AO_WORLD?'artifacts/world-occlusion':'artifacts/soft-occlusion';fs.mkdirSync(folder,{recursive:true});const report={errors:[],views:[],note:'Actual game, fixed QA camera and weather. SwiftShader rendering does not establish desktop GPU frame rate.'};
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await page.route('https://**/*',r=>r.fulfill({status:503,body:'Radio offline during visual review'}));
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5421')+'/?qa=1&seed=evergreen&mood=neighborhood',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.occlusion);await page.waitForSelector('#loading',{state:'detached'});
  console.log('Game ready');
  await page.evaluate(async()=>{__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.78,weatherAmount:0,wetness:.4});await __everwild.botanyReady();});
  for(const name of process.env.AO_WORLD?['forest','buildings','road']:['street','car','lane']){
   await page.evaluate(name=>name==='forest'?__everwild.surveyTree('Oak',false):name==='buildings'?__everwild.surveyNeighborhood('lane'):name==='road'?__everwild.surveyRoad():name==='street'?__everwild.surveyStreet(true):name==='car'?__everwild.surveyHeadlamps('side'):__everwild.surveyNeighborhood('lane'),name);
   const before=await page.evaluate(()=>__everwild.occlusion(false));
   await page.screenshot({path:folder+'/'+name+'-before.png'});
   const after=await page.evaluate(()=>__everwild.occlusion(true));
   await page.screenshot({path:folder+'/'+name+'-after.png'});
   report.views.push({name,before:{calls:before.render.calls,triangles:before.render.triangles,ao:before.post.softOcclusion},after:{calls:after.render.calls,triangles:after.render.triangles,ao:after.post.softOcclusion},weather:after.weather});
   console.log('Captured',name);
  }
  assert.deepEqual(report.errors,[]);report.passed=true;
 }finally{fs.writeFileSync(folder+'/game.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
