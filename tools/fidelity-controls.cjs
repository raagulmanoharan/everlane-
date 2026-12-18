// Production-scene evidence only. No exposure/weather/light artistic overrides.
// --plan never launches Chromium. --analyze reuses immutable captured PNGs.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const dir=process.env.FIDELITY_DIR||'artifacts/fidelity-execution-2026-11-04';
const inputsPath=process.env.FIDELITY_INPUTS||path.join(dir,'replay-inputs.json');
const source=JSON.parse(fs.readFileSync(inputsPath));
const label=process.env.FIDELITY_CONTROL_LABEL||'controls-round2';
if(!/^[\w-]+$/.test(label))throw Error('Unsafe control label');
const out=path.join(dir,'captures',label),reportFile=path.join(out,'controls.json');
const names=(process.env.FIDELITY_CONTROL_NAMES||'01-city-night,02-flyover-under').split(',');
const config={url:process.env.FIDELITY_URL||null,buildRoot:process.env.FIDELITY_BUILD_ROOT||null,
  names,width:source.width,height:source.height,weatherMode:'matched',settle:true,
  imageKind:'Actual unretouched after-only diagnostic control',out,
  transects:[
    {id:'ahead-horizontal',from:[330,350],to:[870,350]},
    {id:'left-pool-edge',from:[320,385],to:[560,385]},
    {id:'right-pool-edge',from:[640,385],to:[880,385]},
    {id:'left-longitudinal',from:[440,325],to:[440,650]},
    {id:'right-longitudinal',from:[760,325],to:[760,650]},
  ],sampleStripWidth:5,roadClassificationGrid:16};
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const selected=names.map(id=>{const s=source.inputs.find(v=>v.id===id);if(!s)throw Error('Unknown control view: '+id);return s;});

async function classify(report){
  const THREE=await import('three'),{readAtlas}=await import('./world/read-atlas.mjs');
  const {readGLBGeometry}=await import('../tests/helpers/glb-geometry.mjs');
  const {COUNTY_ASSET_ROOT}=await import('../src/county-release.js');
  const assetDir=config.buildRoot||'public',atlas=readAtlas(path.join(assetDir,COUNTY_ASSET_ROOT));
  const bodyNames=['Vehicle_Body','Weather_Glass'],carGeometries=[];
  for(const name of bodyNames)carGeometries.push({name,geometry:await readGLBGeometry(path.join(assetDir,'assets/uploaded-car.glb'),name)});
  const classifications={atlasHash:atlas.manifest.sha256,carAssetSha256:digest(path.join(assetDir,'assets/uploaded-car.glb')),
    method:'CPU rays against actual baked county pavement and uploaded car body/glass at the exact captured pose; not a separate replacement scene render',
    limits:'Classifies projected road surfaces and vehicle occlusion. Full scenery/foliage occlusion is not reconstructed; road labels alone do not prove visible pavement. PNG review still required.',views:[]};
  for(const view of report.views){
    const frame=view.frames[0],replay=view.preparation.replay,camera=new THREE.PerspectiveCamera();
    camera.position.fromArray(frame.camera.position);camera.quaternion.fromArray(frame.camera.quaternion);
    camera.projectionMatrix.fromArray(frame.camera.projection);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld(true);
    const q=new THREE.Quaternion().fromArray(replay.vehicle.quaternion),origin=new THREE.Vector3().fromArray(replay.vehicle.position);
    const carMeshes=carGeometries.map(({name,geometry})=>{const m=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));m.name=name;m.position.copy(origin);m.quaternion.copy(q);m.updateMatrixWorld(true);return m;});
    const cells=atlas.cellsNear(origin.x,origin.z,160),positions=[],triangles=[];
    for(const cell of cells)for(const raw of cell.pavement||[cell.points]){
      const face=raw.length===4?[raw[0],raw[1],raw[3],raw[2]]:raw;
      for(let i=1;i<face.length-1;i++){
        let [a,b,c]=[face[0],face[i],face[i+1]];
        if((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])<0)[b,c]=[c,b];
        positions.push(...a,...b,...c);triangles.push({cell:cell.id,road:cell.edge,structure:cell.structure,surface:cell.surface});
      }
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.computeBoundingSphere();
    const road=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.FrontSide}));road.updateMatrixWorld(true);
    const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
    const pixel=(x,y)=>{
      ray.setFromCamera(ndc.set((x+.5)/config.width*2-1,1-(y+.5)/config.height*2),camera);
      const car=ray.intersectObjects(carMeshes,false)[0],surface=ray.intersectObject(road,false)[0];
      if(car&&(!surface||car.distance<surface.distance))return{x,y,kind:'vehicle-occluder',node:car.object.name,distance:car.distance};
      if(surface)return{x,y,kind:'projected-pavement',...triangles[surface.faceIndex],point:surface.point.toArray(),distance:surface.distance};
      return{x,y,kind:'outside-projected-pavement'};
    };
    const classified={id:view.id,pose:replay.vehicle,transects:[],grid:[]};
    if(view.id.startsWith('01'))for(const line of config.transects){
      const length=Math.ceil(Math.hypot(line.to[0]-line.from[0],line.to[1]-line.from[1])),samples=[];
      for(let i=0;i<=length;i++){const t=i/length;samples.push(pixel(Math.round(line.from[0]+(line.to[0]-line.from[0])*t),Math.round(line.from[1]+(line.to[1]-line.from[1])*t)));}
      classified.transects.push({...line,samples});
    }
    if(view.id.startsWith('02'))for(let y=8;y<config.height;y+=config.roadClassificationGrid)for(let x=8;x<config.width;x+=config.roadClassificationGrid)classified.grid.push(pixel(x,y));
    classifications.views.push(classified);
    geometry.dispose();road.material.dispose();carMeshes.forEach(m=>m.material.dispose());
  }
  carGeometries.forEach(m=>m.geometry.dispose());
  fs.writeFileSync(path.join(out,'geometry-classification.json'),JSON.stringify(classifications,null,2));
  execFileSync('python3',['tools/fidelity-control-metrics.py',reportFile],{stdio:'inherit'});
}

async function capture(){
  if(!config.url||!config.buildRoot)throw Error('Set root-approved FIDELITY_URL and FIDELITY_BUILD_ROOT');
  if(fs.existsSync(reportFile))throw Error('Control evidence exists; choose a new label or use --analyze');
  fs.mkdirSync(out,{recursive:true});
  const report={config,startedAt:new Date().toISOString(),kind:config.imageKind,hardwareFpsMeasured:false,
    inputsSha256:digest(inputsPath),views:[],errors:[],limitations:['On/off toggles only the existing SSR effect; images are after-only controls, not alternative artistic grades.','Luminance is measured from linearized display sRGB after the unchanged tone map, not scene radiance.','Car geometry can explain an image discontinuity; full foliage/scenery occlusion still needs visual interpretation.']};
  const save=()=>fs.writeFileSync(reportFile,JSON.stringify(report,null,2));save();
  const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:320,height:200},deviceScaleFactor:1});page.setDefaultTimeout(600000);
    page.on('pageerror',e=>{report.errors.push({kind:'page',message:e.message});save();});
    page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader|GL_INVALID|ERROR:\s*0:/.test(m.text())){report.errors.push({kind:'shader-webgl',message:m.text()});save();}});
    await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
    const url=new URL(config.url);url.searchParams.set('qa','1');await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__everwild?.replayCapture||document.body.dataset.uiState==='error');
    if(!await page.evaluate(()=>!!window.__everwild?.replayCapture))throw Error('Production QA startup failed');
    await page.waitForSelector('#loading',{state:'detached'});await page.addStyleTag({content:'#app > :not(#game){visibility:hidden!important}'});
    report.rendererInfo=await page.evaluate(()=>__everwild.rendererInfo());report.loadedScripts=await page.evaluate(()=>[...document.scripts].map(s=>s.src).filter(Boolean));save();
    for(const original of selected){
      if(digest(original.baselineImage)!==original.baselineSha256)throw Error('Baseline image changed');
      const input={...original,weatherMode:'matched',settle:true},view={id:input.id,input,frames:[]};report.views.push(view);save();console.log('CONTROL PREPARE',view.id);
      await page.setViewportSize({width:320,height:200});await page.evaluate(s=>__everwild.replayCapture(s),input);
      await page.setViewportSize({width:config.width,height:config.height});view.preparation=await page.evaluate(s=>__everwild.replayCapture(s),input);
      if(view.id.startsWith('02')&&!view.preparation.snapshot.post.wetReflections.enabled)throw Error('Recorded weather does not permit SSR; do not force an ineligible surface');
      for(const variant of view.id.startsWith('02')?['ssr-on','ssr-off','ssr-restored']:['unaltered']){
        if(view.id.startsWith('02'))await page.evaluate(value=>__everwild.reflections(value),variant!=='ssr-off');
        const state=await page.evaluate(()=>({camera:__everwild.captureState(),snapshot:__everwild.snapshot()}));
        const file=path.join(out,`${view.id}-${variant}.png`);await page.screenshot({path:file});
        view.frames.push({variant,file,sha256:digest(file),...state,capturedAt:new Date().toISOString()});save();console.log('CONTROL CAPTURED',view.id,variant);
        if(report.errors.length)throw Error('Shader/page error recorded; aborting controls');
      }
    }
    if(process.env.FIDELITY_BRIDGE_DIAGNOSTIC==='1'){
      const original=selected.find(v=>v.id==='02-flyover-under');if(!original)throw Error('Bridge diagnostic requires view02');
      const THREE=await import('three'),rotation=new THREE.Quaternion().fromArray(original.camera.quaternion);
      const eye=new THREE.Vector3().fromArray(original.camera.position),target=eye.clone().add(new THREE.Vector3(0,0,-55).applyQuaternion(rotation));
      const probe=new THREE.PerspectiveCamera();probe.position.copy(eye).add(new THREE.Vector3(6,0,0).applyQuaternion(rotation));probe.position.y+=1.5;probe.lookAt(target);
      const input={...original,id:'02-flyover-under-nearby',weatherMode:'matched',settle:true,camera:{...original.camera,position:probe.position.toArray(),quaternion:probe.quaternion.toArray()}};
      const preparation=await page.evaluate(input=>__everwild.replayCapture(input),input);
      const pixels=[15,42,68,122].flatMap(y=>[[698,y],[695,y],[701,y],[698,y-3],[698,y+3]]);
      const hits=await page.evaluate(({pixels,width,height})=>__everwild.pixelHits(pixels,width,height),{pixels,width:config.width,height:config.height});
      const frames=[];
      for(const enabled of [true,false]){
        await page.evaluate(value=>__everwild.effects(value),enabled);
        const file=path.join(out,enabled?'02-bridge-nearby-post.png':'02-bridge-nearby-raw.png');await page.screenshot({path:file});
        frames.push({file,sha256:digest(file),effects:enabled,camera:await page.evaluate(()=>__everwild.captureState())});
      }
      await page.evaluate(()=>__everwild.effects(true));
      report.bridgeDiagnostic={preparation,pixels,hits,frames,limitations:'Geometric scene rays only: shader alpha, foliage wind and proxy visibility can change the final visible pixel. Raw/post frames and actual inspection remain authoritative.'};save();
      console.log('CONTROL BRIDGE DIAGNOSTIC');
      if(report.errors.length)throw Error('Bridge diagnostic shader/page error recorded');
    }
    if(process.env.FIDELITY_MATERIAL_STAGE==='1'){
      console.log('CONTROL MATERIAL STAGE');
      const metadata=await page.evaluate(()=>__everwild.materialReview());
      const file=path.join(out,'seven-materials-shared-light.png');await page.screenshot({path:file});
      report.materialStage={...metadata,file,sha256:digest(file),capturedAt:new Date().toISOString()};save();
      await page.evaluate(()=>document.getElementById('material-review-labels')?.remove());
      if(report.errors.length)throw Error('Material-stage shader/page error recorded');
    }
  }catch(e){report.errors.push({kind:'harness',message:e.stack||e.message});throw e;}
  finally{report.completedAt=new Date().toISOString();save();await browser.close();console.log('CONTROL BROWSER CLOSED');}
  await classify(report);
}
if(process.argv.includes('--plan'))console.log(JSON.stringify({...config,launchesBrowser:false},null,2));
else if(process.argv.includes('--analyze'))classify(JSON.parse(fs.readFileSync(reportFile))).catch(e=>{console.error(e);process.exitCode=1;});
else capture().catch(e=>{console.error(e);process.exitCode=1;});
