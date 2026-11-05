// Exact, unretouched game captures. Run only against the reviewed candidate
// production build; source poses and original images remain immutable.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir=process.env.FIDELITY_DIR||'artifacts/fidelity-execution-2026-11-04';
const source=JSON.parse(fs.readFileSync(process.env.FIDELITY_INPUTS||path.join(dir,'replay-inputs.json')));
const names=process.env.FIDELITY_NAMES?.split(','),mode=process.env.FIDELITY_MODE||'matched';
const inputs=source.inputs.filter(s=>!names||names.includes(s.id));
const suffix=process.env.FIDELITY_LABEL||mode;
const out=path.join(dir,'captures',suffix);fs.mkdirSync(out,{recursive:true});
const report={baselineCommit:source.baselineCommit,baselineRoadHash:source.baselineRoadHash,
  renderer:'Chromium WebGL2 / SwiftShader',hardwareFpsMeasured:false,source:'Actual unretouched production game frames',
  weatherMode:mode,startedAt:new Date().toISOString(),shots:[],errors:[]};
const output=path.join(out,`capture-${inputs.map(s=>s.id.slice(0,2)).join('-')}.json`);
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2));
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
(async()=>{
  const THREE=await import('three');
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const page=await browser.newPage({viewport:{width:320,height:200},deviceScaleFactor:1});
    page.setDefaultTimeout(900000);
    page.on('pageerror',e=>{report.errors.push(`[${report.currentShot||'startup'}] ${e.message}`);save();});
    page.on('console',m=>{if(m.type()==='error'&&/THREE|WebGL|shader|GL_INVALID/.test(m.text())){report.errors.push(`[${report.currentShot||'startup'}] ${m.text()}`);save();}});
    await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
    await page.goto((process.env.FIDELITY_URL||'http://127.0.0.1:5190')+'/?qa=1');
    await page.waitForFunction(()=>window.__everwild?.replayCapture||document.body.dataset.uiState==='error');
    if(!await page.evaluate(()=>!!window.__everwild?.replayCapture))throw Error('Candidate game startup failed');
    await page.waitForSelector('#loading',{state:'detached'});
    await page.addStyleTag({content:'#app > :not(#game){visibility:hidden!important}'});
    report.county=await page.evaluate(()=>__everwild.county());report.rendererInfo=await page.evaluate(()=>__everwild.rendererInfo());save();console.log('READY',suffix);
    for(const original of inputs){
      report.currentShot=original.id;
      const shotMode=original.captureWeatherMode||mode;
      const s={...original,weatherMode:shotMode,settle:original.captureSettle??(process.env.FIDELITY_UNSETTLED!=='1')};
      if(digest(original.baselineImage)!==original.baselineSha256)throw Error('Baseline image changed: '+s.id);
      console.log('PREPARING',s.id,suffix);
      await page.setViewportSize({width:320,height:200});
      await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
      // Settled comparisons prepare at a small viewport. An explicit cold
      // fallback control must not visit the destination twice: that would
      // finish its workers before the supposedly unsettled recorded frame.
      if(s.settle)await page.evaluate(s=>__everwild.replayCapture(s),s);
      await page.setViewportSize({width:source.width,height:source.height});
      // Playwright can resolve setViewportSize before the app receives its
      // resize event. A frozen replay must not render at the old target size.
      await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
      await page.waitForFunction(w=>document.querySelector('#game canvas').width>=w,source.width);
      // Resize callbacks can update projection; restoring it here is explicit.
      const state=await page.evaluate(s=>__everwild.replayCapture(s),s);
      const targets=state.snapshot?.post;
      if(targets?.softOcclusion?.resolution?.[0]!==Math.round(source.width*.5)||targets?.volumetricFog?.resolution?.[0]!==Math.round(source.width*.25))throw Error('Capture render targets did not resize: '+s.id);
      const file=path.join(out,s.id+'.png');await page.screenshot({path:file});
      const shot={id:s.id,file,sha256:digest(file),width:source.width,height:source.height,
        baselineSha256:s.baselineSha256,baselineSettled:original.settle!==false,candidateSettled:s.settle,
        comparisonKind:s.comparisonKind||'Original pose with documented road-height correction',
        weatherMode:shotMode,weatherMeaning:shotMode==='native'?'Native district snow; other baseline weather/time inputs restored':'Recorded weather/time/snow inputs restored',
        replay:state.replay,snapshot:state.snapshot,capturedAt:new Date().toISOString()};
      if(process.env.FIDELITY_PLANTED_DETAILS==='1')shot.plantedDetails=await page.evaluate(()=>__everwild.reclaimedDetails(96));
      const delta=state.replay.deltaY;
      const quaternionAngle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.reduce((n,v,i)=>n+v*b[i],0))));
      shot.poseError={camera:Math.max(...state.replay.camera.position.map((v,i)=>Math.abs(v-original.camera.position[i]-(i===1?delta:0)))),
        vehicle:Math.max(...state.replay.vehicle.position.map((v,i)=>Math.abs(v-original.vehicle.position[i]-(i===1?delta:0)))),
        cameraQuaternionAngle:quaternionAngle(state.replay.camera.quaternion,original.camera.quaternion),
        vehicleQuaternionAngle:quaternionAngle(state.replay.vehicle.quaternion,original.vehicle.quaternion),
        projection:Math.max(...state.replay.camera.projection.map((v,i)=>Math.abs(v-original.camera.projection[i]))),
        relativeOffset:Math.max(...state.replay.camera.position.map((v,i)=>Math.abs((v-state.replay.vehicle.position[i])-(original.camera.position[i]-original.vehicle.position[i]))))};
      if(Object.entries(shot.poseError).some(([key,v])=>v>(key==='projection'?1e-8:1e-6)))throw Error('Capture pose drift: '+s.id);
      report.shots.push(shot);save();console.log('CAPTURED',s.id,suffix,'deltaY',delta.toFixed(3));
      if(report.errors.length)throw Error('Shader/page failure; see capture evidence. Remaining frames were not captured.');
      if(process.env.FIDELITY_PLANT_CONTROLS==='1'&&s.id==='01-city-wall-path-detail'){
        const roots=[...(shot.plantedDetails?.roots||[])].sort((a,b)=>a.distance-b.distance),pathRoot=roots.find(r=>r.kind==='path'),wallRoot=roots.find(r=>r.kind==='wall');
        shot.plantControls=[];
        for(const [label,root,orbit] of [['soil-low',pathRoot,0],['soil-side',pathRoot,.85],['wall-oblique',wallRoot,0]]){
          if(!root)continue;
          const target=new THREE.Vector3().fromArray(root.position),originalEye=new THREE.Vector3().fromArray(original.camera.position);
          const direction=root.kind==='wall'&&root.normal?new THREE.Vector3().fromArray(root.normal):originalEye.sub(target);
          direction.y=0;direction.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),root.kind==='wall'?.32:orbit);
          const probe=new THREE.PerspectiveCamera(),distance=root.kind==='wall'?2.5:1.65;
          probe.position.copy(target).addScaledVector(direction,distance);probe.position.y+=root.kind==='wall'?.85:.55;
          target.y+=root.kind==='wall'?Math.min(.85,(root.height||1)*.5):.10;probe.lookAt(target);
          const input={...s,id:s.id+'-'+label,camera:{...s.camera,position:probe.position.toArray(),quaternion:probe.quaternion.toArray()}};
          const captured=await page.evaluate(s=>__everwild.replayCapture(s),input),controlFile=path.join(out,input.id+'.png');
          await page.screenshot({path:controlFile});
          shot.plantControls.push({label,file:controlFile,sha256:digest(controlFile),root,replay:captured.replay,snapshot:captured.snapshot,input,
            comparisonKind:'Candidate-only actual gameplay close view selected from existing rendered root geometry; no placement or lighting overrides'});
          save();console.log('PLANT CONTROL',label,suffix);
          if(report.errors.length)throw Error('Shader/page failure in plant control');
        }
      }
      if(process.env.FIDELITY_NEARBY==='1'&&original.captureNearby!==false){
        // A second, untuned view exposes nearby contacts/occlusion. This is an
        // AFTER-only diagnostic, never presented as a matched baseline pair.
        const probe=new THREE.PerspectiveCamera(),rotation=new THREE.Quaternion().fromArray(original.camera.quaternion);
        const eye=new THREE.Vector3().fromArray(original.camera.position),target=eye.clone().add(new THREE.Vector3(0,0,-55).applyQuaternion(rotation));
        probe.position.copy(eye).add(new THREE.Vector3(6,0,0).applyQuaternion(rotation));probe.position.y+=1.5;probe.lookAt(target);
        const adjacent={...s,id:s.id+'-nearby',camera:{...s.camera,position:probe.position.toArray(),quaternion:probe.quaternion.toArray()}};
        const nearbyState=await page.evaluate(s=>__everwild.replayCapture(s),adjacent),nearbyFile=path.join(out,s.id+'-nearby.png');
        await page.screenshot({path:nearbyFile});
        shot.nearby={file:nearbyFile,sha256:digest(nearbyFile),kind:'Untuned after-only context view; camera6m to the right and1.5m higher, aimed at original55m sightline',replay:nearbyState.replay,snapshot:nearbyState.snapshot};
        save();console.log('NEARBY',s.id,suffix);
      }
    }
  }finally{report.completedAt=new Date().toISOString();save();await browser.close();}
  if(report.errors.length)throw Error(report.errors.join('\n'));
})().catch(e=>{console.error(e);process.exitCode=1;});
