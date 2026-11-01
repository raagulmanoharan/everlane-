const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={errors:[],captures:[]};
 try{
  const page=await browser.newPage({viewport:{width:1200,height:720}});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  await page.goto((process.env.BOUNDARY_TEST_URL||'http://127.0.0.1:5401')+'/?qa=1&seed=evergreen',{timeout:180000});await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0,null,{timeout:420000});
  await page.evaluate(()=>{__everwild.stop();__everwild.climate({weatherAmount:.1,cloudCover:.58,mist:.23,wetness:.3,elapsed:1800*7.42});__everwild.view('third-person');__everwild.surveyBoundary(-1);});
  async function capture(name){await page.screenshot({path:`public/review/boundary-${name}.jpg`,type:'jpeg',quality:88});const s=await page.evaluate(()=>__everwild.snapshot());report.captures.push({name,boundary:s.boundary,position:s.position,memory:s.memory,render:s.render});console.log('Captured',name);}
  await capture('mountains');
  const lake=await page.evaluate(()=>__everwild.boundarySites().sort((a,b)=>Math.abs(a.z)-Math.abs(b.z))[0]);
  await page.evaluate(l=>{__everwild.relocate(l.z);__everwild.climate({weatherAmount:.1,cloudCover:.52,mist:.04,wetness:.28,elapsed:1800*28.42});__everwild.boundaryShore();__everwild.surveyBoundary(l.side,true);},lake);
  await capture('lake');
  report.waterRecovery=await page.evaluate(()=>__everwild.enterBoundaryWater());assert.equal(report.waterRecovery.recovery.reason,'water');assert(report.waterRecovery.boundary.distance<4);
  report.outerRecovery=await page.evaluate(()=>__everwild.exitBoundary());assert.equal(report.outerRecovery.recovery.reason,'boundary');assert(report.outerRecovery.boundary.distance<4);
  await page.evaluate(()=>{__everwild.climate({weatherAmount:.6,cloudCover:.94,mist:.77,elapsed:1800*7.45});__everwild.surveyBoundary(1);});await capture('mist');
  assert.equal(report.errors.length,0);assert(report.captures.every(c=>c.boundary.terrainMeshes===3&&c.boundary.vertices<120000));report.passed=true;
 }finally{fs.writeFileSync('artifacts/boundary-scenes.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
