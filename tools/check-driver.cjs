const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[],poses=[];
  try{
    const page=await browser.newPage({viewport:{width:900,height:600}});page.setDefaultTimeout(120000);
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))errors.push(m.text());});
    await page.route('https://**/*',r=>r.fulfill({status:503,body:''}));
    await page.goto((process.env.CAR_FIT_URL||'http://127.0.0.1:5404')+'/tests/fixtures/car-fit.html');await page.waitForFunction(()=>window.ready);
    for(const view of ['front','face','driver','cockpit','grip','grip-side']){
      const state=await page.evaluate(view=>review.draw(view),view),driver=state.cockpit.driver;
      assert(!driver.covered&&!driver.sourceFaceRemoved);assert.equal(driver.triangles,7588);assert.equal(driver.headInMainView,!['cockpit','grip'].includes(view));
      assert.equal(driver.appearance,'charcoal jacket and leather gloves');
      assert(driver.handErrors.every(error=>error<.002));
      await page.screenshot({path:`artifacts/driver-model-${view}.png`});poses.push({view,driver});
    }
    await page.evaluate(()=>review.draw('driver'));
    for(const angle of [-1.6,-.6,0,.6,1.6]){
      const state=await page.evaluate(angle=>review.steer(angle),angle);poses.push({angle,driver:state.cockpit.driver});
      assert(state.cockpit.driver.handErrors.every(error=>error<.002),'hands must hold the rim through the full steering rotation');
      const contacts=await page.evaluate(()=>review.gripContacts());
      assert(contacts.every(c=>c.distance<.016),'finger joints must remain wrapped around the actual rim: '+JSON.stringify(contacts));
      poses.at(-1).contacts=contacts;
    }
    for(const [pitch,roll] of [[.15,.10],[-.12,-.08]]){
      const state=await page.evaluate(([pitch,roll])=>review.tilt(pitch,roll),[pitch,roll]);
      assert(state.cockpit.driver.handErrors.every(error=>error<.025),'steering IK must follow the tilted chassis');poses.push({pitch,roll,driver:state.cockpit.driver});
    }
    await page.evaluate(()=>review.steer(0));
    for(const [pitch,roll] of [[0,0],[.15,.10],[-.12,-.08]]){
      await page.evaluate(([pitch,roll])=>{review.tilt(pitch,roll);review.cockpitLook();},[pitch,roll]);
      const points=await page.evaluate(()=>review.driverPoints()),state=await page.evaluate(()=>review.inspect());
      assert(points.localCamera.every((v,i)=>Math.abs(v-state.cockpit.driver.eyeLocal[i])<1e-6),'camera must occupy the fitted eye even on slopes');
      const head=points.points.Head.local;
      assert(Math.abs(points.localCamera[0]-head[0])<1e-5);
      assert(Math.abs(points.localCamera[1]-head[1]-.075)<1e-5);
      assert(Math.abs(points.localCamera[2]-head[2]+.075)<1e-5);
      for(const side of ['L','R']){
        const hand=points.points[side+'_Hand'].screen;
        assert(hand.every(v=>Math.abs(v)<1),'both hands must be inside the forward frame');
        const foot=points.points[side+'_Foot'].local,toe=points.points[side+'_Toe0'].local;
        assert(foot[1]>.3&&foot[2]<-.65,'ankles must clear the floor and extend into the pedal box');
        assert(toe[1]>.37&&toe[2]<-.81,'shoe toes must reach the existing pedals');
      }
      assert(!state.cockpit.driver.headInMainView&&state.cockpit.driver.headInMirrors);
      await page.evaluate(()=>review.cockpitLook(-1.05));
      const down=await page.evaluate(()=>review.driverPoints());
      for(const name of ['L_Calf','R_Calf','L_Foot','R_Foot'])assert(down.points[name].screen.every(v=>Math.abs(v)<1),'looking down must frame both legs and feet');
    }
    const near=await page.evaluate(()=>review.nearHead());assert(!near.cockpit.driver.headInMainView,'a view transition must not fly through a visible hood');
    assert(near.cockpit.driver.headInMirrors);
    assert.equal(errors.length,0,errors.join('\n'));
    fs.writeFileSync('artifacts/driver-model-review.json',JSON.stringify({passed:true,errors,poses},null,2));console.log({passed:true,errors,poses:poses.length,maxHandError:Math.max(...poses.flatMap(p=>p.driver.handErrors))});
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
