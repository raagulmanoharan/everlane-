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
    await press('ArrowLeft');
    assert.equal((await state()).focus,'keeper_pier');
    await press('Enter');
    assert((await state()).route?.metres>65000);
    await click('[data-map="next"]');
    const browsing=await state();
    assert.equal(browsing.focus,'north_observatory');
    assert(browsing.route.metres>65000,'browsing must preserve the current route');
    await click('[data-map="visit"]');
    assert(Math.abs((await state()).route.metres-2140)<6);
    await press('Backspace');
    await press('Home');
    await page.waitForTimeout(300);
    await select(-24721.422,-58622.68);
    await shot('crosscounty');
    assert((await state()).route?.metres>65000,'lighthouse route');
    await press('Backspace');
    assert.equal((await state()).route,null);
    await press('Home');
    await select(12255.673,-2859.015);
    await shot('routed',['meridian.webp','backcountry.webp','meridian-roof.webp']);
    const route=(await state()).route;
    assert.equal(route?.name,'North Meridian Observatory');
    assert(Math.abs(route.metres-2140)<6);
    await press('r');
    await page.waitForTimeout(180);
    assert(Math.abs((await state()).view.x-home.player.x)<.1);
    await select(12390.292,-2159.874);
    const road=(await state()).route;
    console.log('road pin',road);
    assert(Math.abs(road?.metres-394)<6,'wrong switchback');
    await canvas.click({button:'right'});
    assert.equal((await state()).route,null);
    await press('Home');
    await page.mouse.move(710,435);
    await page.mouse.wheel(0,-340);
    await page.waitForTimeout(210);
    assert((await state()).view.scale>home.view.scale);
    await page.mouse.down();await page.mouse.move(225,240,{steps:5});await page.mouse.up();
    assert.equal((await state()).route,null,'drag must never set a waypoint');
    await tab('field-guide');
    await click('[data-map-place="north_observatory"]');
    assert.equal((await state()).route.name,route.name);
    await page.setViewportSize({width:960,height:540});
    await page.waitForTimeout(200);
    await press('Escape');
    assert(!(await state()).opened);
    await page.evaluate(()=>window.__everwild.driveFrames(2,['gas']));
    await press('m');
    await page.waitForTimeout(400);
    const next=await state();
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
    assert.deepEqual(errors,[]);
    console.log('PASS');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
