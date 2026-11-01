// Offline capture of the real game, using its existing QA controls. No capture
// code or WebGL runs on the phone landing page. Requires Chromium and FFmpeg.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');

function encodeLoop(){
  const out='artifacts/mobile-drive-night';
  const capture=JSON.parse(fs.readFileSync(`${out}/capture.json`,'utf8'));
  const {fps,frames}=capture,blendFrames=20,fade=blendFrames/fps;
  if(frames<fps*3||capture.errors.length)throw Error('Incomplete or failed gameplay capture');
  // This highway's broken lane marks repeat every 12 metres. Choose the end
  // overlap at the same marking phase as the opening, using captured travel.
  // The steady rear mount also keeps the car aligned across that overlap.
  let loopFrames=frames,loopTravel=null;
  const samples=(capture.samples||[]).filter(s=>s.frame<=frames-blendFrames);
  if(samples.length>1){
    const startZ=samples[0].position[2],target=Math.floor((startZ-samples.at(-1).position[2])/12)*12;
    if(target>=24)for(let i=1;i<samples.length;i++){
      const a=samples[i-1],b=samples[i],da=startZ-a.position[2],db=startZ-b.position[2];
      if(da<=target&&db>=target&&db>da){
        const end=Math.round(a.frame+(b.frame-a.frame)*(target-da)/(db-da));
        if(end>=fps*3){loopFrames=Math.min(frames,end+blendFrames);loopTravel=target;}
        break;
      }
    }
  }
  const master=`${out}/loop.mp4`,output='public/assets/ui/mobile-drive.gif';
  // End on the first second, then wrap to that point. The moving world gently
  // dissolves while the car stays in the same framing; there is no hard cut.
  const filter=`[0:v]split[a][b];[a]trim=start_frame=${blendFrames}:end_frame=${loopFrames},setpts=PTS-STARTPTS,fps=${fps}[body];[b]trim=end_frame=${blendFrames},setpts=PTS-STARTPTS,fps=${fps}[head];[body][head]xfade=transition=fade:duration=${fade}:offset=${(loopFrames-2*blendFrames)/fps},hqdn3d=3:2:4:3,eq=gamma=1.25:contrast=1.03:brightness=0.008,format=yuv420p[v]`;
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-i',`${out}/frame-%04d.jpg`,'-filter_complex',filter,'-map','[v]','-an','-c:v','libx264','-preset','slow','-crf','16','-pix_fmt','yuv420p','-threads','2',master],{stdio:'inherit'});
  // Remove the renderer's animated sensor grain before palette quantization;
  // preserve the native resolution, lighting and surface detail.
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',master,'-filter_complex',`[0:v]fps=${fps},split[a][b];[a]palettegen=max_colors=256:reserve_transparent=1[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,'-loop','0',output],{stdio:'inherit'});
  if(process.env.GIFSICLE_PATH)execFileSync(process.env.GIFSICLE_PATH,['-b','-O3','--lossy=20',output],{stdio:'inherit'});
  const poster='public/assets/ui/mobile-drive-poster.jpg';
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',master,'-frames:v','1','-q:v','2',poster],{stdio:'inherit'});
  const bytes=fs.readFileSync(output);
  const path='public/assets/ui/provenance.json',provenance=JSON.parse(fs.readFileSync(path,'utf8'));
  provenance.mobileDrive={file:'mobile-drive.gif',source:capture.source,seed:capture.seed,sourceCommit:capture.sourceCommit,location:capture.location,weather:capture.weather,viewport:capture.viewport,fps,durationSeconds:(loopFrames-blendFrames)/fps,hudHidden:true,generatedImage:false,loop:0,loopTransitionSeconds:fade,loopTravelMetres:loopTravel,roadMarkingPeriodMetres:12,exportTreatment:'Temporal grain cleanup and gentle shadow lift; 256-colour palette',optimizer:process.env.GIFSICLE_PATH?'gifsicle 1.96, O3, lossy=20':null,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),poster:'mobile-drive-poster.jpg',captureTool:'tools/capture-mobile-drive.cjs'};
  fs.writeFileSync(path,JSON.stringify(provenance,null,2)+'\n');
  console.log(JSON.stringify(provenance.mobileDrive,null,2));
}

(async()=>{
  if(process.env.ENCODE_ONLY==='1'){encodeLoop();return;}
  const {createServer}=await import('vite');
  const {createRoute}=await import('../src/route.js');
  const route=createRoute(-379914100),out='artifacts/mobile-drive-night',fps=20,count=Number(process.env.CAPTURE_FRAMES||140);
  fs.mkdirSync(out,{recursive:true});
  // Apply a fixed rear camera before the ordinary render, rather than invoking
  // the screenshot helper's extra render passes for every captured frame.
  // This transform exists only in this offline capture server.
  const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null},plugins:[{
    name:'offline-mobile-camera',enforce:'pre',transform(code,id){
      if(!id.endsWith('/src/main.js'))return;
      const anchor='camera.getWorldDirection(audioForward);drivingAudio.update';
      if(!code.includes(anchor))throw Error('Title capture hook needs updating');
      return code.replace('const startZ=destination?',"const startZ=params.has('captureZ')?Number(params.get('captureZ')):destination?").replace(anchor,`if(window.__captureDrive){cockpit.cabin.updateWorldMatrix(true,false);camera.position.set(-1.7,2.25,6.8).applyMatrix4(cockpit.cabin.matrixWorld);camera.lookAt(new THREE.Vector3(-.5,1.1,-4).applyMatrix4(cockpit.cabin.matrixWorld));camera.updateMatrixWorld(true);}\n${anchor}`);
    }
  }]});
  await server.listen();
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[],samples=[];
  try{
    const page=await browser.newPage({viewport:{width:960,height:640},deviceScaleFactor:1});
    page.setDefaultTimeout(240000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    await page.route('https://**/*',r=>r.fulfill({status:503,body:''}));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?qa=1&seed=evergreen&mood=night&captureZ=-5400`,{waitUntil:'domcontentloaded'});
    console.log('Waiting for native game');
    await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);
    console.log('Game ready');
    await page.evaluate(()=>{__everwild.stop();__everwild.view('third-person');window.__captureDrive=true;__everwild.relocate(-5400);__everwild.climate({elapsed:1800*7.94,weatherAmount:.12,wetness:.88,mist:.96,cloudCover:.98,mood:.93});});
    await page.waitForSelector('#loading',{state:'detached'});
    await page.evaluate(()=>__everwild.botanyReady());
    await page.addStyleTag({content:'#game-hud,.game-ui,.recovery-curtain { visibility: hidden !important; }'});
    let state=await page.evaluate(()=>__everwild.advance(3,['gas'])),previous=state.position,heading=0;
    function controls(){
      const [x,,z]=state.position,dx=x-previous[0],dz=z-previous[2];
      if(Math.hypot(dx,dz)>.005)heading=Math.atan2(dx,-dz);
      const target=Math.atan2(route.center(z-12)-1.8-x,12);
      const error=Math.atan2(Math.sin(target-heading),Math.cos(target-heading));
      return [...(state.speed<26?['gas']:[]),...(error>.015?['right']:error<-.015?['left']:[])];
    }
    await page.evaluate(()=>__everwild.botanyReady());
    console.log('Scene ready',JSON.stringify({position:state.position,speed:state.speed}));
    for(let i=0;i<count;i++){
      const input=controls();previous=state.position;
      state=await page.evaluate(({input,fps})=>__everwild.tick(1/fps,input),{input,fps});
      if(state.recovery.pending||state.recovery.transition.active)throw Error('Vehicle left the safe route');
      await page.screenshot({path:`${out}/frame-${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:98});
      if(i%12===0){samples.push({frame:i,position:state.position,speed:state.speed});console.log(`Captured ${i+1}/${count}`);}
    }
    fs.writeFileSync(`${out}/capture.json`,JSON.stringify({source:'Native Everwild gameplay',seed:'evergreen',sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),location:{z:-5400,biome:'wild_meadow',description:'Empty countryside; nearly straight road, no nearby buildings or junctions'},weather:'Night, low mist, wet road',viewport:[960,640],fps,frames:count,generatedImage:false,hudHidden:true,samples,errors},null,2));
    if(errors.length)throw Error(errors.join('\n'));
  }finally{await browser.close();await server.close();}
  encodeLoop();
})().catch(e=>{console.error(e);process.exitCode=1;});
