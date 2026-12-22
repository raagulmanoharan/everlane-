// Exercise the production game on a touch viewport. No keyboard, synthetic
// simulation steps, renderer replacements or controller pairing. To check a
// protected build use --remote and pass its address on stdin, never in logs.
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');

async function drive() {
  const gl=process.argv.includes('--gl'),story=process.argv.includes('--journey');
  const remote=process.argv.includes('--remote');
  const folder='artifacts/phone-driving/'+[remote?'preview':'local',gl?'gl':'gpu',story?'story':'free'].join('-');
  fs.mkdirSync(folder,{recursive:true});
  const {preview}=await import('vite');
  const build=remote?null:await preview({build:{outDir:process.env.GAME_DIST||'dist-game'},preview:{host:'127.0.0.1',port:0}});
  const url=new URL(remote?fs.readFileSync(0,'utf8').trim():'http://127.0.0.1:'+build.httpServer.address().port);
  if(!story)for(const [name,value] of Object.entries({qa:1,mode:'free',menu:1,view:'chase',route:'greywater'}))url.searchParams.set(name,value);
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    env:{...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'},
    args:['--no-sandbox','--disable-gpu-watchdog','--enable-unsafe-swiftshader','--enable-precise-memory-info','--disable-background-networking',
      ...(gl?['--use-angle=swiftshader']:['--enable-unsafe-webgpu','--enable-features=Vulkan','--use-angle=vulkan','--use-vulkan=swiftshader'])]});
  try {
    const actions=[],issues=[];
    const page=await browser.newPage({...devices[gl?'iPhone 13 landscape':'Pixel 7 landscape'],viewport:{width:844,height:390},deviceScaleFactor:3});
    page.setDefaultTimeout(360000);
    page.on('pageerror',e=>issues.push(e.name));
    page.on('response',r=>{if(r.status()>=400)issues.push([r.status(),new URL(r.url()).pathname]);});
    page.on('console',msg=>{if(msg.type()==='error')issues.push(msg.text().split('https:')[0].slice(0,170));});
    if(process.env.PHONE_PROGRESS){
      page.on('console',m=>{if(m.text().startsWith('stage '))console.log(m.text());});
      await page.addInitScript(()=>{
        let last;
        new MutationObserver(()=>{
          const stage=document.querySelector('#loading-stage')?.textContent;
          if(stage&&stage!==last){
            last=stage;
            console.log('stage '+Math.round(performance.now())+' '+stage);
          }
        }).observe(document,{subtree:true,childList:true});
      });
    }
    await page.addInitScript(gl=>{
      performance.setResourceTimingBufferSize(1600);
      if(gl)Object.defineProperty(navigator,'gpu',{value:undefined});
    },gl);
    const save=()=>fs.writeFileSync(folder+'/report.json',JSON.stringify({actions,issues},null,2));
    const wait=fn=>page.waitForFunction(fn,null,{polling:240});
    const capture=async name=>{
      const data=await page.evaluate(()=>{
        const app=window.__everwild,s=app.snapshot(),el=document.querySelector('.touch-drive');
        return {ms:Math.round(performance.now()),mode:s.mode,backend:app.rendererInfo?.().backend??s.post.backend,profile:s.renderProfile,
          frames:s.frames,paused:s.paused,position:s.position,speed:s.speed,view:s.camera.mode,ui:document.body.dataset.uiState,
          lens:s.post.lens,touch:!!el&&!el.hidden,audio:s.audio.status,foley:s.audio.foley,rain:s.audio.weather?.recording,engine:s.audio.engine?.status,keys:[...document.querySelectorAll('[data-touch-key][aria-pressed=true]')].map(k=>k.dataset.touchKey),
          triangles:s.render.triangles,calls:s.render.calls,tracked:s.memory.total,post:s.post.fullResolutionTargets,
          requests:performance.getEntriesByType('resource').reduce((total,v)=>total+v.encodedBodySize,0)};
      });
      actions.push({name,...data});save();
      console.log(name,data.ms,data.backend,data.frames,data.speed,data.view,data.keys,issues.length);
      return data;
    };
    const point=async(selector,id=1)=>{
      const box=await page.locator(selector).boundingBox();
      assert(box&&box.width>0&&box.height>0,selector);
      return {x:box.x+box.width/2,y:box.y+box.height/2,id};
    };
    const tap=async selector=>{
      if(process.env.PHONE_PROGRESS)console.log("tap",selector);
      await page.waitForSelector(selector,{state:'visible'});
      await page.locator(selector).scrollIntoViewIfNeeded();
      const {x,y}=await point(selector);
      await page.touchscreen.tap(x,y);
    };
    const nextFrame=async from=>page.waitForFunction(n=>window.__everwild.snapshot().frames>n,from,{polling:250});
    const shot=async name=>page.screenshot({path:folder+'/'+name+'.jpg',type:'jpeg',quality:92,scale:'css'});
    const result=await page.goto(url.href,{waitUntil:'domcontentloaded'});
    assert.equal(result.status(),200);
    await wait(()=>!!window.__everwild||!document.getElementById('error')?.hidden||document.body.dataset.uiState==='mobile');
    assert(await page.evaluate(()=>!!window.__everwild),'Game failed to boot');
    const menu=await capture('menu');
    assert.equal(menu.profile,'mobile');
    assert.equal(menu.backend,gl?'WebGL2':'WebGPU');
    assert.equal(menu.mode,story?'elsewhere':'free');
    await page.waitForSelector('#loading',{state:'detached'});
    await page.waitForSelector('.storm-active video.rolling');
    assert(await page.evaluate(()=>document.querySelector('.storm-scene video').currentSrc.endsWith('greywater-rain-mobile.mp4')));
    await tap('.storm-sound');
    assert.equal(await page.locator('.storm-sound').getAttribute('aria-pressed'),'true');
    if(process.env.PHONE_SHOTS)await shot('menu');
    await tap('.menu-navigation [data-menu-action='+(story?'drive':'free')+']');
    if(story){await tap('.recollection-skip');await tap('.story-ignition');}
    await page.waitForSelector('[data-touch-key=gas]',{state:'visible'});
    await page.waitForSelector('.storm-scene',{state:'detached'});
    const first=await capture('drive');
    assert.deepEqual(await page.locator('[data-touch-action]').evaluateAll(els=>els.map(e=>e.dataset.touchAction)),['map','settings']);
    assert.equal(await page.locator('.tools button:visible, [data-touch-key=boost]').count(),0);
    await tap('[data-touch-action=settings]');
    if(process.env.PHONE_SHOTS){
      await page.locator('.car-settings').waitFor({state:'visible'});
      await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{}))));
      await shot('settings');
    }
    const speaker=page.locator('[data-car-action=sound]');
    await tap('[data-car-action=sound]');
    assert.equal(await speaker.locator('span').textContent(),'Unmute');
    await tap('[data-car-action=sound]');
    assert.equal(await speaker.locator('span').textContent(),'Mute');
    await tap('[data-car-action=lights]');
    await wait(()=>window.__everwild.snapshot().audio.foley?.switch===1);
    await page.waitForSelector('[data-touch-key=gas]',{state:'visible'});
    assert(!first.paused&&first.touch);
    const cdp=await page.context().newCDPSession(page);
    const gas=await point('[data-touch-key=gas]'),left=await point('[data-touch-key=left]',2);
    const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    await send('touchStart',[gas]);
    await wait(()=>window.__everwild.snapshot().speed>1);
    await send('touchStart',[gas,left]);
    await nextFrame(await page.evaluate(()=>window.__everwild.snapshot().frames));
    const run=await capture('steer');
    assert.deepEqual(run.keys.sort(),['gas','left']);
    assert(run.speed>0);
    assert(Number(await page.locator('.touch-trip span').last().textContent())>0);
    assert.notDeepEqual(first.position,run.position);
    if(process.env.PHONE_SHOTS){
      if(!story)await page.evaluate(()=>window.__everwild.stopNativeLoop());
      await shot('steer');
    }
    await send('touchEnd',[]);
    await wait(()=>document.querySelector('[data-touch-key=left]').getAttribute('aria-pressed')==='false');
    assert.equal(await page.locator('[data-touch-key=gas]').getAttribute('aria-pressed'),'true');
    if(process.env.PHONE_SHOTS&&!story){
      await page.evaluate(()=>window.__everwild.startNativeLoop());
      await nextFrame(await page.evaluate(()=>window.__everwild.snapshot().frames));
      const coast=await capture('hands-off');
      assert.deepEqual(coast.keys,['gas']);
      assert.notDeepEqual(run.position,coast.position);
      await shot('drive');
    }
    await tap('[data-touch-action=map]');
    await wait(()=>window.__everwild.snapshot().paused&&document.querySelector('.touch-drive').hidden);
    const map=await capture('map');
    assert.equal(map.keys.length,0);
    assert.equal(await page.locator('[data-touch-key=gas]').getAttribute('aria-pressed'),'false');
    if(process.env.PHONE_SHOTS)await shot('map');
    await tap('.resume-drive');
    await tap('[data-touch-action=settings]');
    await page.waitForSelector('.game-menu[data-context=pause][data-panel=settings]');
    assert(await page.locator('[data-car-action=lights]').isDisabled());
    await tap('[data-car-action=camera]');
    await nextFrame(await page.evaluate(()=>window.__everwild.snapshot().frames));
    const seat=await capture('seat');
    assert.equal(seat.view,'cockpit');
    assert(!seat.paused&&seat.touch);
    assert.equal(seat.keys.length,0);
    assert.equal(seat.audio,'running');
    assert.equal(seat.engine,'running');
    assert(seat.foley.ready && seat.foley.switch===2);
    assert(!seat.rain.fallback);
    if(process.env.PHONE_SHOTS&&!story){
      await page.evaluate(()=>window.__everwild.stopNativeLoop());
      await shot('seat');
    }
    save();
    assert.deepEqual(issues,[]);
  } finally {
    await browser.close();
    if(build)await new Promise(resolve=>build.httpServer.close(resolve));
  }
}
drive().catch(e=>{console.error(String(e).replace(/https?:\/\/\S+/g,'[preview]').slice(0,420));process.exitCode=1;});
