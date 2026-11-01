// Desktop game captures with a fixed seed, camera, weather and stopped clock.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],views=[],stage=process.env.STAGE||'review';
 fs.mkdirSync('artifacts/skyline',{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:1000,height:650},ignoreHTTPSErrors:true});page.setDefaultTimeout(240000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/THREE|shader|WebGL/.test(m.text()))errors.push(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5421')+'/?qa=1&seed=evergreen&mood=fogtown',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.mistFrame);await page.waitForSelector('#loading',{state:'detached'});
  const start=await page.evaluate(()=>__everwild.snapshot().position[2]);
  for(const [name,dz,yaw]of [['approach',0,0],['street',-105,-.40],['anchor',0,0]]){
   if(process.env.ONLY_ANCHOR&&name!=='anchor')continue;
   const state=await page.evaluate(async({name,dz,start,yaw})=>{
    const q=__everwild;q.relocate(start+dz);q.view('third-person');q.look(yaw,-.05);
    q.climate({elapsed:13320,solarElapsed:13320,mist:.78,weatherAmount:0,wetness:.65});await q.botanyReady();
    if(name==='anchor')return q.surveySkyline();return q.mistFrame(13320);
   },{name,dz,start,yaw});
   await page.screenshot({path:`artifacts/skyline/${stage}-${name}.png`});views.push({name,state});
   assert.equal(state.buildings.filter(l=>l.fogTown).length,15,'the reference town must retain all its parcels');
   console.log('Captured',name);
  }
  assert.deepEqual(errors,[]);fs.writeFileSync(`artifacts/skyline/${stage}.json`,JSON.stringify({passed:true,errors,views},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
