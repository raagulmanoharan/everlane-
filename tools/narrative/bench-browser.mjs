// Serve the in-memory production build to Chromium on loopback. Do not use
// Playwright routing here, since interception disables the HTTP cache.
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve, extname, sep} from 'node:path';
import {readFileSync, writeFileSync, realpathSync, existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const types = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.mjs':'text/javascript',
  '.wasm':'application/wasm','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg',
  '.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.glb':'model/gltf-binary',
  '.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.woff2':'font/woff2'};

export function serve(files, log) {
  const root = realpathSync('public') + sep;
  return createServer((req,res) => {
    try {
      const url = new URL(req.url,'http://127.0.0.1');
      const name = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
      const asset = files.get(name);
      let bytes;
      if (asset) bytes=asset.bytes;
      else {
        const path=realpathSync(resolve(root,name));
        if (!path.startsWith(root)) throw Error('Outside public');
        bytes=readFileSync(path);
      }
      const ext=extname(name);
      const gzip=/^\.(js|mjs|wasm|css|svg|html|json)$/.test(ext) && /gzip/.test(req.headers['accept-encoding']);
      const body=gzip ? (asset?.gzip ?? gzipSync(bytes,{level:6})) : bytes;
      res.writeHead(200,{'Content-Type': types[ext] ?? 'application/octet-stream',
        'Content-Length':body.length, ...gzip && {'Content-Encoding':'gzip'},
        'Cache-Control':ext==='.html'?'no-store':'public,max-age=3600,immutable'});
      log({name,bodyBytes:body.length});
      res.end(body);
    } catch {
      res.writeHead(404);res.end();
    }
  });
}
export function stats(values) {
  if(!values.length)return {count:0,p50:null,p95:null,p99:null,max:null,over50:0};
  const sorted=values.slice().sort((a,b)=>a-b),q=p=>sorted[Math.ceil(p*values.length)-1];
  return {count:values.length,p50:q(.50),p95:q(.95),p99:q(.99),max:q(1),over50:values.filter(x=>x>50).length};
}

export function hardwareAdapter(adapter){
  const name=[adapter?.vendor,adapter?.architecture,adapter?.device,adapter?.description].join(' ');
  return adapter?.isFallbackAdapter===false&&name.trim()!==''&&!/swift\s*shader|llvmpipe|lavapipe|softpipe|software|basic render driver|\b(?:warp|cpu)\b/i.test(name);
}

// A route is real keyboard input at submitted-frame boundaries. Keep the
// actual dispatch frame to reject comparisons if one host missed a command.
export function controls(scenario,frames,custom){
  const steps=custom ? JSON.parse(custom) : [[0,'w']];
  if(!custom && scenario==='route' && frames>=60)steps.push([30,'wd'],[40,'w']);
  // Hold a natural glance and the handbrake before pulling away. Throttle
  // from the first frame can leave the passenger in view for the whole run.
  if(!custom && scenario==='exit')steps.splice(0,1,[0,' '],[Math.floor(frames*2/3),'w']);
  if(!custom && scenario==='transition'){
    assert(frames>=3,'A camera transition requires at least three frames');
    steps.push([Math.floor(frames/3),'wc'],[Math.floor(frames/3)+1,'w']);
  }
  assert(Array.isArray(steps)&&steps.length&&steps[0][0]===0,'Input list must begin at frame zero');
  for(const [i,[at,keys]] of steps.entries()){
    assert(Number.isInteger(at)&&at<frames&&(!i||at>steps[i-1][0])&&typeof keys==='string'&&
      /^[wasdc ]*$/.test(keys),'Expected strictly increasing [frame, keys] within the drive');
  }
  return steps;
}

// Camera mount and game mode have different meanings. The pre-V3 builds
// had no game-mode field, and no Free Drive equivalent to the V3 selector.
export function expectedMode(params,scenario){
  const legacy=params.get('narrative')==='0'||['homecoming','second-bell'].includes(params.get('encounter'));
  if(legacy)return 'legacy';
  const mode=params.get('mode')??'elsewhere';
  assert(['elsewhere','free'].includes(mode),'Unknown journey mode');
  assert(mode!=='free'||['route','transition','legacy'].includes(scenario),
    'A story fixture or opening needs Elsewhere mode');
  return mode;
}

export function verifyMode(expected,snapshot){
  if(expected==='legacy')return;
  assert.equal(snapshot.gameMode??'elsewhere',expected,'Unexpected game mode, check the benchmark URL and revision');
  snapshot.gameMode=expected;
}

export function phases(frames,cuts=[]){
  const result={};
  const changed=new Set(cuts.map(c=>c.frame));
  for(const f of frames){
    const key=f.transitioning||changed.has(f.frame)?'transition':['loading','retry'].includes(f.riderPhase)?'loading':
      ['waiting','approach','asking','entry'].includes(f.riderPhase)?'arrival':
      ['exiting','departed'].includes(f.riderPhase)?'exit':f.riderPhase==='riding'?'seated':
      f.storyPhase==='reversal'?'reconstruction':'ordinary';
    (result[key]??=[]).push(f);
  }
  return Object.fromEntries(Object.entries(result).map(([phase,group])=>[phase,{
    intervalMs:stats(group.map(f=>f.elapsedMs)),callbackMs:stats(group.map(f=>f.callbackMs)),
    maxDraws:Math.max(...group.map(f=>f.drawCalls)),maxTriangles:Math.max(...group.map(f=>f.triangles))
  }]));
}

// Use v1 save data only in an isolated QA context. Never import the QA
// director controls, advance a clock, or write a chassis pose in the trace.
export function fixture(scenario){
  if(!['arrival','seated','exit','reconstruction'].includes(scenario))return null;
  const s={version:1,phase:'solitude',elapsed:365,distance:4000,decline:0,quietUntil:0,offerAt:360,
    offers:{},rides:{},heard:{window:true},evidence:{},pending:{},variants:{},
    memories:{roads:[],window:{approach:'coast-feeder-88',direction:-1}},ride:null,sequence:null};
  if(scenario==='reconstruction'){
    Object.assign(s,{reversed:true,phase:'reversal',reversedAt:8300,elapsed:8301});
    s.memories.place={x:0,z:0,weatherAmount:.9,cloudCover:.96,mist:.6,warmth:.1};
  }else if(scenario!=='arrival'){
    s.ride={id:'photographer',site:{id:'greywater',x:0,y:0,z:0,heading:0},exit:scenario==='exit'};
    if(scenario==='seated')s.sequence={key:'photographer',index:0,wait:1.4};
  }
  return s;
}

// Observe the normal (non-QA) entry with no game hooks. rAF gaps here are
// browser callbacks, not GPU submissions or the game's QA frame samples.
function observeLaunch(){
  const marks=window.benchLaunch={loading:[],introduction:[],ordinary:[]};
  let previous=performance.now(),last='loading';
  const observe=()=>{
    const now=performance.now(),ui=document.body?.dataset.uiState;
    if(ui==='home')marks.home??=now;
    if(ui==='playing'){
      if(document.querySelector('.recollection:not([hidden])'))marks.intro??=now;
      if(!document.querySelector('#app.recollecting')&&window.__everwild)marks.control??=now;
    }
    const key=marks.control?'ordinary':marks.intro?'introduction':!marks.home?'loading':null;
    if(key&&key===last)marks[key].push(now-previous);
    last=key;previous=now;
    if(!marks.finished)requestAnimationFrame(observe);
  };
  requestAnimationFrame(observe);
  document.addEventListener('click',e=>{
    if(e.target.closest?.('[data-menu-action="drive"]'))marks.drive=performance.now();
  },true);
  document.addEventListener('keydown',e=>{
    if(e.code==='Escape')marks.skip=performance.now();
  },true);
}

export function launchMetrics(marks){
  const {home,drive,intro,control,skip}=marks;
  assert([home,drive,intro,control].every(Number.isFinite)&&home<=drive&&drive<=intro&&intro<=control,'Incomplete launch timing');
  const deliberate=Math.max(0,Math.min((skip??control)-intro,32000));
  return {home,drive,intro,control,skip,deliberateMs:deliberate,
    controlExcludingStoryAndMenuMs:control-(drive-home)-deliberate,
    callbackGapsMs:Object.fromEntries(['loading','introduction','ordinary'].map(k=>[k,stats(marks[k])]))};
}

async function launchVisit(page,run,frames,readBytes,skip){
  await page.waitForFunction(()=>window.benchLaunch.home || document.body.dataset.uiState==='error');
  assert(await page.evaluate(()=>!!window.benchLaunch.home),'Unable to reach the Play menu');
  run.homeBytes=readBytes();
  await page.locator('.menu-navigation [data-menu-action="drive"]').click();
  await page.waitForFunction(()=>!!window.benchLaunch.intro);
  if(skip)await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!!window.benchLaunch.control);
  run.bodyBytes=readBytes();
  const snapshot=()=>page.evaluate(()=>{
    const s=window.__everwild.snapshot();
    const canvas=document.querySelector('#game canvas');
    return {ms:performance.now(),seed:s.seed,frame:s.frames,position:s.position,speed:s.speed,mode:s.camera.mode,gameMode:s.mode,
      weather:s.weather.weatherAmount,wetness:s.weather.wetness,quality:s.quality,scene:s.sceneQuality,
      pixels:[canvas.width,canvas.height],hidden:document.hidden,render:s.render,memory:s.memory,
      audio:s.audio.status,recovery:s.recovery,heapBytes:performance.memory?.usedJSHeapSize};
  });
  run.ready=await snapshot();
  await page.keyboard.down('w');
  await page.waitForFunction(n=>window.__everwild.snapshot().frames>=n,run.ready.frame+frames,{polling:250});
  await page.keyboard.up('w');
  run.drive=await snapshot();
  run.launch=launchMetrics(await page.evaluate(()=>{
    window.benchLaunch.finished=true;
    return window.benchLaunch;
  }));
  run.drive.metres=Math.hypot(...[0,2].map(k=>run.drive.position[k]-run.ready.position[k]));
  assert(run.drive.metres>0&&!run.drive.hidden&&!run.drive.recovery.count&&!run.errors.length,'Drive after opening failed');
}

export async function benchmark({files,output,label}) {
  const software=process.env.BENCH_HARDWARE !== '1';
  assert(['desktop','phone'].includes(process.env.BENCH_PROFILE??'desktop'),'Expected desktop or phone');
  const phone=process.env.BENCH_PROFILE==='phone';
  const scenario=process.env.BENCH_SCENARIO??(phone?'launch':'legacy');
  const launch=scenario==='launch',skip=process.env.BENCH_SKIP==='1';
  assert(['legacy','launch','route','arrival','seated','exit','transition','reconstruction'].includes(scenario));
  assert(!phone||launch,'Phone entry is desktop-link-only');
  const remote=phone&&!software;
  const port=Number(process.env.BENCH_PORT??(remote?4733:0));
  const frames=Number(process.env.BENCH_FRAMES ?? (software?4:240));
  const repeat=Number(process.env.BENCH_PAIRS ?? (software?1:3));
  assert(Number.isInteger(frames) && frames>1 && frames<=36000 && Number.isInteger(repeat) && repeat>0);
  const viewport=remote?null:phone?{width:390,height:844}:software?{width:480,height:270}:{width:1280,height:720};
  const query=process.env.BENCH_QUERY??(launch?'':'qa=1&route=keeper&weather=rain&stream-trace=1'+(scenario==='exit'?'&view=cockpit':''));
  assert(new URLSearchParams(query).has('qa')!==launch,'Launch needs a non-QA URL. Native traces need qa=1');
  const gameMode=expectedMode(new URLSearchParams(query),scenario);
  const instructions=launch?[]:controls(scenario,frames,process.env.BENCH_INPUTS);
  const visits=process.env.BENCH_COLD_ONLY==='1' ? ['cold'] : ['cold','warm'];
  // The passenger must be outside both direct and reflected sight. Hold
  // a modest glance towards the driver's side. Never force a departure.
  const gaze=scenario==='exit'?[-.52,-.08]:null;
  const report = {label,software,viewport,dpr:remote?null:phone?2:1,query,frames,repeat,visits,gaze,
    scenario,gameMode,skip,instructions,profile:phone?(remote?'phone':'emulated-phone'):'desktop',
    scope:phone?'Mobile handoff screen only. No game renderer.':
      launch?'Normal Play. Browser rAF intervals, no QA hooks. Body bytes through control.':
      'Native QA drive. HTTP body bytes through unpaused scene. Software timings are diagnostic only.',
    runs:[]};
  const save=()=>writeFileSync(resolve(output,'browser.json'), JSON.stringify(report,null,2)+'\n');
  let requests=[];
  const server=serve(files,r=>requests.push(r));
  await new Promise((go,fail)=>server.once('error',fail).listen(port,'127.0.0.1',go));
  let browser;
  try {
    const {chromium}=require(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
    const args=['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
      '--enable-precise-memory-info','--disable-gpu-watchdog'];
    const env={...process.env};
    if(software) {
      args.push('--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan',
        '--use-angle=vulkan','--use-vulkan=swiftshader');
      if(existsSync('/usr/lib/chromium/vk_swiftshader_icd.json')) env.VK_ICD_FILENAMES='/usr/lib/chromium/vk_swiftshader_icd.json';
    }
    // Real phone: adb reverse tcp:4733 tcp:4733 and local Chrome CDP forwarding.
    // Use an isolated browser context. Never clear or modify an existing tab.
    if(remote){
      const cdp=process.env.BENCH_PHONE_CDP;
      assert(/^http:\/\/127\.0\.0\.1:\d+$/.test(cdp),'Set BENCH_PHONE_CDP to the forwarded loopback port');
      browser=await chromium.connectOverCDP(cdp);
    }else browser=await chromium.launch({headless:software,env,args,
      executablePath:process.env.CHROMIUM_PATH ?? (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
    report.browser=browser.version();
    const url='http://127.0.0.1:'+server.address().port+'/?'+query;
    for (let i=0;i<repeat;i++) {
      const context=await browser.newContext(remote?{viewport:null}:{viewport,deviceScaleFactor:report.dpr,
        ...phone&&{isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36'}});
      for (const cache of visits) {
        requests=[];
        const run={pair:i+1,cache,errors:[]};
        report.runs.push(run);save();
        const page=await context.newPage();
        page.setDefaultTimeout(300000);
        page.on('pageerror',e=>run.errors.push(e.message));
        page.on('response',r=>{if(r.status()>=400)run.errors.push(r.status()+' '+r.url().slice(0,200));});
        page.on('console',m=>{if(m.type()==='error') console.warn(m.text().slice(0,220));});
        if(launch&&!phone)await page.addInitScript(observeLaunch);
        await page.addInitScript(initial=>{
          performance.setResourceTimingBufferSize(4096);
          performance.addEventListener('resourcetimingbufferfull',()=>window.timingOverflow=true);
          // Identical fresh game state in both visits. Retain the HTTP cache.
          if(sessionStorage.getItem('bench-ready'))return;
          sessionStorage.setItem('bench-ready','1');
          localStorage.clear();
          if(initial)localStorage.setItem('elsewhere.main-session.v1.qa',JSON.stringify(initial));
        },fixture(scenario));
        console.log('Boot',i+1,cache);
        await page.goto(url,{waitUntil:'domcontentloaded'});
        run.device=await page.evaluate(()=>({ua:navigator.userAgent,width:innerWidth,height:innerHeight,dpr:devicePixelRatio,
          cores:navigator.hardwareConcurrency,deviceMemory:navigator.deviceMemory}));
        const readBytes=()=>requests.reduce((n,item)=>n+item.bodyBytes,0);
        if(launch){
          if(phone){
            await page.waitForFunction(()=>document.body.dataset.uiState==='mobile');
            run.mobile=await page.evaluate(async()=>{
              const img=document.getElementById('mobile-scenery');
              await img.decode();
              return {ms:performance.now(),game:!!window.__everwild,backdrop:img.naturalWidth,
                copyLink:!!document.querySelector('#copy-desktop-link')};
            });
            run.bodyBytes=readBytes();
            assert(!run.mobile.game&&run.mobile.copyLink&&!run.errors.length);
          }else{
            await launchVisit(page,run,frames,readBytes,skip);
            verifyMode(gameMode,run.ready);
            verifyMode(gameMode,run.drive);
          }
          run.requests=requests.slice();save();
          console.log('Launch',cache,run.bodyBytes,run.mobile??run.launch);
          if(!phone&&process.env.BENCH_JOURNEY==='1'){
            const {verifyModeJourney}=await import('./journey-browser.mjs');
            run.journey=await verifyModeJourney(page);
            console.log('Journey',run.journey);
            save();
            assert.deepEqual(run.errors,[]);
          }
          await page.close();continue;
        }
        await page.waitForFunction(()=>{
          if(document.body.dataset.uiState==='error') throw Error('Game initialization failed');
          if(!window.__everwild || window.__everwild.snapshot().paused) return false;
          window.benchReady=performance.now();
          window.__everwild.stopNativeLoop();
          return true;
        },null,{polling:100});
        if(scenario==='arrival'){
          // Rehearsal at station 6/59, 240 metres before Greywater.
          await page.evaluate(()=>{__everwild.relocateCounty('greywater-coast/part-88-2',6/59);});
        }
        if(gaze)await page.evaluate(angles=>__everwild.look(...angles),gaze);
        run.ready=await page.evaluate(()=>{
          const s=__everwild.snapshot(),r=__everwild.rendererInfo();
          const timings=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')]
            .filter(e=>new URL(e.name).origin===location.origin);
          return {ms:window.benchReady,frame:s.frames,position:s.position,seed:s.seed,mode:s.camera.mode,gameMode:s.mode,
            opening:!!document.querySelector('.recollection'),ending:!!document.querySelector('.afterimage'),
            renderer:r,weather:s.weather.weatherAmount,wetness:s.weather.wetness,quality:s.quality,scene:s.sceneQuality,
            pixels:[document.querySelector('#game canvas').width,document.querySelector('#game canvas').height],
            memory:s.memory,heapBytes:performance.memory?.usedJSHeapSize,render:s.render,
            timing:{count:timings.length,overflow:!!window.timingOverflow,reportedBytes:timings.reduce((n,e)=>n+e.transferSize,0),
              zeroTransfer:timings.filter(e=>!e.transferSize).length}};
        });
        verifyMode(gameMode,run.ready);
        run.requests=requests.slice();
        run.bodyBytes=run.requests.reduce((n,e)=>n+e.bodyBytes,0);
        console.log('Ready',cache,run.ready.ms,run.bodyBytes,run.ready.mode,run.ready.renderer.adapter);save();
        assert.equal(run.ready.renderer.backend,'WebGPU');
        if (!software) assert(hardwareAdapter(run.ready.renderer.adapter),
          'Hardware run needs a confirmed non-fallback WebGPU adapter');
        if (new URL(url).searchParams.get('narrative')==='0') assert(!run.ready.opening && !run.ready.ending);
        await page.keyboard.press('Shift'); // unlock normal game audio
        run.inputs=[];
        const start=await page.evaluate(()=>{
          window.benchFrames=[];
          window.benchCuts=[];
          const initial=__everwild.startNativeLoop();
          let mode=initial.camera.mode;
          // The game's C handler switches mounts immediately. Record a cut
          // only when the camera actually changed, on its first new frame.
          window.addEventListener('keydown',e=>{
            if(e.code!=='KeyC')return;
            const s=__everwild.snapshot();
            if(mode===s.camera.mode)return;
            window.benchCuts.push({frame:s.frames+1,from:mode,to:s.camera.mode});
            mode=s.camera.mode;
          });
          return initial.frames;
        });
        // Drain the bounded 360-frame ring in batches. Never fill a dropped
        // interval by synthesising frames, even on a fast monitor.
        const collect=async target=>page.waitForFunction(({target,start,software})=>{
          const captured=window.benchFrames;
          // Each trace() clones the ring. On a foreground GPU, defer the
          // next read until enough rAFs could have submitted this batch.
          if(!software && window.benchWait>0){window.benchWait--;return false;}
          let last=captured.at(-1)?.frame??start;
          for(const row of __everwild.nativeTrace().frames){
            if(row.frame<=last)continue;
            if(row.frame!==last+1)throw Error('Native trace overflow or discontinuity');
            captured.push(row);last=row.frame;
          }
          window.benchWait=Math.min(120,target-captured.length-1);
          return captured.length>=target;
        },{target,start,software},{polling:software?200:'raf',timeout:Math.max(300000,target*100)});
        let held='';
        for(const [at,keys] of instructions){
          if(at)await collect(at);
          for(const k of held)if(!keys.includes(k))await page.keyboard.up(k===' '?'Space':k);
          for(const k of keys)if(!held.includes(k))await page.keyboard.down(k===' '?'Space':k);
          held=keys;
          run.inputs.push({at,keys,actual:await page.evaluate(()=>__everwild.nativeTrace().frames.at(-1)?.frame??0).then(f=>f?f-start:0)});
        }
        await collect(frames);
        run.drive=await page.evaluate(()=>{
          const s=__everwild.stopNativeLoop(),m=__everwild.motionSnapshot();
          const resources=__everwild.renderResources();
          return {frames:window.benchFrames,cuts:window.benchCuts,position:s.position,speed:s.speed,hidden:document.hidden,mode:s.camera.mode,gameMode:s.mode,
            renderer:__everwild.rendererInfo(),memory:s.memory,heapBytes:performance.memory?.usedJSHeapSize,
            recovery:m.recovery,streaming:m.streaming,streamingDiagnostics:__everwild.streamingDiagnostics(),
            sourceBufferBytes:resources.sourceBufferBytes,sceneTextures:resources.textures.length,quality:s.quality,scene:s.sceneQuality,
            audio:s.audio.status,render:s.render,weather:s.weather.weatherAmount,wetness:s.weather.wetness,
            pixels:[document.querySelector('#game canvas').width,document.querySelector('#game canvas').height]};
        });
        for(const k of held)await page.keyboard.up(k===' '?'Space':k);
        const drive=run.drive;
        drive.extraFrames=drive.frames.length-frames;
        drive.frames.length=frames;
        drive.segments=phases(drive.frames,drive.cuts);
        drive.metres=Math.hypot(...[0,2].map(k=>drive.frames.at(-1).position[k]-run.ready.position[k]));
        drive.sampleEnd=drive.frames.at(-1).position;
        drive.intervalMs=stats(drive.frames.map(f=>f.elapsedMs));
        drive.callbackMs=stats(drive.frames.map(f=>f.callbackMs));
        verifyMode(gameMode,drive);
        drive.tracePhaseFields=drive.frames.every(f=>typeof f.transitioning==='boolean'&&
          (gameMode==='free'?f.storyPhase===undefined:f.storyPhase!==undefined));
        run.afterReadyRequests=requests.slice(run.requests.length);
        console.log('Drive',cache,drive.metres,drive.intervalMs,run.errors);save();
        assert(!drive.hidden && !drive.renderer.lost && !drive.renderer.errors.length && !run.errors.length);
        assert(!drive.recovery.pending && !drive.recovery.count && drive.metres>0);
        await page.close();
      }
      await context.close();
    }
    report.completed=true;
  } catch (error) {
    report.failure=error.stack;
    throw error;
  } finally {
    save();
    await browser?.close();
    server.close();
  }
}
