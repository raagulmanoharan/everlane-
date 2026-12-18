// Check the pause map against the real atlas in Vite without starting WebGPU.
// tests/map-menu.cjs covers the moving car and the complete game.
const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  });
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const images=['county','landmarks','mist'].map(name=>page.waitForResponse(
      r=>r.url().endsWith('/assets/relief/'+name+'.webp')&&r.ok()));
    await page.route('**/src/entry.js*',r=>r.fulfill({
      contentType:'application/javascript',body:'import "/style.css";'
    }));
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:5173');
    const result=await page.evaluate(async()=>{
      const {loadCountyAtlas}=await import('/src/county-atlas.js');
      const {createCountyMap}=await import('/src/county-map.js');
      const {createCountyRoute}=await import('/src/county-route.js');
      const {createGameUI}=await import('/src/game-ui.js');
      const {World}=await import('/src/world.js');
      const {scenicDriveStart}=await import('/src/drive-starts.js');
      const county=await loadCountyAtlas(),world=Object.assign(Object.create(World.prototype),{
        county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64
      });
      document.getElementById('app').hidden=false;
      const position=scenicDriveStart(world,'meridian'),ui=createGameUI();
      let paths=0;
      const NativePath=window.Path2D;
      window.Path2D=class extends NativePath {
        constructor(...args){super(...args);paths++;}
      };
      const start=performance.now();
      const map=createCountyMap({
        world,position,menu:ui.menu,hud:document.getElementById('game-hud'),showMap:ui.showMap,
        heading:()=>Math.atan2(-Math.sin(position.yaw),-Math.cos(position.yaw)),discovered:()=>[]
      });
      const closedSetupMs=performance.now()-start,closedPaths=paths;
      ui.connect({onPanel:panel=>map.setPanel(panel)});
      ui.ready({autoStart:true});
      window.capture={ui,map,get paths(){return paths;}};
      const opened=performance.now();
      ui.open('pause');
      return {closedSetupMs,closedPaths,firstOpenMs:performance.now()-opened};
    });
    assert.equal(result.closedPaths,0);
    await Promise.all(images);
    await page.waitForFunction(()=>window.capture.map.state.models===12);
    await page.waitForFunction(()=>!document.getElementById('loading'));
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    const read=()=>page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
      const {view,player,models}=window.capture.map.state;
      return {paths:window.capture.paths,view,player,models};
    });
    const first=await read();
    assert(first.paths>0);
    await page.locator('.chart-driver').waitFor();
    fs.mkdirSync('artifacts/county',{recursive:true});
    await page.screenshot({path:'artifacts/county/district-map.png'});
    await page.locator('[data-map="prev"]').click();
    await page.mouse.move(600,400);
    await page.mouse.wheel(0,-500);
    assert.deepEqual(await read(),first,'Browsing must reuse the county and keep the car fixed');
    await page.evaluate(()=>{window.capture.ui.resume();window.capture.ui.open('pause');});
    assert.deepEqual(await read(),first,'Reopening must reuse road paths and preserve the view');
    result.paths=first.paths;
    fs.writeFileSync('artifacts/county/map-performance.json',JSON.stringify(result,null,2));
    console.log(result);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
