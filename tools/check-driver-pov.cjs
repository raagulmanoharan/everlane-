const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  const {COCKPIT_VIEW}=await import('../src/cameras.js');
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[],shots=[];
  try{
    const page=await browser.newPage({viewport:{width:960,height:600}});page.setDefaultTimeout(300000);
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))errors.push(m.text());});
    await page.route('https://**/*',r=>r.fulfill({status:503,body:''}));
    await page.goto((process.env.GAME_URL||'http://127.0.0.1:5403')+'/?qa=1&seed=evergreen');
    await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);await page.evaluate(()=>__everwild.stop());
    await page.waitForSelector('#loading',{state:'detached'});console.log('Game ready');
    const initial=await page.evaluate(()=>__everwild.snapshot());
    assert.equal(initial.camera.mode,'cockpit');assert.equal(initial.camera.fov,COCKPIT_VIEW.fov);assert.equal(initial.look[1],COCKPIT_VIEW.pitch);
    assert.deepEqual(initial.driverEye,initial.cockpit.driver.eyeLocal);assert(!initial.cockpit.driver.headInMainView);
    await page.evaluate(()=>__everwild.look(0,-1.05));
    await page.locator('#game canvas').dispatchEvent('dblclick');
    assert.equal((await page.evaluate(()=>__everwild.snapshot())).look[1],initial.look[1],'recenter must restore the fitted driving view');
    // The forward eye stays fixed. A downward glance leans over the collar.
    const eye=initial.camera.position;
    for(const name of ['forward','pedals']){
      if(name==='pedals')for(let i=0;i<3;i++)await page.locator('#game canvas').dispatchEvent('wheel',{deltaX:0,deltaY:(1.05+initial.look[1])/(.0025*3),deltaMode:0});
      const state=await page.evaluate(()=>{__everwild.tick(0);return __everwild.snapshot();});
      if(name==='forward')assert.deepEqual(state.camera.position,eye);
      else{
        const lean=Math.hypot(...eye.map((v,i)=>state.camera.position[i]-v));
        assert(lean>.12&&lean<.16,'downward glance should lean over the collar');
      }
      assert(state.cockpit.driver.handErrors.every(error=>error<.025));assert(!state.cockpit.driver.headInMainView);
      await page.screenshot({path:`artifacts/driver-pov-game-${name}.png`});shots.push({name,state});console.log('captured',name);
    }
    assert(Math.abs(shots[1].state.look[1]+1.05)<1e-6);
    assert.equal(errors.length,0,errors.join('\n'));
    fs.writeFileSync('artifacts/driver-pov-review.json',JSON.stringify({passed:true,errors,shots},null,2));console.log('Driver POV gameplay checks passed');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
