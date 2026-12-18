/** Run after npm run build:game. Normal compiled game with real input. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const dir='artifacts/homecoming';
(async()=>{
  const {preview}=await import('vite');
  const server=await preview({mode:'game',build:{outDir:'dist-game'},preview:{host:'127.0.0.1',port:5794}});
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
      env:{...process.env,VK_ICD_FILENAMES:'/usr/lib/chromium/vk_swiftshader_icd.json'},
      args:['--disable-gpu-watchdog','--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=vulkan','--use-vulkan=swiftshader']});
    const page=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:.65});
    const errors=[],requests=[];
    fs.mkdirSync(dir,{recursive:true});page.setDefaultTimeout(420000);
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
    page.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),r.url().slice(0,140));});
    page.on('request',r=>{if(r.url().includes('/homecoming/'))requests.push(r.url().split('/').pop());});
    page.on('console',m=>{if(m.type()==='error'||m.text().includes('West Reach:'))console.log(m.text().slice(0,220));});
    const snap=()=>page.evaluate(()=>{
      const s=window.__everwild.snapshot();
      return {position:s.position,prop:s.photography.propPosition,mode:s.camera.mode,paused:s.paused,story:s.homecoming,frames:s.frames,errors:window.__everwild.rendererInfo?.()?.errors??[]};
    });
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?encounter=homecoming&stop=1',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!window.__everwild||document.body.dataset.uiState==='error');
    assert.ok(await page.evaluate(()=>!!window.__everwild));
    await page.keyboard.press('Shift');
    const start=await snap();console.log('Started',JSON.stringify(start));
    assert.equal(start.paused,false);assert.equal(start.mode,'third-person');assert.equal(start.story.figure.visible,true);
    assert.ok(start.prop[2]>.6,'Camera must be on the rear bench');
    await page.keyboard.press('p');
    await page.waitForFunction(()=>window.__everwild.snapshot().photography.active);
    await page.keyboard.press('p');
    await page.waitForFunction(()=>!window.__everwild.snapshot().photography.active);
    await page.keyboard.press('m');
    await page.waitForFunction(()=>window.__everwild.snapshot().paused);
    const labels=await page.evaluate(()=>{
      const found=[];
      for(let i=0;i<48;i++){
        const name=document.querySelector('.chart-browser .place-name').textContent;
        if(found.includes(name))break;
        found.push(name);document.querySelector('button[data-map=next]').click();
      }
      return found;
    });
    console.log('Map',labels.join(', '));
    assert.ok(labels.includes('Dunwich')&&labels.includes('West Reach Tunnel'));
    await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__everwild.snapshot().paused);
    await page.waitForFunction(()=>['approach','entry','riding'].includes(window.__everwild.snapshot().homecoming.phase));
    const board=await snap();console.log('Boarding',JSON.stringify(board));
    assert.equal(board.story.error,null);assert.equal(board.errors.length,0);
    assert.equal(errors.length,0);assert.ok(requests.includes('west-reach.glb'));
    await page.screenshot({path:dir+'/production.jpg',quality:94,timeout:90000});
    fs.writeFileSync(dir+'/production.json',JSON.stringify({start,labels,board,requests,errors},null,2));
  }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
