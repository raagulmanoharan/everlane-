// Actual game views, with diagnostic close-ups kept distinct from the drive.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const folder='artifacts/realism-completion',stage=process.env.STAGE||'candidate',url=process.env.GAME_URL||'http://127.0.0.1:5441';
(async()=>{
 fs.mkdirSync(folder,{recursive:true});const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={errors:[],views:[]};
 try{
  const page=await browser.newPage({viewport:{width:800,height:450}});page.setDefaultTimeout(360000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto(url+'/?qa=1&seed=evergreen',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__everwild?.botanyReady);await page.waitForSelector('#loading',{state:'detached'});
  await page.evaluate(async()=>{await __everwild.botanyReady();__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.78,weatherAmount:.76,wetness:.95});__everwild.advance(6,['handbrake']);__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.78,weatherAmount:.76,wetness:.95});__everwild.settleFilm();});
  const width=Number(process.env.CAPTURE_WIDTH)||1280;await page.setViewportSize({width,height:Math.round(width*9/16)});
  await page.addStyleTag({content:'#hud,#start-screen,#pause-menu,#game-ui,.game-ui,#speedometer,.tools,.hud-actions,.controls{visibility:hidden!important}'});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  for(const name of (process.env.VIEWS||'wet,road,tree,ground,mountain,sky,car,night').split(',')){
   const state=await page.evaluate(async name=>{
    if(name==='road')return __everwild.surveyRoad();
    if(name==='tree')return __everwild.surveyTree('Ash');
    if(name==='ground')return __everwild.surveyPlant('fern');
    if(name==='mountain')return __everwild.surveyBoundary(1);
    if(name==='sky')return __everwild.surveySky();
    if(name==='car')return __everwild.surveyTitle();
    __everwild.climate({elapsed:13320,solarElapsed:name==='night'?23000:13320,mist:.78,weatherAmount:name==='dry'?.3:.76,wetness:name==='dry'?0:.95});__everwild.settleFilm();return __everwild.view('third-person');
   },name);
   const path=`${folder}/${stage}-${name}.png`;await page.screenshot({path});if(fs.statSync(path).size<50000)throw Error('Unexpectedly empty game capture: '+name);
   report.views.push({name,state,contact:await page.evaluate(()=>__everwild.contactReview())});fs.writeFileSync(`${folder}/${stage}.json`,JSON.stringify(report,null,2));console.log('Captured',stage,name);
  }
  if(report.errors.length)throw Error(report.errors.join('\n'));
 }finally{fs.writeFileSync(`${folder}/${stage}.json`,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
