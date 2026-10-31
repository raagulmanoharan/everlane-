const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const report={errors:[],captures:[],fixture:'evergreen',audio:'not tested'};
try{
 const page=await browser.newPage({viewport:{width:1200,height:720}});page.setDefaultTimeout(300000);page.on('pageerror',e=>{report.errors.push(e.message);console.log('ERROR',e.message)});page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text());console.log('CONSOLE',m.text().slice(0,800));}});
 await page.goto('http://127.0.0.1:5402/?qa=1&seed=evergreen');await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});
 async function capture(name){await page.screenshot({path:`public/review/repair-${name}.jpg`,type:'jpeg',quality:90});const s=await page.evaluate(()=>__everwild.snapshot());report.captures.push({name,position:s.position,weather:s.weather,recovery:s.recovery,scenery:{chunks:s.scenery.loadedChunks,pending:s.scenery.pendingChunks},post:s.post});console.log('CAPTURE',name);return s;}
 await capture('overcast');
 const {bridge}=JSON.parse(fs.readFileSync('artifacts/road-review-locations.json'));
 await page.evaluate(z=>__everwild.relocate(z),(bridge.start+bridge.end)/2);await capture('bridge-cockpit');
 await page.evaluate(()=>__everwild.view('third-person'));await capture('bridge-third-person');
 await page.evaluate(z=>__everwild.relocate(z),bridge.end+12);await page.evaluate(()=>__everwild.surveyRoad());await capture('bridge-landing');
 await page.evaluate(()=>__everwild.surveySky());await capture('clouds');
 await page.evaluate(()=>{__everwild.view('cockpit');__everwild.look(0,-.08);__everwild.climate({elapsed:1800*7.92,weatherAmount:.64,mist:.93,wetness:.85});});await capture('night-rain');
 await page.evaluate(()=>__everwild.climate({elapsed:1800*7.4,weatherAmount:.3,mist:.78}));
 const reset=await page.evaluate(()=>__everwild.reset());assert(reset.recovery.pending);assert.equal(reset.recovery.count,0);
 for(let i=0;i<3;i++)await page.evaluate(()=>__everwild.tick(.1));const mid=await capture('fade-out');assert(mid.recovery.transition.opacity>.5&&mid.recovery.transition.opacity<1);assert.equal(mid.recovery.count,0);
 for(let i=0;i<3;i++)await page.evaluate(()=>__everwild.tick(.1));const black=await capture('fade-black');assert.equal(black.recovery.transition.opacity,1);assert.equal(black.recovery.count,1);
 for(let i=0;i<80;i++){const s=await page.evaluate(()=>__everwild.tick(.1));if(s.recovery.transition.phase==='idle')break;}
 const returned=await capture('recovered');assert.equal(returned.recovery.transition.phase,'idle');assert.equal(returned.recovery.pending,false);
 assert.equal(report.errors.length,0);report.passed=true;
}finally{fs.writeFileSync('artifacts/driving-repairs-browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
