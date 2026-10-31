// Production-bundle cockpit/UI integration using original local test audio.
// This does not claim external broadcaster playback in Chromium.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={audio:'local fixture; production radio controller and worklet',errors:[]};
 try{
  const page=await browser.newPage({viewport:{width:1200,height:720}});page.setDefaultTimeout(180000);page.on('pageerror',e=>report.errors.push(e.message));
  await page.route('https://**/*',route=>route.abort());
  await page.route('**/radio-fixture.wav',route=>route.fulfill({contentType:'audio/wav',body:fs.readFileSync('artifacts/radio-static-preview.wav')}));
  await page.addInitScript(()=>{const NativeAudio=Audio;window.Audio=class extends NativeAudio{constructor(){super();this.loop=true;}set src(url){super.src='/radio-fixture.wav';}get src(){return super.src;}};});
  await page.goto('http://127.0.0.1:5402/?qa=1&seed=evergreen',{timeout:180000});
  await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);await page.evaluate(()=>__everwild.stop());
  await page.locator('#radio').click();
  await page.waitForFunction(()=>__everwild.snapshot().cockpit.radio.status==='live');
  report.on=await page.evaluate(()=>__everwild.snapshot().cockpit.radio);
  assert.equal(report.on.staticStatus,'ready','Bundled AudioWorklet must load');
  await page.evaluate(()=>__everwild.look(0,-.26));
  await page.screenshot({path:'artifacts/world-radio-game-cockpit.jpg',type:'jpeg',quality:91});
  await page.locator('#radio-next').click();await page.waitForFunction(()=>__everwild.snapshot().cockpit.radio.status==='live');
  report.next=await page.evaluate(()=>__everwild.snapshot().cockpit.radio);assert.equal(report.next.index,1);
  await page.keyboard.press('[');await page.waitForFunction(()=>__everwild.snapshot().cockpit.radio.status==='live');
  report.previous=await page.evaluate(()=>__everwild.snapshot().cockpit.radio);assert.equal(report.previous.index,0);
  await page.evaluate(()=>__everwild.view('third-person'));await page.screenshot({path:'artifacts/world-radio-game-exterior.jpg',type:'jpeg',quality:91});
  await page.keyboard.press('m');report.off=await page.evaluate(()=>__everwild.snapshot().cockpit.radio);assert.equal(report.off.activeStreams,0);
  assert.equal(report.errors.length,0);report.passed=true;console.log(JSON.stringify(report));
 }finally{fs.writeFileSync('artifacts/world-radio-game.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
