// Same seed/camera/weather throughout each comparison. These are game renders.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const folder='artifacts/pre-rain-gusts/gameplay',stage=process.env.STAGE||'candidate';
(async()=>{
 fs.mkdirSync(folder,{recursive:true});const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={errors:[],views:[]};
 try{
  const p=await browser.newPage({viewport:{width:640,height:360}});p.setDefaultTimeout(360000);
  p.on('pageerror',e=>report.errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await p.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await p.goto((process.env.GAME_URL||'http://127.0.0.1:5441')+'/?qa=1&seed=evergreen');await p.waitForFunction(()=>window.__everwild?.botanyReady);await p.waitForSelector('#loading',{state:'detached'});
  await p.evaluate(async()=>{await __everwild.botanyReady();__everwild.beginRainFront(.12);__everwild.advance(.1,['handbrake']);__everwild.settleFilm();__everwild.view('third-person');});
  const width=Number(process.env.CAPTURE_WIDTH)||960;await p.setViewportSize({width,height:Math.round(width*9/16)});
  await p.addStyleTag({content:'#hud,#start-screen,#pause-menu,#game-ui,.game-ui,#speedometer,.tools,.hud-actions,.controls{visibility:hidden!important}'});
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  for(const [name,seconds] of [['before',0],['gust',20],['first-rain',15],['rain',15]]){
   if(seconds)await p.evaluate(s=>__everwild.evolve(s),seconds);
   const state=await p.evaluate(async()=>{__everwild.view('third-person');return __everwild.surveyRoad();});
   await p.screenshot({path:`${folder}/${name}.png`});report.views.push({name,state});fs.writeFileSync(`${folder}/result.json`,JSON.stringify(report,null,2));console.log('Captured',name,state.weather?.gustFront);
   if(name==='gust'){
    await p.evaluate(()=>__everwild.reviewRainFront(false));await p.screenshot({path:`${folder}/gust-disabled.png`});
    await p.evaluate(()=>__everwild.reviewRainFront(true));
   }
  }
  if(report.errors.length)throw Error(report.errors.join('\n'));
 }finally{fs.writeFileSync(`${folder}/result.json`,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
