// Offline capture of the real game, using its existing QA controls. No capture
// code or WebGL runs on the phone landing page. Requires Chromium and FFmpeg.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');

function encodeLoop(){
  const capture=JSON.parse(fs.readFileSync('artifacts/mobile-drive/capture.json','utf8'));
  const {fps,frames}=capture,blendFrames=18,fade=blendFrames/fps;
  if(frames<fps*3||capture.errors.length)throw Error('Incomplete or failed gameplay capture');
  const output='public/assets/ui/mobile-drive.mp4';
  // End on the first 18 frames, then wrap to frame 18. The moving world gently
  // dissolves while the car stays in the same framing; there is no hard cut.
  const filter=`[0:v]split[a][b];[a]trim=start_frame=${blendFrames}:end_frame=${frames},setpts=PTS-STARTPTS,fps=${fps}[body];[b]trim=end_frame=${blendFrames},setpts=PTS-STARTPTS,fps=${fps}[head];[body][head]xfade=transition=fade:duration=${fade}:offset=${(frames-2*blendFrames)/fps},format=yuv420p[v]`;
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate',String(fps),'-i','artifacts/mobile-drive/frame-%04d.jpg','-filter_complex',filter,'-map','[v]','-an','-c:v','libx264','-preset','slow','-crf','24','-maxrate','1600k','-bufsize','3200k','-profile:v','main','-level','3.1','-movflags','+faststart','-threads','2',output],{stdio:'inherit'});
  const bytes=fs.readFileSync(output);
  const path='public/assets/ui/provenance.json',provenance=JSON.parse(fs.readFileSync(path,'utf8'));
  provenance.mobileDrive={file:'mobile-drive.mp4',source:capture.source,seed:capture.seed,sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),viewport:capture.viewport,fps,durationSeconds:(frames-blendFrames)/fps,hudHidden:true,generatedImage:false,audio:false,loopTransitionSeconds:fade,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),captureTool:'tools/capture-mobile-drive.cjs'};
  fs.writeFileSync(path,JSON.stringify(provenance,null,2)+'\n');
  console.log(JSON.stringify(provenance.mobileDrive,null,2));
}

(async()=>{
  if(process.env.ENCODE_ONLY==='1'){encodeLoop();return;}
  const {createServer}=await import('vite');
  const {createRoute}=await import('../src/route.js');
  const route=createRoute('evergreen'),out='artifacts/mobile-drive',fps=24,count=Number(process.env.CAPTURE_FRAMES||120);
  fs.mkdirSync(out,{recursive:true});
  // Apply the established title-survey framing before the ordinary render,
  // rather than invoking the screenshot helper's extra render passes per frame.
  // This transform exists only in this offline capture server.
  const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null},plugins:[{
    name:'offline-title-camera',enforce:'pre',transform(code,id){
      if(!id.endsWith('/src/main.js'))return;
      const anchor='camera.getWorldDirection(audioForward);drivingAudio.update';
      if(!code.includes(anchor))throw Error('Title capture hook needs updating');
      return code.replace(anchor,`if(window.__captureDrive){camera.position.set(-5.5,2.4,7).applyMatrix4(cockpit.cabin.matrixWorld);camera.lookAt(new THREE.Vector3(-2.5,1.2,-4.5).applyMatrix4(cockpit.cabin.matrixWorld));camera.updateMatrixWorld(true);}\n${anchor}`);
    }
  }]});
  await server.listen();
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[],samples=[];
  try{
    const page=await browser.newPage({viewport:{width:720,height:480},deviceScaleFactor:1});
    page.setDefaultTimeout(240000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    await page.route('https://**/*',r=>r.fulfill({status:503,body:''}));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?qa=1&seed=evergreen`,{waitUntil:'domcontentloaded'});
    console.log('Waiting for native game');
    await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);
    console.log('Game ready');
    await page.evaluate(()=>{__everwild.stop();__everwild.view('third-person');window.__captureDrive=true;});
    await page.waitForSelector('#loading',{state:'detached'});
    await page.evaluate(()=>__everwild.botanyReady());
    await page.addStyleTag({content:'#game-hud,.game-ui,.recovery-curtain { visibility: hidden !important; }'});
    let state=await page.evaluate(()=>__everwild.advance(3,['gas'])),previous=state.position,heading=0;
    function controls(){
      const [x,,z]=state.position,dx=x-previous[0],dz=z-previous[2];
      if(Math.hypot(dx,dz)>.005)heading=Math.atan2(dx,-dz);
      const target=Math.atan2(route.center(z-12)-1.8-x,12);
      const error=Math.atan2(Math.sin(target-heading),Math.cos(target-heading));
      return [...(state.speed<28?['gas']:[]),...(error>.015?['right']:error<-.015?['left']:[])];
    }
    await page.evaluate(()=>__everwild.botanyReady());
    console.log('Scene ready',JSON.stringify({position:state.position,speed:state.speed}));
    for(let i=0;i<count;i++){
      const input=controls();previous=state.position;
      state=await page.evaluate(({input,fps})=>__everwild.tick(1/fps,input),{input,fps});
      if(state.recovery.pending||state.recovery.transition.active)throw Error('Vehicle left the safe route');
      await page.screenshot({path:`${out}/frame-${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:94});
      if(i%12===0){samples.push({frame:i,position:state.position,speed:state.speed});console.log(`Captured ${i+1}/${count}`);}
    }
    fs.writeFileSync(`${out}/capture.json`,JSON.stringify({source:'Native Everwild gameplay',seed:'evergreen',viewport:[720,480],fps,frames:count,generatedImage:false,hudHidden:true,samples,errors},null,2));
    if(errors.length)throw Error(errors.join('\n'));
  }finally{await browser.close();await server.close();}
  encodeLoop();
})().catch(e=>{console.error(e);process.exitCode=1;});
