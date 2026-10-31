const {chromium}=require(process.env.PLAYWRIGHT_PATH||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const origin=process.env.GAME_URL||'http://127.0.0.1:5402';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={errors:[],captures:[],renderer:'Software WebGL; visual validation, not hardware frame rate'};
 fs.mkdirSync('artifacts',{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:960,height:600},deviceScaleFactor:1});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))report.errors.push(m.text());});
  await page.route('https://**/*',r=>r.fulfill({status:503,body:'Optional radio offline in lighting regression'}));
  await page.goto(origin+'/?qa=1&seed=evergreen&mood=neighborhood',{timeout:180000});
  await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);
  await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});console.log('game ready');
  async function capture(name){
   const on=await page.evaluate(()=>__everwild.localLighting(true));
   await page.screenshot({path:`artifacts/lighting-${name}-on.png`,timeout:180000});
   await page.evaluate(()=>__everwild.localLighting(false));
   await page.screenshot({path:`artifacts/lighting-${name}-off.png`,timeout:180000});
   report.captures.push({name,lighting:on.lighting.night,weather:on.weather,render:on.render,post:on.post.beaconScatter});
   console.log('captured',name,JSON.stringify(on.lighting.night));return on;
  }
  await page.evaluate(()=>{__everwild.climate({solarElapsed:1800*7.92,elapsed:1800*7.92,wetness:.9,mist:.55});__everwild.surveyStreet();});
  const street=await capture('street');assert(street.lighting.night.streetActive>0);
  await page.evaluate(async()=>{await __everwild.surveyAuthored('keeper_pier','waterfront');__everwild.climate({solarElapsed:1800*7.92,elapsed:1800*7.92,wetness:.9,mist:.65});await __everwild.surveyAuthored('keeper_pier','waterfront');});
  const beacon=await capture('lighthouse');assert.equal(beacon.lighting.night.beaconActive,2);assert(beacon.post.beaconScatter.strength>0);
  const {World}=await import('../src/world.js');
  let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
  const planner=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64});let lot;
  for(let z=0;z<12000&&!lot;z+=256)lot=planner.buildingLotsNear(z,180).find(l=>!l.settlement&&l.type==='cafe'&&l.commercialStyle==='diner');
  assert(lot,'deterministic diner target exists');const target={z:lot.routeZ,index:lot.index};
  await page.evaluate(async t=>{__everwild.relocate(t.z+10);__everwild.climate({solarElapsed:1800*7.92,elapsed:1800*7.92,wetness:.95,mist:.35});__everwild.surveyNeon(t.index,false);},target);
  const neon=await capture('neon');assert(neon.lighting.night.spillActive>0);assert(neon.lighting.night.spillTargets.some(id=>id.startsWith('neon:')));
  await page.evaluate(()=>{__everwild.climate({solarElapsed:1800*7.5,elapsed:1800*7.5});});
  const day=await page.evaluate(()=>__everwild.localLighting(true));assert.equal(day.lighting.night.streetActive+day.lighting.night.active+day.lighting.night.spillActive+day.lighting.night.beaconActive,0);
  assert.equal(report.errors.length,0,report.errors.join('\n'));report.passed=true;
 }finally{fs.writeFileSync('artifacts/lighting-review.json',JSON.stringify(report,null,2));await browser.close();}
 console.log('Lighting browser regression passed');
})().catch(e=>{console.error(e);process.exit(1)});
