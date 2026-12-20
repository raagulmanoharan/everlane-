// Sample real, fully rendered game frames. The test host steps the cinematic
// clock, can supply surveyed station poses, and advances timing between frames.
// This is a composition and behaviour check, never a frame-rate measurement.
const fs=require('node:fs'),path=require('node:path'),readline=require('node:readline');
const {chromium}=require('playwright');
const root=process.cwd(),dir=path.resolve('artifacts/narrative',process.env.RUN||'frames');
fs.mkdirSync(dir,{recursive:true});
const hook=fs.readFileSync(path.resolve('tools/narrative/sample-hook.txt'),'utf8');
const intro=[['slate',{at:1.62}],['approach',{at:4.8}],['rain',{at:8.1}],['bonnet',{at:12.4}],
  ['screen',{at:15.25}],['dash',{at:17.05}],['seats',{at:18.95}],['rear',{at:22.65}],['turn',{at:24.68}],
  ['wipe',{at:26.93}],['reveal',{at:28.8}],['title',{at:30.3}],['handoff',{at:32}]];
const eye={view:'cockpit',look:1.5,pitch:-.29},road={view:'cockpit',look:0,pitch:-.248};
const coast='greywater-coast/part-88-2';
const ride=[
  ['waiting',{action:'photographer',travel:coast,index:33,view:'third-person',speed:9,seconds:.55}],
  ['wave',{travel:coast,index:35,...road,speed:5,seconds:1.15}],
  ['request',{stop:true,...eye,pitch:-.19,phase:'asking',age:1.35}],
  ['door',{view:'third-person',look:-.74,pitch:.025,phase:'entry',age:2.44}],
  ['seat',{...eye,phase:'riding',age:1.86}],
  ['slr',{...eye,pitch:-.62,speed:12,seconds:31}],
  ['looking',{...eye,speed:13,seconds:35}],
  ['watch',{...eye,speed:12,seconds:22}],
  // A glance must refresh the real mirror image before we advance the clock.
  // A stale aperture showing his face correctly prevents the unseen departure.
  ['roadlook',{...road,speed:13,seconds:.2}],
  ['forward',{speed:13,seconds:3,skipRender:true}],
  ['empty',{...eye,speed:11,seconds:.5}]];
const landmarks=[
  ['bakery',{variant:'bakery',survey:{x:-10659.653,y:143.755,z:-6869,yaw:-2.498},...road,seconds:2}],
  ['pool',{variant:'pool',survey:{x:-23769.763,y:115.065,z:-6382.976,yaw:1.571},...road,seconds:1.9}],
  ['meridian',{variant:'amber',survey:{x:12253.423,y:253.762,z:-2860.815,yaw:-1.334},...road,pitch:-.095,seconds:2.4}],
  ['house',{variant:'house',survey:{x:17819.476,y:17.969,z:-48043.915,yaw:-2.607},...road,seconds:2}],
];
const memory=[
  ['closed',{action:'window',travel:'coast-feeder-88',index:26,...eye,look:1.62,pitch:-.112,speed:12,seconds:3}],
  ['sea',{speed:12,seconds:10}]];
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({root,cacheDir:root+'/artifacts/narrative/vite',server:{host:'127.0.0.1',port:0,watch:null,hmr:false},plugins:[{
   name:'mere-county-review',enforce:'pre',transform(code,id){
     if(id!==root+'/src/main.js')return;
     const marker="usageEvent('game_loaded');";
     if(!code.includes(marker))throw Error('Missing QA anchor');
     return code.replace(marker,'{\n'+hook+'\n}\n'+marker);
   }
 }]});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
    env:{...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'},
    args:['--disable-gpu-watchdog','--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=vulkan','--use-vulkan=swiftshader']});
  const width=Number(process.env.WIDTH)||880;
  const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)}});
  page.setDefaultTimeout(320000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('Passenger could'))console.error(m.text().slice(0,440));});
  page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url().slice(0,140))});
  const host='http://127.0.0.1:'+server.httpServer.address().port;
  await page.goto(host+'/?qa=1&opening=1&view=chase',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.sampleStory||document.body.dataset.uiState==='error'||document.body.textContent.includes('Unable to load Everwild'));
  if(!await page.evaluate(()=>!!window.sampleStory))throw Error('Game loading failed');
  await page.locator('.menu-navigation [data-menu-action="drive"]').click();
  await page.waitForFunction(()=>window.__everwild.patrol().film?.active);
  if(process.env.CLEAN)await page.evaluate(()=>{window.cleanStudy=true});
  async function command([name,input]){
    if(name==='press'){await page.keyboard.press(input);return;}
    if(name==='replay'){
      await page.keyboard.press('Escape');
      await page.locator('.pause-tabs [data-menu-action="settings"]').click();
      await page.locator('[data-menu-action="replay-intro"]').click({timeout:3000});
      await page.waitForFunction(()=>window.__everwild.patrol().film?.active);
      return;
    }
    if(!/^[a-z0-9_-]+$/i.test(name))throw Error('Bad file name');
    const state=await page.evaluate(o=>window.sampleStory(o),input);
    if(state.plate){
      fs.writeFileSync(path.join(dir,name+'.jpg'),Buffer.from(state.plate,'base64'));
      delete state.plate;
    }else if(!input.skipRender)await page.screenshot({path:path.join(dir,name+'.jpg'),type:'jpeg',quality:94});
    fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify({...state,errors},null,2));
    console.log(name,JSON.stringify({at:state.film.time,phase:state.rider?.phase,age:state.rider?.age,voice:state.sound?.line,window:state.window?.open,view:state.mode,load:state.rider?.load,seen:state.rider?.visible,speed:state.speed,recoveries:state.recoveries,fault:state.rider?.error}));
  }
  console.log('Ready');
  const run=async text=>{
   const shots=text==='landmarks'?landmarks:text==='intro'?intro:text==='ride'?ride:text==='memory'?memory:text==='all'?[...intro,...memory,...ride]:[JSON.parse(text)];
   for(const shot of shots)await command(shot);
  };
  if(process.env.INTERACTIVE){
    for await(const line of readline.createInterface({input:process.stdin})){
      if(line.trim()==='exit'){process.stdin.pause();break;}
      try{await run(line.trim())}catch(e){console.error(e.message);}
    }
  }else await run(process.argv[2]||'all');
  if(errors.length)throw Error(errors.join(', '));
 }finally{await browser?.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
