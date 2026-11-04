const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const base=process.env.GAME_URL||'http://127.0.0.1:5465',folder=process.env.OUTDIR||'artifacts/sad-hill';
const width=Number(process.env.WIDTH||960),height=Number(process.env.HEIGHT||600),cinematic=process.env.CINEMATIC==='1';
const prepareWidth=Math.min(width,Number(process.env.PREP_WIDTH||width)),prepareHeight=Math.round(height*prepareWidth/width);
(async()=>{
 const {World}=await import('../src/world.js');let seed=2166136261;for(const c of 'evergreen')seed=Math.imul(seed^c.charCodeAt(0),16777619);
 const world=Object.assign(Object.create(World.prototype),{seed:seed|0,size:64}),plan=world.authored().plan('sad_hill'),phase=Math.abs(plan.z-180)/4000,elapsed=12600*(((5-phase)%4+4)%4);
 fs.mkdirSync(folder,{recursive:true});const report={errors:[],captures:[],hardwareFpsMeasured:false,viewport:{width,height},preparationViewport:{width:prepareWidth,height:prepareHeight},cinematic,source:'Actual browser game; QA camera positions; no generated or edited scenery'};
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:prepareWidth,height:prepareHeight}});page.setDefaultTimeout(900000);
  page.on('pageerror',e=>report.errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader/.test(m.text()))report.errors.push(m.text());});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto(base+'/?qa=1&seed=evergreen&destination=sad_hill');await page.waitForFunction(()=>window.__everwild?.botanyReady);await page.waitForSelector('#loading',{state:'detached'});await page.evaluate(()=>__everwild.botanyReady());console.log('Game ready');
  await page.evaluate(elapsed=>{__everwild.climate({elapsed,solarElapsed:13320,weatherAmount:.3,wetness:.86});__everwild.settleFilm();},elapsed);
  if(cinematic)await page.addStyleTag({content:'#app > :not(#game){visibility:hidden !important}'});
  for(const view of (process.env.SHOTS||'approach,wide,detail,arena').split(',')){
   if(prepareWidth<width)await page.setViewportSize({width:prepareWidth,height:prepareHeight});
   let s=await page.evaluate(view=>__everwild.surveySadHill(view),view);
   // Optional lower-resolution preparation avoids wasting software-GPU work on
   // intermediate views. The saved frame is rendered anew at the full size.
   if(prepareWidth<width){
    await page.setViewportSize({width,height});
    await page.waitForFunction(([w,h])=>{const c=document.querySelector('#game canvas');return c?.width>=w&&c?.height>=h;},[width,height]);
    const full=await page.evaluate(time=>{__everwild.botanicalWind(time);return {...__everwild.snapshot(),camera:__everwild.captureState()};},s.weather.elapsed);
    s={...s,...full};
   }
   const canvas=await page.locator('#game canvas').first().evaluate(c=>({width:c.width,height:c.height}));
   if(canvas.width<width||canvas.height<height)throw Error(`Capture would upscale the ${canvas.width}x${canvas.height} drawing buffer`);
   report.captures.push({view,sadHill:s.sadHill,geometry:s.geometry,camera:s.camera,render:s.render,weather:s.weather,canvas});
   await page.screenshot({path:`${folder}/${view}.png`});fs.writeFileSync(`${folder}/review.json`,JSON.stringify(report,null,2));console.log('Captured',view);
  }
  if(report.errors.length)throw Error(report.errors.join('\n'));
 }finally{fs.writeFileSync(`${folder}/review.json`,JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
