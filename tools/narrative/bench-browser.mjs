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

function serve(files, log) {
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
function stats(values) {
  const sorted=values.slice().sort((a,b)=>a-b),q=p=>sorted[Math.ceil(p*values.length)-1];
  return {count:values.length,p50:q(.50),p95:q(.95),p99:q(.99),max:q(1),over50:values.filter(x=>x>50).length};
}

export async function benchmark({files,output,label}) {
  const software=process.env.BENCH_HARDWARE !== '1';
  const frames=Number(process.env.BENCH_FRAMES ?? (software?4:240));
  const repeat=Number(process.env.BENCH_PAIRS ?? (software?1:3));
  assert(Number.isInteger(frames) && frames>1 && frames<=350 && Number.isInteger(repeat) && repeat>0);
  const viewport=software ? {width:480,height:270} : {width:1280,height:720};
  const query=process.env.BENCH_QUERY ?? 'qa=1&route=keeper&weather=rain&stream-trace=1';
  const visits=process.env.BENCH_COLD_ONLY==='1' ? ['cold'] : ['cold','warm'];
  const report = {label,software,viewport,dpr:1,query,frames,repeat,visits,
    scope:'Game-mode build on localhost. HTTP body bytes served through first observed unpaused QA scene. No network shaping. Software timings are diagnostic only.',runs:[]};
  const save=()=>writeFileSync(resolve(output,'browser.json'), JSON.stringify(report,null,2)+'\n');
  let requests=[];
  const server=serve(files,r=>requests.push(r));
  await new Promise((go,fail)=>server.once('error',fail).listen(0,'127.0.0.1',go));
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
    browser=await chromium.launch({headless:software,env,args,
      executablePath:process.env.CHROMIUM_PATH ?? (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
    report.browser=browser.version();
    const url='http://127.0.0.1:'+server.address().port+'/?'+query;
    for (let i=0;i<repeat;i++) {
      const context=await browser.newContext({viewport,deviceScaleFactor:report.dpr});
      for (const cache of visits) {
        requests=[];
        const run={pair:i+1,cache,errors:[]};
        report.runs.push(run);save();
        const page=await context.newPage();
        page.setDefaultTimeout(300000);
        page.on('pageerror',e=>run.errors.push(e.message));
        page.on('response',r=>{if(r.status()>=400)run.errors.push(r.status()+' '+r.url().slice(0,200));});
        page.on('console',m=>{if(m.type()==='error') console.warn(m.text().slice(0,220));});
        await page.addInitScript(()=>{
          performance.setResourceTimingBufferSize(4096);
          performance.addEventListener('resourcetimingbufferfull',()=>window.timingOverflow=true);
          // Identical fresh game state in both visits. Retain the HTTP cache.
          localStorage.clear();
        });
        console.log('Boot',i+1,cache);
        await page.goto(url,{waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>{
          if(document.body.dataset.uiState==='error') throw Error('Game initialization failed');
          if(!window.__everwild || window.__everwild.snapshot().paused) return false;
          window.benchReady=performance.now();
          window.__everwild.stopNativeLoop();
          return true;
        },null,{polling:100});
        run.ready=await page.evaluate(()=>{
          const s=__everwild.snapshot(),r=__everwild.rendererInfo();
          const timings=[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')]
            .filter(e=>new URL(e.name).origin===location.origin);
          return {ms:window.benchReady,frame:s.frames,position:s.position,seed:s.seed,mode:s.camera.mode,
            opening:!!document.querySelector('.recollection'),ending:!!document.querySelector('.afterimage'),
            renderer:r,weather:s.weather.weatherAmount,wetness:s.weather.wetness,quality:s.quality,scene:s.sceneQuality,
            pixels:[document.querySelector('#game canvas').width,document.querySelector('#game canvas').height],
            memory:s.memory,heapBytes:performance.memory?.usedJSHeapSize,render:s.render,
            timing:{count:timings.length,overflow:!!window.timingOverflow,reportedBytes:timings.reduce((n,e)=>n+e.transferSize,0),
              zeroTransfer:timings.filter(e=>!e.transferSize).length}};
        });
        run.requests=requests.slice();
        run.bodyBytes=run.requests.reduce((n,e)=>n+e.bodyBytes,0);
        console.log('Ready',cache,run.ready.ms,run.bodyBytes,run.ready.mode,run.ready.renderer.adapter);save();
        assert.equal(run.ready.renderer.backend,'WebGPU');
        if (!software) assert(run.ready.renderer.adapter?.isFallbackAdapter===false,
          'Hardware run needs a confirmed non-fallback WebGPU adapter');
        if (new URL(url).searchParams.get('narrative')==='0') assert(!run.ready.opening && !run.ready.ending);
        await page.keyboard.press('Shift'); // unlock normal game audio
        await page.evaluate(()=>{__everwild.startNativeLoop();});
        await page.keyboard.down('w');
        await page.waitForFunction(n=>__everwild.nativeTrace().frames.length>=n,frames,{polling:software?200:'raf'});
        run.drive=await page.evaluate(()=>{
          const s=__everwild.stopNativeLoop(),m=__everwild.motionSnapshot();
          const trace=__everwild.nativeTrace(),resources=__everwild.renderResources();
          return {frames:trace.frames,position:s.position,speed:s.speed,hidden:document.hidden,mode:s.camera.mode,
            renderer:__everwild.rendererInfo(),memory:s.memory,heapBytes:performance.memory?.usedJSHeapSize,
            recovery:m.recovery,streaming:m.streaming,streamingDiagnostics:__everwild.streamingDiagnostics(),
            sourceBufferBytes:resources.sourceBufferBytes,sceneTextures:resources.textures.length,quality:s.quality,scene:s.sceneQuality,
            audio:s.audio.status,render:s.render,weather:s.weather.weatherAmount,
            pixels:[document.querySelector('#game canvas').width,document.querySelector('#game canvas').height]};
        });
        await page.keyboard.up('w');
        const drive=run.drive;
        drive.intervalMs=stats(drive.frames.map(f=>f.elapsedMs));
        drive.callbackMs=stats(drive.frames.map(f=>f.callbackMs));
        drive.metres=Math.hypot(...[0,2].map(k=>drive.position[k]-run.ready.position[k]));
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
