const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');

(async()=>{
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[],checks=[];
  try{
    const page=await browser.newPage({viewport:{width:640,height:400}});page.setDefaultTimeout(300000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503'))errors.push(m.text());});
    await page.route('https://**/*',r=>r.fulfill({status:503,body:'optional radio offline'}));
    await page.goto((process.env.GAME_URL||'http://127.0.0.1:5403')+'/?qa=1&seed=evergreen');
    await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);
    await page.evaluate(()=>__everwild.stop());
    await page.waitForSelector('#loading',{state:'detached'});
    console.log('Game ready');
    const navigation=await page.evaluate(()=>{
      const dispatch=(target,deltaX,deltaY)=>{
        const event=new WheelEvent('wheel',{deltaX,deltaY,bubbles:true,cancelable:true});
        target.dispatchEvent(event);return event.defaultPrevented;
      };
      return {
        root:getComputedStyle(document.documentElement).overscrollBehaviorX,
        body:getComputedStyle(document.body).overscrollBehaviorX,
        back:dispatch(document.querySelector('#view'),-100,0),
        forward:dispatch(document.querySelector('#view'),100,0),
        vertical:dispatch(document.body,0,100)
      };
    });
    assert.deepEqual(navigation,{root:'none',body:'none',back:true,forward:true,vertical:false});
    checks.push('back/forward swipe defaults blocked over UI; vertical scrolling remains available');
    const look=()=>page.evaluate(()=>__everwild.snapshot().look);
    const wheel=options=>page.locator('#game canvas').dispatchEvent('wheel',{deltaX:0,deltaY:0,deltaMode:0,...options});
    for(const mode of ['cockpit','third-person']){
      if(mode==='third-person')await page.evaluate(()=>__everwild.view('third-person'));
      const before=await look();
      await page.mouse.move(220,160);await page.mouse.move(320,190,{steps:3});
      assert.deepEqual(await look(),before,'single-finger cursor movement leaves the view unchanged');
      await page.mouse.wheel(60,30);
      await page.waitForFunction(yaw=>__everwild.snapshot().look[0]<yaw-.1,before[0]);
      const scrolled=await look();
      assert(Math.abs(scrolled[0]-(before[0]-.18))<1e-8);
      assert(Math.abs(scrolled[1]-(before[1]-.075))<1e-8);
      await page.mouse.down();await page.mouse.move(360,210,{steps:3});await page.mouse.up();
      const dragged=await look();
      assert(Math.abs(dragged[0]-(scrolled[0]-.12))<1e-8);
      assert(Math.abs(dragged[1]-(scrolled[1]-.05))<1e-8);
      await page.mouse.move(300,170);assert.deepEqual(await look(),dragged,'release ends dragging');
      await wheel({deltaY:100,ctrlKey:true});assert.deepEqual(await look(),dragged,'pinching must not rotate the camera');
      await wheel({deltaX:1,deltaMode:1});
      const lines=await look();assert(Math.abs(lines[0]-(dragged[0]-.048))<1e-8,'line scroll units are normalized');
      await wheel({deltaX:1,deltaMode:2});
      assert(Math.abs((await look())[0]-(lines[0]-.36))<1e-8,'page scroll steps are bounded');
      checks.push(mode+': cursor only, two-axis scroll, drag/release, pinch isolation, scroll units');
    }
    const beforePause=await look();await page.keyboard.press('Escape');
    await wheel({deltaX:60,deltaY:30});assert.deepEqual(await look(),beforePause);
    await page.keyboard.press('Escape');
    checks.push('pause blocks camera gestures');
    await page.keyboard.press('p');
    const photo=await page.evaluate(()=>__everwild.snapshot());assert(photo.photography.active);
    await page.mouse.move(350,180);assert.deepEqual(await look(),photo.look);
    await wheel({deltaY:30});
    const zoomed=await page.evaluate(()=>__everwild.snapshot());
    assert.deepEqual(zoomed.look,photo.look);assert(zoomed.photography.focalLength>photo.photography.focalLength);
    await page.keyboard.press('Escape');
    checks.push('photo scroll zoom and cursor movement preserved');
    assert.equal(errors.length,0,errors.join('\n'));
    fs.writeFileSync('artifacts/camera-input-review.json',JSON.stringify({passed:true,errors,checks},null,2));
    console.log({passed:true,errors,checks});
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
