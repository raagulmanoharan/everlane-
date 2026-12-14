// Actual native WebGPU game boot, canvas capture and short real RAF/keyboard drive.
// Only the initial town spawn and read-only instrumentation are Vite transforms.
// No physics stepping, pose writes, recovery or scene trimming during the trace.
// Mac: node tools/profile-native-drive.cjs mac (720 frames, about 12 s at 60 Hz)
// Cloud: PROFILE_SOFTWARE=1 PROFILE_HEADLESS=1 node tools/profile-native-drive.cjs cloud
// Captures: PROFILE_CAPTURE=compositor (optional); runtime explicitly waits for GPU readback.
// Compare three matched hardware runs. Software/headless runs cannot qualify Mac FPS.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const pngStats=require('./profile-png-stats.cjs');
const summarizeNetwork=require('./profile-network.cjs');
const {pathToFileURL}=require('node:url'),{execFileSync}=require('node:child_process');
let playwright;for(const location of [process.env.PLAYWRIGHT_MODULE,'playwright','/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'].filter(Boolean)){try{playwright=require(location);break;}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}}
if(!playwright)throw Error('Playwright required');
const project=path.resolve(process.env.PROFILE_PROJECT||process.cwd()),label=process.argv[2]||'baseline';
if(!/^[a-z0-9-]+$/.test(label))throw Error('Simple profile label required');
const candidateAtlas=require('./profile-atlas.cjs')(process.env.PROFILE_ATLAS_ROOT);
const output=path.resolve(process.env.PROFILE_OUTPUT||`artifacts/performance/native-town-${label}`);
const photoLimit=Number(process.env.PROFILE_PHOTO_LIMIT||0);
if(photoLimit&&(!Number.isInteger(photoLimit)||photoLimit<512||photoLimit>3840))throw Error('Photo test limit must be 512–3840');
const software=process.env.PROFILE_SOFTWARE==='1',headless=process.env.PROFILE_HEADLESS==='1';
const width=Number(process.env.PROFILE_WIDTH||640),height=Number(process.env.PROFILE_HEIGHT||360),targetFrames=Number(process.env.PROFILE_FRAMES||(software?4:720));
const dpr=Number(process.env.PROFILE_DPR||(process.platform==='darwin'?2:1));
const bootTimeoutMs=Number(process.env.PROFILE_BOOT_TIMEOUT_MS||180000);
const captureMode=process.env.PROFILE_CAPTURE||(software?'compositor':'none');
const initialCaptureOnly=process.env.PROFILE_CAPTURE_INITIAL_ONLY==='1';
const validationContext=process.env.PROFILE_VALIDATION_CONTEXT||'standalone';
const scenario=process.env.PROFILE_SCENARIO||'town';
// A parked presentation check only: advance the encounter clock without driving.
// This must never be counted as an approach, boarding-animation or FPS pass.
const seatedJuneReview=process.env.PROFILE_JUNE_SEATED==='1';
if(seatedJuneReview&&scenario!=='june-turnout')throw Error('June subtitle review requires the turnout scenario');
const weatherOverride=process.env.PROFILE_WEATHER===undefined?null:Number(process.env.PROFILE_WEATHER);
const moodOverride=process.env.PROFILE_MOOD||null;
if(weatherOverride!==null&&(!Number.isFinite(weatherOverride)||weatherOverride<0||weatherOverride>1))throw Error('Weather override must be 0–1');
if(moodOverride&&!['day','dusk','night'].includes(moodOverride))throw Error('Invalid mood override');
const initialSceneTier=process.env.PROFILE_SCENE_TIER===undefined?null:Number(process.env.PROFILE_SCENE_TIER);
if(initialSceneTier!==null&&(!Number.isInteger(initialSceneTier)||initialSceneTier<0||initialSceneTier>3))throw Error('Invalid initial test scene tier');
const startId=process.env.PROFILE_START_ID||null;
const startDirection=process.env.PROFILE_REVERSE==='1'?-1:1;
if(!['town','opening','forest-circuit','drive-start','june-turnout'].includes(scenario))throw Error('Native scenario must be town, opening, forest-circuit or drive-start');
if(scenario==='drive-start'&&!/^[a-z0-9-]+$/.test(startId||''))throw Error('Drive-start scenario requires PROFILE_START_ID');
if(!['none','compositor','runtime','target'].includes(captureMode))throw Error('PROFILE_CAPTURE must be none, compositor, runtime or target');
if(!Number.isInteger(width)||!Number.isInteger(height)||width<320||width>1280||height<240||height>720||!Number.isFinite(dpr)||dpr<.5||dpr>3||!Number.isInteger(targetFrames)||targetFrames<2||targetFrames>3600)throw Error('Native profile dimensions/DPR/frame target outside bounded range');
if(!Number.isInteger(bootTimeoutMs)||bootTimeoutMs<30000||bootTimeoutMs>300000)throw Error('Native boot timeout outside bounded range');
fs.mkdirSync(output,{recursive:true});
function digest(){const h=crypto.createHash('sha256');function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else if(e.isFile()){h.update(path.relative(project,f));h.update(fs.readFileSync(f));}}}walk(path.join(project,'src'));return h.digest('hex');}
const report={label,project,candidateAtlas:candidateAtlas.provenance,sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:project,encoding:'utf8'}).trim(),sourceSha256:digest(),harnessSha256:crypto.createHash('sha256').update(fs.readFileSync(__filename)).digest('hex'),scenario,weatherOverride,moodOverride,initialSceneTier,kind:'Actual full game, native WebGPU and real RAF+keyboard. Initial '+scenario+' scenario and fixed nonwinter weather; no scene trimming.',validationContext,performanceComparisonEligible:validationContext==='standalone',passedMeaning:'Frame target, stable source and no recorded runtime/device/recovery failure. Capture status is independent; no hardware FPS qualification.',softwareRequested:software,photoTestLimit:photoLimit||null,headless,hardwarePerformance:false,viewport:[width,height],dpr,targetFrames,bootTimeoutMs,captureMode,capturePassed:null,captureAttempts:[],stages:[],errors:[],assetErrors:[],captures:[],passed:false};
const save=()=>fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2)+'\n');save();
const instrument=String.raw`
  const capturePresentedTarget=async()=>{
    const size=renderer.getDrawingBufferSize(new THREE.Vector2()),previous=renderer.getRenderTarget();
    const target=new THREE.RenderTarget(size.x,size.y,{type:THREE.UnsignedByteType,depthBuffer:false,stencilBuffer:false});
    target.texture.name='QA final presentation readback';
    try{
      renderer.setRenderTarget(target);post.render(0);
      const pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,size.x,size.y);
      const canvas=document.createElement('canvas');canvas.width=size.x;canvas.height=size.y;
      canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength),size.x,size.y),0,0);
      return canvas.toDataURL('image/png');
    }finally{renderer.setRenderTarget(previous);target.dispose();}
  };
  const nativeProfile={queue:{bufferAllocations:0,mappedBufferBytes:0,bufferAllocationMs:0,syncPipelines:0,asyncPipelines:0,pipelineCreationMs:0,bufferWrites:0,bufferPayloadBytes:0,textureWrites:0,texturePayloadBytes:0,externalTextureCopies:0,submissions:0,commandBuffers:0},instrumentationErrors:[],pipelineLabels:{}};
  const largeWrites=new Map();
  const passWork=new Map();
  if(new URLSearchParams(location.search).has('render-breakdown')){
    const backend=renderer.backend,draw=backend.draw;
    backend.draw=function(object,info){
      const uid=this.getTimestampUID(object.context),key=String(uid);
      let entry=passWork.get(key);
      if(!entry){if(passWork.size>=512)passWork.delete(passWork.keys().next().value);entry={uid:key,target:object.context.renderTarget?.texture?.name||'',materials:[],draws:0,triangles:0,objects:{}};passWork.set(key,entry);}
      const before={draws:info.render.drawCalls,triangles:info.render.triangles};
      const label=object.material.name||object.material.type;if(!entry.materials.includes(label)&&entry.materials.length<10)entry.materials.push(label);
      try{return draw.call(this,object,info);}finally{
        const draws=info.render.drawCalls-before.draws,triangles=info.render.triangles-before.triangles;
        entry.draws+=draws;entry.triangles+=triangles;
        const key=(object.object.name||object.object.type)+' / '+label;
        const item=entry.objects[key]??(entry.objects[key]={draws:0,triangles:0});item.draws+=draws;item.triangles+=triangles;
      }
    };
  }
  const device=renderer.backend.device;
  // Initial WebGPU attributes use mappedAtCreation, not queue.writeBuffer.
  // Keep allocations separate from incremental uploads to expose first draw work.
  for(const name of ['createBuffer','createRenderPipeline','createRenderPipelineAsync']){
    const original=device[name];
    try{device[name]=function(...args){
      const begin=performance.now(),q=nativeProfile.queue;
      try{return original.apply(this,args);}finally{
        if(name==='createBuffer'){q.bufferAllocations++;if(args[0]?.mappedAtCreation)q.mappedBufferBytes+=args[0].size;q.bufferAllocationMs+=performance.now()-begin;}
        else{q[name==='createRenderPipeline'?'syncPipelines':'asyncPipelines']++;q.pipelineCreationMs+=performance.now()-begin;const label=args[0]?.label||'unnamed';nativeProfile.pipelineLabels[label]=(nativeProfile.pipelineLabels[label]||0)+1;}
      }
    };}catch(error){nativeProfile.instrumentationErrors.push(name+': '+error.message);}
  }
  const gpuQueue=renderer.backend.device.queue;
  for(const name of ['writeBuffer','writeTexture','copyExternalImageToTexture','submit']){
    const original=gpuQueue[name];
    try{gpuQueue[name]=function(...args){
      const q=nativeProfile.queue;
      if(name==='writeBuffer'){q.bufferWrites++;const data=args[2],unit=data?.BYTES_PER_ELEMENT||1,offset=args[3]||0,bytes=(args[4]??Math.max(0,(data?.byteLength||0)/unit-offset))*unit;q.bufferPayloadBytes+=bytes;
       if(bytes>=65536){const key=(args[0]?.label||'unnamed')+':'+bytes;let entry=largeWrites.get(key);if(!entry&&largeWrites.size<32){entry={label:args[0]?.label||'unnamed',bytes,calls:0};largeWrites.set(key,entry);}if(entry)entry.calls++;}}
      if(name==='writeTexture'){q.textureWrites++;q.texturePayloadBytes+=args[1]?.byteLength||0;}
      if(name==='copyExternalImageToTexture')q.externalTextureCopies++;
      if(name==='submit'){const commands=Array.from(args[0]);args[0]=commands;q.submissions++;q.commandBuffers+=commands.length;}
      return original.apply(this,args);
    };}catch(error){nativeProfile.instrumentationErrors.push(name+': '+error.message);}
  }
  let comparisonReference=null;
  const compareMirrorMode=async nativeTrees=>{
    const ordinaryRender=renderer.render;cockpit.setMirrorRefreshRate(Infinity);passWork.clear();renderer.info.reset();
    renderer.render=function(s,view){
      if(!Object.hasOwn(view.userData,'foliageProxy'))return ordinaryRender.call(this,s,view);
      const mask=view.layers.mask,proxy=view.userData.foliageProxy;
      view.userData.foliageProxy=!nativeTrees;if(nativeTrees)view.layers.enable(2);else view.layers.disable(2);
      try{return ordinaryRender.call(this,s,view);}finally{view.layers.mask=mask;view.userData.foliageProxy=proxy;}
    };
    try{cockpit.update(Math.abs(lastVelocity)*3.6,0,car,position,environment.state,renderWheels,false,()=>{post.update(0,environment.state,{reset:true});post.render(0,environment.state);});}
    finally{renderer.render=ordinaryRender;cockpit.setMirrorRefreshRate(SCENE_TIERS[sceneBudget.state.tier].mirrorHz);}
    const target=post.targets.scene,pixels=await renderer.readRenderTargetPixelsAsync(target,0,0,target.width,target.height),rects=[];
    scene.traverse(o=>{if(o.material?.name!=='Silvered shaped mirror')return;const points=o.geometry.attributes.position,b={minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity};for(let i=0;i<points.count;i++){const p=new THREE.Vector3().fromBufferAttribute(points,i).applyMatrix4(o.matrixWorld).project(camera);const x=(p.x*.5+.5)*target.width,y=(.5-p.y*.5)*target.height;b.minX=Math.min(b.minX,x);b.maxX=Math.max(b.maxX,x);b.minY=Math.min(b.minY,y);b.maxY=Math.max(b.maxY,y);}rects.push(b);});
    const result={nativeTrees,render:renderCounters(renderer),passWork:[...passWork.values()],rects,width:target.width,height:target.height,outsideChanged:0,outsideMaxError:0,insideChanged:0};
    if(!comparisonReference)comparisonReference=pixels.slice();else{
      const decode=v=>pixels instanceof Uint16Array?THREE.DataUtils.fromHalfFloat(v):v;
      for(let y=0;y<target.height;y++)for(let x=0;x<target.width;x++){
        // WebGPU readback is top-to-bottom; also exclude the vertically mirrored
        // rect to keep this gate conservative across renderer readback conventions.
        const inside=rects.some(r=>x>=r.minX-3&&x<=r.maxX+3&&((y>=r.minY-3&&y<=r.maxY+3)||(target.height-y>=r.minY-3&&target.height-y<=r.maxY+3)));
        let error=0;for(let c=0;c<3;c++){const i=(y*target.width+x)*4+c;error=Math.max(error,Math.abs(decode(pixels[i])-decode(comparisonReference[i])));}
        if(error>1e-5){if(inside)result.insideChanged++;else{result.outsideChanged++;result.outsideMaxError=Math.max(result.outsideMaxError,error);}}
      }
    }
    return result;
  };
  window.__nativeProfile={compareMirrorMode,capturePresentedTarget,capture:()=>renderer.userData.runtime.capture(),resetUploadTrace:()=>{nativeProfile.lastFrameQueue={...nativeProfile.queue};},frames:()=>frames,sampleFrames:after=>qaNativeFrames.filter(f=>f.frame>after),metrics:()=>({textureDelivery:window.__everwild.textureDelivery?.()??null,streaming:world.streamDiagnostics?.state??null,glass:cockpit.state.glass,passWork:[...passWork.values()],passTimes:renderer.backend.timestampQueryPool?.render?[...renderer.backend.timestampQueryPool.render.timestamps.entries()]:[],largeWrites:[...largeWrites.values()].map(v=>({...v})),pipelineLabels:{...nativeProfile.pipelineLabels},queue:{...nativeProfile.queue},instrumentationErrors:[...nativeProfile.instrumentationErrors],renderer:rendererDiagnostics(renderer),render:renderCounters(renderer),pixels:[renderer.domElement.width,renderer.domElement.height],initialPose:nativeProfile.initialPose})};
`;
const spawn=String.raw`
  const townLots=county.manifest.districtLots.filter(l=>l.countyDistrict==='mere-city'&&county.roads.get(l.countyRoad)?.urban),townBuckets=new Map();
  for(const lot of townLots){const key=Math.floor(lot.x/180)+','+Math.floor(lot.z/180);if(!townBuckets.has(key))townBuckets.set(key,[]);townBuckets.get(key).push(lot);}
  let town=null,townDensity=-1;
  for(const lot of townLots){const cx=Math.floor(lot.x/180),cz=Math.floor(lot.z/180);let count=0;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)for(const q of townBuckets.get((cx+dx)+','+(cz+dz))||[])if(Math.hypot(q.x-lot.x,q.z-lot.z)<180)count++;
   if(count>townDensity||count===townDensity&&String(lot.id)<String(town.id)){town=lot;townDensity=count;}}
  if(!town)throw Error('Released dense Mere City parcel is missing');
  const townRoad=county.roads.get(town.countyRoad);if(!townRoad?.urban)throw Error('Released city street is missing');
  const townIndex=townRoad.start+Math.floor((townRoad.count-1)*.5),ta=townIndex*8,tx=county.points[ta+4],tz=county.points[ta+5];
  destinationPose={x:county.points[ta]+tz*1.8,z:county.points[ta+2]-tx*1.8,yaw:Math.atan2(-tx,-tz)};
  nativeProfile.initialPose={kind:'QA initial spawn only, actual released dense-city lane',roadId:townRoad.id,parent:townRoad.parent,index:townIndex,station:.5,pose:{...destinationPose},district:'mere-city',anchorParcel:town.id,parcelsWithin180M:townDensity};
  environment.setState({snowBlend:0,elapsed:0,solarElapsed:1800*7.55,mist:.58,weatherAmount:.2,wetness:.78,cloudCover:.9,mood:.72,wind:.12});
`;
// These fixed QA cases work on both sides of the 1fa1b2e regression. They do
// not depend on the withdrawn random-start module or change normal gameplay.
const comparisonSpawn=scenario==='town'?spawn:(scenario==='drive-start'?String.raw`
  const {DRIVE_STARTS,driveStartPose}=await import('/src/drive-starts.js');
  const start=DRIVE_STARTS.find(s=>s.id===${JSON.stringify(startId)});
  destinationPose=${startId==='crosstown'?"(await import('/src/crosstown.js')).avenuePose(county,":"start&&driveStartPose(county,start,"}${startDirection});
  if(!destinationPose)throw Error('Unavailable drive-start address');
  nativeProfile.initialPose={kind:'QA initial qualified road address only',pose:{...destinationPose}};
`:scenario==='june-turnout'?String.raw`
  const {secondBellAnchors}=await import('/src/second-bell-story.js');
  const {worldRoadPoint}=await import('/src/destination-road-network.js');
  const plan=world.authored().plan('echo_underpass'),a=secondBellAnchors(plan);
  const p=worldRoadPoint(plan,a.bay.local.x,a.bay.local.z+${seatedJuneReview?0:18});
  destinationPose={x:p.x,z:p.z,y:a.bay.y,yaw:${seatedJuneReview?'plan.angle||0':'Math.atan2(p.x-a.bay.x,p.z-a.bay.z)'}};
  nativeProfile.initialPose={kind:${JSON.stringify(seatedJuneReview?'QA parked subtitle presentation only; encounter clock advanced; not a driving journey':'QA initial turnout approach only; not a completed journey')},pose:{...destinationPose}};
  ${seatedJuneReview?`window.__reviewJune=()=>{for(let i=0;i<80;i++)secondBell.update(.05,position,0,camera.position,audioForward,true,true,true,environment.state);render(0);};`:''}
`:scenario==='forest-circuit'?String.raw`
  const road=county.roads.get('regional-136'),index=120;
  if(!road||index>=road.count-1)throw Error('Forest regression address is unavailable');
  const i=(road.start+index)*8,p=county.points,dx=p[i+8]-p[i],dz=p[i+10]-p[i+2],length=Math.hypot(dx,dz),lane=Math.min(1.8,road.width*.25);
  destinationPose={x:p[i]+dz/length*lane,z:p[i+2]-dx/length*lane,y:p[i+1],yaw:Math.atan2(-dx,-dz)};
  nativeProfile.initialPose={kind:'QA initial forest road address only',roadId:road.id,index,pose:{...destinationPose}};
`:String.raw`
  nativeProfile.initialPose={kind:'Unchanged game opening, no QA relocation',z:startZ};
`);
const comparisonWeather=String.raw`
  environment.setState({snowBlend:0,elapsed:0,solarElapsed:1800*7.55,mist:.78,weatherAmount:.2,wetness:.78,cloudCover:.9,mood:.72,wind:.12});
`+`\n  environment.setState(${JSON.stringify({...weatherOverride!==null?{weatherAmount:weatherOverride}:{},...moodOverride?{solarElapsed:1800*({day:7.55,dusk:7.74,night:7.92}[moodOverride])}:{}})});\n`;
(async()=>{
 const {createServer}=await import(pathToFileURL(path.join(project,'node_modules/vite/dist/node/index.js')).href);
 const server=await createServer({root:project,cacheDir:path.join(output,'vite-cache'),server:{host:'127.0.0.1',port:Number(process.env.PROFILE_PORT||5473),strictPort:true,hmr:false,watch:null},plugins:[candidateAtlas.plugin,{name:'native-performance-observer',enforce:'pre',transform(code,id){if(photoLimit&&id.split('?')[0].endsWith('/src/render/runtime.js'))return code.replace('return {texture: limit, renderbuffer: limit};', 'return {texture: Math.min(limit,'+photoLimit+'), renderbuffer: Math.min(limit,'+photoLimit+')};');if(!id.split('?')[0].endsWith('/src/main.js'))return;
  const gpuAnchor="  $('game').appendChild(renderer.domElement);",poseAnchor='  const destinationPose=',pauseAnchor='  let paused=true;';
  const spawnAnchor=code.includes('  const onCrosstown=')?'  const onCrosstown=':pauseAnchor;
  for(const marker of [gpuAnchor,poseAnchor,pauseAnchor])if(!code.includes(marker))throw Error('Native profile source anchor changed: '+marker);
  let observed=code.replace(gpuAnchor,gpuAnchor+'\n'+instrument).replace(poseAnchor,'  let destinationPose=').replace(spawnAnchor,comparisonSpawn+'\n'+spawnAnchor).replace(pauseAnchor,comparisonWeather+'\n'+pauseAnchor);
  if(initialSceneTier!==null){if(!observed.includes('createSceneBudget();'))throw Error('No scene budget anchor');observed=observed.replace('createSceneBudget();',`createSceneBudget({initialTier:${initialSceneTier}});`);}
  const mark=name=>`console.log('NATIVE_BOOT_STAGE',JSON.stringify({name:${JSON.stringify(name)},ms:performance.now()}));`;
  observed=observed.replace(/ui\.progress\('[^']+',(\d+)\);/g,(match,n)=>match+mark('loading-'+n));
  for(const [needle,name]of [['poses.reset();syncPose(0);await post.settleReflections();render(0);','initial-render'],['await world.ready;','world-assets'],['await warmAuthoredRoads(world);','road-indices'],['await world.scannedProps.prepare(position);','scanned-props'],['world.preload(position,{initialDistance:220});','initial-preload'],['await world.vegetation.settled();','initial-tree-workers'],['await post.settleReflections();','initial-reflections'],['await finishOpeningFrame(renderer);','opening-gpu-fence'],['await world.preloadAsync(position,{initialDistance:220,onProgress:({completed,total})=>ui.progress(`Preparing the landscape… ${completed}/${total}`,72+12*completed/total,{paint:false})});','initial-preload']]){
   if(!observed.includes(needle))continue;observed=observed.replace(needle,mark(name+'-start')+needle+mark(name+'-end'));
  }
  const frameAnchor='if(qaNativeTracing){';
  if(!observed.includes(frameAnchor))throw Error('Native per-frame trace anchor changed');
  observed=observed.replace(frameAnchor,`if(qaNativeTracing){
    const currentUploads={...nativeProfile.queue},previousUploads=nativeProfile.lastFrameQueue||currentUploads;
    const uploads=Object.fromEntries(Object.entries(currentUploads).map(([key,value])=>[key,value-previousUploads[key]]));
    nativeProfile.lastFrameQueue=currentUploads;`).replace('qaNativeFrames.push({frame:frames,','qaNativeFrames.push({uploads,frame:frames,');
  return observed;
 }}]});
 let browser,page;
 const bounded=(promise,ms,label)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' exceeded '+ms+' ms')),ms);})]).finally(()=>clearTimeout(timer));};
 try{
  await server.listen();const port=server.httpServer.address().port;
  const launch={headless},executablePath=process.env.CHROMIUM_PATH||(process.platform==='linux'&&fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
  if(executablePath)launch.executablePath=executablePath;
  if(software){launch.args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=swiftshader','--disable-vulkan-surface'];if(fs.existsSync('/usr/lib/chromium/vk_swiftshader_icd.json'))launch.env={...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'};}
  browser=await playwright.chromium.launch(launch);
  page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr});
  await page.addInitScript(()=>{performance.setResourceTimingBufferSize(4096);window.__loadingLongTasks=[];window.__loadingLongTaskDrops=0;window.__resourceTimingOverflow=false;performance.addEventListener('resourcetimingbufferfull',()=>{window.__resourceTimingOverflow=true;});try{window.__loadingObserver=new PerformanceObserver(list=>{for(const e of list.getEntries()){if(window.__loadingLongTasks.length>=512){window.__loadingLongTasks.shift();window.__loadingLongTaskDrops++;}window.__loadingLongTasks.push({start:e.startTime,duration:e.duration});}});window.__loadingObserver.observe({type:'longtask',buffered:true});}catch{}});report.browserVersion=browser.version();report.buildMode='vite-development';page.setDefaultTimeout(30000);
  page.on('pageerror',e=>{report.errors.push(e.message);console.error('PAGE_ERROR',e.message);save();});
  page.on('console',m=>{if(m.text().startsWith('NATIVE_BOOT_STAGE ')){try{const stage=JSON.parse(m.text().slice('NATIVE_BOOT_STAGE '.length));report.stages.push(stage);report.lastStage=stage;console.log('NATIVE_BOOT_STAGE',JSON.stringify(stage));save();}catch{}}if(m.type()==='error'){report.errors.push(m.text());console.error('CONSOLE_ERROR',m.text().slice(0,700));save();}});
  page.on('response',r=>{if(r.status()>=400&&new URL(r.url()).origin===`http://127.0.0.1:${port}`)report.assetErrors.push({url:r.url(),status:r.status()});});
  await page.route('https://**/*',r=>r.fulfill({status:503,body:'External services are outside this local gameplay smoke'}));
  const started=Date.now();console.log('NATIVE_GAME_BOOT',project);
  await page.goto(`http://127.0.0.1:${port}/?qa=1&menu=1${process.env.PROFILE_RENDER_BREAKDOWN==='1'?'&render-breakdown=1':''}${process.env.PROFILE_STREAM_TRACE==='1'?'&stream-trace=1':''}${process.env.PROFILE_TEXTURES==='compressed'?'&textures=compressed':''}${scenario==='june-turnout'?'&encounter=second-bell':''}`,{waitUntil:'domcontentloaded',timeout:30000});
  // GPU/compositor backpressure can delay RAF while JS setup has completed.
  // Poll readiness independently; do not require a displayed frame to see it.
  await bounded(page.waitForFunction(()=>!!window.__everwild||document.body.dataset.uiState==='error',null,{timeout:bootTimeoutMs,polling:250}),bootTimeoutMs+5000,'Native boot');
  if(await page.evaluate(()=>document.body.dataset.uiState==='error'))throw Error('Native game initialization failed: '+await page.locator('#error').innerText());
  report.startupMs=Date.now()-started;await page.evaluate(()=>__everwild.stopNativeLoop());
  if(await page.evaluate(()=>__everwild.snapshot().paused))await page.locator('[data-menu-action="drive"]').click();
  await page.evaluate(()=>__everwild.stopNativeLoop());
  report.initial=await page.evaluate(()=>({metrics:__nativeProfile.metrics(),motion:__everwild.motionSnapshot(),state:__everwild.snapshot(),loading:{longTasks:window.__loadingLongTasks,droppedLongTasks:window.__loadingLongTaskDrops,resourceTimingOverflow:window.__resourceTimingOverflow,resources:[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].filter(r=>new URL(r.name).origin===location.origin).map(r=>({path:new URL(r.name).pathname,initiatorType:r.initiatorType,encodedBodySize:r.encodedBodySize,decodedBodySize:r.decodedBodySize,transferSize:r.transferSize,start:r.startTime,duration:r.duration}))}}));
  await page.evaluate(()=>window.__loadingObserver?.disconnect());
  report.initial.loading.network=summarizeNetwork(report.initial.loading.resources,{overflow:report.initial.loading.resourceTimingOverflow});
  if(process.env.PROFILE_STREAM_TRACE==='1'){report.diagnosticSlices=true;report.performanceComparisonEligible=false;}
  save();console.log('NATIVE_GAME_READY',report.startupMs,JSON.stringify(report.initial.metrics));
  const capture=async name=>{
   if(captureMode==='none')return;
   const attempt={name,method:captureMode,passed:false};report.captureAttempts.push(attempt);save();let style;
   try{
    let bytes;
    if(captureMode==='runtime'||captureMode==='target'){const image=await bounded(page.evaluate(mode=>mode==='target'?__nativeProfile.capturePresentedTarget():__nativeProfile.capture(),captureMode),120000,'Explicit native GPU readback');bytes=Buffer.from(image.split(',')[1],'base64');}
    else{
     style=await bounded(page.addStyleTag({content:'#game-hud,.game-menu,#loading{visibility:hidden!important}'}),3000,'Hide DOM overlays');
     const clip=await bounded(page.locator('#game canvas').boundingBox(),3000,'Canvas bounds');if(!clip)throw Error('Actual game canvas has no compositor bounds');
     bytes=await bounded(page.screenshot({type:'png',clip,animations:'disabled',timeout:15000}),18000,'Compositor canvas screenshot');
    }
    attempt.completedAfterNavigationMs=Date.now()-started;const file=name+'.png';fs.writeFileSync(path.join(output,file),bytes);attempt.file=file;attempt.pixels=pngStats(bytes);
    if(!attempt.pixels.nonempty)throw Error('Capture has no verified nonempty scene pixels');
    attempt.passed=true;report.captures.push({file,method:captureMode,pixels:attempt.pixels,provenance:captureMode==='compositor'?'Actual full-game canvas clipped from Chromium compositor; only DOM overlays hidden':captureMode==='target'?'Actual full-game native post presentation into a temporary RGBA8 target; identical camera, resolution and effects; explicit GPU readback, no image grading':'Explicit full-game runtime GPU fence and canvas readback'});console.log('NATIVE_GAME_CAPTURE',file,captureMode);
   }catch(error){attempt.failure=error.message;console.log('NATIVE_GAME_CAPTURE_FAILED',name,error.message);}
   finally{if(style)await bounded(style.evaluate(el=>el.remove()),2000,'Restore DOM overlays').catch(()=>{});report.capturePassed=report.captureAttempts.every(a=>a.passed);save();}
  };
  if(scenario==='june-turnout'){
   await page.waitForFunction(()=>__everwild.snapshot().secondBell?.figure?.ready,null,{timeout:30000,polling:250});
   // Finish the asynchronous figure admission at the unchanged native pose.
   await page.evaluate(()=>__everwild.look(0,-.08));
  }
  if(seatedJuneReview){
   report.performanceComparisonEligible=false;
   report.encounterClockAdvancedForPresentation=true;
   await page.evaluate(()=>__reviewJune());
   await page.getByRole('button',{name:'Offer a lift',exact:true}).click();
   await page.evaluate(()=>__reviewJune());
   await page.waitForFunction(()=>__everwild.snapshot().secondBell?.speaking,null,{timeout:15000,polling:100});
   report.juneSubtitle=await page.evaluate(()=>{const el=document.querySelector('[data-june-subtitle]'),s=getComputedStyle(el);return{text:el.textContent,color:s.color,fontSize:s.fontSize,display:s.display,state:__everwild.snapshot().secondBell,scope:'Parked native cockpit presentation; encounter clock advanced without vehicle travel'};});
   if(report.juneSubtitle.color!=='rgb(243, 215, 120)'||report.juneSubtitle.display==='none')throw Error('Native June subtitle is missing');
  }
  await capture('town-before-driving');
  if(process.env.PROFILE_MIRROR_AB==='1'){
    report.mirrorComparison=[];
    for(const nativeTrees of [true,false,true]){
      report.mirrorComparison.push(await bounded(page.evaluate(native=>__nativeProfile.compareMirrorMode(native),nativeTrees),120000,'Frozen mirror comparison'));save();
      await capture('mirror-'+(nativeTrees?'native':'proxy')+'-'+report.mirrorComparison.length);
    }
    if(report.mirrorComparison.some(r=>r.outsideChanged))throw Error('Mirror detail changed pixels outside reflective apertures');
  }
  await page.locator('#game canvas').focus();
  // Optional CPU sampling is diagnostic, never a timing-comparable FPS run.
  const cpuTrace=process.env.PROFILE_CPU_TRACE==='1'?await page.context().newCDPSession(page):null;
  if(cpuTrace){await cpuTrace.send('Profiler.enable');await cpuTrace.send('Profiler.start');report.performanceComparisonEligible=false;report.cpuTraceRequested=true;}
  const start=await page.evaluate(()=>{__everwild.gpuTiming(true);__nativeProfile.resetUploadTrace();return __everwild.startNativeLoop();});await page.keyboard.down('w');
  try{
   report.drive=await bounded(page.evaluate(({first,target})=>new Promise(resolve=>{
    const began=performance.now(),collected=[];let done=false,timer,lastSeen=first,raf,hidden=document.hidden;
    const visibility=()=>{hidden ||= document.hidden;};document.addEventListener('visibilitychange',visibility);
    const collect=()=>{for(const f of __nativeProfile.sampleFrames(lastSeen)){collected.push(f);lastSeen=f.frame;}};
    const finish=reason=>{if(done)return;done=true;clearTimeout(timer);cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);collect();const observedNativeFrames=__nativeProfile.frames()-first;__everwild.stopNativeLoop();const trace=__everwild.nativeTrace();trace.originalRingFrames=trace.frames.length;trace.frames=collected;resolve({reason,wallMs:performance.now()-began,observedNativeFrames,tabHidden:hidden,telemetryMissingFrames:observedNativeFrames-collected.length,trace,metrics:__nativeProfile.metrics(),motion:__everwild.motionSnapshot(),gpuTiming:__everwild.snapshot().post.gpuTiming});};
    const watch=()=>{if(done)return;collect();if(__nativeProfile.frames()-first>=target)return finish('frame-target');raf=requestAnimationFrame(watch);};
    timer=setTimeout(()=>finish('wall-limit'),60000);raf=requestAnimationFrame(watch);
   }),{first:start.frames,target:targetFrames}),65000,'Native drive');
  }finally{await page.keyboard.up('w');if(cpuTrace){const {profile}=await cpuTrace.send('Profiler.stop');fs.writeFileSync(path.join(output,'drive.cpuprofile'),JSON.stringify(profile));await cpuTrace.detach();}}
  console.log('NATIVE_GAME_DRIVE',report.drive.reason,report.drive.trace.frames.length);save();
  if(initialCaptureOnly){report.captureScope='Initial native view only; later frames driven without another still';save();}else await capture('town-after-driving');
  if(process.env.PROFILE_UI==='1'){
   await page.keyboard.press('Escape');
   if(!await page.evaluate(()=>__everwild.snapshot().paused))throw Error('Escape did not pause');
   await page.locator('[data-menu-action="field-guide"]').click();
   await page.locator('.field-guide-host').waitFor({state:'visible'});
   await page.locator('.county-map > summary').click();
   await page.locator('.county-map canvas').waitFor({state:'visible'});
   await page.keyboard.press('Escape');await page.locator('[data-menu-action="drive"]').click();
   await page.evaluate(()=>__everwild.stopNativeLoop());
   if(await page.evaluate(()=>__everwild.snapshot().paused))throw Error('Drive did not resume');
   report.uiPassed=true;save();console.log('NATIVE_UI_PASSED pause, notebook, map and resume');
  }
  if(process.env.PROFILE_CAMERAS==='1'){
   report.cameraChecks=[];
   for(const name of ['switched-view','returned-view']){
    const before=await page.evaluate(()=>__everwild.snapshot());
    await page.keyboard.press('c');
    await page.evaluate(()=>__everwild.startNativeLoop());
    await page.waitForFunction(()=>!__everwild.snapshot().camera.transitioning,null,{timeout:180000,polling:250});
    await page.evaluate(()=>__everwild.stopNativeLoop());
    const after=await page.evaluate(()=>__everwild.snapshot());
    if(before.camera.mode===after.camera.mode)throw Error('Keyboard C failed to switch the native camera');
    report.cameraChecks.push({name,camera:after.camera,frames:after.frames});save();await capture(name);
   }
   const before=await page.evaluate(()=>__everwild.snapshot().look);
   await page.locator('#game canvas').dispatchEvent('wheel',{deltaX:40,deltaY:15,deltaMode:0});
   const after=await page.evaluate(()=>__everwild.snapshot().look);
   if(before[0]===after[0])throw Error('Native camera trackpad gesture was ignored');
   await page.keyboard.press('p');
   if(!await page.evaluate(()=>__everwild.snapshot().photography.active))throw Error('Photo mode did not enter');
   await page.locator('.photo-gallery-button').click();await page.locator('.photo-gallery[open]').waitFor();
   await page.keyboard.press('Escape');await page.keyboard.press('Escape');
   if(await page.evaluate(()=>__everwild.snapshot().photography.active))throw Error('Photo mode did not exit');
   report.cameraChecks.push({name:'trackpad, photo entry, gallery and Escape exit',before,after});save();
  }
  if(process.env.PROFILE_PHOTO==='1'){
   await page.keyboard.press('p');
   const entered=await page.evaluate(()=>__everwild.snapshot());
   if(!entered.photography.active)throw Error('Polaroid did not enter');
   await bounded(page.evaluate(()=>__everwild.tick(0)),120000,'Actual viewfinder render');
   report.photoPreview=await page.evaluate(()=>__everwild.snapshot());save();
   if(Math.abs(report.photoPreview.camera.fov-entered.camera.fov)>.001)throw Error('Driving camera overwrote Polaroid viewfinder optics');
   console.log('NATIVE_PHOTO_SHUTTER',report.photoPreview.camera.fov);
   await page.locator('.photo-shutter').click();
   await bounded(page.waitForFunction(()=>!__everwild.snapshot().photography.capturing,null,{timeout:240000,polling:500}),245000,'Native full-resolution photo');
   report.photoCapture=await page.evaluate(()=>__everwild.snapshot().photography);save();
   if(!report.photoCapture.lastCapture?.saved)throw Error('Native photograph was not saved');
   await page.locator('.photo-gallery-button').click();await page.locator('.photo-gallery[open]').waitFor();
   const print=await page.evaluate(async()=>{const {createPhotoLibrary}=await import('/src/photo-library.js');const lib=createPhotoLibrary(),photos=await lib.list(),blob=await lib.get(photos[0].id);return new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(blob);});});
   fs.writeFileSync(path.join(output,'native-instant-photo.jpg'),Buffer.from(print.split(',')[1],'base64'));
   await page.keyboard.press('Escape');await page.keyboard.press('Escape');
   if(await page.evaluate(()=>__everwild.snapshot().photography.active))throw Error('Polaroid did not return to driving');
   report.photoPassed=true;save();console.log('NATIVE_PHOTO_SAVED');
  }
  report.final=await page.evaluate(()=>({metrics:__nativeProfile.metrics(),motion:__everwild.motionSnapshot()}));
  report.drivenHorizontalMetres=Math.hypot(report.final.motion.position[0]-report.initial.motion.position[0],report.final.motion.position[2]-report.initial.motion.position[2]);
  const stats=values=>{const a=values.slice().sort((x,y)=>x-y),at=q=>a.length?a[Math.min(a.length-1,Math.floor(a.length*q))]:null;return {count:a.length,p50Ms:at(.5),p95Ms:at(.95),p99Ms:at(.99),maxMs:a.at(-1)??null};};
  report.frameIntervalsRawMs=report.drive.trace.frames.map(f=>f.elapsedMs);report.callbackCpuRawMs=report.drive.trace.frames.map(f=>f.callbackMs);report.frameIntervals=stats(report.frameIntervalsRawMs);report.callbackCpu=stats(report.callbackCpuRawMs);report.profileCompleted=report.drive.reason==='frame-target';
  const adapter=report.initial.metrics.renderer.adapter,adapterName=[adapter?.vendor,adapter?.architecture,adapter?.device,adapter?.description].filter(Boolean).join(' ');
  report.softwareAdapter=adapter?.isFallbackAdapter===true||/swiftshader|llvmpipe|lavapipe|software/i.test(adapterName);
  report.hardwareAdapterClassified=adapterName.trim().length>0;
  report.basicHardwareConditionsMet=report.profileCompleted&&!software&&!headless&&!report.softwareAdapter&&report.hardwareAdapterClassified&&!report.drive.tabHidden&&report.drive.telemetryMissingFrames===0&&report.drive.trace.frames.length>=30&&report.initial.metrics.pixels.join()===report.final.metrics.pixels.join()&&report.final.motion.recovery.count===report.initial.motion.recovery.count&&!report.final.motion.recovery.pending&&report.errors.length===0&&!report.final.metrics.renderer.lost&&!report.final.metrics.renderer.errors.length;
  report.evidenceNote='Named adapter/basic conditions are sanity checks, not hardware performance qualification. Compare three matched hardware runs and inspect recoveries, actual distance, pixels and raw intervals. Capture success is separate from frame completion; nonempty pixels still require human visual inspection.';
  report.sourceEndSha256=digest();report.sourceUnchanged=report.sourceSha256===report.sourceEndSha256;
  report.passed=report.sourceUnchanged&&report.drive.reason==='frame-target'&&report.errors.length===0&&report.assetErrors.length===0&&report.final.metrics.renderer.backend==='WebGPU'&&!report.final.metrics.renderer.lost&&!report.final.metrics.renderer.errors.length&&report.final.motion.recovery.count===report.initial.motion.recovery.count&&!report.final.motion.recovery.pending;
  save();console.log('NATIVE_GAME_RESULT',JSON.stringify({passed:report.passed,profileCompleted:report.profileCompleted,captureMode,capturePassed:report.capturePassed,sourceUnchanged:report.sourceUnchanged,frames:report.drive.trace.frames.length,renderer:report.final.metrics.renderer,captures:report.captures.map(x=>x.file)}));
 }catch(error){report.failure=error.stack;save();console.error(error);process.exitCode=1;}
 finally{report.sourceEndSha256=digest();report.sourceUnchanged=report.sourceSha256===report.sourceEndSha256;report.bootCompleted=!!report.initial;if(browser)await browser.close();await server.close();save();}
 if(!report.passed)process.exitCode=1;
})();
