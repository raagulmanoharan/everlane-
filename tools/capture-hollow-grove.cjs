const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const base=process.env.GAME_URL||'http://127.0.0.1:5465',folder='artifacts/hollow-grove';
(async()=>{
 const {World}=await import('../src/world.js');let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
 const world=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64}),plan=world.authored().plan('hollow_grove'),phase=Math.abs(plan.z-180)/4000,elapsed=12600*(((5-phase)%4+4)%4);
 fs.mkdirSync(folder,{recursive:true});const report={errors:[],captures:[],hardwareFpsMeasured:false};
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:600}});page.setDefaultTimeout(600000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto(base+'/?qa=1&seed=evergreen&destination=hollow_grove');await page.waitForFunction(()=>window.__everwild?.botanyReady);await page.waitForSelector('#loading',{state:'detached'});await page.evaluate(()=>__everwild.botanyReady());console.log('Game ready');
  await page.evaluate(elapsed=>{__everwild.climate({elapsed,solarElapsed:13320,weatherAmount:.3,wetness:.86});__everwild.settleFilm();},elapsed);
  for(const view of (process.env.SHOTS||'approach,inside,wide').split(',')){
   const s=await page.evaluate(view=>__everwild.surveyGrove(view),view);
   report.captures.push({view,grove:s.grove,geometry:s.geometry,camera:s.camera,render:s.render,weather:s.weather});
   await page.screenshot({path:`${folder}/${view}.png`});fs.writeFileSync(`${folder}/review.json`,JSON.stringify(report,null,2));console.log('Captured',view);
  }
  if(report.errors.length)throw Error(report.errors.join('\n'));
 }finally{fs.writeFileSync(`${folder}/review.json`,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
