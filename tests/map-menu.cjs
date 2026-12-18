// GAME_URL may point at a production build or Vite. Requires Playwright
// with a WebGPU-capable Chromium. Use software Vulkan on headless Linux.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const host=process.env.GAME_URL||'http://127.0.0.1:5782';
const out=process.env.MAP_SHOTS||'artifacts/map/live';
fs.mkdirSync(out,{recursive:true});

(async()=>{
  const {mapElevation,project}=await import('../src/map-projection.js');
  const rise=mapElevation(fs.readFileSync('public/assets/relief/projection.bin'));
  const gpu='/usr/lib/chromium/vk_swiftshader_icd.json';
  const browser=await chromium.launch({
    headless:true,executablePath:process.env.CHROMIUM||(fs.existsSync(gpu)?'/usr/bin/chromium':undefined),
    env:fs.existsSync(gpu)?{...process.env,VK_ICD_FILENAMES:gpu}:process.env,
    args:fs.existsSync(gpu)?['--disable-gpu-watchdog','--enable-unsafe-webgpu','--enable-unsafe-swiftshader',
      '--enable-features=Vulkan','--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface']:[]
  });
  try{
    const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
    page.setDefaultTimeout(300000);
    const errors=[],loaded=new Set();
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    page.on('response',r=>{
      if(!r.url().includes('/assets/relief/'))return;
      if(!r.ok())errors.push(r.url());
      else loaded.add(r.url().split('/').pop());
    });
    await page.goto(host+'/?route=meridian&view=chase&qa&stream-trace',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__everwild?.mapState&&document.body.dataset.uiState==='playing');
    await page.evaluate(()=>window.__everwild.stopNativeLoop());
    const state=()=>page.evaluate(()=>window.__everwild.mapState());
    const press=k=>page.keyboard.press(k);
    const click=s=>page.locator(s).first().click({timeout:15000});
    const tab=k=>click('.pause-tabs [data-menu-action="'+k+'"]');
    const canvas=page.locator('.county-map canvas');
    const select=async(x,z)=>{
      const {view}=await state();
      const [u,v]=project({...view,rise},x,z);
      const rect=await canvas.boundingBox();
      await page.mouse.click(rect.x+u,rect.y+v);
      await page.mouse.move(50,20);
      await page.waitForTimeout(210);
    };
    const shot=async(name,assets=[])=>{
      for(let t=0;t<150&&assets.some(a=>!loaded.has(a));t++)await page.waitForTimeout(170);
      for(const asset of assets)assert(loaded.has(asset),asset+' did not load');
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      await page.waitForTimeout(680);
      await page.screenshot({path:out+'/'+name+'.png',timeout:90000});
      const {route,mode,models}=await state();
      console.log(name,{mode,models,route});
    };
    console.log('ready', (await state()).player);
    assert.equal(loaded.size,0,'Map data must be requested on first open');
    await press('Escape');
    await canvas.waitFor({state:'visible',timeout:18000});
    await page.setViewportSize({width:1440,height:900});
    await page.waitForFunction(()=>{
      const m=window.__everwild.mapState();
      return m.opened&&m.view.width===1440&&m.surveyReady&&m.models===12;
    });
    await shot('open',['county.webp','mist.webp','landmarks.webp','projection.bin']);
    const home=await state();
    assert.equal(home.focus,'north_observatory');
    const marker=page.locator('.chart-driver');
    assert.equal(await marker.textContent(),'You');
    assert.equal(await page.locator('[data-map="in"],[data-map="out"],[data-map="fit"]').count(),0);
    const verify=async(expected,active)=>{
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      const s=await state(),{player:p}=s;
      assert.equal(s.mode,'county');
      if(expected){
        assert.deepEqual(p,expected.player,'browsing moved the car');
        assert.deepEqual(s.view,expected.view,'browsing changed the framing');
      }
      const live=await page.evaluate(()=>window.__everwild.motionSnapshot().position);
      assert.deepEqual([p.x,p.y,p.z],live,'marker belongs to the actual vehicle');
      const [x,y]=project({...s.view,rise},p.x,p.z);
      const label=await marker.evaluate(el=>[parseFloat(el.style.left),parseFloat(el.style.top)]);
      assert(Math.hypot(label[0]-x,label[1]-y)<.01,'marker must stay at the projected car');
      const [r,g,b]=await canvas.evaluate((c,[u,v])=>Array.from(c.getContext('2d').getImageData(
        Math.round(u*c.width/c.clientWidth),Math.round(v*c.height/c.clientHeight),1,1).data),[x,y]);
      assert(r>215&&g>235&&b>235,'car centre remains visible on top of the route');
      if(active){
        assert.deepEqual(s.route?.origin,{x:p.x,y:p.y,z:p.z},'route starts at the vehicle');
        assert.equal(s.route.id,active);
      }
      return s;
    };
    await verify(home);
    await press('ArrowLeft');
    assert.equal((await state()).focus,'keeper_pier');
    await press('Enter');
    assert((await verify(home,'keeper_pier')).route.metres>65000);
    await click('[data-map="next"]');
    const browsing=await verify(home,'keeper_pier');
    assert.equal(browsing.focus,'north_observatory');
    await click('[data-map="visit"]');
    const route=(await verify(home,'north_observatory')).route;
    assert(Math.abs(route.metres-2140)<6);
    await shot('routed');
    // Keep the car parked throughout a complete circuit of the place switcher.
    const visited=[];
    for(let i=0;i<16;i++){
      await click('[data-map="next"]');
      const {focus}=await verify(home);
      assert(focus&&!visited.includes(focus),focus);
      await click('[data-map="visit"]');
      const chosen=await verify(home,focus);
      visited.push(focus);
      if(focus==='keeper_pier')await shot('crosscounty');
      if(focus==='reservoir_steps')await shot('reservoir');
      console.log('checked',focus,chosen.route.origin);
    }
    assert.equal(visited.length,16);
    await click('[data-map="prev"]');
    assert.equal((await verify(home,'north_observatory')).focus,'keeper_pier');
    await click('[data-map="visit"]');
    await verify(home,'keeper_pier');
    await press('Backspace');
    await select(-24721.422,-58622.68);
    assert((await verify(home,'keeper_pier')).route.metres>65000);
    await press('Backspace');
    await select(12255.673,-2859.015);
    assert.equal((await verify(home,'north_observatory')).route.name,route.name);
    await canvas.click({button:'right'});
    assert.equal((await state()).route,null);
    await page.mouse.move(710,435);
    await page.mouse.wheel(0,-340);
    for(const key of ['=','+','-','r','Home','w','a','s','d'])await press(key);
    await page.mouse.down();await page.mouse.move(225,240,{steps:5});await page.mouse.up();
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
    for(const d of [30,80,140]){
      await cdp.send('Input.dispatchTouchEvent',{type:d===30?'touchStart':'touchMove',
        touchPoints:[{x:640-d,y:360,id:1},{x:640+d,y:360,id:2}]});
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
    assert.equal((await verify(home)).route,null,'a gesture must never set a waypoint');
    assert(!loaded.has('backcountry.webp'),'the fixed map must not load local zoom layers');
    await tab('field-guide');
    await click('[data-map-place="north_observatory"]');
    assert.equal((await state()).route.name,route.name);
    await page.setViewportSize({width:960,height:540});
    await page.waitForTimeout(200);
    await press('Escape');
    assert(!(await state()).opened);
    await page.evaluate(()=>window.__everwild.advance(2,['gas']));
    await press('m');
    await page.waitForTimeout(400);
    const next=await verify(null,'north_observatory');
    assert(Math.hypot(next.player.x-home.player.x,next.player.z-home.player.z)>1,'car moved before re-opening');
    assert(next.opened&&next.route&&!next.cue);
    await shot('compact');
    console.log('travel',Math.hypot(next.player.x-home.player.x,next.player.z-home.player.z));
    await click('[data-map="clear"]');
    assert.equal((await state()).route,null);
    for(const section of ['controls','settings','game'])await tab(section);
    await press('Escape');
    assert((await state()).opened);
    await press('m');
    assert.equal(await page.evaluate(()=>document.body.dataset.uiState),'playing');
    // Free driving must keep tracking even after the last route is cleared.
    const mini=page.locator('#game-hud .driving-map');
    await page.evaluate(()=>window.__everwild.advance(0));
    assert(await mini.isVisible());
    const before=await mini.evaluate(c=>c.toDataURL());
    await page.waitForTimeout(60);
    await page.evaluate(()=>window.__everwild.advance(1,['gas']));
    assert.equal((await state()).route,null);
    assert.notEqual(await mini.evaluate(c=>c.toDataURL()),before,'nearby roads and car should move');
    await press('m');
    assert(await mini.isHidden());
    await verify(null);
    assert.deepEqual(errors,[]);
    console.log('PASS');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
