const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const folder='artifacts/road-finishes',base=process.env.GAME_URL||'http://127.0.0.1:5465';
(async()=>{
 fs.mkdirSync(folder,{recursive:true});const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={errors:[],captures:fs.existsSync(`${folder}/review.json`)?JSON.parse(fs.readFileSync(`${folder}/review.json`)).captures:[],hardwareFpsMeasured:false};
 try{
  const page=await browser.newPage({viewport:{width:800,height:500}});page.setDefaultTimeout(420000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto(base+'/?qa=1&seed=evergreen&destination=keeper_pier');await page.waitForFunction(()=>window.__everwild?.botanyReady);await page.waitForSelector('#loading',{state:'detached'});await page.evaluate(()=>__everwild.botanyReady());console.log('Game ready');
  for(const id of ['bend','tail','map'].filter(id=>!process.env.SHOTS||process.env.SHOTS.split(',').includes(id))){
   const prior=report.captures.find(c=>c.id===id);
   const result=await page.evaluate(async ({id,elapsed})=>{
    const p=__everwild.authoredPlans().find(p=>p.id==='keeper_pier'),main=p.journey.edges.find(e=>e.id==='main');
    const q=main.points.reduce((a,b)=>Math.hypot(a.x+300*p.side,a.z-60)<Math.hypot(b.x+300*p.side,b.z-60)?a:b);
    const view=id==='bend'?`journey:main:${Math.max(0,(q.s-15)/main.length)}`:id==='tail'?'journey:view:.74':'map';
    if(elapsed===undefined){const s=await __everwild.surveyAuthored('keeper_pier',view),phase=Math.abs(s.position[2]-180)/4000;elapsed=12600*(((5-phase)%4+4)%4);}
    __everwild.climate({elapsed,solarElapsed:13320,weatherAmount:.3,wetness:.86});__everwild.settleFilm();
    const s=await __everwild.surveyAuthored('keeper_pier',view);
    return{id,view,position:s.position,weather:s.weather,render:s.render,camera:__everwild.captureState()};
   },{id,elapsed:prior?.weather.elapsed});
   await page.screenshot({path:`${folder}/${id}.png`});report.captures=report.captures.filter(c=>c.id!==id);report.captures.push(result);fs.writeFileSync(`${folder}/review.json`,JSON.stringify(report,null,2));console.log('Captured',id);
  }
  if(report.errors.length)throw Error(report.errors.join('\n'));
 }finally{fs.writeFileSync(`${folder}/review.json`,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
