// Run from the repository root. A local production build, fixed stations and
// SwiftShader are useful for workload comparisons. This is not a GPU FPS test.
// Run node tools/greywater-review.mjs artifacts/greywater-wet --surfaces
// to hold at the rock cut, the bend and a rightward cockpit view.
// Use --sea instead to survey the shoreline and check for fog stripes.
// Use --workload to measure the camera, shadows and other draws separately.
// --creek compares the wet and dry coat, then the Saw Creek deck and side elevation.
// --cut-only stops after the first station during lighting trials.
// Use --lamps for the same position under the automatic headlamps in rain and fog.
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
const sea=process.argv.includes('--sea');
const lamps=process.argv.includes('--lamps');
// --workload attributes the final settled frame to its actual WebGPU draws.
const creek=process.argv.includes('--creek');
const workload=creek||process.argv.includes('--workload');
const surfaces=workload||lamps||windowOnly||sea||process.argv.includes('--surfaces');
const stations=creek?[
  ['rain',1,59],['dry',1,59],['approach',714,1242],['deck',730,1242],['profile',751,1242]
]:workload?[['89-1',2,56],['89-1',35,56],['88-2',1,59],['89-1',3,56,true]]:lamps?[['night',1,59],['night',1,59,true],['mist',1,59],['rain',1,59]]:sea?[['89-1',2,56],['89-1',35,56],['88-2',1,59]]:windowOnly?[['89-1',3,56,true]]:surfaces?[['89-1',2,56],['89-1',35,56],['89-1',3,56,true]]:
  [['88-2',1,59],['88-2',27,59],['89-1',2,56],['89-1',35,56],['89-2',8,11]];
if(creek&&process.argv.includes('--bridge-first'))stations.push(...stations.splice(0,2));
if(process.argv.includes('--cut-only'))stations.splice(1);
const review={name:'surface-review',enforce:'pre',transform(src,id){
  // Read the actual half-float cube after a sweep. QA only, no readbacks
  // or extra properties on the shipped reflection probe.
  if(workload&&id.endsWith('/src/render/coachwork.js'))return src.replace('return {bind,sample,update,','return {target,bind,sample,update,');
  if(!id.endsWith('/src/main.js'))return;
  const anchor='    settleFilm:()=>{';
  assert(src.includes(anchor),'Missing QA capture API');
  return src.replace(anchor,`    creekReady:async()=>{await world.headlandModels?.prepare(position);},
    lampView:(sky,cockpitView)=>{
      if(!cockpitView){
        environment.setState({elapsed:1800*(sky==='night'?7.94:sky==='mist'?7.746:7.31),
          weatherAmount:.83,cloudCover:.93,wetness:.94,mist:sky==='mist'?.96:.66,mood:.79,wind:.26});
        forceCloudUpdate=true;
      }
      toggleCamera(cockpitView?'cockpit':'third-person');
      cameras.reset();render(0);
      return {lamps:headlamps.state,volume:post.volume.state};
    },
    seaProfile:async()=>{
      // Compare the same horizontal strip on the HDR water and optical
      // buffers. Use a median so a passing drop cannot dominate a row.
      const read=async target=>{
        const w=target.width,h=target.height;
        const x=Math.round(.036*w), y=Math.round(.39*h);
        const cols=Math.round(.17*w),rows=Math.round(.12*h);
        const pixels=await renderer.readRenderTargetPixelsAsync(target,x,y,cols,rows);
        const value=i=>THREE.DataUtils.fromHalfFloat(pixels[i]);
        return Array.from({length:rows},(_,j)=>{
          const line=Array.from({length:cols},(_,i)=>{
            const k=(j*cols+i)*4;
            return .2126*value(k)+.7152*value(k+1)+.0722*value(k+2);
          }).sort((a,b)=>a-b);
          return +line[cols>>1].toFixed(7);
        });
      };
      return {scene:await read(post.targets.scene),optics:await read(post.targets.optics),
        volumeHeight:post.volume.filtered.height,height:post.targets.scene.height};
    },
    lookAtBank:()=>{
      toggleCamera('cockpit');lookYaw=-.85;lookPitch=.043;cameras.reset();render(0);
    },
    settleRoadView:async(side)=>{
      if(!side)for(let j=0;j<7;j++)cockpit.coachwork.update(.4,position,true,false);
      await post.settleReflections();
      // Three updates its shadow, bloom and offscreen display nodes once
      // per animation frame. The botany render above may have already used
      // that frame, before the car probe was complete. Present on a fresh one.
      await new Promise(resolve=>requestAnimationFrame(resolve));
      post.resetMotion();
      const breakdown={},backend=renderer.backend,draw=backend.draw;
      if(${workload})backend.draw=function(item,info){
        const before=info.render.triangles,calls=info.render.drawCalls;
        const result=draw.call(this,item,info);
        const key=[item.context.renderTarget?.texture?.name||'screen',item.object.name||item.object.type,item.material.name||item.material.type].join(' / ');
        const total=breakdown[key]??={triangles:0,draws:0};
        total.triangles+=info.render.triangles-before;
        total.draws+=info.render.drawCalls-calls;
        return result;
      };
      try{window.__everwild.settleFilm();}finally{if(${workload})backend.draw=draw;}
      await renderer.backend.device.queue.onSubmittedWorkDone();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const probe=cockpit.coachwork.state;
      if(${workload}&&!side){
        const target=cockpit.coachwork.target;
        probe.luminance=[];
        for(let face=0;face<6;face++){
          const data=await renderer.readRenderTargetPixelsAsync(target,0,0,target.width,target.width,0,face);
          const luma=[];
          for(let i=0;i<data.length;i+=4){
            const val=j=>THREE.DataUtils.fromHalfFloat(data[i+j]);
            luma.push(.2126*val(0)+.7152*val(1)+.0722*val(2));
          }
          luma.sort((a,b)=>a-b);
          probe.luminance.push([.05,.5,.95].map(p=>+luma[Math.floor(luma.length*p)].toFixed(5)));
        }
      }
      return ${workload}?{...post.reflections.state,breakdown,probe}:post.reflections.state;
    },
`+anchor);
}};
const result=await build({mode:'game',logLevel:'error',plugins:surfaces?[review]:[],build:{write:false,reportCompressedSize:false}});
const files=new Map(result.output.map(o=>{
  const bytes=Buffer.from(o.type==='chunk'?o.code:o.source);
  return [o.fileName,{bytes,gzip:/\.(js|css|html|json)$/.test(o.fileName)?gzipSync(bytes):null}];
}));
// At the rock cut only, rows 231–260 cross open sea below the horizon.
// A thin bright stripe stands out from its two neighbours even as the
// whole bay gets darker. Measure linear HDR before tone mapping or JPEG.
function seaBands({scene,optics,height,volumeHeight}){
  assert.equal(height,540,'recheck the open-water strip after changing the viewport');
  const start=231-Math.round(.39*height);
  const residuals=rows=>{
    const delta=rows.slice(start,start+30).map((v,i)=>
      v-.5*(rows[start+i-1]+rows[start+i+1]));
    assert.equal(delta.length,30);
    return {peak:Math.max(...delta.map(Math.abs)),rms:Math.sqrt(delta.reduce((s,r)=>s+r*r,0)/delta.length)};
  };
  return {height,volumeHeight,scene:residuals(scene),optics:residuals(optics)};
}
const requests=[],errors=[],shots=[];
const server=serve(files,item=>requests.push(item));
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const query='mode=free&entry=drive&route=greywater&weather=rain&view=chase&qa=1'+(lamps?'&time=night':'');
const viewport=lamps?{width:800,height:450}:surfaces?{width:960,height:540}:{width:1152,height:648};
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
    const id=creek?part:lamps?part+(side?'-cockpit':'-chase'):part+'-'+i;
    const frame=await page.evaluate(async({part,i,n,side,surfaces,lamps,creek})=>{
      if(!lamps||part==='night'&&!side){
        if(creek){
          const dry=part==='dry';
          __everwild.climate({elapsed:13158,solarElapsed:13158,weatherAmount:dry?0:.83,
            cloudCover:dry?.72:.93,wetness:dry?0:.94,mist:dry?.28:.54,mood:.76,wind:.24});
          __everwild.relocateCounty(n===59?'greywater-coast/part-88-2':'peninsula-sound',i/n);
          await __everwild.creekReady();
        }else __everwild.relocateCounty('greywater-coast/part-'+(lamps?'88-2':part),i/n);
        if(side)__everwild.lookAtBank();
        await __everwild.botanyReady();
      }
      const lighting=lamps?__everwild.lampView(part,side):undefined;
      const reflections=surfaces?await __everwild.settleRoadView(side):undefined;
      if(!surfaces)__everwild.settleFilm();
      if(creek&&part==='profile'){
        await new Promise(resolve=>requestAnimationFrame(resolve));
        __everwild.countyFrame('peninsula-sound',i/n,{x:2,y:30,z:160,targetY:6});
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      }
      const s=__everwild.snapshot(),camera=__everwild.captureState();
      return {lighting,reflections,view:s.camera.mode,position:s.position,cam:camera.position,q:camera.quaternion,render:s.render,weather:s.weather.weatherAmount,
        wetness:s.weather.wetness,quality:s.quality.ratio,scene:s.sceneQuality.name,memory:s.memory};
    },{part,i,n,side,surfaces,lamps,creek});
    if(surfaces){
      assert.equal(frame.view,side?'cockpit':'third-person');
      assert.equal(frame.reflections.enabled,!(creek&&part==='dry'));
      assert.equal(frame.reflections.geometryPasses,0);
      if(frame.reflections.enabled)assert.equal(frame.reflections.mask?.pending,false);
    }
    if(sea||(workload&&id==='89-1-2'))frame.profile=await page.evaluate(()=>__everwild.seaProfile());
    await page.screenshot({path:output+'/'+id+'.jpg',type:'jpeg',quality:94});
    shots.push({id,...frame});save();
    console.log(id,frame.position,frame.render,frame.reflections?.probe);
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
  if(sea||workload&&!creek)run.seaBands=seaBands(shots.find(s=>s.id==='89-1-2').profile);
  run.requests=requests;save();
  if(sea||workload&&!creek){
    console.log('Open water',run.seaBands);
    assert(run.seaBands.optics.peak<.003,'bright scan lines over the Greywater sea');
  }
  assert.deepEqual(errors,[]);
}finally{await browser?.close();server.close();}
