// Run against VITE_STORY_QA=1 builds. No scene or ignition overrides.
const {chromium,devices}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const course=process.argv.includes('--road');
const pass=process.argv.includes('--pass')||process.env.IGNORE||false;
const reel=!!process.env.REEL;
const replay=process.argv.includes('--replay');
const probe=(course&&!process.env.WATCH_OPENING)||process.argv.includes('--skip');
const out=process.env.OUT||'artifacts/v6/'+(course?pass?'ignored':'accepted':probe?'skip':'opening');
const report={errors:[],audio:[],frames:[]};
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const {CAST_VERSION}=await import('../src/narrative/v6-lines.js');
  report.cast=CAST_VERSION;
  const {preview}=await import('vite');
  const local=await preview({build:{outDir:process.env.GAME_DIST||'dist-game'},preview:{host:'127.0.0.1',port:0}});
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    env:{...process.env,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'},
    args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-watchdog','--enable-unsafe-swiftshader',
      '--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']});
  try{
    const page=await browser.newPage({...devices['iPhone 13 landscape'],viewport:{width:844,height:390},deviceScaleFactor:2});
    page.setDefaultTimeout(420000);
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
        await page.tap(selector);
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
      const state=await snapshot();report.frames.push({id,...state});
      if(reel)fs.appendFileSync(out+'/frames.ndjson',JSON.stringify({id,at:state.elapsed,t:state.film?.time,phase:state.rider,speed:state.speed,subtitle:state.voice.caption})+'\n');
      console.log(id,state.film?.time,state.subtitle,state.speed,state.engine,state.elapsed);
      if(process.env.NO_SHOTS||process.env.MARKS&&!new RegExp(process.env.MARKS).test(id))return;
      await page.screenshot({path:out+'/'+id+'.jpg',type:'jpeg',quality:91,scale:'css',timeout:60000});
    }
    await page.goto(home+'?qa=1&menu=1&opening=1&view=chase'+(course?'&roadTest=1':''));
    await page.waitForFunction(()=>window.__everwild?.narrative&&!document.querySelector('#loading'));
    if(course)await page.waitForFunction(()=>window.__everwild?.roadTest);
    console.log('ready');
    if(await page.locator('.storm-sound').isVisible())await page.tap('.storm-sound');
    await page.tap('.menu-navigation [data-menu-action=drive]');
    await page.waitForSelector('.recollection-skip');
    if(probe)await page.tap('.recollection-skip');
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
    else for(const [id,time] of Object.entries({interview:2,drops:11,car:16,pane:25,road:33,title:41})){
      await page.waitForFunction(t=>__everwild.patrol().film.time>=t,time);
      await capture(id);
    }
    await page.waitForSelector('.story-ignition');
    await capture('key');
    assert.equal(report.frames.at(-1).off,true);
    await page.tap('.story-ignition');
    await page.waitForFunction(()=>__everwild.patrol().engineTime>2);
    await page.keyboard.down('w');
    await page.waitForFunction(()=>__everwild.snapshot().speed>3);
    await page.keyboard.up('w');
    await capture('drive');
    const last=report.frames.at(-1);
    assert.equal(last.off,false);
    assert(last.speed>0);
    if(course){
      await page.evaluate(()=>__everwild.stopNativeLoop());
      const end=Number(process.env.END_AT||1200);
      if(process.env.SECTION){
        const [seconds,km]=process.env.SECTION.split(',').map(Number);
        report.section=await page.evaluate(([s,k])=>__everwild.roadTest.section(s,k),[seconds,km]);
      }
      report.trace=[];
      const speed=Number(process.env.KPH||55);
      const coastSpeed=Number(process.env.COAST_KPH||speed);
      report.profile={coastSpeed,speed,stopAt:Number(process.env.STOP_AT||0),noRaster:!!process.env.NO_SHOTS};
      let step,limit=0;
      do {
        const kph=(step?.at??0)<530?coastSpeed:speed;
        step=await page.evaluate(args=>__everwild.roadTest.run(args),{pass,end,samples:reel,limit:kph,pauseAt:Number(process.env.STOP_AT||0)});
        report.trace.push(step);
        if(step.log.length||step.mark||step.at>limit){
          console.log(Math.round(step.at), step.km.toFixed(1),step.mark||'-',step.rider,step.log.map(l=>l.line||l.rider).join(','));
          limit=step.at+45;
        }
        if(step.mark&&!process.env.NO_SHOTS&&(!process.env.MARKS||new RegExp(process.env.MARKS).test(step.mark))){
          await page.evaluate(id=>__everwild.roadTest.draw(id),step.mark);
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
          report.secondIgnition=process.env.KEY_RETURN?'keyboard':'touch';
          if(process.env.KEY_RETURN)await page.keyboard.press('e');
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
    report.passed=true;
  }finally{
    fs.writeFileSync(out+'/result.json',JSON.stringify(report,null,2)+'\n');
    await browser.close();local.httpServer.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
