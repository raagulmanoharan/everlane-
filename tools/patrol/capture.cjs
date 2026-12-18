// Deterministic review of the actual opening and WebGPU world. No probe
// ships with the game. Run with node tools/patrol/capture.cjs <label> [shots...]
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=process.cwd(),label=process.argv[2]||'opening';
if(!/^[a-z0-9-]+$/.test(label))throw Error('Choose a simple review name');
const dir=label==='chase'?path.resolve('artifacts/print/12'):path.resolve('artifacts/patrol',label);
fs.mkdirSync(dir,{recursive:true});
const hook=`
 renderer.setAnimationLoop(null);
 // Software Vulkan clears the swapchain between frames. Present a readable
 // copy of the exact WebGPU target under the game's untouched DOM overlays.
 const size=renderer.getDrawingBufferSize(new THREE.Vector2());
 const out=new THREE.RenderTarget(size.x,size.y,{type:THREE.UnsignedByteType,depthBuffer:false,stencilBuffer:false});
 const copy=document.createElement('canvas');
 copy.width=size.x;copy.height=size.y;
 copy.style.cssText='position:absolute;inset:0;pointer-events:none';
 document.querySelector('#game').append(copy);
 const ctx=copy.getContext('2d');copy.className='capture-target';
 let reviewCamera;
 const draw=post.render;
 post.render=(dt,...rest)=>{
   if(reviewCamera)reviewCamera();
   renderer.setRenderTarget(out);
   try{draw(dt,...rest);}finally{renderer.setRenderTarget(null);}
 };
 const focusScene=async(id,from,to,fov,kind,age)=>{
   const p=world.authored().plan(id);
   if(!world.authoredSiteInstances?.get(id)){
     const w=sitePoint(p,from[0],from[2]);
     await world.headlandModels.prepare(w);
     physics.body.setTranslation({...w,y:p.y+1.12},true);
     physics.body.setLinvel({x:0,y:0,z:0},true);
     physics.body.setAngvel({x:0,y:0,z:0},true);
     poses.reset();syncPose(0);world.preload(position);
     await world.vegetation.settled();
   }
   if(cameras.mode!=='third-person')toggleCamera('third-person');
   environment.setState({elapsed:13158,solarElapsed:13158,weatherAmount:.6,cloudCover:.95,wetness:.97,mist:.55,wind:.26});
   environment._applyFogImmediately=true;
   forceCloudUpdate=true;post.resetMotion();
   echoes.force(kind,age);
   reviewCamera=()=>{
   const pos=sitePoint(p,from[0],from[2]),aim=sitePoint(p,to[0],to[2]);
   camera.position.set(pos.x,p.y+from[1],pos.z);camera.lookAt(aim.x,p.y+to[1],aim.z);
   camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
   world.undergrowth.update(camera.position,environment.state,{deferDetail:true});
   nightLighting.update(0,camera.position,environment.state);
   post.setBeacon(nightLighting.atmosphere);post.resetMotion();
   };
   render(.016);reviewCamera=null;
 };
 window.testPatrol=async(input)=>{
   if(input.type==='setup'){
     sceneBudget.state.tier=1;applySceneQuality();
     post.setScenePixelRatio(.84);
     return window.__everwild.patrol();
   }
   if(input.type==='view'){
     await focusScene(...input.args);
   }else if(input.type==='film'){
     if(!film?.active)throw Error('Opening has not started');
     const video=document.querySelector('.patrol-film video');
     if(video){
       video.pause();
       const seeking=new Promise(resolve=>video.addEventListener('seeked',resolve,{once:true}));
       video.currentTime=Math.min(34,input.at);
       await seeking;
       film.advance(0);
     }
     const dt=Math.max(0,input.at-film.time);
     if(dt>0)film.advance(dt);
     if(!film.plate){
       engineTime=input.at-26;
       render(Math.min(.1,dt));
     }
   }else if(input.type==='drive'){
     const controls=new Set(input.controls||[input.gas?'gas':'brake']);renderControls=controls;
     engineTime=drivingAudio.ignitionTime();
     for(let i=0;i<input.steps;i++)poses.step(1/60,controls);
     render(Math.min(.1,input.steps/60));
   }
   if(!film?.plate){
     const bytes=await renderer.readRenderTargetPixelsAsync(out,0,0,size.x,size.y);
     ctx.putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer,bytes.byteOffset,bytes.byteLength),size.x,size.y),0,0);
   }
   const s=window.__everwild.snapshot();
   return {input,patrol:window.__everwild.patrol(),position:s.position,camera:s.camera,rpm:s.cockpit.rpm,speed:s.speed,
           draws:s.render.drawCalls,recoveries:s.recovery.count,subs:document.querySelector('.patrol-dialogue:not([hidden])')?.innerText};
 };
`;
const views={
 house:['keeper_pier',[34,1.55,-64],[33,2,-83],50],
 terminal:['keeper_pier',[24,1.55,-60],[22,2,-43],58],
 baths:['blue_hour_lido',[0,3,-18],[0,3.2,44],53],
 orchard:['orchard_screen',[0,3,-49],[0,14,81],44],
 screen:['orchard_screen',[0,3,-49],[0,14,81],44,'screen',2.6],
 summit:['north_observatory',[-4,2.6,-91],[0,9,-16],49],
 reflection:['north_observatory',[-4,2.6,-91],[0,9,-16],49,'reflection',2.8],
 ripple:['north_observatory',[-4,2.6,-91],[0,9,-16],49,'reflection',5.5],
};
const shots={bikes:1,cinema:2.7,staff:4.5,summer:6.88,winter:7.08,field:11,road:13.5,dome:20.5,ferry:22.5,badge:25.2,starter:26.56,ignition:27.7,puddle:31.5,drop:33.4,title:35.3,handoff:36.995,play:37};
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({root,cacheDir:root+'/artifacts/patrol/cache',server:{host:'127.0.0.1',port:5721,watch:null,hmr:false},plugins:[{
  name:'patrol-review',enforce:'pre',transform(code,id){
   if(id!==root+'/src/main.js')return;
   const marker="usageEvent('game_loaded');";
   if(!code.includes(marker))throw Error('Missing load hook');
   return code.replace(marker,hook+marker);
  }
 }]});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    env:{...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'},
    args:['--disable-gpu-watchdog','--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface']});
  const width=Number(process.env.WIDTH)||1056;
  const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)}});
  page.setDefaultTimeout(240000);
  const errors=[];
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,300));});
  page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url().slice(0,140))});
  const host='http://127.0.0.1:'+server.httpServer.address().port;
  await page.goto(host+'/?qa=1&opening=1&menu=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.testPatrol||document.body.dataset.uiState==='error',null,{timeout:480000});
  if(!await page.evaluate(()=>!!window.testPatrol))throw Error('Game loading failed');
  await page.locator('.menu-navigation [data-menu-action=drive]').click();
  const keys=process.argv.length>3?process.argv.slice(3):Object.keys(shots);
  async function capture(key,input){
    const info=await page.evaluate(input=>window.testPatrol(input),input);
    if(label==='chase'){
      const b64=await page.evaluate(()=>document.querySelector('.capture-target').toDataURL('image/jpeg',.974).split(',')[1]);
      fs.writeFileSync(path.join(dir,key+'.jpg'),Buffer.from(b64,'base64'));
    }else await page.screenshot({path:path.join(dir,key+'.png'),timeout:120000});
    fs.writeFileSync(path.join(dir,key+'.json'),JSON.stringify(info,null,2));
    console.log(new Date().toISOString(),key,JSON.stringify({shot:info.patrol.film?.shot,draws:info.draws,speed:info.speed,coast:info.patrol.coast.resident,echo:info.patrol.echoes.kind}));
  }
  for(const key of keys){
    if(key==='rushes'){
      await page.evaluate(()=>window.testPatrol({type:'setup'}));
      for(let i=0;i<72;i++){
        await capture(String(i).padStart(4,'0'),{type:'film',at:34+i/24});
      }
    }
    else if(key==='log'){
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.keyboard.press('l');
      await capture(key,{type:'drive',steps:6});
    }
    else if(key==='stow'){await page.keyboard.press('l');await capture(key,{type:'drive',steps:1});}
    else if(key==='driver'){await page.keyboard.press('c');await capture(key,{type:'drive',steps:1});}
    else if(key==='skip'){await page.keyboard.press('Escape');await capture(key,{type:'drive',steps:1});}
    else if(key==='drive'){await capture(key,{type:'drive',steps:60,gas:true});}
    else if(Object.hasOwn(views,key))await capture(key,{type:'view',args:views[key]});
    else if(Object.hasOwn(shots,key))await capture(key,{type:'film',at:shots[key]});
    else throw Error('Unknown review '+key);
  }
  if(errors.length)throw Error(errors.join('\n'));
 }finally{await browser?.close();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
