// Supplementary actual-game controls. Optional original Sad Hill wide replay
// is explicitly identified; other images are AFTER-ONLY. No artistic overrides.
//
// Plan without opening a browser:
//   node tools/fidelity-landmark-evidence.cjs --plan-only
// Run only after root allocates a browser slot:
//   FIDELITY_LANDMARK_BROWSER_SLOT=1 FIDELITY_URL=http://127.0.0.1:5190 \
//     node tools/fidelity-landmark-evidence.cjs
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {gunzipSync}=require('node:zlib');
const {pathToFileURL}=require('node:url');

const root=path.resolve(__dirname,'..');
const evidence=path.resolve(root,process.env.FIDELITY_DIR||'artifacts/fidelity-execution-2026-11-04');
const out=path.join(evidence,'captures',process.env.FIDELITY_LABEL||'landmark-controls');
const sourcePath=path.join(evidence,'replay-inputs.json');
const source=JSON.parse(fs.readFileSync(sourcePath));
const includeSadWide=process.env.FIDELITY_INCLUDE_SAD_WIDE==='1',includePile=process.env.FIDELITY_INCLUDE_PILE==='1',includeKeeperWall=process.env.FIDELITY_INCLUDE_KEEPER_WALL==='1',includeSadInspections=process.env.FIDELITY_INCLUDE_SAD_INSPECTIONS==='1',frameLimit=(includeSadWide?14:12)+(includePile?1:0)+(includeKeeperWall?1:0)+(includeSadInspections?2:0);
const provenanceFile=process.env.FIDELITY_PROVENANCE?path.resolve(root,process.env.FIDELITY_PROVENANCE):null;
const provenance=provenanceFile?JSON.parse(fs.readFileSync(provenanceFile)):null;
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
const fileDigest=file=>digest(fs.readFileSync(file));
const json=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
const finite=(v,name)=>assert(v.every(Number.isFinite),'Non-finite '+name);
const error=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
const quaternionError=(a,b)=>Math.min(error(a,b),error(a,b.map(v=>-v)));
const scalarWeather=['solarElapsed','weatherAmount','wetness','cloudCover','mist','mood','warmth','wind','snowBlend','rainIntensity','snowIntensity'];
const description='Actual unretouched production-game frames. Supplementary close/temporal views are after-only; optional original Sad Hill primary is explicitly identified. No exposure adjustment, material replacement, light override or compositing.';

async function makePlan(){
 const THREE=await import('three');
 const [{World},{readAtlas},{createCountyRoute},{sitePoint},{sadHillLayout},{authoredSurfaceCandidates},{COUNTY}]=await Promise.all([
  import(pathToFileURL(path.join(root,'src/world.js'))),
  import(pathToFileURL(path.join(root,'tools/world/read-atlas.mjs'))),
  import(pathToFileURL(path.join(root,'src/county-route.js'))),
  import(pathToFileURL(path.join(root,'src/authored-sites.js'))),
  import(pathToFileURL(path.join(root,'src/sad-hill-layout.js'))),
  import(pathToFileURL(path.join(root,'src/authored-road-surfaces.js'))),
  import(pathToFileURL(path.join(root,'src/county-config.js'))),
 ]);
 const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64});
 const sources=Object.fromEntries(['05-coastal-bridge','09-lighthouse-night','10-sad-hill'].map(id=>{const s=source.inputs.find(v=>v.id===id);assert(s,'Missing source '+id);assert.equal(fileDigest(path.resolve(root,s.baselineImage)),s.baselineSha256,'Baseline image changed');return[id,s];}));
 const keeper=world.authored().plan('keeper_pier'),sad=world.authored().plan('sad_hill');
 const minimal=s=>({id:s.id,address:structuredClone(s.address),elevationMode:s.elevationMode,baselineSurfaceY:s.baselineSurfaceY,camera:structuredClone(s.camera),vehicle:structuredClone(s.vehicle),weather:structuredClone(s.weather),weatherMode:'matched',settle:true});
 const local=(p,x,y,z)=>{const q=sitePoint(p,x,z);return new THREE.Vector3(q.x,p.y+y,q.z);};
 const ground=(p,x,z)=>{const q=sitePoint(p,x,z);return world.groundHeightAt(q.x,q.z)-p.y;};
 const deltaFor=s=>{
  const [x,,z]=s.vehicle.position,candidates=authoredSurfaceCandidates(world,x,z).filter(q=>q.siteId===s.address.siteId&&q.edge===s.address.edge).sort((a,b)=>a.distance-b.distance);
  assert(candidates.length,'Missing named authored surface '+s.id);return candidates[0].surfaceY-s.baselineSurfaceY;
 };
 const shots=[];
 function close(id,site,sourceId,eye,aim,fov,purpose,geometry){
  const original=sources[sourceId],input=minimal(original),delta=deltaFor(original);
  const camera=new THREE.PerspectiveCamera(fov,source.width/source.height,.045,48000);
  camera.position.copy(eye);camera.lookAt(aim);camera.updateMatrixWorld(true);
  const intended={position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),projection:camera.projectionMatrix.toArray(),fov};
  input.id=id;input.camera={...intended,position:intended.position.map((v,i)=>v-(i===1?delta:0)),mode:'third-person'};
  // QA replay adds the candidate road delta to both original vehicle and eye.
  // Compensating the eye only here retains the geometry-derived final camera.
  shots.push({id,site,sourceId,kind:'after-only detail',purpose,geometry,expectedRoadDeltaY:delta,intendedCamera:intended,input});
 }
 close('09-keeper-pier-access','keeper_pier','09-lighthouse-night',local(keeper,-5.8,2.35,-43),local(keeper,1,.65,19),58,
  'Vehicle stop, safe viewing court, pedestrian pier, supports and shore contact at the original nighttime exposure intent.',
  {basis:'authored site geometry',eyeLocal:[-5.8,2.35,-43],aimLocal:[1,.65,19],vehicleStopZ:keeper.waterLayout.vehicleStopZ,pier:keeper.waterLayout.piers[0]});
 close('09-keeper-wet-masonry','keeper_pier','09-lighthouse-night',local(keeper,-14,1.1,-20),local(keeper,-17,-.45,-27.075),48,
  'Close tide-stained quay concrete and buried revetment under its existing practical. Inspection camera is above water facing the quay; the car remains at the original safe court. This is quay masonry, not proof of the distant tower masonry.',
  {basis:'authored quay outer face and existing fixture',eyeLocal:[-14,1.1,-20],aimLocal:[-17,-.45,-27.075],fixtureLocal:[-18.38,3.155,-30],waterLevel:keeper.waterLayout.level});
 if(includePile)close('09-keeper-water-span-masonry','keeper_pier','09-lighthouse-night',local(keeper,-8,-.4,-7),local(keeper,-2.8,-1.65,-13),48,
  'Corrected inspection of the actual exposed water-span support below the pier deck, using the unchanged source-night weather and existing quay light. The earlier landward lip control was occluded by bank terrain and cannot establish vertical masonry detail.',
  {basis:'existing support cylinder at local x-2.8,z-13 and fixed quay practical',eyeLocal:[-8,-.4,-7],aimLocal:[-2.8,-1.65,-13],supportLocal:[-2.8,-13],supportTop:-.92,supportBottom:-12.45,waterLevel:keeper.waterLayout.level});
 if(includeKeeperWall)close('09-keeper-building-wall','keeper_pier','09-lighthouse-night',local(keeper,-3.4,1.55,57),local(keeper,-1.5,1.5,61.45),50,
  'Inspect the actual keeper-building front wall, doorway canopy and adjacent illuminated window. Existing fixtures, source exposure and the car at its safe viewing court remain unchanged. This is an inspection camera on the pedestrian island, not a claim that the car can cross the blocked pier.',
  {basis:'existing house box centre[-1,2.8,67],size[14,5.6,11] and door(-1,61.4)',eyeLocal:[-3.4,1.55,57],aimLocal:[-1.5,1.5,61.45],wallFrontZ:61.5,porchLocal:[-1,2.55,61.08],vehicleRemainsAtSourceViewingCourt:true});
 function sequence(prefix,sourceId,site,offsets,purpose,inspectionRegion=null){
  for(const offset of offsets){const input=minimal(sources[sourceId]),id=prefix+'-t'+String(offset).replace('.','p').padStart(2,'0');input.id=id;input.weather.elapsed+=offset;
   shots.push({id,site,sourceId,kind:'after-only fixed-camera temporal sample',sequence:prefix,offsetSeconds:offset,purpose,
    clockPolicy:'Only weather.elapsed advances. Solar time, recorded weather inputs, original camera, car pose and projection stay fixed. Actual production shaders/lights render each recorded time sample. This is not a natural-cadence frame-rate test.',inspectionRegion,input});
  }
 }
 sequence('09-keeper-beam','09-lighthouse-night','keeper_pier',[0,1.5,3,4.5,6],
  'Observe the real rotating lighthouse beam and its depth integration over one half-turn from the unchanged source-09 camera. Five sparse time samples are not a continuous motion or performance benchmark.');

 if(includeSadWide){
  const original=sources['10-sad-hill'],input=minimal(original);
  shots.push({id:original.id,site:'sad_hill',sourceId:original.id,kind:'matched original primary',purpose:'Original immutable Sad Hill camera, car and weather inputs; includes final v5 arena and corrected visual vegetation anchor. Other final-build acceptance remains separate.',baselineImage:original.baselineImage,baselineSha256:original.baselineSha256,input});
  const probe=new THREE.PerspectiveCamera(),rotation=new THREE.Quaternion().fromArray(original.camera.quaternion),eye=new THREE.Vector3().fromArray(original.camera.position),target=eye.clone().add(new THREE.Vector3(0,0,-55).applyQuaternion(rotation));
  probe.position.copy(eye).add(new THREE.Vector3(6,0,0).applyQuaternion(rotation));probe.position.y+=1.5;probe.lookAt(target);
  const nearby=minimal(original);nearby.id=original.id+'-nearby';nearby.camera={...nearby.camera,position:probe.position.toArray(),quaternion:probe.quaternion.toArray()};
  shots.push({id:nearby.id,site:'sad_hill',sourceId:original.id,kind:'after-only nearby control',purpose:'Untuned nearby control: original camera shifted 6 m right and 1.5 m higher, aimed at the original 55 m sightline. No baseline pairing.',input:nearby});
 }

 const layout=sadHillLayout();
 const grave=layout.graves.filter(g=>g.exposed&&g.stone&&!g.fallen).sort((a,b)=>Math.hypot(a.x+24,a.z+38)-Math.hypot(b.x+24,b.z+38))[0];
 const gx=grave.x+Math.sin(grave.angle)*.84,gz=grave.z+Math.cos(grave.angle)*.84,base=ground(sad,gx,gz);
 const eyeLocal=[grave.x-Math.sin(grave.angle)*3.6+Math.cos(grave.angle)*.85,base+1.05,grave.z-Math.cos(grave.angle)*3.6-Math.sin(grave.angle)*.85];
 close('10-sad-hill-grave-base','sad_hill','10-sad-hill',local(sad,...eyeLocal),local(sad,gx,base+.45,gz),54,
  'Inspect a real exposed grave plot, stone marker, burial contact and nearby overgrowth; this camera is derived from one deterministic existing grave.',
  {basis:'sadHillLayout grave geometry and actual terrain',graveId:grave.id,grave,eyeLocal,aimLocal:[gx,base+.45,gz]});
 if(includeSadInspections){
  const centreGround=ground(sad,grave.x,grave.z),higherEye=[grave.x-Math.sin(grave.angle)*2.2+Math.cos(grave.angle)*.45,centreGround+2.35,grave.z-Math.cos(grave.angle)*2.2-Math.sin(grave.angle)*.45],baseAim=[grave.x,centreGround+.09,grave.z];
  close('10-sad-hill-grave-ground-contact','sad_hill','10-sad-hill',local(sad,...higherEye),local(sad,...baseAim),52,
   'Higher downward inspection of the same existing exposed grave plot and marker base. The original lower eye was occluded by tall grass; all actual plants, stone, soil, lights and exposure remain unchanged.',
   {basis:'same real grave as original lower inspection',graveId:grave.id,eyeLocal:higherEye,aimLocal:baseAim});
  close('10-sad-hill-arena-detail','sad_hill','10-sad-hill',local(sad,-20,4,-23),local(sad,0,0,0),50,
   'Final integrated v5 limestone, actual missing-stone soil joints and irregular damp-earth edge. Same diagnostic camera used for the earlier private prototype; this remains an after-only control, not the immutable primary.',
   {basis:'unchanged real30m arena geometry',eyeLocal:[-20,4,-23],aimLocal:[0,0,0],arenaDiameter:30});
 }
 const tribute=layout.tribute,tx=tribute.x+Math.sin(tribute.angle)*.84,tz=tribute.z+Math.cos(tribute.angle)*.84,ty=ground(sad,tx,tz)-.035;
 const markerQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(.018,tribute.angle+Math.PI,-.045));
 const inkCenter=new THREE.Vector3(0,1.015,.081).applyQuaternion(markerQ).add(new THREE.Vector3(tx,ty,tz));
 const inkEye=inkCenter.clone().add(new THREE.Vector3(.18,.18,2.2).applyQuaternion(markerQ));
 close('10-arch-stanton-tribute','sad_hill','10-sad-hill',local(sad,...inkEye.toArray()),local(sad,...inkCenter.toArray()),38,
  'Read the actual ARCH STANTON / 3 FEBRUARY 1862 painted headboard and its weathered wood. No replacement image or canvas overlay.',
  {basis:'exact existing sad-hill-tribute.js headboard/ink transform',graveId:tribute.id,expectedText:['ARCH STANTON','3 FEBRUARY 1862'],headLocal:[tx,ty,tz],markerQuaternion:markerQ.toArray(),inkLocal:inkCenter.toArray(),eyeLocal:inkEye.toArray()});
 sequence('05-coastal-water','05-coastal-bridge','coast',[0,1.5,3],
  'Observe actual dielectric coastal water animation at unchanged source-05 camera and solar/weather state. Reviewer must inspect water, not infer it from moving cloud or tree pixels.',
  {kind:'suggested unmodified-image inspection region, not an automatic visual verdict',normalized:[.05,.58,.37,.30]});
 const selected=process.env.FIDELITY_NAMES?new Set(process.env.FIDELITY_NAMES.split(',')):null;
 const filtered=selected?shots.filter(s=>selected.has(s.id)):shots;
 assert(filtered.length>0&&filtered.length<=frameLimit,'Capture count exceeds approved frame limit');
 for(const shot of filtered){finite(shot.input.camera.position,shot.id+' camera');finite(shot.input.camera.quaternion,shot.id+' quaternion');finite(shot.input.camera.projection,shot.id+' projection');}
 const site=p=>({id:p.id,x:p.x,y:p.y,z:p.z,angle:p.angle,c:p.c,s:p.s});
 return{description,width:source.width,height:source.height,sourcePath:path.relative(root,sourcePath),sourceSha256:fileDigest(sourcePath),baselineCommit:source.baselineCommit,baselineRoadHash:source.baselineRoadHash,
  county:{id:county.manifest.id,version:county.manifest.version,roadHash:county.manifest.sha256,assetRoot:COUNTY.assetRoot},sites:[site(keeper),site(sad)],frameLimit,shots:filtered,
  buildProvenance:provenanceFile?{file:path.relative(root,provenanceFile),sha256:fileDigest(provenanceFile),builtAt:provenance.builtAt,outputDirectory:provenance.outputDirectory,purpose:provenance.purpose}:null,
  geometrySources:['src/sad-hill-tribute.js','src/sad-hill-layout.js','src/sad-hill-arena.js','src/authored-approaches.js','src/keeper-pier-details.js','src/authored-discovery-scenes.js','src/qa-replay.js','src/water-material.js','src/night-lighting.js','src/main.js'].map(file=>({file,sha256:fileDigest(path.join(root,file))}))};
}

async function capture(plan){
 assert.equal(process.env.FIDELITY_LANDMARK_BROWSER_SLOT,'1','Root must grant a browser slot; use --plan-only while waiting.');
 assert(process.env.FIDELITY_URL,'Root must supply the final production URL.');
 const base=new URL(process.env.FIDELITY_URL);base.searchParams.set('qa','1');
 fs.mkdirSync(out,{recursive:true});
 const reportPath=path.join(out,'landmark-evidence.json');
 assert(!fs.existsSync(reportPath)||process.env.FIDELITY_OVERWRITE==='1','Evidence already exists. Choose FIDELITY_LABEL or explicitly allow overwrite.');
 const report={...plan,url:base.toString(),startedAt:new Date().toISOString(),status:'running',hardwareFpsMeasured:false,comparison:includeSadWide?'Original Sad Hill primary plus explicitly after-only controls':'AFTER-ONLY',shots:[],errors:[],requestFailures:[]};
 const save=()=>json(reportPath,report);
 const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:320,height:200},deviceScaleFactor:1});page.setDefaultTimeout(900000);
  page.on('pageerror',e=>{report.errors.push({type:'pageerror',message:e.message,at:new Date().toISOString()});save();});
  page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader|GL_INVALID|VALIDATE_STATUS|linkProgram|compileShader/i.test(m.text())){report.errors.push({type:'graphics',message:m.text(),at:new Date().toISOString()});save();}});
  page.on('requestfailed',r=>{report.requestFailures.push({url:r.url(),error:r.failure()?.errorText});});
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:value=>{api=value;queueMicrotask(()=>api.stop?.());}});});
  await page.goto(base.toString());
  await page.waitForFunction(()=>window.__everwild?.replayCapture||document.body.dataset.uiState==='error');
  assert(await page.evaluate(()=>!!window.__everwild?.replayCapture),'Game startup failed');
  await page.waitForSelector('#loading',{state:'detached'});
  await page.addStyleTag({content:'#app > :not(#game){visibility:hidden!important}'});
  report.renderer=await page.evaluate(()=>__everwild.rendererInfo());report.countyRuntime=await page.evaluate(()=>__everwild.county());
  const runtimeSites=await page.evaluate(()=>__everwild.authoredPlans().filter(p=>['keeper_pier','sad_hill'].includes(p.id)).map(p=>({id:p.id,x:p.x,y:p.y,z:p.z,angle:p.angle,c:p.c,s:p.s})));
  assert.deepEqual(runtimeSites,plan.sites,'Served site geometry differs from local pose-planning geometry');
  report.verifiedSites=runtimeSites;
  const moduleURLs=await page.locator('script[type="module"][src]').evaluateAll(elements=>elements.map(e=>e.src));report.modules=[];
  for(const url of moduleURLs){const response=await page.request.get(url);assert(response.ok(),'Module unavailable');const sha256=digest(await response.body()),file=new URL(url).pathname.replace(/^\//,'');if(provenance)assert.equal(sha256,provenance.compiled[file],'Served module differs from frozen build provenance');report.modules.push({url,sha256});}
  // Terrain-derived close views must not silently use a different local bake.
  const atlasRoot=process.env.COUNTY_ATLAS_ROOT||path.join(root,'public',plan.county.assetRoot);report.verifiedAtlas=[];
  for(const filename of ['manifest.json.gz','terrain.bin','trunk.bin','sites.json','regions.json']){
   const response=await page.request.get(new URL(plan.county.assetRoot+'/'+filename,base).toString());assert(response.ok(),'Atlas asset unavailable: '+filename);
   let remote=await response.body(),local=fs.readFileSync(path.join(atlasRoot,filename));
   if(filename.endsWith('.gz')){local=gunzipSync(local);if(remote[0]===0x1f&&remote[1]===0x8b)remote=gunzipSync(remote);}
   assert.equal(digest(remote),digest(local),'Served/local atlas mismatch: '+filename);report.verifiedAtlas.push({filename,sha256:digest(remote),bytes:remote.byteLength});
  }
  save();console.log('READY supplementary controls',plan.shots.length);
  let loadedSite=null;const sequenceStates=new Map();
  for(const shot of plan.shots){
   assert.equal(report.errors.length,0,'Graphics/page errors before '+shot.id);
   if(loadedSite!==shot.site){
    await page.setViewportSize({width:320,height:200});
    await page.evaluate(s=>__everwild.replayCapture(s),shot.input);
    await page.setViewportSize({width:plan.width,height:plan.height});
    await page.waitForFunction(w=>document.querySelector('#game canvas').width>=w,plan.width);
    loadedSite=shot.site;
   }
   const started=Date.now(),state=await page.evaluate(s=>__everwild.replayCapture(s),shot.input);
   const expected=shot.input.camera.position.map((v,i)=>v+(i===1?state.replay.deltaY:0));
   const expectedVehicle=shot.input.vehicle.position.map((v,i)=>v+(i===1?state.replay.deltaY:0));
   const poseError={camera:error(state.replay.camera.position,expected),quaternion:quaternionError(state.replay.camera.quaternion,shot.input.camera.quaternion),projection:error(state.replay.camera.projection,shot.input.camera.projection),vehicle:error(state.replay.vehicle.position,expectedVehicle),vehicleQuaternion:quaternionError(state.replay.vehicle.quaternion,shot.input.vehicle.quaternion)};
   if(shot.intendedCamera)poseError.geometryCamera=error(state.replay.camera.position,shot.intendedCamera.position);
   assert(Object.values(poseError).every(v=>v<1e-6),'Camera drift: '+shot.id);
   assert(Math.abs(state.snapshot.weather.elapsed-shot.input.weather.elapsed)<1e-6,'Incorrect animation clock');
   for(const key of scalarWeather)if(Number.isFinite(shot.input.weather[key]))assert(Math.abs(state.snapshot.weather[key]-shot.input.weather[key])<1e-6,'Weather input drift: '+shot.id+'/'+key);
   if(shot.sequence){
    const locked={camera:state.replay.camera,vehicle:state.replay.vehicle,weather:Object.fromEntries(scalarWeather.map(k=>[k,state.snapshot.weather[k]])),postExposure:state.snapshot.post.exposure};
    if(sequenceStates.has(shot.sequence))assert.deepEqual(locked,sequenceStates.get(shot.sequence),'Sequence changed camera, pose, weather or post exposure');
    else sequenceStates.set(shot.sequence,locked);
   }
   const filename=shot.id+'.png',file=path.join(out,filename);await page.screenshot({path:file});
   report.shots.push({...shot,file:path.relative(root,file),sha256:fileDigest(file),width:plan.width,height:plan.height,poseError,replay:state.replay,snapshot:state.snapshot,capturedAt:new Date().toISOString(),captureWallMs:Date.now()-started});
   save();console.log('CAPTURED',shot.id,shot.kind);
  }
  assert.equal(report.errors.length,0,'Graphics/page errors during controls');report.status='captured, visual review pending';
  const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const figures=report.shots.map(s=>`<figure><figcaption><strong>${escape(s.id)} — ${escape(s.kind)}</strong><p>${escape(s.purpose)}</p>${s.offsetSeconds===undefined?'':`<p>Animation offset ${s.offsetSeconds}s; solar time and weather held fixed.</p>`}</figcaption><a href="${escape(path.basename(s.file))}"><img src="${escape(path.basename(s.file))}" width="${plan.width}" height="${plan.height}" loading="lazy" alt="Actual game view: ${escape(s.id)}"></a></figure>`).join('\n');
  fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Landmark and water review controls</title><style>body{margin:2rem;background:#121719;color:#dce2e2;font:16px/1.5 system-ui}main{max-width:1200px;margin:auto}figure{margin:2.5rem 0}img{display:block;max-width:100%;height:auto}a{color:#b8d2df}p{max-width:80ch}</style><main><h1>Supplementary game review views</h1><p>${escape(description)}</p><p>These sparse temporal samples inspect visible changes. They do not establish hardware performance or natural-cadence streaming.</p><p><a href="landmark-evidence.json">Inputs, returned states, hashes and errors</a></p>${figures}</main></html>`);
 }catch(e){report.status='failed';report.failure=e.stack;throw e;}
 finally{report.completedAt=new Date().toISOString();save();await browser.close();}
}

makePlan().then(async plan=>{
 fs.mkdirSync(evidence,{recursive:true});json(path.join(evidence,'landmark-evidence-plan.json'),plan);
 if(process.argv.includes('--plan-only'))console.log(JSON.stringify({planned:true,browserStarted:false,shots:plan.shots.map(s=>({id:s.id,site:s.site,kind:s.kind,offsetSeconds:s.offsetSeconds})),file:path.relative(root,path.join(evidence,'landmark-evidence-plan.json'))},null,2));
 else await capture(plan);
}).catch(e=>{console.error(e.stack);process.exitCode=1;});
