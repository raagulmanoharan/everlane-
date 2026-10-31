const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],shots=[];fs.mkdirSync('artifacts/flyover-review',{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:960,height:576}});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))errors.push(m.text());});
  await page.route('https://**/*',r=>r.fulfill({status:503,body:'Offline visual check'}));
  await page.goto('http://127.0.0.1:5402/?qa=1&seed=evergreen');await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});console.log('READY');
  await page.evaluate(()=>__everwild.climate({solarElapsed:1800*7.4,mist:.8,weatherAmount:.35}));
  await page.evaluate(()=>__everwild.surveyBoundary(-1));await page.screenshot({path:'public/review/fog-restored.jpg',type:'jpeg',quality:93});
  const plan=await page.evaluate(()=>__everwild.flyoverPlans()[0]);assert(plan,'seed must offer an entrance');
  for(const view of ['entrance','merge','ramp','crossing','under']){
   const shot=await page.evaluate(({id,view})=>__everwild.surveyFlyover(id,view),{id:plan.id,view});
   await page.screenshot({path:`public/review/flyover-${view}.jpg`,type:'jpeg',quality:93});
   shots.push({view,position:shot.position,flyover:shot.flyover,camera:shot.camera,scenery:shot.scenery});console.log('CAPTURE',view);
  }
  assert.equal(errors.length,0,errors.join('\n'));fs.writeFileSync('artifacts/flyover-review/result.json',JSON.stringify({passed:true,errors,plan,shots},null,2));console.log('PASSED');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
