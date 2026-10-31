const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');const recoveryOnly=process.env.RECOVERY_ONLY==='1';
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const report={errors:[],captures:[],fixture:'evergreen',audio:'not tested'};
try{
 const page=await browser.newPage({viewport:recoveryOnly?{width:640,height:360}:{width:960,height:576}});page.setDefaultTimeout(300000);page.on('pageerror',e=>{report.errors.push(e.message);console.log('ERROR',e.message)});page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text());console.log('CONSOLE',m.text().slice(0,800));}});
 await page.goto('http://127.0.0.1:5402/?qa=1&seed=evergreen');await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});
 async function capture(name){await page.screenshot({path:`public/review/repair-${name}.jpg`,type:'jpeg',quality:90});const s=await page.evaluate(()=>__everwild.snapshot());report.captures.push({name,position:s.position,weather:s.weather,recovery:s.recovery,scenery:{chunks:s.scenery.loadedChunks,pending:s.scenery.pendingChunks},post:s.post});console.log('CAPTURE',name);return s;}
 if(!recoveryOnly){await capture('overcast');
 await page.evaluate(()=>__everwild.relocate(-6780));await page.evaluate(()=>__everwild.surveyRoad());await capture('bridge-landing');
 await page.evaluate(()=>__everwild.surveySky());await capture('clouds');
 }
 await page.setViewportSize({width:640,height:360});
 await page.evaluate(()=>__everwild.view('third-person'));
 for(const scenario of ['water','rollover']){
   const before=await page.evaluate(()=>__everwild.snapshot());
   const triggered=await page.evaluate(s=>s==='water'?__everwild.enterBoundaryWater():__everwild.overturn(),scenario);
   assert.equal(triggered.recovery.pending,true,scenario+' must request recovery');
   assert.equal(triggered.scenery.loadedChunks,before.scenery.loadedChunks,'fade-out must retain the last safe terrain reserve');
   const photo=await page.evaluate(()=>__everwild.photo());assert.equal(photo.active,false,'photo mode cannot pause a pending recovery');
   assert.equal(triggered.recovery.reason,scenario);
   assert.equal(triggered.recovery.count,before.recovery.count,'do not teleport before blackout');
   for(let i=0;i<6;i++)await page.evaluate(()=>__everwild.tick(.1));
   const black=await capture(scenario+'-black');assert.equal(black.recovery.transition.opacity,1);
   assert.equal(black.scenery.loadedChunks,before.scenery.loadedChunks,'nearby recovery must reuse its prepared reserve');
   assert.equal(black.recovery.count,before.recovery.count+1);
   for(let i=0;i<80;i++){const s=await page.evaluate(()=>__everwild.tick(.1));if(s.recovery.transition.phase==='idle')break;}
   const returned=await capture(scenario+'-returned');assert.equal(returned.recovery.transition.phase,'idle');assert.equal(returned.recovery.pending,false);
   assert(Math.abs(returned.position[2]-before.position[2])<4,'recover at previous safe road');
 }
 assert.equal(report.errors.length,0);report.passed=true;
}finally{fs.writeFileSync('artifacts/driving-recovery-browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
