// Optional WebKit integration run with real WebGL draws on a game build.
// Playwright's iPhone profile exercises layout and input, not iOS device limits.
const {webkit,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
  const {preview}=await import('vite');
  const app=await preview({build:{outDir:process.env.GAME_DIST||'dist-game'},preview:{host:'127.0.0.1',port:0}});
  const browser=await webkit.launch({headless:true,executablePath:process.env.WEBKIT_BIN||undefined});
  fs.mkdirSync('artifacts/iphone-webkit',{recursive:true});
  const watch=process.argv.includes('--watch');
  const out='artifacts/iphone-webkit/'+(watch?'full-opening':'webkit');
  const report={opening:watch?'full':'skipped',engine:'WebKit '+browser.version(),profile:'iPhone 13 landscape',actions:[],images:{},voices:[],errors:[]};
  const {PHONE_PIXELS}=await import('../src/performance-policy.js');
  const save=()=>fs.writeFileSync(out+'.json',JSON.stringify(report,null,2)+'\n');
  const page=await browser.newPage({...devices['iPhone 13 landscape'],viewport:{width:844,height:390},deviceScaleFactor:3});
  page.setDefaultTimeout(480000);
  // Read a screenshot of the composited view rather than the GL backbuffer
  // (it may be cleared after presentation). Exclude the HUD at the edges.
  const shot=async name=>{
    const data=await page.screenshot({path:out+'-'+name+'.jpg',type:'jpeg',quality:92,scale:'css'});
    const pixels=await page.evaluate(async url=>{
      const image=new Image();image.src=url;await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=96;canvas.height=48;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(image,image.width*.25,image.height*.25,image.width*.5,image.height*.5,0,0,96,48);
      const d=ctx.getImageData(0,0,96,48).data;
      let sum=0,sum2=0;
      for(let i=0;i<d.length;i+=4){
        const v=(d[i]+d[i+1]+d[i+2])/3;
        sum+=v;sum2+=v*v;
      }
      const mean=sum/(96*48);
      return {mean,deviation:Math.sqrt(Math.max(0,sum2/(96*48)-mean*mean))};
    },'data:image/jpeg;base64,'+data.toString('base64'));
    report.images[name]=pixels;save();
    assert(pixels.mean>5&&pixels.deviation>2,'Missing or flat scene at '+name);
  };
  const err=t=>{console.log(t.slice(0,360));report.errors.push(t.slice(0,250));save()};
  page.on('pageerror',e=>err(e.name+' '+e.message+' '+e.stack));
  page.on('crash',()=>err('Tab crashed'));
  page.on('console',m=>{if(m.type()==='error')err(m.text());else if(m.text().startsWith('stage '))console.log(m.text());});
  page.on('response',res=>{if(res.status()>=400)err(res.status()+' '+new URL(res.url()).pathname)});
  page.on('request',req=>{
    const name=new URL(req.url()).pathname;
    if(name.startsWith('/audio/story-v6/'))report.voices.push(name);
  });
  await page.addInitScript(()=>{
    let prev;
    setInterval(()=>{
      const stage=document.querySelector('#loading-stage')?.textContent.split('…')[0]||document.body?.dataset.uiState;
      if(prev!==stage)console.log('stage '+(prev=stage)+' '+Math.round(performance.now()))
    },200);
  });
  const capture=async name=>{
    const s=await page.evaluate(()=>{
      const s=window.__everwild.snapshot(),canvas=document.getElementById('mobile-surface');
      return {buffer:[canvas.width,canvas.height],viewport:s.viewport,frames:s.frames,safe:s.safeGraphics,backend:s.post.backend,mode:s.mode,speed:s.speed,position:s.position,
        ...s.post.presentation,engine:s.audio.engine?.status,context:s.audio.context,graphics:s.memory.total,sceneTier:s.sceneQuality.tier,ratio:s.quality.ratio,chunks:s.chunks,touch:!document.querySelector('.touch-drive').hidden};
    });
    console.log(name,s.frames,s.safe,s.backend,s.speed,s.engine,s.graphics);report.actions.push({name,...s});save();return s;
  };
  try{
    await page.goto('http://127.0.0.1:'+app.httpServer.address().port+'/');
    await page.waitForSelector('#loading',{state:'detached'});
    assert(await page.locator('#error').isHidden(),'startup failed');
    await page.waitForTimeout(1100);
    await page.tap('.menu-navigation [data-menu-action=drive]');
    await page.waitForSelector('.recollection-skip');
    if(!watch)await page.tap('.recollection-skip');
    else await page.waitForSelector('.recollection-skip',{state:'hidden'});
    await page.tap('.story-ignition');
    await page.waitForSelector('[data-touch-key=gas]');
    page.setDefaultTimeout(150000);
    await page.waitForFunction(()=>window.__everwild.snapshot().frames>=12,null,{polling:400});
    const first=await capture('start');
    assert(first.safe&&first.backend==='WebGL2');
    assert(first.buffer[0]*first.buffer[1]>520000);
    if(watch)assert(new Set(report.voices).size>=15,'Missed opening speech requests');
    assert.equal(first.engine,'running');
    assert.equal(first.context,'running');
    await shot('start');
    const box=await page.locator('[data-touch-key=gas]').boundingBox();
    await page.touchscreen.tap(box.x+box.width/2,box.y+5);
    for(const speed of [10,30,50]){
      await page.waitForFunction(goal=>window.__everwild.snapshot().speed>goal, speed,{polling:500});
      const s=await capture('drive-'+speed);
      assert.deepEqual(s.storagePixels,first.storagePixels);assert(s.frames>first.frames&&s.touch);
    }
    await shot('drive');
    await page.tap('[data-touch-action=map]');
    await page.waitForSelector('.resume-drive');
    await page.tap('.resume-drive');
    await page.waitForSelector('[data-touch-key=gas]');
    const resumed=await capture('returned');
    assert(resumed.touch);
    assert.deepEqual(resumed.buffer,first.buffer);
    // Simulate a changing browser toolbar followed by a rotation. No
    // navigator fields, renderer calls or in-game state are overridden.
    await page.evaluate(()=>{
      const canvas=document.getElementById('mobile-surface');
      window.surfaceResets=0;
      new MutationObserver(records=>window.surfaceResets+=records.length).observe(canvas,{attributeFilter:['width','height']});
    });
    for(const [name,width,height] of [['toolbar',844,342],['portrait',390,844],['landscape',844,390]]){
      const previous=report.actions.at(-1).frames;
      await page.setViewportSize({width,height});
      await page.waitForFunction(({width,height,previous})=>{
        const {frames,viewport}=window.__everwild.snapshot();
        const bounds=document.getElementById('mobile-surface').getBoundingClientRect();
        return frames>previous+2&&viewport.width===Math.max(width,height)&&
          Math.abs(bounds.width-width)<1&&Math.abs(bounds.height-height)<1;
      },{width,height,previous},{polling:350});
      const s=await capture(name);
      assert(s.touch&&s.buffer[0]*s.buffer[1]<=PHONE_PIXELS+1000);
      assert.deepEqual(s.buffer,first.buffer,'Resizing the WebGL canvas blanks the scene');
      assert.deepEqual(s.storagePixels,first.storagePixels);
      await shot(name);
    }
    report.surfaceResets=await page.evaluate(()=>window.surfaceResets);
    assert.equal(report.surfaceResets,0,'Every size assignment clears WebGL, including same-value writes');
    assert.deepEqual(report.errors,[]);
    report.passed=true;
  }catch(e){await shot('problem').catch(()=>{});throw e;}
  finally{save();await browser.close();await new Promise(r=>app.httpServer.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
