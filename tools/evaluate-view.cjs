// Scripted gameplay stills. Simulation time is fixed and independent of GPU
// speed. Only checkpoints draw, so none of these durations measure frame rate.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const label=process.argv[2]||'candidate';
if(!/^[a-z0-9-]+$/.test(label))throw Error('Use a simple label');
const root=process.cwd(),output=path.resolve('artifacts/performance/views-'+label);
const checkpoint=`
 renderer.setAnimationLoop(null);
 const draws=new Map(),backend=renderer.backend,draw=backend.draw;
 backend.draw=function(item,info){
   const before=info.render.triangles;
   const result=draw.call(this,item,info);
   const name=[item.context.renderTarget?.texture?.name||'screen',item.object.name||item.object.type,item.material.name||item.material.type].join(' / ');
   let batch=draws.get(name);
   if(!batch)draws.set(name,batch={name,count:0,triangles:0});
   batch.triangles+=info.render.triangles-before;batch.count++;
   return result;
 };
 const gas=new Set(['gas']);
 let frame=0;
 window.evaluateView=async(end,mode)=>{
   if(cameras.mode!==mode)toggleCamera(mode);
   while(frame<end){
     poses.step(1/60,gas);
     syncPose(1/60);
     environment.region=world.regionAt(position.z,position.x);
     environment.townFog=world.fogTownAt(position.z);
     environment.update(1/60,position);
     world.updateWeather(environment.state);
     world.update(position,{viewer:camera.position});
     tyreSpray.update(1/60,physics.audioState(),environment.state);
     if(++frame%12===0)await new Promise(resolve=>setTimeout(resolve,0));
   }
   post.resetMotion();draws.clear();render(0);
   const {speed,position:location,render:stats,camera:eye,weather,recovery,seed}=window.__everwild.snapshot();
   // Readback renders a second time. Freeze counts from the actual drive pass.
   const batches=Array.from(draws.values(),batch=>({...batch})).sort((a,b)=>b.triangles-a.triangles);
   const {wetness,rainIntensity,fogDensity}=weather;
   return {frame,seed,speed,location,eye,stats,batches,wetness,rainIntensity,fogDensity,recoveries:recovery.count,
     image:await readDrivingFrame(renderer,post)};
 };
`;
(async()=>{
 const {createServer}=await import('vite');
 fs.mkdirSync(output,{recursive:true});
 const server=await createServer({root,cacheDir:path.join(output,'vite-cache'),server:{port:5522,host:'127.0.0.1',hmr:false,watch:null},plugins:[{
   name:'drive-checkpoints',enforce:'pre',transform(code,id){
     if(id!==root+'/src/main.js')return;
     const hook="usageEvent('game_loaded');";
     if(!code.includes(hook))throw Error('Game load hook missing');
     return "import {readDrivingFrame} from '/tools/driving-readback.js';\n"+code.replace(hook,checkpoint);
   }
 }]});
 let browser;
 const report={revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),software:true,errors:[],frames:[]};
 try{
   await server.listen();
   const icd='/usr/lib/chromium/vk_swiftshader_icd.json';
   browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
     env:{...process.env,...(fs.existsSync(icd)?{VK_ICD_FILENAMES:icd}:{})},
     args:['--disable-gpu-watchdog','--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface']});
   const page=await browser.newPage({viewport:{width:1088,height:612}});
   const error=m=>{report.errors.push(m);console.error(m.slice(0,400));};
   page.on('pageerror',e=>error(e.message));
   page.on('console',m=>{if(m.type()==='error')error(m.text());});
   await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?qa=1&route=crosstown&view=chase',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!window.evaluateView||!!document.querySelector('#error')?.offsetHeight,null,{timeout:520000});
   console.log('Ready for checkpoints');
   for(const [name,step,view] of [['start',0,'third-person'],['approach',436,'third-person'],['windscreen',436,'cockpit']]){
     const {image,...data}=await page.evaluate(args=>window.evaluateView(...args),[step,view]);
     fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(image.split(',')[1],'base64'));
     report.frames.push({name,...data});
     console.log(name,step,data.speed,data.stats.drawCalls,data.stats.triangles);
     if(data.recoveries||!data.stats.drawCalls||step>0&&data.speed<45)throw Error('Drive did not reach checkpoint');
   }
   if(report.errors.length)throw Error('Browser reported errors');
 }finally{
   fs.writeFileSync(path.join(output,'view.json'),JSON.stringify(report,null,2)+'\n');
   await browser?.close();await server.close();
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
