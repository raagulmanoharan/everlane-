// Run from the repository root. A local production build, fixed stations and
// SwiftShader are useful for workload comparisons. This is not a GPU FPS test.
// Run node tools/greywater-review.mjs artifacts/greywater-wet --surfaces
// to hold at the rock cut, the bend and a rightward cockpit view.
import {serve,stats} from './narrative/bench-browser.mjs';
import {build} from 'vite';
import {createRequire} from 'node:module';
import {mkdirSync, writeFileSync,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output=process.argv[2]||'artifacts/greywater';
mkdirSync(output,{recursive:true});
// Only instrument the in-memory comparison build. A frozen simulation cannot
// finish a time-sliced wet road mask or refresh the car probe by itself.
const windowOnly=process.argv.includes('--bank-window');
const surfaces=windowOnly||process.argv.includes('--surfaces');
const stations=windowOnly?[['89-1',3,56,true]]:surfaces?[['89-1',2,56],['89-1',35,56],['89-1',3,56,true]]:
  [['88-2',1,59],['88-2',27,59],['89-1',2,56],['89-1',35,56],['89-2',8,11]];
const review={name:'surface-review',enforce:'pre',transform(src,id){
  if(!id.endsWith('/src/main.js'))return;
  const anchor='    settleFilm:()=>{';
  assert(src.includes(anchor),'Missing QA capture API');
  return src.replace(anchor,`    lookAtBank:()=>{
      toggleCamera('cockpit');lookYaw=-.85;lookPitch=.043;cameras.reset();render(0);
    },
    settleRoadView:async(side)=>{
      if(!side)for(let j=0;j<7;j++)cockpit.coachwork.update(.4,position,true,false);
      await post.settleReflections();
      post.resetMotion();window.__everwild.settleFilm();
      await renderer.backend.device.queue.onSubmittedWorkDone();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return post.reflections.state;
    },
`+anchor);
}};
const result=await build({mode:'game',logLevel:'error',plugins:surfaces?[review]:[],build:{write:false,reportCompressedSize:false}});
const files=new Map(result.output.map(o=>{
  const bytes=Buffer.from(o.type==='chunk'?o.code:o.source);
  return [o.fileName,{bytes,gzip:/\.(js|css|html|json)$/.test(o.fileName)?gzipSync(bytes):null}];
}));
const requests=[],errors=[],shots=[];
const server=serve(files,item=>requests.push(item));
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const query='mode=free&entry=drive&route=greywater&weather=rain&view=chase&qa=1';
const viewport=surfaces?{width:960,height:540}:{width:1152,height:648};
const env={...process.env},icd='/usr/lib/chromium/vk_swiftshader_icd.json';
if(existsSync(icd))env.VK_ICD_FILENAMES=icd;
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',env,
    args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=vulkan',
      '--use-vulkan=swiftshader','--disable-background-networking','--enable-precise-memory-info',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--disable-gpu-watchdog']});
  const page=await browser.newPage({viewport,deviceScaleFactor:1});
  page.setDefaultTimeout(900000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  page.on('console',m=>{if(m.type()==='error') console.error(m.text().slice(0,450));});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?'+query,{waitUntil:'domcontentloaded'});
  console.log('Starting',query);
  await page.waitForFunction(()=>{
    if(document.body.dataset.uiState==='error')throw Error('Launch failed');
    if(!window.__everwild||__everwild.snapshot().paused)return false;
    __everwild.stopNativeLoop();return true;
  },null,{polling:100});
  const start=await page.evaluate(()=>{
    const s=__everwild.snapshot();
    return {seed:s.seed,ms:performance.now(),position:s.position,game:s.mode,mode:s.camera.mode,
      renderer:__everwild.rendererInfo().adapter,frame:s.frames,heap:performance.memory?.usedJSHeapSize};
  });
  const total=()=>requests.reduce((sum,r)=>sum+r.bodyBytes,0);
  const run={query,viewport,browser:browser.version(),start,coldBytes:total(),startup:requests.slice(),shots,errors};
  const save=()=>writeFileSync(output+'/results.json',JSON.stringify(run,null,2));
  console.log('Cold',run.coldBytes,start);save();
  assert.equal(start.game,'free');assert(Math.abs(start.position[2]+43084)<6);
  for(const [part,i,n,side=false] of stations){
    const id=part+'-'+i;
    const frame=await page.evaluate(async({part,i,n,side,surfaces})=>{
      __everwild.relocateCounty('greywater-coast/part-'+part,i/n);
      if(side)__everwild.lookAtBank();
      await __everwild.botanyReady();
      const reflections=surfaces?await __everwild.settleRoadView(side):undefined;
      if(!surfaces)__everwild.settleFilm();
      const s=__everwild.snapshot(),camera=__everwild.captureState();
      return {reflections,view:s.camera.mode,position:s.position,cam:camera.position,q:camera.quaternion,render:s.render,weather:s.weather.weatherAmount,
        wetness:s.weather.wetness,quality:s.quality.ratio,scene:s.sceneQuality.name,memory:s.memory};
    },{part,i,n,side,surfaces});
    if(surfaces){
      assert.equal(frame.view,side?'cockpit':'third-person');
      assert.equal(frame.reflections.enabled,true);
      assert.equal(frame.reflections.geometryPasses,0);
      assert.equal(frame.reflections.mask?.pending,false);
    }
    await page.screenshot({path:output+'/'+id+'.jpg',type:'jpeg',quality:94});
    shots.push({id,...frame});save();
    console.log(id,frame.position,frame.render);
  }
  run.surveyBytes=total();
  if(!surfaces){
    await page.evaluate(()=>{__everwild.startNativeLoop([]);});
    await page.waitForFunction(()=>__everwild.nativeTrace().frames.length>=12,null,{polling:100});
    run.frames=await page.evaluate(()=>{__everwild.stopNativeLoop();return __everwild.nativeTrace().frames.slice(0,12);});
    run.intervals=stats(run.frames.slice(1).map(f=>f.elapsedMs));
    run.callbacks=stats(run.frames.slice(1).map(f=>f.callbackMs));
    console.log('Stationary',run.intervals,run.callbacks,errors);
    assert(run.frames.every(f=>Math.abs(f.speed)<.1));
  }
  run.requests=requests;save();
  assert.deepEqual(errors,[]);
}finally{await browser?.close();server.close();}
