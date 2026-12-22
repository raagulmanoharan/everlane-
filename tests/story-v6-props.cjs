// VITE_STORY_QA=1 build. Readable detail plates from the in-game renderer.
// This uses a disposable QA save and relocation. Continuous drives are in
// story-v6-browser.cjs and establish whether each cue can actually occur.
const {chromium,devices}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');

(async()=>{
  const out=process.env.OUT||'artifacts/v6/props';
  fs.mkdirSync(out,{recursive:true});
  const {readAtlas}=await import('../tools/world/read-atlas.mjs');
  const county=readAtlas(),a=county.points;
  const {storyPrints,printAddress}=await import('../src/narrative/v6-clues.js');
  const {TOWN_ROAD,townAddresses,SHELTER,MERIDIAN,COURT_SCREEN}=await import('../src/narrative/v6-route.js');
  const town=townAddresses(county);
  const {readNarrativeState,STORY_KEY}=await import('../src/narrative/v6-director.js');
  const save=readNarrativeState();
  save.started=true;save.elapsed=1530;save.drivingSeconds=1480;
  save.completed.opening=save.completed.house='done';
  save.variants.house=true;
  const {preview}=await import('vite');
  const local=await preview({build:{outDir:process.env.GAME_DIST||'dist-game'},preview:{host:'127.0.0.1',port:0}});
  let browser;
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
      env:{...process.env,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'},
      args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-watchdog','--enable-unsafe-swiftshader',
        '--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']});
    const page=await browser.newPage({...devices['iPhone 13 landscape'],viewport:{width:844,height:390},deviceScaleFactor:2});
    // Shared CPU-only Chromium workers can take minutes to compile the
    // first terrain shaders. The in-game clock starts after this load.
    page.setDefaultTimeout(420000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,220));});
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,220));});
    await page.addInitScript(([key,state])=>localStorage.setItem(key,JSON.stringify(state)),['v6.'+STORY_KEY+'.qa',save]);
    await page.goto('http://127.0.0.1:'+local.httpServer.address().port+'/?qa=1&opening=0&view=chase');
    console.log('Loading '+page.url());
    await page.waitForFunction(()=>window.__everwild?.narrative&&!document.querySelector('#loading'));
    if(await page.locator('.menu-navigation [data-menu-action=drive]').isVisible())
      await page.tap('.menu-navigation [data-menu-action=drive]');
    await page.waitForFunction(()=>!__everwild.snapshot().paused);
    assert.ok(await page.evaluate(()=>{__everwild.stopNativeLoop();return __everwild.narrative.inspect().variants.house;}));
    console.log('Loaded QA story with a restored house.');
    async function frame(name,road,index,p,range,skew,eyeY,aimY,aim){
      if(process.argv.length>2&&!process.argv.slice(2).includes(name))return;
      const r=county.roads.get(road),i=(r.start+index)*8;
      const s=Math.sin(p.yaw),c=Math.cos(p.yaw),x=p.x-a[i],y=p.y-a[i+1],z=p.z-a[i+2];
      const shot={x:x+s*range+c*skew,y:y+eyeY,z:z+c*range-s*skew,targetX:x,targetY:y+aimY,targetZ:z};
      if(aim){
        shot.targetX+=c*aim.x+s*aim.z;
        shot.targetZ+=c*aim.z-s*aim.x;
      }
      const station=index/(r.count-1);
      console.log('Rendering',name);
      const result=await page.evaluate(({name,road,station})=>{
        const e=__everwild;
        if(name==='empty')e.narrative.reset();
        const state=e.relocateCounty(road,station);
        return {position:state.position,road:e.narrative.context().where?.road,house:e.narrative.inspect().variants.house};
      },{name,road,station});
      // Let the two local image decoders finish before submitting the frame.
      const src=name==='tourism'?'/assets/headlands/light.webp':name==='photograph'?'/assets/story/greywater.webp':null;
      if(src)await page.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();},src);
      const picture=await page.evaluate(({road,station,shot})=>{
        __everwild.countyFrame(road,station,shot);
        return document.getElementById('mobile-surface').toDataURL('image/jpeg',.94).split(',')[1];
      },{road,station,shot});
      fs.writeFileSync(out+'/'+name+'.jpg',Buffer.from(picture,'base64'));
      console.log(name,result);
      assert.ok(picture.length>10000);
      assert.deepEqual(errors,[]);
    }
    for(const ad of storyPrints)await frame(ad.id,ad.road,ad.index+5,printAddress(county,ad),14,1,2.65,4.1);
    await frame('photograph','greywater-coast/part-84-1',64,town.photograph,3.35,-.5,1.45,1.45);
    // A fixed roadside eye, separate from actual in-motion cue tests.
    await frame('cinema-lane',TOWN_ROAD,594,town.cinema,8.7,34,1.58,COURT_SCREEN.y,COURT_SCREEN);
    await frame('cinema',TOWN_ROAD,595,town.cinema,11,-2,2.12,2.7);
    await frame('recruitment',SHELTER.road,SHELTER.index,town.recruitment,3.2,.24,1.69,1.42);
    await frame('meridian',MERIDIAN.road,MERIDIAN.index,town.meridian,12,3,2.39,2.52);
    await frame('cottage',TOWN_ROAD,459,town.house,16,-4,2.35,3.2);
    await frame('empty',TOWN_ROAD,459,town.house,16,-4,2.35,3.2);
  }finally{
    await browser?.close();await new Promise(r=>local.httpServer.close(r));
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
