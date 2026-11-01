const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');

(async()=>{
  const {COCKPIT_VIEW}=await import('../src/cameras.js');
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[],switches=[],resets=[];
  try{
    const page=await browser.newPage({viewport:{width:480,height:300}});page.setDefaultTimeout(300000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))errors.push(m.text());});
    await page.route('https://**/*',r=>r.fulfill({status:503,body:'optional radio offline'}));
    await page.goto((process.env.GAME_URL||'http://127.0.0.1:5403')+'/?qa=1&seed=evergreen');
    await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);
    await page.evaluate(()=>__everwild.stop());
    await page.waitForSelector('#loading',{state:'detached'});
    console.log('Game ready');
    const tick=()=>page.evaluate(()=>__everwild.tick(.1));
    const initial=await page.evaluate(()=>__everwild.snapshot());
    await page.keyboard.press('c');
    const untouched=await page.evaluate(()=>__everwild.snapshot());
    assert.deepEqual(untouched.camera.position,initial.camera.position);
    assert.equal(untouched.camera.fov,COCKPIT_VIEW.fov);assert(untouched.camera.transitioning);
    switches.push(await tick());
    assert(switches.at(-1).camera.fov<COCKPIT_VIEW.fov&&switches.at(-1).camera.fov>58);
    await page.keyboard.press('c'); // Reverse before reaching the chase view.
    const reversed=await page.evaluate(()=>__everwild.snapshot());
    assert.equal(reversed.camera.fov,switches.at(-1).camera.fov);
    for(let i=0;i<6;i++)switches.push(await tick());
    assert.equal(switches.at(-1).camera.fov,COCKPIT_VIEW.fov);assert(!switches.at(-1).camera.transitioning);
    await page.keyboard.press('c');
    for(let i=0;i<6;i++)switches.push(await tick());
    assert.equal(switches.at(-1).camera.fov,58);assert(!switches.at(-1).camera.transitioning);
    await page.screenshot({path:'artifacts/camera-recovery-chase.png'});
    console.log('Camera switches passed');
    for(let run=0;run<2;run++){
      if(run===0){await page.keyboard.press('c');await tick();}
      await page.keyboard.press('r');
      // Repeated key presses during recovery must not queue a second reset.
      let state=await tick(),phases=[state.recovery.transition.phase];
      for(let i=0;i<45&&state.recovery.transition.phase!=='idle';i++){
        if(i===4)await page.keyboard.press('r');
        state=await tick();phases.push(state.recovery.transition.phase);
      }
      const curtain=await page.locator('.recovery-curtain').evaluate(el=>({opacity:getComputedStyle(el).opacity,pointerEvents:getComputedStyle(el).pointerEvents}));
      assert(phases.includes('hold'));assert(phases.includes('in'));
      assert.equal(state.recovery.transition.phase,'idle');assert.equal(state.recovery.count,initial.recovery.count+run+1);
      assert.equal(curtain.opacity,'0');assert.equal(curtain.pointerEvents,'none');assert(!state.camera.transitioning);
      resets.push({phases,curtain,recovery:state.recovery,camera:state.camera});
      console.log('Reset passed',run+1);
    }
    const driven=await page.evaluate(()=>__everwild.advance(1.5,['gas']));
    assert(driven.speed>2,'controls must work after the curtain clears');
    await page.screenshot({path:'artifacts/camera-recovery-cockpit.png'});
    assert.equal(errors.length,0,errors.join('\n'));
    fs.writeFileSync('artifacts/camera-recovery-review.json',JSON.stringify({passed:true,errors,switches:switches.map(s=>s.camera),resets,drivenSpeed:driven.speed},null,2));
    console.log('Camera and reset integration passed',JSON.stringify({errors,drivenSpeed:driven.speed}));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
