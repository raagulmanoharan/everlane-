// Exercise the uninstrumented production bundle with an empty browser profile.
// npm run build && node tools/patrol/smoke.cjs   (requires WebGPU Chromium)
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
  const {preview}=await import('vite');
  const server=await preview({preview:{host:'127.0.0.1',port:5726}});
  const origin=process.env.GAME_ORIGIN||'http://127.0.0.1:'+server.httpServer.address().port;
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
      env:{...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'},
      args:['--disable-gpu-watchdog','--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface']});
    const page=await browser.newPage({viewport:{width:704,height:396}});
    page.setDefaultTimeout(480000);
    const errors=[],loads=[];
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
    page.on('request',r=>{const path=new URL(r.url()).pathname;if(/assets\/(patrol\/|ignition\.mp3)/.test(path))loads.push(path)});
    page.on('response',r=>{if(r.status()>=400)console.warn('Request',r.status(),r.url().slice(0,100))});
    const key=k=>page.keyboard.press(k);
    const visit=async(query="")=>{
      await page.goto(origin+'/'+query,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>['playing','error'].includes(document.body.dataset.uiState));
      assert.equal(await page.evaluate(()=>document.body.dataset.uiState),'playing');
    };
    const marker=()=>page.evaluate(()=>localStorage.getItem('everwild.crosstown.v1'));
    const snap=()=>page.evaluate(()=>{
      const {frames,paused,position,camera,cockpit,audio,recovery,speed}=window.__everwild.snapshot();
      return {frames,paused,position,mode:camera.mode,rpm:cockpit.rpm,book:cockpit.caretaker.logOpen,active:audio.running,speed,recoveries:recovery.count};
    });
    const nextFrame=async()=>{
      const s=await snap();
      await page.waitForFunction(n=>window.__everwild.snapshot().frames>n,s.frames,{polling:360});
      return snap();
    };
    await visit();
    const before=await snap();
    console.log('Ready',before);
    assert.equal(await page.locator('.patrol-film').count(),1);
    await page.waitForSelector('.patrol-film[data-shot]');
    await key('w');await key('e');await key('c');
    assert.equal(await marker(),'played');
    assert.equal((await snap()).mode,'third-person');
    await key('Escape');
    await page.waitForSelector('.patrol-film',{state:'detached'});
    const after=await nextFrame();
    console.log('Skipped',after);
    assert.ok(after.rpm>450&&!after.paused&&after.mode==='third-person'&&after.recoveries===0);
    assert.ok(Math.hypot(...after.position.map((x,i)=>x-before.position[i]))<.5);
    assert.equal(loads.filter(p=>p.includes('ignition.mp3')).length,0);
    await key('l');
    assert.equal((await snap()).book,true);
    await key('Escape');
    assert.equal((await snap()).book,false);
    await key('y');
    assert.ok(await page.evaluate(()=>!!document.querySelector('.patrol-call span')?.textContent));
    await key('e');
    const off=await nextFrame();console.log('Parked',off);
    assert.equal(off.rpm,0);
    await key('e');
    await page.waitForFunction(()=>window.__everwild.snapshot().cockpit.rpm>450,null,{polling:400});
    assert.equal(loads.filter(p=>p.includes('ignition.mp3')).length,1);
    await key('Escape');
    await page.locator('.pause-tabs [data-menu-action=game]').click();
    assert.equal(await page.locator('a[href="?opening=replay"]').count(),0);
    await page.locator('.resume-drive').click();
    assert.equal((await snap()).paused,false);
    console.log('Resumed',await nextFrame(),loads);
    assert.equal(loads.filter(p=>p.includes('ignition.mp3')).length,1);
    loads.length=0;
    await visit();
    assert.equal(await marker(),'played');
    await page.waitForFunction(()=>document.querySelector('.patrol-film video')?.currentTime>.25);
    await page.locator('.patrol-film').click({position:{x:60,y:90}});
    assert.ok((await snap()).mode==='third-person');
    await page.waitForSelector('.patrol-film[data-shot="11"]');
    assert.equal(loads.filter(p=>p.includes('ignition.mp3')).length,1);
    const still=await snap();
    await page.waitForSelector('.patrol-film',{state:'detached'});
    const complete=await nextFrame();
    assert.ok(!complete.paused&&complete.rpm>450&&complete.mode==='third-person');
    assert.ok(Math.hypot(...complete.position.map((x,i)=>x-still.position[i]))<.5);
    assert.equal(loads.filter(p=>p.includes('ignition.mp3')).length,1);
    console.log('Natural handoff',complete,loads);
    await page.keyboard.down('w');
    await page.waitForFunction(()=>Math.abs(window.__everwild.snapshot().speed)>.45,null,{polling:310});
    await page.keyboard.up('w');
    console.log('Driving',await snap());
    loads.length=0;
    await visit('?opening=0');
    assert.equal(await page.locator('.patrol-film').count(),0);
    assert.equal(loads.filter(p=>p.includes('/patrol/')).length,0);
    console.log('Direct drive',await nextFrame());
    assert.deepEqual(errors,[]);
  }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
