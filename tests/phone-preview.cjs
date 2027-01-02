// Local release smoke. Serve the preview build with its actual index.html.
// A bare URL is important here. Adding mode or qa would hide entry regressions.
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {resolve}=require('node:path');
async function run(){
  const {preview}=await import('vite');
  const out='artifacts/phone-preview';
  await fs.mkdir(out,{recursive:true});
  const server=await preview({build:{outDir:resolve(process.env.GAME_DIST||'dist-game')},preview:{host:'127.0.0.1',port:0}});
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
      env:{...process.env,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'},
      args:['--disable-background-networking','--disable-gpu-watchdog','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']});
    const p=await browser.newPage({...devices['iPhone 13 landscape'],viewport:{width:750,height:342}});
    p.setDefaultTimeout(420000);
    const issues=[];
    p.on('pageerror',e=>issues.push(e.message));
    p.on('response',r=>{if(r.status()>=400)issues.push([r.status(),new URL(r.url()).pathname]);});
    await p.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}));
    await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/',{waitUntil:'domcontentloaded'});
    assert(!new URL(p.url()).searchParams.has('graphics'));
    await p.waitForFunction(()=>!!window.__everwild?.snapshot||document.body.dataset.uiState==='error');
    async function capture(label){
      const data=await p.evaluate(()=>{
        const s=window.__everwild.snapshot(),c=document.querySelector('#game canvas');
        return {ui:document.body.dataset.uiState,mode:s.mode,profile:s.renderProfile,recovery:s.recoveryGraphics,
          canvas:[c.width,c.height],post:s.post.presentation,kph:s.speed,position:s.position,calls:s.render.calls,tracked:s.memory.total};
      });
      assert.equal(data.ui,'playing');
      assert.equal(data.mode,'free');
      assert.equal(data.profile,'mobile');
      assert.equal(data.recovery,false);
      assert.deepEqual(data.canvas,data.post.storagePixels);
      assert.match(data.post.method,/two-frame/);
      await p.screenshot({path:out+'/'+label+'.jpg',quality:94,timeout:120000});
      return data;
    }
    const start=await capture('start');
    assert(start.canvas[0]>=1080);
    const gas=await p.locator('[data-touch-key=gas]').boundingBox();
    const cdp=await p.context().newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x+gas.width/2,y:gas.y+gas.height/2}]});
    await p.waitForFunction(()=>window.__everwild.snapshot().speed>10,null,{timeout:110000});
    const drive=await capture('drive');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.deepEqual(start.canvas,drive.canvas);
    assert.notDeepEqual(start.position,drive.position);
    await fs.writeFile(out+'/run.json',JSON.stringify({start,drive,issues},null,2));
    assert.deepEqual(issues,[]);
    console.log('Phone preview passed',start.canvas,drive.kph);
  }finally{await browser?.close();server.httpServer.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
