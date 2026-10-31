const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],shots=[],prefix=process.env.MIST_PREFIX||'mist';assert(/^[a-z-]+$/.test(prefix));fs.mkdirSync(`artifacts/${prefix}-review`,{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:960,height:576}});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))errors.push(m.text());});
  await page.route('https://**/*',r=>r.fulfill({status:503,body:'Offline visual review'}));
  await page.goto('http://127.0.0.1:5402/?qa=1&seed=evergreen');await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});console.log('READY');
  const save=async name=>{await page.screenshot({path:`public/review/${prefix}-${name}.jpg`,type:'jpeg',quality:93});const s=await page.evaluate(()=>__everwild.snapshot());shots.push({name,weather:s.weather,forest:s.scenery.forestImpostors,vegetation:s.scenery.vegetation,render:s.render,boundary:s.boundary});console.log('CAPTURE',name);};
  await page.evaluate(()=>__everwild.climate({solarElapsed:1800*7.4,mist:.8,weatherAmount:.35}));
  await page.evaluate(()=>__everwild.surveyBoundary(-1));await save('west');
  await page.evaluate(()=>__everwild.surveyBoundary(1));await save('east');
  await page.evaluate(()=>__everwild.surveyRoad());await save('highway');
  if(!process.env.MIST_QUICK){
   await page.evaluate(()=>__everwild.relocate(-2700));await page.evaluate(()=>__everwild.botanyReady());await page.evaluate(()=>__everwild.surveyBoundary(-1));await save('foothills');
   await page.evaluate(()=>__everwild.climate({solarElapsed:1800*7.92,mist:.92,weatherAmount:.35}));await page.evaluate(()=>__everwild.surveyRoad());await save('night');
  }
  assert.equal(errors.length,0,errors.join('\n'));assert(shots.every(s=>s.forest.instances<=s.forest.capacity));
  fs.writeFileSync(`artifacts/${prefix}-review/result.json`,JSON.stringify({passed:true,errors,shots},null,2));console.log('PASSED');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
