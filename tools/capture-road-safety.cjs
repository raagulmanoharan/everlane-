// Actual game renders. Fixed seed/weather; the changed alignment determines
// the driving camera position so the before/after road shape remains visible.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const folder='artifacts/road-safety-review',stage=process.env.STAGE||'after',base=process.env.GAME_URL||'http://127.0.0.1:5441';
(async()=>{
 fs.mkdirSync(folder,{recursive:true});const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={errors:[],captures:[]};
 try{
  const p=await browser.newPage({viewport:{width:800,height:450}});p.setDefaultTimeout(420000);
  p.on('pageerror',e=>report.errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await p.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  for(let attempt=0;;attempt++){try{await p.goto(base+'/?qa=1&seed=evergreen&destination=keeper_pier');break;}catch(e){if(attempt===9)throw e;await new Promise(r=>setTimeout(r,250));}}
  await p.waitForFunction(()=>window.__everwild?.botanyReady);await p.waitForSelector('#loading',{state:'detached'});console.log('Game ready');
  await p.evaluate(async()=>{await __everwild.botanyReady();__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.72,weatherAmount:.3,wetness:.38});__everwild.settleFilm();});console.log('Climate ready');
  const all=process.env.ALL_SITES==='1',ids=all?await p.evaluate(()=>__everwild.authoredPlans().map(p=>p.id)):(process.env.SITES||'keeper_pier,winter_conservatory').split(',');
  const views=process.env.VIEWS?.split(',')||(all?['entrance','arrival','exit']:['bend']);
  for(const id of ids)for(const view of views){
   console.log('Surveying',stage,id,view);const state=await p.evaluate(async ({id,view})=>{
    const plan=__everwild.authoredPlans().find(p=>p.id===id),edge=plan.journey.edges.find(e=>e.id==='main');
    const closest=id==='keeper_pier'?edge.points.reduce((a,b)=>Math.hypot(a.x+300*plan.side,a.z-60)<Math.hypot(b.x+300*plan.side,b.z-60)?a:b):null;
    const fraction=closest?Math.max(0,(closest.s-15)/edge.length):.02;
    let s;if(view==='entrance'){const j=plan.journey.junctions.find(j=>j.edge==='main');__everwild.relocate(j.routeZ+40);await __everwild.botanyReady();s=__everwild.snapshot();}
    else s=await __everwild.surveyAuthored(id,view==='exit'?'journey:exit:.005':view==='arrival'?'journey:main:.98':`journey:main:${fraction}`);
    return{id,view,fraction,position:s.position,weather:s.weather,memory:s.memory,render:s.render};
   },{id,view});
   console.log('Survey ready',id);
   const file=`${folder}/${stage}-${id}${all?'-'+view:''}.png`;await p.screenshot({path:file});
   if(fs.statSync(file).size<20000)throw Error(`Empty or incomplete game capture: ${file}`);
   report.captures.push(state);fs.writeFileSync(`${folder}/${stage}.json`,JSON.stringify(report,null,2));console.log('Captured',stage,id);
  }
  if(report.errors.length)throw Error(report.errors.join('\n'));
 }finally{fs.writeFileSync(`${folder}/${stage}.json`,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
