// Real game, same seed, weather and cameras on each revision. Software WebGL
// is suitable for image/resource comparisons, not desktop FPS acceptance.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const folder='artifacts/overgrowth-review',stage=process.env.STAGE||'after',base=process.env.GAME_URL||'http://127.0.0.1:5447';
(async()=>{
 fs.mkdirSync(folder,{recursive:true});const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={stage,errors:[],captures:fs.existsSync(`${folder}/${stage}.json`)?JSON.parse(fs.readFileSync(`${folder}/${stage}.json`,'utf8')).captures:[]};
 try{
  const p=await browser.newPage({viewport:{width:1000,height:625}});p.setDefaultTimeout(420000);
  p.on('pageerror',e=>report.errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await p.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await p.goto(base+(process.env.SHOTS==='field'?'/?qa=1&seed=evergreen&mood=pasture':'/?qa=1&seed=evergreen&destination=north_observatory'));
  await p.waitForFunction(()=>window.__everwild?.botanyReady);await p.waitForSelector('#loading',{state:'detached'});console.log('Game ready');
  await p.evaluate(async()=>{await __everwild.botanyReady();__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.72,weatherAmount:.3,wetness:.38});__everwild.settleFilm();});
  const shots=[{id:'observatory',site:'north_observatory',view:'journey:main:.35:edge'},{id:'orchard',site:'orchard_screen',view:'wide'},{id:'field',z:9969.463978456333}];
  for(const shot of shots.filter(s=>!process.env.SHOTS||process.env.SHOTS.split(',').includes(s.id))){
   const state=await p.evaluate(async shot=>{
    let s;if(shot.site){const plan=__everwild.authoredPlans().find(p=>p.id===shot.site),phase=Math.abs(plan.z-180)/4000,seasonOffset=((5-phase)%4+4)%4;__everwild.climate({elapsed:12600*seasonOffset,solarElapsed:13320,mist:.72,weatherAmount:.3,wetness:.38});s=await __everwild.surveyAuthored(shot.site,shot.view);}else{__everwild.relocate(shot.z);await __everwild.botanyReady();__everwild.climate({elapsed:100,solarElapsed:13320,mist:.72,weatherAmount:.3,wetness:.38});__everwild.settleFilm();s=__everwild.surveyField();}
    return{id:shot.id,position:s.position,weather:s.weather,memory:s.memory,render:s.render,understory:s.scenery.understory,grassInstances:s.scenery.grassInstances,visibleGrassInstances:s.scenery.visibleGrassInstances,camera:__everwild.captureState()};
   },shot);
   await p.screenshot({path:`${folder}/${stage}-${shot.id}.png`});report.captures=report.captures.filter(s=>s.id!==shot.id);report.captures.push(state);console.log('Captured',stage,shot.id);fs.writeFileSync(`${folder}/${stage}.json`,JSON.stringify(report,null,2));
  }
  if(report.errors.length)throw Error(report.errors.join('\n'));
 }finally{fs.writeFileSync(`${folder}/${stage}.json`,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
