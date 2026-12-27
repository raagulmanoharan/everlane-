// Optional desktop browser check for a running, opt-in field preview.
// Pass the server origin. Reduced graphics can exercise WebGL 2 on a CPU.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.argv[2]||'http://127.0.0.1:5629');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
  args:['--disable-gpu-watchdog','--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=swiftshader','--use-vulkan=native','--disable-vulkan-surface']});
try{
  const page=await browser.newPage({viewport:{width:640,height:440},reducedMotion:'reduce'});
  const errors=[],loads=[];
  page.on('response',r=>{
    if(r.status()>=400)errors.push(r.status()+' '+r.url());
    // In dev Vite resolves the manifest through tiny ?url JS modules.
    // Only the selected recording data should be fetched.
    if(r.request().resourceType()==='fetch'&&r.url().includes('.json')&&r.url().includes('parking'))loads.push(r.url());
  });
  page.on('pageerror',e=>{console.log('page error',e.message);errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error')console.log('console error',m.text().slice(0,240));});
  const path='/field-drives.html?site=last_mile_overlook&clip=parking'+(process.env.SAFE==='1'?'&graphics=safe':'');
  await page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
  const ready=async()=>{
    await page.waitForFunction(()=>!document.querySelector('#play').disabled||document.querySelector('#notice a'),null,{timeout:360000});
    assert.equal(await page.locator('#notice a').count(),0);
  };
  console.log('Loading selected recording');
  await ready();
  const snapshot=()=>page.evaluate(()=>{
    const w=document.querySelector('iframe').contentWindow;
    const state=w.__everwild.snapshot();
    return {position:state.position,reverseLamps:state.cockpit.reverseLamps,mode:state.mode,paused:state.paused,camera:state.camera.mode,
      screen:w.document.body.dataset.uiState,visits:state.journal.found.length,storage:Object.keys(w.localStorage)};
  });
  const first=await snapshot();
  console.log('First view',JSON.stringify(first));
  assert.equal(first.mode,'free');
  assert.equal(await page.locator('a[href="/approaches/"]').innerText(),'Watch footage');
  assert.deepEqual(first.storage,[]);
  assert.equal(first.screen,'field-review');
  assert.equal(first.camera,'third-person');
  assert(first.paused);
  assert.equal(await page.locator('select#site option').count(),19);
  await page.click('#play');
  await page.waitForFunction(()=>+document.querySelector('#seek').value>0,null,{timeout:90000});
  await page.click('#play');
  const second=await snapshot();
  assert.notDeepEqual(second.position,first.position);
  console.log('Playback advanced');
  await page.locator('#seek').evaluate(el=>{el.value=310;el.dispatchEvent(new Event('input'));});
  await page.waitForFunction(()=>document.querySelector('#time').textContent.startsWith('0:20'),null,{timeout:90000});
  const parked=await snapshot();
  console.log('Parked',JSON.stringify(parked));
  assert.equal(parked.visits,0);
  assert(Math.hypot(parked.position[0]-24481.745,parked.position[2]+24398.997)<.1,'missed recorded bay');
  assert.deepEqual(parked.storage,first.storage);
  if(process.env.SHOT)await page.screenshot({path:process.env.SHOT});
  await page.locator('#seek').evaluate(el=>{el.value=400;el.dispatchEvent(new Event('input'));});
  await page.waitForFunction(()=>document.querySelector('#time').textContent.startsWith('0:26'),null,{timeout:90000});
  assert((await snapshot()).reverseLamps,'reverse lights did not come on');
  await page.selectOption('#site','high-pass');
  await ready();
  const scenic=await snapshot();
  console.log('Switched to scenic',JSON.stringify(scenic));
  assert.equal(await page.inputValue('#clip'),'drive');
  assert.notDeepEqual(scenic.position,first.position);
  assert.equal(scenic.visits,0);
  assert.deepEqual(scenic.storage,[]);
  assert.deepEqual(await page.evaluate(async()=>await indexedDB.databases()),[]);
  assert.equal(loads.length,1,'only selected parking trace should load');
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
