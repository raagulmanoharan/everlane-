// Actual game captures; SwiftShader resource counts are not a hardware FPS test.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const stage=process.env.STAGE||'after',folder='artifacts/wet-defaults',base=process.env.GAME_URL||'http://127.0.0.1:5463';
(async()=>{
 fs.mkdirSync(folder,{recursive:true});const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={stage,errors:[],captures:[],hardwareFpsMeasured:false};
 try{
  const page=await browser.newPage({viewport:{width:1000,height:625}});page.setDefaultTimeout(420000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto(base+'/?qa=1&seed=evergreen');await page.waitForFunction(()=>window.__everwild?.botanyReady);await page.waitForSelector('#loading',{state:'detached'});console.log('Game ready');
  await page.evaluate(()=>__everwild.botanyReady());
  for(const [id,solarElapsed]of [['overcast',13320],['night',14256]]){
   const state=await page.evaluate(solarElapsed=>{__everwild.view('third-person');__everwild.climate({elapsed:13320,solarElapsed,weatherAmount:.30});__everwild.settleFilm();const s=__everwild.snapshot();return {camera:__everwild.captureState(),weather:s.weather,render:s.render,scenery:s.scenery};},solarElapsed);
   await page.screenshot({path:`${folder}/${stage}-${id}.png`});report.captures.push({id,...state});fs.writeFileSync(`${folder}/${stage}.json`,JSON.stringify(report,null,2));console.log('Captured',stage,id);
  }
  if(report.errors.length)throw Error(report.errors.join('\n'));
 }finally{fs.writeFileSync(`${folder}/${stage}.json`,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
