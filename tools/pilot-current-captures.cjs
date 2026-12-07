// Actual full-world gameplay screenshots; camera placement is a QA-only Vite
// transform. This does not change shipping source, rendering or asset budgets.
// Run from the game checkout. CAPTURE_PROJECT can point at a clean baseline
// worktree; CAPTURE_LABEL chooses the artifact folder. CAPTURE_FRAMES accepts
// comma-separated frame names for bounded recaptures. CAPTURE_NIGHT=1 selects
// a fixed foggy-night inspection condition without changing the game climate.
// CAPTURE_FRAME_OVERRIDES accepts a JSON object keyed by frame name, allowing
// a legacy layout to use its real old approach instead of a new-road position.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
let playwright;for(const location of [process.env.PLAYWRIGHT_MODULE,'playwright','/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'].filter(Boolean)){try{playwright=require(location);break;}catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error;}}
if(!playwright)throw new Error('Playwright is required; install it locally or set PLAYWRIGHT_MODULE to its module path.');
const {chromium}=playwright;
const project=path.resolve(process.env.CAPTURE_PROJECT||'.'),label=process.env.CAPTURE_LABEL||'after',port=Number(process.env.CAPTURE_PORT||5413);
const viewport=(process.env.CAPTURE_VIEWPORT||'960x540').split('x').map(Number);
if(viewport.length!==2||viewport.some(n=>!Number.isInteger(n)||n<100||n>4096))throw Error('CAPTURE_VIEWPORT must be WIDTHxHEIGHT, each 100–4096 pixels');
const output=path.resolve(process.env.CAPTURE_OUTPUT||`artifacts/connected-destinations/${label}`);
const selected=process.env.CAPTURE_FRAMES?.split(','),night=process.env.CAPTURE_NIGHT==='1',frameOverrides=JSON.parse(process.env.CAPTURE_FRAME_OVERRIDES||'{}');
const selectedRelease=fs.readFileSync(path.join(project,'src/county-release.js'),'utf8').match(/COUNTY_ASSET_ROOT\s*=\s*["']([^"']+)["']/)?.[1];if(!selectedRelease)throw Error('Selected atlas pointer missing');
const atlasRoot=process.env.PILOT_ATLAS_ROOT?path.resolve(process.env.PILOT_ATLAS_ROOT):path.join(project,'public',selectedRelease);
const sites=JSON.parse(fs.readFileSync(path.join(atlasRoot,'sites.json')));
const frames=process.env.CAPTURE_INPUTS?JSON.parse(fs.readFileSync(process.env.CAPTURE_INPUTS)):sites.flatMap(p=>[
 {name:p.id+'-approach',id:p.id,anchor:'journey',edge:'main',fraction:.90,mode:'cockpit'},
 {name:p.id+'-arrival',id:p.id,anchor:'journey',edge:p.journey.edges.some(e=>e.id==='campus')?'campus':'main',fraction:.35,mode:'third-person'}
]);
const requestedFrames=frames.filter(f=>selected?selected.includes(f.name):!f.optional).map(f=>({...f,...frameOverrides[f.name]}));
const journeyRequested=requestedFrames.some(f=>f.renderedJourney),meshletsRequested=requestedFrames.some(f=>f.meshletPilot);
const native=process.env.CAPTURE_BACKEND==='webgpu';
if((journeyRequested||meshletsRequested)&&project!==path.resolve(__dirname,'..'))throw Error('Experimental pilot tools require the current checkout; ordinary baseline captures remain supported');
if(meshletsRequested&&!native)throw Error('Meshlet review requires CAPTURE_BACKEND=webgpu');
const nightOutput=path.resolve(process.env.CAPTURE_NIGHT_OUTPUT||'artifacts/connected-destinations/after-night');
const report={label,project,atlasRoot,sourceCommit:null,kind:'Actual gameplay, deterministic QA camera placement; not physical-driving evidence',viewport,softwareRenderer:true,renderOptimizations:'Production renderer, LODs, textures, lighting and passes; viewport recorded explicitly. Never infer matched quality or hardware performance from reduced-resolution controls checks.',frameOverrides,errors:[],consoleErrors:[],shots:[],nightShots:[]};
fs.mkdirSync(output,{recursive:true});
function save(){fs.writeFileSync(path.join(output,'capture.json'),JSON.stringify(report,null,2));}
function sourceDigest(){const hash=require('node:crypto').createHash('sha256');function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else if(e.isFile()){hash.update(path.relative(project,f));hash.update(fs.readFileSync(f));}}}walk(path.join(project,'src'));return hash.digest('hex');}
(async()=>{
 const {execFileSync}=require('node:child_process');report.sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:project,encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim();
 report.modifiedSourceFiles=execFileSync('git',['diff','--name-only','HEAD','--','src'],{cwd:project,encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim().split('\n').filter(Boolean);
 report.sourceContentSha256=sourceDigest();
 const toolingFiles=['tools/pilot-current-captures.cjs','tools/pilot-native-checks.cjs','tools/webgpu/meshlet-pilot.js','tools/webgpu/pilot-journey.js','tools/webgpu/rendered-journey-check.cjs','tools/webgpu/native-motion-check.cjs'];
 const hashFile=f=>require('node:crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex');
 report.tooling=Object.fromEntries(toolingFiles.map(f=>[f,hashFile(path.resolve(__dirname,'..',f))]));
 report.atlas={root:process.env.PILOT_ATLAS_ROOT?path.resolve(process.env.PILOT_ATLAS_ROOT):path.join(project,'public/world/mere-v2'),candidate:!!process.env.PILOT_ATLAS_ROOT};
 report.atlas.manifestSha256=hashFile(path.join(report.atlas.root,'manifest.json.gz'));

 if(selected&&fs.existsSync(path.join(output,'capture.json'))){const previous=JSON.parse(fs.readFileSync(path.join(output,'capture.json'),'utf8'));if(previous.sourceCommit===report.sourceCommit&&previous.sourceContentSha256===report.sourceContentSha256)report.shots=previous.shots.filter(s=>!selected.includes(s.requested.name));}
 const {createServer}=await import(pathToFileURL(path.resolve(project,'node_modules/vite/dist/node/index.js')).href);
 const persistence=process.env.CAPTURE_LEGACY_SAVE?require('./webgpu/persistence-fixture.cjs')({root:project,baseline:path.resolve(process.env.CAPTURE_LEGACY_SAVE),output}):null;
 const helper=`
 if(params.has('qa'))window.__connectedCapture={cameraPose:()=>({mode:cameras.mode,position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),fov:camera.fov,look:[lookYaw,lookPitch]}),submitted:()=>renderer.backend?.device?.queue?.onSubmittedWorkDone?.(),nativeCapture:async()=>{render(0);return renderer.userData.runtime.capture();},debug:()=>post.debugCaptures(),frame:async opts=>{
   if(window.__foliagePilot){window.__foliagePilot.dispose();window.__foliagePilot=null;}
   console.log('FRAME_STAGE',opts.name,'planning');const civic=opts.civicId?county.manifest.civicSpaces?.find(p=>p.id===opts.civicId):null;const p=civic?{...civic,c:Math.cos(civic.angle),s:Math.sin(civic.angle),width:120,depth:120}:opts.roadId?null:world.authored().plan(opts.id);if(!p&&!opts.roadId)throw new Error('Missing site '+opts.id);
   let q,heading,y,route;
   if(opts.renderedJourney){const course=pilotCourse(world,opts.renderedJourney),first=course.phases[0].points[0],next=course.phases[0].points[1];q={x:first.x,z:first.z};y=first.y;heading=Math.atan2(-(next.x-first.x),-(next.z-first.z));window.__pilotDriver=createPilotDriver(course,physics,cockpit.vehicleConfig,{requirePhoto:true});}
   else if(opts.worldPose){q={x:opts.worldPose.x,z:opts.worldPose.z};y=world.groundHeightAt(q.x,q.z);heading=opts.worldPose.heading;}else if(opts.roadId){const r=county.roads.get(opts.roadId);if(!r)throw Error('Missing county road '+opts.roadId);const a=(r.start+Math.min(r.count-2,Math.round((r.count-1)*(opts.fraction??.5))))*8;q={x:county.points[a],z:county.points[a+2]};y=county.points[a+1]+.055;heading=Math.atan2(-county.points[a+4],-county.points[a+5])+(opts.reverse?Math.PI:0);}
   else if(opts.anchor==='entry'){
     const j=p.journey.junctions[0],z=j.routeZ+(opts.advance||70),x=world.roadCenter(z)-1.8;
     q={x,z};y=world.roadSurfaceAt(x,z);heading=Math.atan((world.roadCenter(z+1)-world.roadCenter(z-1))/2);
   }else{
     const fly=p.journey?.flyover,edge=p.journey?.edges.find(e=>e.id===(opts.edge||'main'));
     const fraction=opts.anchor==='flyover'&&fly?(fly.crossStart+fly.crossEnd)/(2*edge.length):(opts.fraction??.5);
     route=opts.anchor==='journey'||opts.anchor==='flyover'?sampleJourney(p,opts.edge||'main',fraction):opts.anchor==='arrival'?{...p.forecourt,tx:0,tz:1}:{x:opts.x,z:opts.z,tx:opts.tx??0,tz:opts.tz??1};
     q=sitePoint(p,route.x,route.z);y=Number.isFinite(route.y)?route.y:world.groundHeightAt(q.x,q.z);heading=p.angle+Math.atan2(-route.tx,-route.tz);
   }
   await world.scannedProps?.prepare(q);
   console.log('FRAME_STAGE',opts.name,'physics');physics.body.setTranslation({x:q.x,y:y+1.2,z:q.z},true);physics.body.setRotation({x:0,y:Math.sin(heading/2),z:0,w:Math.cos(heading/2)},true);physics.body.setLinvel({x:0,y:0,z:0},true);physics.body.setAngvel({x:0,y:0,z:0},true);physics.resetDrivetrain();
   const settleControls=new Set(opts.renderedJourney?['handbrake']:[]);for(let i=0;i<120;i++)physics.step(1/60,settleControls);poses.reset();accumulator=0;cameras.setMode(opts.mode||'third-person',{immediate:true});cameras.reset();lookYaw=Number.isFinite(opts.yaw)?opts.yaw:opts.lookTowardBranch?-p.journey.junctions[0].side*.14:0;lookPitch=Number.isFinite(opts.pitch)?opts.pitch:opts.mode==='cockpit'?COCKPIT_VIEW.pitch:-.08;syncPose(0);
   console.log('FRAME_STAGE',opts.name,'preload');world.preload(position);console.log('FRAME_STAGE',opts.name,'vegetation');await world.vegetation.settled();
   // Keep the distance-dependent season overcast at every reviewed address;
   // solar time is independently fixed, so distant sites do not turn snowy.
   const reviewElapsed=Math.max(0,1800*7*(8.4-Math.abs(q.z-180)/4000));
   environment.setState({elapsed:reviewElapsed,solarElapsed:1800*(opts.night?7.83:opts.dusk?7.75:7.55),mist:opts.night?.80:.58,weatherAmount:.20,wetness:.78,cloudCover:.90,mood:.72,wind:.12,snowBlend:0});environment._applyFogImmediately=true;
   // The current cloud cache must reflect a QA teleport/time change immediately.
   // This is the same hook as __everwild.climate; older checkouts lack it.
   if(typeof forceCloudUpdate!=='undefined')forceCloudUpdate=true;
   console.log('FRAME_STAGE',opts.name,'render');for(let i=0;i<160;i++)post.update(.25,environment.state);post.resetMotion();render(0);
   if(opts.roadDetail){
     // A clearly labelled inspection camera above the actual highway. It uses
     // the production chase FOV and the settled car's real headlamps; materials,
     // light pools, postprocessing, texture quality and visibility are unchanged.
     const forward=new THREE.Vector3(-Math.sin(heading),0,-Math.cos(heading)),right=new THREE.Vector3(Math.cos(heading),0,-Math.sin(heading));
     const eye=new THREE.Vector3(q.x,0,q.z).addScaledVector(forward,6).addScaledVector(right,.55),aim=new THREE.Vector3(q.x,0,q.z).addScaledVector(forward,10).addScaledVector(right,.65);
     camera.position.set(eye.x,world.roadSurfaceAt(eye.x,eye.z)+1.1,eye.z);camera.lookAt(aim.x,world.roadSurfaceAt(aim.x,aim.z)+.04,aim.z);camera.updateMatrixWorld(true);
     world.discoverySilhouettes?.update(camera.position);world.vegetation.update(camera.position,environment.state.elapsed,environment.state);world.undergrowth.update(camera.position,environment.state);await world.vegetation.settled();
     nightLighting.update(0,camera.position,environment.state);post.setBeacon(nightLighting.atmosphere);renderer.info.reset();post.resetMotion();post.render(0);
   }else if(opts.overview){const eye=sitePoint(p,25,-110),aim=sitePoint(p,-25,25);camera.position.set(eye.x,p.y+70,eye.z);camera.lookAt(aim.x,p.y+16,aim.z);camera.updateMatrixWorld(true);world.discoverySilhouettes?.update(camera.position);renderer.info.reset();post.resetMotion();post.render(0);}
   if(opts.resourceProbe){for(let pass=0;pass<3;pass++){await world.vegetation.settled();render(0);const v=world.vegetation.state;if(v.pending===0&&v.uploads.queued===0)break;}}
   if(opts.meshletPilot){window.__foliagePilot=await admitMeshletPilot({world,renderer,scene,camera,maxTrees:12});render(0);await renderer.backend.device.queue.onSubmittedWorkDone();render(0);await window.__foliagePilot.measure();}
   console.log('FRAME_STAGE',opts.name,'done');
   const s=window.__everwild.snapshot();return{meshletPilot:window.__foliagePilot?.state()||null,site:p?{id:p.id,name:p.name,x:p.x,y:p.y,z:p.z,angle:p.angle,width:p.width,depth:p.depth}:null,requested:opts,cameraKind:opts.roadDetail?'QA road-surface inspection at 1.1 m, production renderer and chase FOV':opts.overview?'Raised QA inspection view of the actual streamed game':opts.mode==='cockpit'&&opts.pitch>0?'Production cockpit camera with upward head tilt':'Production cockpit/chase camera',position:s.position,camera:{position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),fov:camera.fov},weather:s.weather,clouds:s.clouds,render:s.render,memory:s.memory,lighting:{...s.lighting,skyFill:{hemisphereIntensity:environment.ambient.intensity,skyColor:environment.ambient.color.getHex(),groundColor:environment.ambient.groundColor.getHex(),background:scene.background.getHex(),fogColor:scene.fog.color.getHex(),sunIntensity:environment.sun.intensity},physicalPracticalLights:nightLighting.dustSources.map(l=>({type:l.type,color:l.color.getHex(),intensity:l.intensity,position:l.position.toArray(),decay:l.decay,distance:l.distance,angle:l.angle??null,castShadow:l.castShadow}))},post:s.post,resources:{scannedProps:world.scannedProps?.state||null,pendingChunks:s.scenery.pendingChunks,vegetation:s.scenery.vegetation,understory:s.scenery.understory,pooledGrassBuffers:s.scenery.pooledGrassBuffers,treeCache:world.treeCache.size,buildingCache:world.buildingCache.size},headlamps:s.headlamps,chunks:s.chunks,recovery:s.recovery,route:route?{x:route.x,z:route.z,y:route.y,tx:route.tx,tz:route.tz}:null};
 }};
 `;
 const server=await createServer({root:project,optimizeDeps:{include:['three',...(native?['three/webgpu','three/tsl']:[]),...(meshletsRequested?['three/addons/pipelines/MeshletDrawingPipeline.js']:[])]},cacheDir:path.join(output,'vite-cache'),server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null,fs:{allow:[project,...(process.env.PILOT_ATLAS_ROOT?[path.resolve(process.env.PILOT_ATLAS_ROOT)]:[])]}},plugins:[...(persistence?[persistence.plugin]:[]),{name:'connected-gameplay-capture',enforce:'pre',transform(code,id){if(process.env.PILOT_ATLAS_ROOT&&id.endsWith('/src/county-release.js'))return 'export const COUNTY_ASSET_ROOT = '+JSON.stringify('/@fs/'+path.resolve(process.env.PILOT_ATLAS_ROOT))+';';if(!id.endsWith('/src/main.js'))return;const anchor='  ui.ready({autoStart:';if(!code.includes(anchor))throw new Error('Capture helper anchor missing');let imports='';if(journeyRequested){const step='poses.step(1/60,renderControls);accumulator-=1/60;';if(!code.includes(step))throw Error('Rendered journey input anchor changed');code=code.replace(step,"if(window.__pilotDriver?.started)renderControls=window.__pilotDriver.sample(1/60);"+step);imports+="import {pilotCourse,createPilotDriver} from '/tools/webgpu/pilot-journey.js';\n";}if(meshletsRequested)imports+="import {admitMeshletPilot} from '/tools/webgpu/meshlet-pilot.js';\n";return imports+code.replace(anchor,helper+anchor);}}]});
 await server.listen();
 const hardware=process.env.CAPTURE_HARDWARE==='1';report.backend=native?'WebGPU':'WebGL2';report.softwareRenderer=!hardware;report.hardwareRequested=hardware;
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',headless:!hardware,...(native&&!hardware?{env:{...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'}}:{}),args:hardware?['--disable-dev-shm-usage']:native?['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=swiftshader','--disable-vulkan-surface']:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
   const page=await browser.newPage({viewport:{width:viewport[0],height:viewport[1]},deviceScaleFactor:1});page.setDefaultTimeout(300000);
   page.on('pageerror',e=>{report.errors.push(e.message);console.log('PAGE_ERROR',e.message);save()});
   page.on('console',m=>{if(m.text().startsWith('FRAME_STAGE'))console.log(m.text());if(m.type()==='error'){report.consoleErrors.push(m.text());console.log('CONSOLE_ERROR',m.text().slice(0,2000));if(m.text().includes('Unsupported wayfinding'))report.errors.push(m.text());if(/THREE.WebGL|THREE.WebGPU|THREE.TSL|Shader Error|VALIDATE_STATUS|GL_INVALID|Framebuffer|WebGPU validation/.test(m.text())){report.errors.push(m.text());console.log('RENDER_ERROR',m.text().slice(0,300));}save();}});
   page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(`http://127.0.0.1:${port}/assets/`)){report.errors.push(`Local game asset HTTP ${r.status()}: ${r.url()}`);save();}});
   await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
   await page.route('https://**/*',r=>r.fulfill({status:503,body:'Offline gameplay review; external audio disabled'}));
   if(persistence)await persistence.seed(page,`http://127.0.0.1:${port}`);
   console.log('WAIT_GAME',project,label);save();
   const entryQuery=new URLSearchParams(process.env.CAPTURE_ENTRY_QUERY||'qa=1&seed=evergreen&destination=north_observatory');
   await page.goto(`http://127.0.0.1:${port}/?${entryQuery}`,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__everwild?.snapshot||document.body.dataset.uiState==='error');if(await page.evaluate(()=>document.body.dataset.uiState==='error'))throw Error('Game boot failed: '+report.consoleErrors.slice(-2).join(' | '));await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});console.log('GAME_READY');if(hardware){const info=await page.evaluate(()=>__everwild.rendererInfo());report.adapter=info.adapter;if(info.backend!=='WebGPU'||info.adapter?.isFallbackAdapter||/swiftshader|llvmpipe|software/i.test(JSON.stringify(info.adapter))||!info.adapter?.vendor)throw Error('Hardware journey requested, but no identified hardware WebGPU adapter is active');}
   report.entry=await page.evaluate(()=>{const s=__everwild.snapshot();return {url:location.href,position:s.position,recovery:s.recovery};});save();
   const hiddenUI=await page.addStyleTag({content:'#game-hud,.game-ui,#game-ui,.recovery-curtain,#camera-prompt,.discovery-notice{visibility:hidden!important}'});
   const chosen=selected?selected.map(name=>{const f=frames.find(f=>f.name===name);if(!f)throw new Error('Unknown frame name '+name);return f;}):frames.filter(f=>!f.optional);
   if(process.env.CAPTURE_RENDERED_JOURNEY==='1'&&chosen.length!==1)throw Error('A continuous journey run must have exactly one initial placement');
   for(const frame of chosen.map(f=>{const o={...f,...frameOverrides[f.name]};o.night=night||!!o.night;if(o.anchor==='journey'||o.anchor==='flyover')for(const key of ['x','z','tx','tz'])delete o[key];return o;})){
     console.log('CAPTURE_BEGIN',frame.name);const start=Date.now();let timeout;const state=await Promise.race([page.evaluate(f=>__connectedCapture.frame(f),frame),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error('Frame exceeded six-minute capture bound: '+frame.name)),360000)})]).finally(()=>clearTimeout(timeout));
     if(native)await page.evaluate(()=>__connectedCapture.submitted());
     let file=(frame.fileName||frame.name)+'.jpg';const folder=frame.separateNightOutput?nightOutput:output;fs.mkdirSync(folder,{recursive:true});if(!native)await page.screenshot({path:path.join(folder,file),type:'jpeg',quality:93});
     if(native){
       const data=await page.evaluate(()=>__connectedCapture.nativeCapture());file=frame.name+'-canvas.png';fs.writeFileSync(path.join(folder,file),Buffer.from(data.split(',')[1],'base64'));
       const pixels=await page.evaluate(async data=>{const blob=await(await fetch(data)).blob(),bitmap=await createImageBitmap(blob),canvas=new OffscreenCanvas(96,54),ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,96,54);bitmap.close();const rgba=ctx.getImageData(0,0,96,54).data;let sum=0,visible=0;for(let i=0;i<rgba.length;i+=4){const l=(rgba[i]+rgba[i+1]+rgba[i+2])/3;sum+=l;if(l>3)visible++;}return {mean:sum/(rgba.length/4),visibleFraction:visible/(rgba.length/4)};},data);
       state.capturePixels=pixels;if(pixels.visibleFraction<.05||pixels.mean<1)report.errors.push('Black/empty native canvas: '+frame.name);
       if(process.env.CAPTURE_NATIVE_DEBUG==='1'){const stages=await page.evaluate(()=>__connectedCapture.debug());for(const [name,image]of Object.entries(stages))fs.writeFileSync(path.join(folder,frame.name+'-'+name+'.png'),Buffer.from(image.split(',')[1],'base64'));}
     }
     (frame.separateNightOutput?report.nightShots:report.shots).push({file,...state,sourceContentSha256:report.sourceContentSha256,elapsedMs:Date.now()-start});save();console.log('CAPTURED',frame.name,Date.now()-start);if(state.recovery.pending)throw new Error('QA camera placement triggered vehicle recovery: '+frame.name);
   }
   if(process.env.CAPTURE_RESOURCE_INVENTORY==='1'){
     const inventory=await page.evaluate(()=>__everwild.renderResources());
     const file='runtime-resources.json';fs.writeFileSync(path.join(output,file),JSON.stringify(inventory,null,2));
     const types={};for(const m of inventory.materials)types[m.type]=(types[m.type]||0)+1;
     report.resourceInventory={file,scope:inventory.scope,objects:inventory.objects,instances:inventory.instances,sourceBufferBytes:inventory.sourceBufferBytes,materials:inventory.materials.length,geometries:inventory.geometries.length,textures:inventory.textures.length,materialTypes:types,trackedDevice:inventory.trackedDevice};save();
   }
   if(process.env.CAPTURE_PHOTO_FRAME==='1'){
     await hiddenUI.evaluate(e=>e.remove());await page.locator('#game canvas').focus();await page.keyboard.press('p');await page.locator('#photography').waitFor({state:'visible'});
     await page.evaluate(()=>__everwild.tick(0));const before=await page.evaluate(()=>__everwild.snapshot().look);
     // Keep this road-framing check below the cabin roof; use viewport-relative input.
     const pointer=page.viewportSize();await page.mouse.move(pointer.width*.5,pointer.height*.5);await page.mouse.down();await page.mouse.move(pointer.width*.5+32,pointer.height*.5+18,{steps:5});await page.mouse.up();await page.evaluate(()=>__everwild.tick(0));
     const after=await page.evaluate(()=>({look:__everwild.snapshot().look,photo:__everwild.snapshot().photography.active}));if(!after.photo||JSON.stringify(before)===JSON.stringify(after.look))throw Error('Native photo framing did not respond');
     let pixels=null;
     if(native){
       // The paused WebGPU swapchain is not persistent across browser paints.
       // Read the freshly submitted native frame, as for ordinary game captures.
       await page.evaluate(()=>__connectedCapture.nativeCapture()); // settle the newly selected optical graph
       const data=await page.evaluate(()=>__connectedCapture.nativeCapture());
       fs.writeFileSync(path.join(output,'native-photo-framing.png'),Buffer.from(data.split(',')[1],'base64'));
       pixels=await page.evaluate(async data=>{const bitmap=await createImageBitmap(await(await fetch(data)).blob()),canvas=new OffscreenCanvas(96,54),ctx=canvas.getContext('2d');// Test the aperture itself; luminous hardware cannot make an empty scene pass.
       ctx.drawImage(bitmap,bitmap.width*.3,bitmap.height*.3,bitmap.width*.4,bitmap.height*.4,0,0,96,54);bitmap.close();const a=ctx.getImageData(0,0,96,54).data;let sum=0,visible=0;for(let i=0;i<a.length;i+=4){const l=(a[i]+a[i+1]+a[i+2])/3;sum+=l;if(l>3)visible++;}return{mean:sum/(a.length/4),visibleFraction:visible/(a.length/4)};},data);
       if(pixels.mean<1||pixels.visibleFraction<.05)throw Error('Black/empty native photo framing capture');
     }else await page.screenshot({path:path.join(output,'native-photo-framing.png')});
     report.photoFraming={passed:true,before,...after,pixels,controls:'P then actual pointer drag; no QA look override',file:'native-photo-framing.png'};save();await page.keyboard.press('p');
   }
   if(process.env.CAPTURE_NATIVE_UI==='1'){await hiddenUI.evaluate(e=>e.remove());report.nativeUI=await require('./pilot-native-checks.cjs')(page,output);save();}
   if(process.env.CAPTURE_MAP==='1'){
     await page.keyboard.press('Escape');
     await page.locator('[data-menu-action="field-guide"]').click();
     await page.locator('.county-map > summary').click();
     await page.locator('.county-map canvas').waitFor({state:'visible'});
     await page.locator('.county-map canvas').screenshot({path:path.join(output,'native-county-map.png')});
     report.map={file:'native-county-map.png',interaction:'Escape → Places → County map; actual game component',visible:true};save();
   }
   if(process.env.CAPTURE_RENDERED_JOURNEY==='1'){await hiddenUI.evaluate(e=>e.remove());report.renderedJourney=await require('./webgpu/rendered-journey-check.cjs')(page,output);save();}
   if(process.env.CAPTURE_NATIVE_MOTION==='1'){await hiddenUI.evaluate(e=>e.remove());report.nativeMotion=await require('./webgpu/native-motion-check.cjs')(page,output);save();}
   if(persistence){await hiddenUI.evaluate(e=>e.remove());report.persistenceFixture=await persistence.verify(page,page.url());save();}
   report.toolingUnchanged=Object.entries(report.tooling).every(([f,hash])=>hashFile(path.resolve(__dirname,'..',f))===hash);if(!report.toolingUnchanged)report.errors.push('Capture tooling changed during run; repeat against frozen tooling.');
   report.sourceUnchanged=report.sourceContentSha256===sourceDigest();if(!report.sourceUnchanged)report.errors.push('Game source changed during capture; repeat against frozen source.');report.passed=report.errors.length===0;save();if(report.nightShots.length){const {nightShots,...metadata}=report;fs.writeFileSync(path.join(nightOutput,'capture.json'),JSON.stringify({...metadata,label:'after-night',shots:nightShots,derivedFrom:path.join(output,'capture.json')},null,2));}if(!report.passed)throw new Error(report.errors.join('\n'));console.log('CAPTURE_COMPLETE',output);
 }finally{await browser.close();await server.close();}
})().catch(e=>{report.failure=e.stack;save();console.error(e);process.exitCode=1;});
