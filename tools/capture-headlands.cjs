// Run from the repository with Playwright and Chromium. Read back the actual
// production chase camera, lighting and WebGPU passes. This is not a frame timer.
const fs=require('node:fs'), path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const label=process.argv[2]||'review',root=process.cwd();
if(!/^[a-z0-9-]+$/.test(label))throw Error('Invalid label');
const output=path.resolve('artifacts/headlands',label);
const shots={
  morrow:['cross-2-4',.258],southMere:['regional-163/part-0-2',.48],
  coastSign:['peninsula-sound',.028],burn:['peninsula-crescent',.451],
  retaining:['peninsula-crescent',.19776],
  valley:['peninsula-crescent',.226],switchback:['peninsula-crescent',.162],
  bridge:['peninsula-crescent',.456],estuary:['peninsula-crescent',.554],
  shore:['peninsula-crescent',.489],ridgeRoad:['peninsula-crescent',.813],
  tidal:['peninsula-sound',.177],strait:['peninsula-sound',.55],
  headland:['peninsula-sound',.069],jetty:['peninsula-sound',.871],
  bluff:['peninsula-sound',.378],cliffs:['peninsula-sound',.43],
  downs:['regional-149/part-0-2',.48],pine:['belt-8-3',.52],
  hollow:['north_observatory',.372],across:['north_observatory',.482],
  vapour:['north_observatory',.713],clearance:['north_observatory',.898],
  pass:['north_observatory',.361],saddle:['north_observatory',.766],
  driver:['north_observatory',.372,'main','cockpit'],
  foot:['north_observatory',.243],traverse:['north_observatory',.402],
  lookout:['north_observatory',.542],shoulder:['north_observatory',.83],
  ridge:['north_observatory',.926],
  summit:['north_observatory',.951],canopy:['north_observatory',.525],bend:['north_observatory',.425],rise:['north_observatory',.77],spire:['keeper_pier',.76],forest:['north_observatory',.61],crest:['north_observatory',.90],gate:['north_observatory',.975],coast:['keeper_pier',.66],turn:['keeper_pier',.745],light:['keeper_pier',.81],quay:['keeper_pier',.975]};
const probe=`
 renderer.setAnimationLoop(null);
 window.inspectDrive=async(id,fraction,edge='main',view='third-person')=>{
   if(cameras.mode!==view)toggleCamera(view);
   const road=world.county.roads.get(id);
   let q,w,angle;
   if(road){
     const p=world.county.points,i=8*(road.start+Math.round(fraction*(road.count-1)));
     q={x:p[i],y:p[i+1],z:p[i+2],s:p[i+3],tx:p[i+4],tz:p[i+5]};
     w={x:q.x+q.tz*1.5,z:q.z-q.tx*1.5};
     angle=Math.atan2(-q.tx,-q.tz);
   }else{
     const site=world.authored().plan(id);
     q=sampleJourney(site,edge,fraction);
     w=sitePoint(site,q.x+q.tz*1.5,q.z-q.tx*1.5);
     angle=site.angle+Math.atan2(-q.tx,-q.tz);
   }
   await world.headlandModels?.prepare(w);
   physics.body.setTranslation({...w,y:q.y+1.15},true);
   physics.body.setRotation({x:0,y:Math.sin(angle/2),z:0,w:Math.cos(angle/2)},true);
   physics.body.setLinvel({x:0,y:0,z:0},true);physics.body.setAngvel({x:0,y:0,z:0},true);physics.resetDrivetrain();
   poses.reset();syncPose(0);world.preload(position);
   for(let i=0;i<84;i++)physics.step(1/60,new Set(['brake']));
   poses.reset();accumulator=0;cameras.reset();syncPose(0);
   await world.vegetation.settled();
   environment.setState({elapsed:13158,solarElapsed:13158,weatherAmount:.40,cloudCover:.93,wetness:.94,mist:.57,wind:.26});
   environment._applyFogImmediately=true;forceCloudUpdate=true;post.resetMotion();
   render(0);await world.vegetation.settled();cameras.reset();post.resetMotion();
   render(0);
   const stats=window.__everwild.snapshot().render;
   const image=await readDrivingFrame(renderer,post);
   const {position:pos,chunks,weather,quality,recovery}=window.__everwild.snapshot();
   return {id,fraction,edge,model:!!scene.getObjectByName('Blender / '+(id==='peninsula-sound'?'stacks':id)),pos,station:q.s,y:q.y,stats,chunks,wet:weather.wetness,fog:weather.fogDensity,hillMist:weather.hillMist,view:cameras.mode,scale:quality.scale,recoveries:recovery.count,image};
 };
`;
(async()=>{
 const {createServer}=await import('vite');
 fs.mkdirSync(output,{recursive:true});
 const server=await createServer({root,cacheDir:path.join(output,'cache'),server:{port:5593,host:'127.0.0.1',hmr:false,watch:null},plugins:[{
  name:'headlands-drive',enforce:'pre',transform(code,id){
   if(id!==root+'/src/main.js')return;
   const hook="usageEvent('game_loaded');";
   if(!code.includes(hook))throw Error('Game load hook missing');
   return "import {readDrivingFrame} from '/tools/driving-readback.js';\n"+code.replace(hook,probe+hook);
  }
 }]});
 let browser;
 try{
  await server.listen();
  const icd='/usr/lib/chromium/vk_swiftshader_icd.json';
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
   env:{...process.env,...(fs.existsSync(icd)?{VK_ICD_FILENAMES:icd}:{})},
   args:['--disable-gpu-watchdog','--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface']});
  const page=await browser.newPage({viewport:{width:1152,height:648}});
  const errors=[];
  page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,250));});
  const first=shots[process.argv[3]]?.[0];
  const launch=first?.startsWith('peninsula-')?'route='+first.slice(10):'destination=north_observatory';
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?qa=1&'+launch+'&view=chase',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.inspectDrive||document.body.dataset.uiState==='error',null,{timeout:480000});
  if(!await page.evaluate(()=>!!window.inspectDrive))throw Error('WebGPU session failed to start');
  for(const key of process.argv.length>3?process.argv.slice(3):Object.keys(shots)){
   if(!Object.hasOwn(shots,key))throw Error('Unknown camera '+key);
   const {image,...info}=await page.evaluate(args=>window.inspectDrive(...args),shots[key]);
   if(info.recoveries)throw Error('Vehicle recovered at '+key);
   if(['crest','summit','turn','tidal','bluff'].includes(key)&&!info.model)throw Error('Missing Blender model at '+key);
   console.log(key,JSON.stringify(info));
   fs.writeFileSync(path.join(output,key+'.png'),Buffer.from(image.split(',')[1],'base64'));
   fs.writeFileSync(path.join(output,key+'.json'),JSON.stringify(info,null,2));
  }
  if(errors.length)throw Error(errors.join('\n'));
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
