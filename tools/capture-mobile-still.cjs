// Offline, full-resolution native gameplay still. No renderer ships on mobile.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');

(async()=>{
  const {createServer}=await import('vite');
  const viewport={width:2560,height:1600};
  const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null},plugins:[{
    name:'offline-mobile-still',enforce:'pre',transform(code,id){
      if(!id.endsWith('/src/main.js'))return;
      const anchor='camera.getWorldDirection(audioForward);drivingAudio.update';
      if(!code.includes(anchor))throw Error('Capture hook needs updating');
      return code.replace(anchor,`if(window.__captureStill){cockpit.cabin.updateWorldMatrix(true,false);camera.position.set(-4,2.6,8).applyMatrix4(cockpit.cabin.matrixWorld);camera.lookAt(new THREE.Vector3(-.5,1,-4).applyMatrix4(cockpit.cabin.matrixWorld));camera.updateMatrixWorld(true);post.resetMotion();}\n${anchor}`);
    }
  }]});
  await server.listen();
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[];
  try{
    const page=await browser.newPage({viewport,deviceScaleFactor:1});
    page.setDefaultTimeout(240000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('https://**/*',r=>r.fulfill({status:503,body:''}));
    await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/?qa=1&seed=evergreen&mood=night`,{waitUntil:'domcontentloaded'});
    console.log('Preparing native night scene');
    await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);
    console.log('Game ready; framing the still');
    await page.evaluate(()=>{__everwild.stop();__everwild.view('third-person');window.__captureStill=true;__everwild.climate({elapsed:1800*7.76,weatherAmount:.16,wetness:.88,mist:.92,cloudCover:.98,mood:.93});});
    await page.waitForSelector('#loading',{state:'detached'});
    await page.evaluate(()=>__everwild.botanyReady());
    console.log('Vegetation ready; saving full-resolution still');
    await page.addStyleTag({content:'#game-hud,.game-ui,.recovery-curtain { visibility: hidden !important; }'});
    const output='public/assets/ui/mobile-night.jpg';
    await page.screenshot({path:output,type:'jpeg',quality:95});
    if(errors.length)throw Error(errors.join('\n'));
    const bytes=fs.readFileSync(output),path='public/assets/ui/provenance.json';
    const provenance=JSON.parse(fs.readFileSync(path,'utf8'));
    delete provenance.mobileDrive;
    provenance.mobileStill={file:'mobile-night.jpg',source:'Native Everwild game render',seed:'evergreen',sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),location:'Opening road',weather:'Nightfall, low mist, wet road',viewport:[viewport.width,viewport.height],hudHidden:true,generatedImage:false,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),captureTool:'tools/capture-mobile-still.cjs'};
    fs.writeFileSync(path,JSON.stringify(provenance,null,2)+'\n');
    console.log(JSON.stringify(provenance.mobileStill,null,2));
  }finally{await browser.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
