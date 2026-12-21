const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');

(async()=>{
  const {preview,createServer}=await import('vite');
  const built=process.env.GAME_URL?null:await preview({build:{outDir:process.env.GAME_DIST||'dist'},preview:{host:'127.0.0.1',port:0}});
  const base=process.env.GAME_URL||`http://127.0.0.1:${built.httpServer.address().port}`;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
  const errors=[],checks=[];let signal,dev;
  fs.mkdirSync('artifacts/mobile-entry',{recursive:true});
  const imagePath='/assets/ui/mobile-night.jpg';
  const mobileArtwork=new Set([imagePath,'/assets/ui/fonts/cormorant-garamond-latin.woff2']);
  const engine=url=>/\/src\/main\.js|\/assets\/main-[\w-]+\.js|botanical|\.glb(?:\?|$)|\.wasm(?:\?|$)/.test(url)||(/\/assets\/ui\//.test(url)&&!mobileArtwork.has(new URL(url).pathname));
  try{
    // Verify both direct launch paths before exercising the fallback screen.
    for (const backend of ['webgpu','webgl2','retry','interrupted','iphone-webgl']){
      const page=await browser.newPage({...devices[backend==='iphone-webgl'?'iPhone 13':'Pixel 7'],ignoreHTTPSErrors:!!process.env.GAME_URL});
      await page.addInitScript(backend=>{
        Object.defineProperty(navigator,'gpu',{value:backend!=='webgl2'?{}:undefined});
        if(backend==='interrupted')sessionStorage.setItem('elsewhere.drive.active.v1','1');
        if(backend==='retry')sessionStorage.setItem('elsewhere.phone.webgl-retry','1');
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){
          if(type==='webgl2')return {getExtension:name=>name==='EXT_color_buffer_half_float'};
          return get.call(this,type,...args);
        };
      },backend);
      const requests=[];
      page.on('request',r=>requests.push(r.url()));
      await page.route(/\/(?:assets\/main-[\w-]+|src\/main)\.js(?:\?.*)?$/,r=>r.fulfill({contentType:'application/javascript',body:'window.__phoneEntry = true;'}));
      await page.goto(base+'/?mode=free&route=greywater');
      await page.waitForFunction(()=>window.__phoneEntry);
      assert.equal(await page.locator('#mobile-entry').count(),0);
      assert.equal(await page.locator('#mobile-surface').count(),backend==='webgpu'?0:1);
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.device),'mobile');
      assert(!requests.some(url=>new URL(url).pathname===imagePath));
      checks.push(backend+' phone enters the game and keeps the shared address');
      assert.equal(new URL(page.url()).search,'?mode=free&route=greywater');
      await page.close();
    }
    for(const [name,device,ipad] of [
      ['iphone',devices['iPhone 13']],['android',devices['Pixel 7']],
      ['iphone-landscape',devices['iPhone 13 landscape']],
      ['ipad-desktop',{...devices['iPad Pro 11'],userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'},true],
    ]){
      const context=await browser.newContext({...device,ignoreHTTPSErrors:!!process.env.GAME_URL});
      await context.addInitScript(ipad=>{
        Object.defineProperty(navigator,'gpu',{value:undefined});
        window.__webglRequests=0;
        HTMLMediaElement.prototype.play=()=>{throw Error('Still backdrop must not use a media player');};
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){if(/webgl/i.test(type)){window.__webglRequests++;return null;}return get.call(this,type,...args);};
        if(ipad){Object.defineProperty(navigator,'platform',{get:()=> 'MacIntel'});Object.defineProperty(navigator,'maxTouchPoints',{get:()=>5});}
        window.__copied=null;Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.__copied=text;}}});
      },!!ipad);
      const p=await context.newPage(),requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
      await p.route('**/*',r=>engine(r.request().url())?r.abort():r.continue());
      const url=base+'/?seed=shared-world&destination=keeper_pier';
      await p.goto(url,{waitUntil:'networkidle'});
      assert(await p.locator('#mobile-entry').isVisible());assert.equal(await p.locator('#app').count(),0);
      assert.equal(await p.evaluate(()=>window.__webglRequests),1);assert(!requests.some(engine),name+' requested a game asset');
      assert(requests.some(url=>new URL(url).pathname===imagePath),name+' is missing the high-resolution still');
      await p.waitForFunction(()=>{const image=document.getElementById('mobile-scenery');return image.complete&&image.naturalWidth>=2560&&image.naturalHeight>=1600;});
      assert.equal(await p.locator('#mobile-entry video,#mobile-motion').count(),0);
      assert.equal(await p.locator('#mobile-entry button').count(),1);
      assert(!(await p.locator('#mobile-entry').innerText()).includes('controller'));
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflows');
      await p.screenshot({path:`artifacts/mobile-entry/${name}.png`,scale:'css'});
      if(name==='iphone'){
        const before=await p.screenshot({scale:'css'});
        await new Promise(resolve=>setTimeout(resolve,700));
        assert(before.equals(await p.screenshot({scale:'css'})),'Backdrop must stay still');
      }
      await p.click('#copy-desktop-link');assert.equal(await p.evaluate(()=>window.__copied),url,'copied links preserve world and destination');
      await p.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('denied');};});await p.click('#copy-desktop-link');
      assert(await p.locator('#desktop-link').isVisible());assert.equal(await p.locator('#desktop-link').inputValue(),url);
      checks.push(`${name}: high-resolution night still loads without player controls or WebGL; shared link and clipboard fallback work`);await context.close();
    }
    for(const fallback of ['reduced-motion','data-saver','image-error']){
      const context=await browser.newContext({...devices['iPhone 13'],reducedMotion:fallback==='reduced-motion'?'reduce':'no-preference',ignoreHTTPSErrors:!!process.env.GAME_URL});
      await context.addInitScript(fallback=>{
        Object.defineProperty(navigator,'gpu',{value:undefined});
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args);};
        if(fallback==='data-saver')Object.defineProperty(navigator,'connection',{value:{saveData:true,addEventListener(){}}});
      },fallback);
      const p=await context.newPage(),requests=[];p.on('request',r=>requests.push(r.url()));p.on('pageerror',e=>errors.push(e.message));
      if(fallback==='image-error')await p.route('**/mobile-night.jpg',r=>r.abort());
      await p.goto(base,{waitUntil:'networkidle'});
      assert(await p.locator('#mobile-entry').isVisible());assert.equal(await p.locator('#mobile-motion').count(),0);
      if(fallback==='image-error')assert(await p.locator('#mobile-scenery').isHidden());
      else await p.waitForFunction(()=>document.getElementById('mobile-scenery').naturalWidth>=2560);
      assert(!requests.some(engine));checks.push(`${fallback}: readable landing page, no engine`);await context.close();
    }
    for(const [name,settings] of [['narrow-desktop',{viewport:{width:390,height:844}}],['touch-laptop',{viewport:{width:1280,height:800},hasTouch:true,userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36'}]]){
      const p=await browser.newPage({...settings,ignoreHTTPSErrors:!!process.env.GAME_URL});
      const requests=[];p.on('request',r=>requests.push(r.url()));
      await p.route(/\/assets\/main-[\w-]+\.js(?:\?.*)?$/,r=>r.fulfill({contentType:'application/javascript',body:'window.__desktopEntry = true;'}));
      await p.goto(base);await p.waitForFunction(()=>window.__desktopEntry===true);
      assert.equal(await p.locator('#mobile-entry').count(),0);assert(await p.locator('#app').isVisible());assert(!requests.some(url=>new URL(url).pathname===imagePath));await p.close();checks.push(`${name}: desktop entry remains available, no mobile image download`);
    }
    const phone=await browser.newPage({...devices['iPhone 13'],ignoreHTTPSErrors:!!process.env.GAME_URL});const phoneRequests=[];
    phone.on('request',r=>phoneRequests.push(r.url()));phone.on('pageerror',e=>errors.push(e.message));
    await phone.goto(base+'/controller.html',{waitUntil:'networkidle'});assert(await phone.locator('#controller-page').isVisible());
    assert.equal(await phone.locator('#mobile-entry').count(),0);assert(!phoneRequests.some(engine));assert(!phoneRequests.some(url=>new URL(url).pathname===imagePath));await phone.close();checks.push('controller URLs bypass the desktop notice and load no game engine or landing image');
    if(!process.env.GAME_URL){
      const {PeerServer}=require('peer');await new Promise(resolve=>PeerServer({port:0,host:'127.0.0.1',path:'/peerjs'},s=>{signal=s;resolve();}));
      process.env.VITE_PEER_HOST='127.0.0.1';process.env.VITE_PEER_PORT=String(signal.address().port);process.env.VITE_PEER_PATH='/peerjs';process.env.VITE_PEER_SECURE='false';
      dev=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});await dev.listen();
      const p=await browser.newPage({viewport:{width:960,height:700}});p.on('pageerror',e=>errors.push(e.message));
      await p.goto(`http://127.0.0.1:${dev.httpServer.address().port}/tests/fixtures/phone-host.html`);await p.click('#pair');await p.waitForSelector('[data-qr]:not([hidden])');
      assert.equal(await p.locator('#phone-pair-title').innerText(),'Use your phone as a controller');
      assert.equal(await p.locator('.phone-pairing small,.phone-pair-note').count(),0);assert(await p.locator('[data-message]').isHidden());
      assert((await p.locator('.phone-pairing').innerText()).includes('Scan the QR code. Keep both devices on the same Wi-Fi.'));
      await p.screenshot({path:'artifacts/mobile-entry/pairing.png'});await p.keyboard.press('Escape');assert(await p.locator('.phone-pairing').isHidden());
      await p.evaluate(()=>__phoneHarness.host.dispose());await p.close();checks.push('real signalling generates QR with concise pairing text, no eyebrow or duplicate status');
    }
    assert.deepEqual(errors,[]);const report={passed:true,checks,errors};fs.writeFileSync('artifacts/mobile-entry/results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
  }finally{await browser.close();await dev?.close();signal?.close();await new Promise(resolve=>built?built.httpServer.close(resolve):resolve());}
})().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1);});
