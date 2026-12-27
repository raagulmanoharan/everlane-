// Run against VITE_STORY_QA=1 builds. No scene or ignition overrides.
const {chromium,devices}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const course=process.argv.includes('--road');
const desktop=process.argv.includes('--desktop');
const studies=process.argv.includes('--study-opening');
if(studies)assert(desktop&&course,'Use --desktop --road --study-opening for timed stills');
const pass=process.argv.includes('--pass')||process.env.IGNORE||false;
const reel=!!process.env.REEL;
const replay=process.argv.includes('--replay');
const probe=(course&&!desktop&&!process.env.WATCH_OPENING)||process.argv.includes('--skip');
const out=process.env.OUT||'artifacts/v6/'+(desktop?'desktop-':'')+(course?pass?'ignored':'accepted':probe?'skip':'opening');
const marks=new RegExp(process.env.MARKS||'.');
const selected=id=>!process.env.NO_SHOTS&&marks.test(id);
const report={errors:[],audio:[],frames:[]};
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const {CAST_VERSION,LINES}=await import('../src/narrative/v6-lines.js');
  report.cast=CAST_VERSION;
  const [width,height]=(process.env.DESKTOP_SIZE||'1600x900').split('x').map(Number);
  if(desktop){
    assert(!process.env.NO_SHOTS,'Desktop review requires real WebGPU draws');
    assert(Number.isInteger(width)&&Number.isInteger(height)&&width>height&&height>=720&&width*height<=1920*1080,
      'Use a native desktop size such as DESKTOP_SIZE=1920x1080');
    report.shots=[];
    report.openingClock=studies?'stepped':'native';
  }
  // Same software Vulkan path as the WebGPU headlamp test. This changes
  // the adapter only. The desktop build still owns the whole render chain.
  const icd='/usr/lib/chromium/vk_swiftshader_icd.json';
  const swift=desktop&&fs.existsSync(icd)&&!process.env.VK_ICD_FILENAMES;
  const {preview}=await import('vite');
  const local=await preview({build:{outDir:process.env.GAME_DIST||'dist-game'},preview:{host:'127.0.0.1',port:0}});
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    env:desktop?(swift?{...process.env,VK_ICD_FILENAMES:icd}:process.env):{...process.env,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'},
    args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-watchdog','--enable-unsafe-swiftshader',
      ...(desktop?['--enable-unsafe-webgpu','--enable-features=Vulkan',
        ...(swift?['--use-angle=vulkan','--use-vulkan=swiftshader']:[])]:
        ['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist'])]});
  try{
    const page=await browser.newPage(desktop?
      {viewport:{width,height},screen:{width,height},deviceScaleFactor:1,isMobile:false,hasTouch:false}:
      {...devices['iPhone 13 landscape'],viewport:{width:844,height:390},deviceScaleFactor:2});
    const activate=selector=>desktop?page.click(selector):page.tap(selector);
    const ignite=selector=>desktop?page.keyboard.press('e'):page.tap(selector);
    async function checkDesktop(settled=false){
      const d=await page.evaluate(async wait=>{
        const canvas=document.querySelector('#game > canvas');
        // Wait only at a paused capture boundary. The opening and throttle
        // run on the native clock and must keep their normal frame queue.
        if(wait){
          await canvas.getContext('webgpu').getConfiguration?.()?.device.queue.onSubmittedWorkDone();
          // A finished queue can still leave the previous swapchain image
          // on the page. Wait through the compositor's next presentation.
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        }
        const s=__everwild.snapshot();
        return {device:document.documentElement.dataset.device,touch:navigator.maxTouchPoints,
          renderProfile:s.renderProfile,safeGraphics:s.safeGraphics,recoveryGraphics:s.recoveryGraphics,
          viewport:s.viewport,canvas:[canvas.width,canvas.height],renderer:__everwild.rendererInfo(),
          tier:s.sceneQuality.name,post:s.post.enabled,presentation:s.post.presentation,draws:s.render.calls};
      },settled);
      assert.equal(d.device,'desktop');
      assert.equal(d.touch,0);
      assert.equal(d.renderProfile,'desktop');
      assert.equal(d.safeGraphics,false);
      assert.equal(d.recoveryGraphics,false);
      assert.equal(d.renderer.backend,'WebGPU');
      assert.equal(d.renderer.lost,null);
      assert.deepEqual(d.renderer.errors,[]);
      assert(d.draws>0&&d.post&&['balanced','full'].includes(d.tier),JSON.stringify(d));
      assert.deepEqual(d.viewport,{width,height});
      for(const size of [d.canvas,d.presentation.outputPixels,d.presentation.scenePixels])assert.deepEqual(size,[width,height]);
      return d;
    }
    page.setDefaultTimeout(desktop?900000:420000);
    page.on('pageerror',e=>{report.errors.push(e.message);if(report.errors.length<4)console.error(e.stack?.slice(0,450));});
    page.on('response',r=>{if(r.url().includes('/audio/story-v6/'))report.audio.push([r.url().split('/').pop(),r.status()]);});
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,120));});
    if(process.env.NO_SHOTS)await page.addInitScript(()=>{
      const gl=WebGL2RenderingContext.prototype,ext=gl.getExtension;
      gl.getExtension=function(key){
        const e=ext.call(this,key);
        if(key==='WEBGL_multi_draw'&&e)for(const k of ['multiDrawElementsWEBGL','multiDrawArraysWEBGL','multiDrawArraysInstancedWEBGL','multiDrawElementsInstancedWEBGL'])e[k]=()=>{};
        return e;
      };
      for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements','blitFramebuffer','clear','generateMipmap','clearBufferfv','clearBufferiv'])gl[k]=()=>{};
    });
    const home='http://127.0.0.1:'+local.httpServer.address().port+'/';
    if(replay){
      // Real, uninstrumented game build. Re-open a watched story from the
      // title screen before an engine session or parked replay exists.
      const {INTRO_KEY}=await import('../src/narrative/flags.js');
      await page.addInitScript(key=>localStorage.setItem('v6.'+key,'seen'),INTRO_KEY);
      await page.goto(home+'?menu=1&view=chase');
      await page.waitForFunction(()=>window.__everwild&&!document.querySelector('#loading'));
      assert(await page.evaluate(()=>!__everwild.narrative&&!__everwild.roadTest));
      page.setDefaultTimeout(50000);
      for(const selector of ['.menu-navigation [data-menu-action=settings]','[data-menu-action=replay-intro]',
        '.recollection-skip','.story-ignition']){
        console.log('Before',selector,await page.evaluate(s=>{
          const el=document.querySelector(s);
          return [document.body.dataset.uiState,el?.textContent,el?.disabled,el?.offsetWidth,el?.hidden];
        },selector));
        if(selector==='.story-ignition')await ignite(selector);
        else await activate(selector);
      }
      console.log('Key tapped');
      await page.keyboard.down('w');
      await page.waitForFunction(()=>__everwild.snapshot().speed>3);
      await page.keyboard.up('w');
      report.speed=await page.evaluate(()=>__everwild.snapshot().speed);
      assert.deepEqual(report.errors,[]);
      report.passed=true;
      return;
    }
    const snapshot=()=>page.evaluate(()=>{
      const e=window.__everwild,s=e.snapshot(),a=e.patrol(),n=e.narrative.inspect(),c=e.narrative.context();
      return {position:s.position,speed:s.speed,mode:s.mode,frames:s.frames,phase:n.phase,engine:a.engineTime,off:a.engineOff,film:a.film,elapsed:n.elapsed,rider:s.riderPhase,
        line:n.line,voice:c.sound,subtitle:document.querySelector('.story-voice')?.textContent,window:c.window,weather:s.weather.rainIntensity,completed:n.completed};
    });
    async function capture(id){
      const state={id,...await snapshot()};report.frames.push(state);
      if(reel)fs.appendFileSync(out+'/frames.ndjson',JSON.stringify({id,at:state.elapsed,t:state.film?.time,phase:state.rider,speed:state.speed,subtitle:state.voice.caption})+'\n');
      console.log(id,state.film?.time,state.subtitle,state.speed,state.engine,state.elapsed);
      if(!selected(id))return;
      if(desktop)state.graphics=await checkDesktop(studies||course&&!!report.trace);
      await page.screenshot({path:out+'/'+id+'.jpg',type:'jpeg',quality:desktop?96:91,scale:'css',timeout:desktop?900000:60000});
      if(desktop){
        report.shots.push(id+'.jpg');
        fs.writeFileSync(out+'/progress.json',JSON.stringify(report));
      }
    }
    await page.goto(home+'?qa=1&menu=1&opening=1&view=chase'+(course?'&roadTest=1':''));
    await page.waitForFunction(()=>{
      if(document.body.dataset.uiState==='error')throw Error(document.querySelector('#error').innerText);
      return window.__everwild?.narrative&&!document.querySelector('#loading');
    });
    if(course)await page.waitForFunction(()=>window.__everwild?.roadTest);
    if(desktop){
      report.desktop=await checkDesktop();
      console.log('desktop',report.desktop);
      // An accelerated batch can start and finish multiple lines. Observe
      // the actual caption writes, independently of audio prefetch order.
      await page.evaluate(()=>{
        window.surveyLines=[];
        new MutationObserver(records=>{
          for(const r of records)for(const n of r.addedNodes)window.surveyLines.push(n.textContent);
        }).observe(document.querySelector('.story-voice span'),{childList:true});
      });
    }
    console.log('ready');
    if(await page.locator('.storm-sound').isVisible())await activate('.storm-sound');
    if(desktop&&selected('menu'))await capture('menu');
    // At software frame rates the compositor may return the whole opening
    // late. Sample its real camera, using the QA-only forward film clock.
    if(studies)await page.evaluate(()=>__everwild.stopNativeLoop());
    await activate('.menu-navigation [data-menu-action=drive]');
    if(desktop&&!probe)await page.waitForFunction(()=>{
      const f=__everwild.patrol().film;
      return f.active&&!f.held||f.time===45;
    },null,{polling:40});
    else await page.waitForSelector('.recollection-skip');
    if(probe)await activate('.recollection-skip');
    else if(reel){
      let last=-1;
      while(true){
        const f=await page.evaluate(()=>__everwild.patrol().film);
        if(!f.active)break;
        if(f.time>=last+.67){
          await capture('intro-'+f.time.toFixed(2));
          last=f.time;
        }else await page.waitForTimeout(80);
      }
    }
    else for(const [id,time] of Object.entries({interview:2,drops:11,car:16,pane:25,road:33,title:desktop?42:41})){
      if(studies)await page.evaluate(async([t,draw])=>{
        // Allow prefetch and decoding to run between phrases. Advancing
        // several in one JS task cancels takes before the browser fetches them.
        const e=__everwild;
        for(let a=e.patrol().film.time+.15;a<t;a+=.15){
          e.roadTest.studyOpening(a,false);
          await new Promise(resolve=>setTimeout(resolve,20));
        }
        e.roadTest.studyOpening(t,draw);
      },[time,selected(id)]);
      else await page.waitForFunction(t=>__everwild.patrol().film.time>=t,time,{polling:40});
      await capture(id);
    }
    if(studies)await page.evaluate(draw=>__everwild.roadTest.studyOpening(45,draw),selected('key'));
    await page.waitForSelector('.story-ignition');
    await capture('key');
    assert.equal(report.frames.at(-1).off,true);
    if(studies&&process.argv.includes('--opening-only')){
      const lines=Object.values(LINES).filter(l=>l.id.startsWith('opening'));
      report.captions=await page.evaluate(()=>window.surveyLines);
      assert.deepEqual(report.captions,lines.map(line=>line.text));
      assert(report.shots.length>0);
      assert.deepEqual(new Set(report.audio.filter(([,status])=>status===200).map(([file])=>file)),
        new Set(lines.map(l=>l.file.split('/').pop())));
      assert.deepEqual(report.errors,[]);
      report.passed=true;
      return;
    }
    await ignite('.story-ignition');
    if(studies){
      await page.waitForFunction(()=>__everwild.roadTest.engine()&&__everwild.patrol().engineTime>2,null,{polling:50});
      await page.evaluate(()=>__everwild.startNativeLoop());
    }else await page.waitForFunction(()=>__everwild.patrol().engineTime>2);
    await page.keyboard.down('w');
    await page.waitForFunction(stop=>{
      if(__everwild.snapshot().speed<=3)return false;
      if(stop)__everwild.stopNativeLoop();
      return true;
    },desktop&&course,{polling:desktop?24:'raf'});
    await page.keyboard.up('w');
    if(desktop&&course)await checkDesktop(true);
    await capture('drive');
    const last=report.frames.at(-1);
    assert.equal(last.off,false);
    assert(last.speed>0);
    if(course){
      if(!desktop)await page.evaluate(()=>__everwild.stopNativeLoop());
      const end=Number(process.env.END_AT||(desktop?3600:1200));
      if(process.env.SECTION){
        const [seconds,km]=process.env.SECTION.split(',').map(Number);
        report.section=await page.evaluate(([s,k])=>__everwild.roadTest.section(s,k),[seconds,km]);
      }
      report.trace=[];
      const speed=Number(process.env.KPH||55);
      const full=desktop&&end>=3600&&!pass&&!report.section&&!probe;
      const coastSpeed=Number(process.env.COAST_KPH||(full?47.5:speed));
      report.profile={coastSpeed,speed,stopAt:Number(process.env.STOP_AT||(full?2520:0)),noRaster:!!process.env.NO_SHOTS};
      const charts=process.env.CHARTS?['departure','coast','town','field','heights','loss','return']:null;
      if(charts)report.charts={};
      let step,limit=0;
      do {
        const kph=(step?.at??0)<530?coastSpeed:speed;
        step=await page.evaluate(args=>__everwild.roadTest.run(args),{pass,end,samples:reel,limit:kph,pauseAt:report.profile.stopAt});
        report.trace.push(step);
        if(charts?.length){
          const t=step.at;
          const wanted=[t<165,step.completed.familiarity&&t<600,step.completed.house==='done'&&t<1450,
            step.completed.cinema==='done',step.completed.meridian==='done',
            step.mark==='loss05',step.phase==='continued'];
          if(wanted[7-charts.length]){
            const name=charts.shift(),data=await page.evaluate(()=>__everwild.roadTest.chartStudy());
            fs.writeFileSync(out+'/chart-'+name+'.json',JSON.stringify(data));
            report.charts[name]=[t,data.keys.length,Object.keys(data.story.memories.impressions??{})];
          }
        }
        if(step.log.length||step.mark||step.at>limit){
          console.log(Math.round(step.at), step.km.toFixed(1),step.mark||'-',step.rider,step.log.map(l=>l.line||l.rider).join(','));
          limit=step.at+45;
        }
        if(step.mark&&selected(step.mark)){
          // For the first view after native throttle, keep a same-tick copy
          // of the game surface as a cross-check against stale compositor frames.
          const raw=await page.evaluate(([id,readback])=>{
            __everwild.roadTest.draw(id);
            if(readback)return document.querySelector('#game > canvas').toDataURL('image/jpeg',.95).split(',')[1];
          },[step.mark,desktop&&step.mark==='window']);
          if(raw)fs.writeFileSync(out+'/window-surface.jpg',Buffer.from(raw,'base64'));
          await capture(step.mark);
        }
        if(step.rider==='loading')await page.waitForTimeout(70);
        if(step.mark==='black'){
          assert.equal(step.locked,true);
          await page.keyboard.press('m');
          assert.equal(await page.evaluate(()=>__everwild.ui().screen),'playing','map must stay closed during disconnect');
          assert(await page.evaluate(()=>__everwild.patrol().engineOff));
          assert.equal(await page.locator('.afterimage button').isVisible(),false);
          await page.keyboard.press('e');
          assert(await page.evaluate(()=>__everwild.patrol().engineOff));
        }
        if(step.mark==='second-key'){
          assert(step.ending.age>=8&&step.ending.age<10);
          report.secondIgnition=desktop||process.env.KEY_RETURN?'keyboard':'touch';
          if(report.secondIgnition==='keyboard')await page.keyboard.press('e');
          else await page.tap('.afterimage button');
          await page.waitForFunction(()=>!__everwild.patrol().engineOff&&__everwild.roadTest.engine());
        }
        if(step.phase==='continued'&&step.at>report.trace.find(s=>s.phase==='continued').at+8){
          const read=()=>page.evaluate(()=>{
            const e=window.__everwild, s=e.snapshot();
            return {ui:e.ui(),speed:s.speed,position:s.position,off:e.patrol().engineOff};
          });
          const before=await read();
          await page.keyboard.press('m');
          const open=await read();
          await page.keyboard.press('m');
          const back=await read();
          report.mapReturn={before,open,back};
          assert.equal(open.ui.panel,'map');
          assert.equal(open.ui.screen,'paused');
          assert.equal(back.ui.screen,'playing');
          assert.equal(back.off,false);
          assert.deepEqual(back.position,before.position,'map displaced the car');
          assert(before.speed>3&&back.speed>3,'driving speed must survive map handoff');
          break;
        }
        assert(step.seconds<end+260,'clock stopped');
        assert.deepEqual(report.errors,[]);
      }while(step.at<end);
      if(full){
        const {EVENTS}=await import('../src/narrative/v6-sequence.js');
        report.captions=await page.evaluate(()=>window.surveyLines);
        assert.deepEqual(step.completed,Object.fromEntries(EVENTS.map(e=>[e.id,'done'])));
        assert.deepEqual(report.captions,Object.values(LINES).map(line=>line.text),'missing or out-of-order narration');
        assert.deepEqual(new Set(report.audio.map(([file])=>file.split('.')[0])),new Set(Object.keys(LINES)));
        assert(report.mapReturn,'Missing continued drive');
      }
      if(end>=1200&&!report.section){
        const approaches=report.trace.flatMap(s=>s.log.filter(l=>l.automatic));
        // A focused test can end mid-way through the 30–40 minute window.
        // Require the approach as soon as boarding starts, even before exit.
        const entered=report.trace.some(t=>t.ride==='stranger');
        const expected=(end>=2400||entered?['photographer','stranger']:['photographer'])
          .filter(id=>pass!==true&&pass!==id);
        assert.deepEqual(approaches.map(l=>l.automatic),expected);
        for(const l of approaches)assert(l.kmh>3&&l.driverBrake===0,JSON.stringify(l));
      }
      if(end>=2400&&!report.section)assert.equal(step.completed.stranger,pass===true||pass==='stranger'?'missed':'done');
      if(end>=3600){
        assert.equal(step.phase,'continued');
        assert.equal(step.locked,false);
        assert.deepEqual(report.trace.filter(s=>['black','second-key','return','credits','continued'].includes(s.mark)).map(s=>s.mark),
          ['black','second-key','return','credits','continued']);
      }
      if(end>=1200&&!report.section){
        assert.equal(step.completed.window,'done');
        // Optional under V6. The fast coastal trace passes the strong
        // turns before 07:00, and must not claim the straight is a bend.
        if(process.env.EXPECT_BEND)assert.equal(step.completed.familiarity,process.env.EXPECT_BEND);
        else assert(['done','expired'].includes(step.completed.familiarity));
        if(step.completed.familiarity==='expired')assert(!report.trace.some(s=>s.mark==='bend'));
        assert.equal(step.completed.photographer,pass===true||pass==='photographer'?'missed':'done');
        if(pass===true||pass==='photographer')assert(!step.effects.echo);
        else assert(step.effects.echo-step.rides.photographer>=120);
      }
    }
    assert.deepEqual(report.errors,[]);
    for(const [file,status] of report.audio){
      assert.equal(status,200,file);
      assert(file.endsWith('.mp3?cast='+CAST_VERSION),file);
    }
    if(!probe&&!course)assert.equal(new Set(report.audio.filter(([,code])=>code===200).map(([id])=>id)).size,15);
    if(desktop)assert(report.shots.length,'MARKS matched no desktop screenshots');
    report.passed=true;
  }finally{
    fs.writeFileSync(out+'/result.json',JSON.stringify(report,null,2)+'\n');
    await browser.close();local.httpServer.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
