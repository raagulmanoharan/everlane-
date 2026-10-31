const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const label=process.env.GRASS_LABEL||'baseline',origin=process.env.GRASS_ORIGIN||'http://127.0.0.1:5401';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={label,origin,renderer:'Chromium SwiftShader; counts and visual checks only, not hardware FPS',errors:[],captures:[]};
 fs.mkdirSync('artifacts',{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:1200,height:720}});page.setDefaultTimeout(600000);
  page.on('pageerror',e=>{report.errors.push(e.message);console.log('ERROR',e.message);});
  page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text());console.log('CONSOLE',m.text().slice(0,1200));}});
  console.log('Loading',label,origin);
  await page.goto(origin+'/?qa=1&seed=evergreen',{timeout:180000});
  await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0,null,{timeout:600000});
  await page.evaluate(()=>__everwild.stop());
  async function save(name){
   const path=`artifacts/grass-${label}-${name}.jpg`;
   await page.screenshot({path,type:'jpeg',quality:94});
   const state=await page.evaluate(()=>__everwild.snapshot());report.captures.push({name,path,state});
   fs.writeFileSync(`artifacts/grass-${label}.json`,JSON.stringify(report,null,2));
   console.log('Captured',name,JSON.stringify({position:state.position,biome:state.place.biome,grass:state.scenery.grass,memory:state.memory,render:state.render}));
  }
  async function location(z,elapsed){
   await page.evaluate(({z,elapsed})=>{if(z!==null)__everwild.relocate(z);__everwild.climate({weatherAmount:.10,cloudCover:.64,mist:.23,wetness:.24,elapsed});},{z,elapsed});
   await page.evaluate(()=>__everwild.botanyReady());
  }
  if(process.env.GRASS_REMAINING!=='1'){
   await location(null,1800*7.42);
   await page.evaluate(()=>__everwild.view('third-person'));await save('roadside');
   await page.evaluate(()=>__everwild.surveyBoundary(-1));await save('hillside');
   await page.evaluate(()=>__everwild.surveyField());await save('grass-level');
   if(process.env.GRASS_EXTRAS==='1'){
    await page.evaluate(()=>__everwild.windFrame(12));await save('wind-12');
    await page.evaluate(()=>__everwild.windFrame(14));await save('wind-14');
    await page.evaluate(()=>{__everwild.climate({weatherAmount:.62,cloudCover:.92,mist:.42,wetness:.88,elapsed:1800*7.42});__everwild.surveyField();});await save('wet');
    await page.evaluate(()=>{__everwild.climate({weatherAmount:.66,cloudCover:.93,mist:.43,wetness:.35,elapsed:1800*21.42});__everwild.surveyField();});await save('snow');
   }
  }
  if(process.env.GRASS_SMOKE!=='1'){
   await location(-5814,1800*25.42);await page.evaluate(()=>__everwild.surveyField());await save('meadow');
   await location(-8752,1800*19.42);await page.evaluate(()=>__everwild.surveyField());await save('forest-floor');
  }
  report.passed=report.errors.length===0;
 }finally{fs.writeFileSync(`artifacts/grass-${label}.json`,JSON.stringify(report,null,2));await browser.close();}
 if(report.errors.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
