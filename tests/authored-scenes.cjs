const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const report={errors:[],captures:[]};
try{
 const page=await browser.newPage({viewport:{width:960,height:576}});page.setDefaultTimeout(300000);
 page.on('pageerror',e=>{report.errors.push(e.message);console.log('ERROR',e.message)});page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503')){report.errors.push(m.text());console.log('CONSOLE',m.text().slice(0,2000));}});
 await page.route('https://**/*',route=>route.fulfill({status:503,body:'Offline visual test'}));
 await page.goto('http://127.0.0.1:5402/?qa=1&seed=evergreen&destination=keeper_pier');await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});console.log('READY');
 process.on('SIGINT',async()=>{await browser.close();process.exit(130);});
 const plans=await page.evaluate(()=>__everwild.authoredPlans());const opening=await page.evaluate(()=>__everwild.snapshot());assert(Math.abs(opening.position[2]-(plans[0].routeZ+65))<3);report.sharedEntrance=true;
 for(const [i,p]of plans.entries()){
  await page.evaluate(p=>__everwild.climate({elapsed:1800*7*(8.4-Math.abs(p.z-180)/4000),solarElapsed:1800*7.4,weatherAmount:.45,wetness:.7,mist:.8}),p);
  const s=await page.evaluate(id=>__everwild.surveyAuthored(id,'detail'),p.id);
  await page.screenshot({path:`public/review/survey-${p.id}.jpg`,type:'jpeg',quality:93});
  report.captures.push({id:p.id,site:s.site,render:s.render,chunks:s.chunks,memory:s.memory,loaded:s.scenery.authored,weather:s.weather});console.log('CAPTURE',p.id,JSON.stringify({chunks:s.chunks,render:s.render,loaded:s.scenery.authored}));fs.writeFileSync('artifacts/authored-scenes-browser.json',JSON.stringify(report,null,2));
  if(i===0){await page.evaluate(()=>__everwild.climate({solarElapsed:1800*7.92,weatherAmount:.4,mist:.85}));await page.evaluate(id=>__everwild.surveyAuthored(id),p.id);await page.screenshot({path:'public/review/survey-lantern-night.jpg',type:'jpeg',quality:93});}
 }
 const ad=await page.evaluate(()=>__everwild.surveyAuthored('orchard_screen','billboard'));await page.screenshot({path:'public/review/survey-billboard.jpg',type:'jpeg',quality:93});report.remoteBillboard=ad.clue;assert(Math.hypot(ad.clue.x-ad.site.x,ad.clue.z-ad.site.z)>600);
 await page.keyboard.press('Escape');const text=await page.locator('.field-guide').innerText();assert(text.toLowerCase().includes('night survey'));await page.keyboard.press('Escape');
 const journal=await page.evaluate(()=>__everwild.snapshot().journal);assert.equal(journal.found.length,10);report.journal=journal;
 await page.evaluate(()=>__everwild.relocate(-6780));await page.evaluate(()=>__everwild.climate({elapsed:1800*7*6.4,solarElapsed:1800*7.92,weatherAmount:.38,mist:.8}));await page.evaluate(()=>__everwild.view('third-person'));
 await page.evaluate(()=>__everwild.headlampComparison(false));await page.screenshot({path:'public/review/survey-headlights-off.jpg',type:'jpeg',quality:93});
 const lamps=await page.evaluate(()=>__everwild.headlampComparison(true));await page.screenshot({path:'public/review/survey-headlights.jpg',type:'jpeg',quality:93});report.lighting=lamps.lighting;report.scatter=lamps.post.headlampScatter;assert.equal(report.lighting.headlightPreset.range,155);assert(report.scatter.strength>0);
 await page.evaluate(()=>__everwild.surveyRoad());await page.screenshot({path:'public/review/cinema-night.jpg',type:'jpeg',quality:93});
 assert.equal(report.errors.length,0);assert(report.captures.every(s=>s.loaded.loaded.includes(s.id)));assert(report.captures.every(s=>s.chunks<=121));report.passed=true;
}finally{fs.writeFileSync('artifacts/authored-scenes-browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
