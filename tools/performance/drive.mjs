// Repeatable, serial production-browser trials. Each trial gets empty storage.
// Local launches are development measurements, never physical-device passes.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync,readdirSync,readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {evaluate} from './report.mjs';
import {deviceClass,failures,routes,summarize} from './gates.mjs';
const {chromium,devices}=createRequire(import.meta.url)('playwright');
const {values:o,positionals:[url]}=parseArgs({allowPositionals:true,options:{
  against:{type:'string'},out:{type:'string',default:'artifacts/performance/drive-'+Date.now()},
  routes:{type:'string',default:'opening,forest,bridge,mountain'},profiles:{type:'string'},
  repeat:{type:'string',default:'3'},seconds:{type:'string',default:'6'},
  export:{type:'boolean'},mode:{type:'string',default:'timing'},cdp:{type:'string'},device:{type:'string'}
}});
const connected=!!o.cdp,kind=o.mode,repeat=Number(o.repeat),duration=Number(o.seconds);
const profiles=(o.profiles??(connected?'native':'mobile,desktop')).split(',');
const scenarios=o.routes.split(',');
if(!url||!Number.isInteger(repeat)||repeat<1||!(duration>=3&&duration<=30)||
  !['parity','timing','profile'].includes(kind)||o.against&&kind!=='timing'||
  profiles.some(p=>!(connected?['native']:['mobile','desktop']).includes(p))||
  scenarios.some(key=>!Object.hasOwn(routes,key)))throw Error('Invalid benchmark options. See tools/performance/README.md');
mkdirSync(o.out,{recursive:true});
if(readdirSync(o.out).length)throw Error('Choose an empty results directory');
const save=(name,data)=>writeFileSync(o.out+'/'+name,JSON.stringify(data,null,2)+'\n');
const report={kind,repeat,paired:!!o.against,expected:scenarios.length*profiles.length*repeat*(o.against?2:1),complete:false,runs:[],comparisons:[],errors:[]};
const checkpoint=()=>save('summary.json',report);
async function trial(base,route,layout,id){
  const mobile=layout==='mobile';
  const browser=connected?await chromium.connectOverCDP(o.cdp):await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--enable-unsafe-swiftshader','--disable-gpu-watchdog','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl-egl']
  });
  try{
    const context=await browser.newContext(connected?{viewport:null}:{
      ...mobile?devices['iPhone 13 landscape']:{},
      viewport:mobile?{width:844,height:390}:{width:1024,height:576},deviceScaleFactor:1
    });
    try{
      const page=await context.newPage(),errors=[];
      page.setDefaultTimeout(180000);
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(/Shader Error|GL_INVALID|INVALID_OPERATION|WebGPU validation:|Unable to load Everwild/.test(m.text()))errors.push(m.text().slice(0,300));});
      await page.addInitScript(()=>{
        window.shaderTimes=[];
        for(const [proto,name] of [[window.WebGL2RenderingContext?.prototype,'linkProgram'],
          [window.GPUDevice?.prototype,'createRenderPipeline'],[window.GPUDevice?.prototype,'createRenderPipelineAsync']]){
          if(!proto?.[name])continue;
          const fn=proto[name];
          proto[name]=function(...args){
            const start=performance.now();
            try{return fn.apply(this,args);}
            finally{window.shaderTimes.push({name,start,callMs:performance.now()-start});}
          };
        }
      });
      const path=new URL(base);
      if([...path.searchParams.keys()].some(key=>!['stats','time','renderer','view'].includes(key)))
        throw Error('Supply the game URL without scenario overrides');
      for(const [key,val] of Object.entries({...routes[route],stats:'1'}))path.searchParams.set(key,val);
      await page.goto(path.href,{waitUntil:'domcontentloaded'});
      const button='.menu-navigation [data-menu-action="drive"]';
      await page.waitForFunction(s=>window.__everwild&&document.querySelector(s),button);
      await page.locator(button).click();
      await page.waitForFunction(()=>document.body.dataset.uiState==='playing');
      const ready=await page.evaluate(()=>{
        const api=window.__everwild,s=api.snapshot();
        const gl=api.driveMetrics().backend==='WebGL2'?document.querySelector('#game canvas')?.getContext('webgl2'):null;
        const ext=gl?.getExtension('WEBGL_debug_renderer_info');
        return {playingMs:performance.now(),profile:document.documentElement.dataset.device,
          viewport:[innerWidth,innerHeight,devicePixelRatio],start:s.position.map(Math.round),seed:s.seed,
          renderProfile:s.renderProfile,safe:s.safeGraphics,reduced:s.recoveryGraphics,weather:s.weather.rainIntensity,
          build:performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname).find(n=>/\/main-.*\.js$/.test(n)),
          adapter:api.driveProbe?.adapter()??{backend:api.driveMetrics().backend,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null},
          probe:!!api.driveProbe,initial:s.post.presentation};
      });
      if(!connected&&ready.profile!==layout)throw Error('Unexpected device profile');
      if(!ready.probe&&kind!=='timing')throw Error('Missing diagnostic hooks');
      const cpu=kind==='profile'?await context.newCDPSession(page):null;
      if(cpu){await cpu.send('Profiler.enable');await cpu.send('Profiler.start');}
      await page.keyboard.down('ArrowUp');
      const sample=await page.evaluate(async({duration,kind})=>{
        const api=window.__everwild,probe=api.driveProbe,compares=[];
        if(kind!=='parity')probe?.start(kind==='profile');
        const begin=performance.now();
        if(kind==='parity'){
          for(const threshold of [0,20,50]){
            while(api.driveMetrics().speed<threshold&&performance.now()-begin<18000)await new Promise(r=>setTimeout(r,150));
            if(api.driveMetrics().speed<threshold)throw Error('Did not reach comparison speed '+threshold);
            let timer;
            const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('No render after parity request')),20000);});
            try{compares.push(await Promise.race([probe.compare(),timeout]));}finally{clearTimeout(timer);}
          }
        }else await new Promise(r=>setTimeout(r,duration*1000));
        const frames=kind==='parity'?null:probe?.stop();
        const drive=api.driveMetrics(),s=api.snapshot();
        return {frames,compares,drive,end:s.position,visible:!document.hidden,
          memory:s.memory,tier:s.sceneQuality?.tier,presentation:s.post.presentation,shaders:window.shaderTimes,
          visibility:s.post.streetVisibility,watchMs:performance.now()-begin};
      },{duration,kind});
      await page.keyboard.up('ArrowUp');
      if(cpu)save(id+'.cpuprofile',(await cpu.send('Profiler.stop')).profile);
      const {frames,drive,shaders,...end}=sample;
      save(id+'.json',{drive,frames,shaders});
      await page.screenshot({path:o.out+'/'+id+'.jpg',quality:95});
      // Compare the same game submission clock on old and new builds. The
      // separate callback trace is also retained for phase diagnosis.
      const callback=frames?.trace.length>1?summarize(frames.trace):null;
      const wrapped=drive.intervals>drive.samples;
      if(wrapped&&!callback&&kind==='timing')throw Error('Timing window exceeded legacy buffer. Shorten --seconds');
      const pacing=wrapped&&callback?callback:{...drive,fps:drive.submittedFPS};
      const metrics=kind==='parity'?null:{clock:wrapped?'callback':'submission',fps:pacing.fps,p50:pacing.p50,p95:pacing.p95,p99:pacing.p99,
        over100:pacing.over100,samples:pacing.samples,elapsedMs:pacing.elapsedMs,
        callbackP95:callback?.callbackP95??null,
        trianglesP50:callback?.trianglesP50??null,
        callsP50:callback?.callsP50??null,skipped:drive.queue.skipped};
      if(o.export&&id.endsWith('-candidate')){
        await page.keyboard.press('Escape');
        await page.locator('.pause-tabs [data-menu-action="settings"]').click({timeout:15000});
        const saved=page.waitForEvent('download',{timeout:15000});
        await page.getByRole('button',{name:'Save drive report'}).click({timeout:15000});
        const item=await saved;
        const file=o.out+'/'+id+'-device.json';
        await item.saveAs(file);
        const receipt=JSON.parse(readFileSync(file,'utf8'));
        if(receipt.build!==ready.build||receipt.renderProfile!==ready.renderProfile||
          !(receipt.drive.samples>0)||receipt.adapter.backend!==drive.backend)throw Error('Invalid saved report');
      }
      const run={id,route,kind,connected,physicalDevice:o.device||null,duration,browser:browser.version(),...ready,...end,
        deviceClass:deviceClass(ready.adapter),errors,metrics,gpu:frames?.gpu,pipelines:frames?.pipelines,failed:drive.queue.failed,
        lateGround:drive.lateGround,moved:end.visible&&drive.speed>5&&Math.hypot(end.end[0]-ready.start[0],end.end[2]-ready.start[2])>2,
        speed:drive.speed,links:shaders.filter(e=>e.start>=ready.playingMs)};
      run.failures=failures(run);
      return run;
    }finally{await context.close();}
  }finally{await browser.close();}
}
for(const route of scenarios)for(const layout of profiles){
  for(let i=1;i<=repeat;i++){
    const order=o.against?['reference','candidate']:['candidate'];
    if(i%2===0)order.reverse();
    for(const version of order){
      const id=[route,layout,i,version].join('-');
      try{
        const run=await trial(version==='reference'?o.against:url,route,layout,id);
        report.runs.push(run);
        console.log(id,run.deviceClass,run.metrics?.fps?.toFixed(2),run.metrics?.p95,run.failures);
      }catch(error){report.errors.push({id,message:error.message});console.error(id,error.message);}
      checkpoint();
    }
  }
}
report.complete=true;
const evaluated=evaluate(report);
save('summary.json',evaluated);
for(const row of evaluated.comparisons)console.log(row.scene,row.regressed?'regression':row.insufficient?'insufficient samples':'within tolerance',row.changes);
process.exitCode=evaluated.exitCode;
