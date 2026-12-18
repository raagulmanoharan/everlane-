/** Game-renderer contact shots. The injected clock samples the real choreography
 * and road stations, without waiting on the GPU for the frames between shots.
 * Only the test host can access this. This is not a realtime performance test. */
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd(),dir=path.join(root,'artifacts/homecoming/revision/in-game');
fs.mkdirSync(dir,{recursive:true});
const hook=`
 renderer.setAnimationLoop(null);
 const size=renderer.getDrawingBufferSize(new THREE.Vector2());
 const target=new THREE.RenderTarget(size.x,size.y,{type:THREE.UnsignedByteType,depthBuffer:false,stencilBuffer:false});
 const canvas=document.createElement('canvas');canvas.width=size.x;canvas.height=size.y;
 const draw=post.render;
 post.render=(...args)=>{renderer.setRenderTarget(target);try{draw(...args);}finally{renderer.setRenderTarget(null);}};
 sceneBudget.state.tier=1;applySceneQuality();
 post.setScenePixelRatio(.91);
 let loc=288;
 window.sampleWest=async({station,view='third-person',seconds=0,look=0,pace=0,pitch})=>{
   if(station&&station!==loc){
     const q=reachRoute.station(station,station===288?5.25:2.7);
     loc=station;
     physics.body.setTranslation({x:q.x,y:q.y+1.19,z:q.z});
     physics.body.setRotation({x:0,y:Math.sin(q.yaw/2),z:0,w:Math.cos(q.yaw/2)});
     physics.body.setLinvel({x:0,y:0,z:0});physics.body.setAngvel({x:0,y:0,z:0});
     physics.resetDrivetrain();poses.reset();cameras.reset();syncPose(0);
     world.preload(position);await world.vegetation.settled();await reach.ready(position);
     for(let i=0;i<90;i++)poses.step(1/60,parked);
     poses.reset();cameras.reset();syncPose(0);
   }
   // Keep render(0)'s velocity consistent across the visibility samples.
   if(pace){
     const q=reachRoute.station(loc);
     physics.body.setLinvel({x:q.tx*pace,y:0,z:q.tz*pace});
   }
   if(view!==cameras.mode)toggleCamera(view);
   lookYaw=look;lookPitch=pitch??(view==='cockpit'?-.15:.025);cameras.reset();syncPose(.017);
   cockpit.cabin.position.copy(position);cockpit.cabin.quaternion.copy(car.quaternion);
   reach.cover(position);
   const rain=environment.state.rainIntensity;
   const advance=dt=>reach.update(dt,position,pace,view==='third-person',true,rain);
   advance(0);
   for(let i=0;i<Math.round(seconds*30);i++){
     if(reach.boarding){poses.step(1/60,parked);poses.step(1/60,parked);}
     advance(1/30);
   }
   render(0,1);
   const bytes=await renderer.readRenderTargetPixelsAsync(target,0,0,size.x,size.y);
   canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer,bytes.byteOffset,bytes.byteLength),size.x,size.y),0,0);
   const snap=window.__everwild.snapshot();
   return {jpg:canvas.toDataURL('image/jpeg',.97).split(',')[1],snap:{homecoming:snap.homecoming,position:snap.position,cam:snap.camera,draws:snap.render.drawCalls,recoveries:snap.recovery.count,errors:window.__everwild.rendererInfo().errors}};
 };
`;
const eye={view:'cockpit',look:1.42,pitch:-.19};
const shots=[
 ['verge',{station:290,seconds:1.8,look:-.24}],['greeting',{station:288,seconds:1.37,look:-.8}],
 ['walk',{seconds:1.62,look:-.8}],['ask',{seconds:2.9,...eye,look:1.73,pitch:.018}],
 ['latch',{seconds:2.71,look:-1.5}],['open',{seconds:1.06,look:-.82}],
 ['entry',{seconds:1.35,look:-.82}],['pull',{seconds:1.56,...eye}],['settle',{seconds:2.09,...eye}],
 ['warm',{seconds:1.65,...eye}],['seat',{seconds:30,...eye}],
 ['late',{station:239,seconds:1.52,pace:15,...eye}],['garden',{station:221,seconds:10.1,pace:15,...eye}],
 ['last',{station:196,seconds:10,pace:15,...eye}],['gate',{station:148,seconds:25,pace:15}],
 ['light',{station:143,seconds:2.6,pace:15}],['orbit',{station:142,seconds:1.12,pace:15,look:-.82}],
 ['watch',{station:141,seconds:1.15,pace:15,...eye}],
 ['down',{station:140,seconds:1.3,pace:15,view:'cockpit',pitch:-1.15}],
 ['still',{station:139,seconds:1.14,pace:15,view:'cockpit',pitch:-1.15}],
 ['lit',{station:137,seconds:1.6,pace:15,...eye}],
 ['front',{station:133,seconds:2.0,pace:15,view:'cockpit',pitch:-.248}],
 ['road',{station:131,seconds:1.35,pace:15,view:'cockpit',pitch:-.248}],
 ['out',{station:117,seconds:7.5,pace:16,...eye}],
 ['evidence',{seconds:.1,...eye,look:1.37,pitch:-.76}]
];
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({root,cacheDir:root+'/artifacts/homecoming/vite',server:{host:'127.0.0.1',port:5724,watch:null,hmr:false},plugins:[{
   name:'west-reach-review',enforce:'pre',transform(code,id){
     if(id!==root+'/src/main.js')return;
     const marker="usageEvent('game_loaded');";
     if(!code.includes(marker))throw Error('Missing game hook');
     return code.replace(marker,hook+marker);
   }
 }]});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',
    env:{...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'},
    args:['--disable-gpu-watchdog','--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface']});
  const width=Number(process.env.WIDTH)||960;
  const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)}});
  page.setDefaultTimeout(450000);
  page.on('pageerror',e=>console.error(e));
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('West Reach:'))console.error(m.text().slice(0,350));});
  page.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url().slice(0,140))});
  const host='http://127.0.0.1:'+server.httpServer.address().port;
  await page.goto(host+'/?qa=1&encounter=homecoming&stop=1'+(process.env.SILENT?"&speech=off":""),{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.sampleWest||document.body.dataset.uiState==='error');
  if(!await page.evaluate(()=>!!window.sampleWest))throw Error('Game loading failed');
  await page.keyboard.press('Shift');console.log('Ready');
  for(const [name,input] of shots){
    // Web Audio runs on its own clock. Let the previous clip finish.
    if(!process.env.SILENT){
      const pause={latch:2400,seat:3700,garden:3700,last:5900,gate:2100}[name];
      if(pause)await page.waitForTimeout(pause);
    }
    const {snap,jpg}=await page.evaluate(input=>window.sampleWest(input),input);
    fs.writeFileSync(path.join(dir,name+'.jpg'),Buffer.from(jpg,'base64'));
    fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(snap,null,2));
    console.log(name,snap.homecoming.phase,snap.homecoming.age.toFixed(2),snap.homecoming.said,snap.homecoming.cover,snap.homecoming.figure?.audio.starts,snap.position.map(v=>v.toFixed(2)).join(' '),snap.recoveries,snap.errors.length);
    if(['entry','seat','out'].includes(name)){
      const z=await page.evaluate(()=>window.__everwild.snapshot().photography.propPosition[2]);
      if(z<.6)throw Error('Camera left on passenger seat');
    }
    if(name==='watch'&&(snap.homecoming.phase!=='riding'||!process.env.SILENT&&snap.homecoming.figure?.audio.starts!==5))throw Error('Watched departure or missing audio');
    if(['light','orbit','down','still','front'].includes(name)&&snap.homecoming.phase!=='riding')throw Error('Visible departure at '+name);
    if(name==='road'&&(snap.homecoming.pool>=.13||snap.homecoming.phase!=='gone'))throw Error('Still seated after a continuous hidden interval under a dead fitting');
    if(name==='out'&&(snap.homecoming.phase!=='gone'||!snap.homecoming.evidence))throw Error('Did not leave');
    if(snap.homecoming.error||snap.recoveries||snap.errors.length)throw Error(JSON.stringify(snap));
  }
 }finally{await browser?.close();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
