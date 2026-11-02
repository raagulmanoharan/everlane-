// Same seed/camera/weather throughout each comparison. These are game renders.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const folder='artifacts/reference-depth',stage=process.env.STAGE||'candidate';
(async()=>{
 fs.mkdirSync(folder,{recursive:true});const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={errors:[],views:[]};
 try{
  const p=await browser.newPage({viewport:{width:640,height:360}});p.setDefaultTimeout(360000);
  p.on('pageerror',e=>report.errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await p.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await p.goto((process.env.GAME_URL||'http://127.0.0.1:5441')+'/?qa=1&seed=evergreen');await p.waitForFunction(()=>window.__everwild?.botanyReady);await p.waitForSelector('#loading',{state:'detached'});
  await p.evaluate(async()=>{await __everwild.botanyReady();__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.78,weatherAmount:.76,wetness:.95});__everwild.advance(6,['handbrake']);__everwild.settleFilm();__everwild.view('third-person');});
  const width=Number(process.env.CAPTURE_WIDTH)||960;await p.setViewportSize({width,height:Math.round(width*9/16)});
  await p.addStyleTag({content:'#hud,#start-screen,#pause-menu,#game-ui,.game-ui,#speedometer,.tools,.hud-actions,.controls{visibility:hidden!important}'});
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const views=process.env.VIEWS?.split(',')||(process.env.DIAGNOSTIC==='1'?['drive','no-local-fog','lighting-study']:['drive','sky','car','night']);
  for(const name of views){
   const state=await p.evaluate(async name=>{
    if(['edge','wall','board','stripe'].includes(name))return __everwild.surveySurface(name);
    if(name==='soft-contrast')return __everwild.reviewTone({contrast:1.106,occlusion:.55});
    if(name==='local-depth')return __everwild.reviewTone({contrast:1.106,occlusion:.65});
    if(name==='strong-contrast')return __everwild.reviewTone({contrast:1.15,occlusion:.65});
    if(name==='no-local-fog')return __everwild.reviewIllumination({fog:0});
    if(name==='lighting-study')return __everwild.reviewIllumination({fog:.01316,ambient:.12,sun:.34,sky:2.2});
    if(name==='probe-turn')return __everwild.reviewIllumination({rotation:2.2});
    if(name==='probe-reverse')return __everwild.reviewIllumination({rotation:3.8});
    if(name==='low-fill')return __everwild.reviewIllumination({environment:.14,ambient:.08,sun:.9});
    if(name==='sculpted')return __everwild.reviewIllumination({environment:.22,ambient:.10,sun:1.6});
    if(name==='bright-hdr')return __everwild.reviewIllumination({environment:.65,ambient:.08,sun:1.1});
    if(name==='sky')return __everwild.surveySky();
    if(name==='road')return __everwild.surveyRoad();
    if(name==='tree')return __everwild.surveyTree('Ash');
    if(name==='ground')return __everwild.surveyPlant('fern');
    if(name==='car')return __everwild.surveyTitle();
    if(name==='night'){__everwild.climate({solarElapsed:23000});__everwild.settleFilm();return __everwild.view('third-person');}
    if(name==='dry'){__everwild.climate({solarElapsed:13320,weatherAmount:.3,wetness:0});__everwild.settleFilm();return __everwild.view('third-person');}
    return __everwild.view('third-person');
   },name);
   await p.screenshot({path:`${folder}/${stage}-${name}.png`});report.views.push({name,state});fs.writeFileSync(`${folder}/${stage}.json`,JSON.stringify(report,null,2));console.log('Captured',stage,name);
  }
  if(report.errors.length)throw Error(report.errors.join('\n'));
 }finally{fs.writeFileSync(`${folder}/${stage}.json`,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
