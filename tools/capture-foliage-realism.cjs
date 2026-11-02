const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const folder='artifacts/foliage-realism',stage=process.env.STAGE||'after',base=process.env.GAME_URL||'http://127.0.0.1:5441';
(async()=>{
 fs.mkdirSync(folder,{recursive:true});const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.SOFTWARE_GL==='0'?[]:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])]});
 const report={errors:[],views:[]};
 try{
  const page=await browser.newPage({viewport:{width:800,height:450}});page.setDefaultTimeout(360000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto(base+'/?qa=1&seed=evergreen',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__everwild?.botanyReady);await page.waitForSelector('#loading',{state:'detached'});
  await page.evaluate(async()=>{await __everwild.botanyReady();__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.78,weatherAmount:.76,wetness:.95});__everwild.settleFilm();});
  const width=Number(process.env.CAPTURE_WIDTH)||1280;await page.setViewportSize({width,height:Math.round(width*9/16)});
  await page.addStyleTag({content:'#hud,#start-screen,#pause-menu,#game-ui,.game-ui,#speedometer,.tools,.hud-actions,.controls{visibility:hidden!important}'});
  // The QA loop is stopped. Let resize/layout finish before drawing, otherwise
  // a late resize can clear the first captured canvas after its manual render.
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  for(const name of (process.env.VIEWS||'road,tree,ground').split(',')){
   const state=await page.evaluate(async name=>name==='tree'?await __everwild.surveyTree('Ash'):name==='ground'?await __everwild.surveyPlant('fern'):name==='grass'?await __everwild.surveyPlant('grass'):__everwild.view('third-person'),name);
   await page.screenshot({path:`${folder}/${stage}-${name}.png`});report.views.push({name,state});console.log('Captured',stage,name);
  }
  if(report.errors.length)throw Error(report.errors.join('\n'));
 }finally{fs.writeFileSync(`${folder}/${stage}.json`,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
