const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const report={errors:[],captures:[],radio:'local audio fixture; visibility event simulation'};
try{
 const page=await browser.newPage({viewport:{width:960,height:576}});page.setDefaultTimeout(300000);
 page.on('pageerror',e=>{report.errors.push(e.message);console.log('ERROR',e.message)});page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text());console.log('CONSOLE',m.text().slice(0,3000));}});
 await page.route('https://**/*',route=>route.fulfill({status:503,body:'Directory offline in isolated visual test'}));
 await page.route('**/radio-fixture.wav',route=>route.fulfill({contentType:'audio/wav',body:fs.readFileSync('artifacts/radio-static-preview.wav')}));
 await page.addInitScript(()=>{const NativeAudio=Audio;window.__radioMedia=[];window.Audio=class extends NativeAudio{constructor(){super();this.loop=true;window.__radioMedia.push(this);}set src(url){super.src='/radio-fixture.wav';}get src(){return super.src;}};});
 await page.goto('http://127.0.0.1:5402/?qa=1&seed=evergreen');await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});
 async function capture(name){await page.screenshot({path:`public/review/cinema-${name}.jpg`,type:'jpeg',quality:92});const s=await page.evaluate(()=>__everwild.snapshot());report.captures.push({name,post:s.post,weather:s.weather,position:s.position});console.log('CAPTURE',name);return s;}
 await capture('cockpit');
 await page.mouse.move(400,250);const beforeLook=await page.evaluate(()=>__everwild.snapshot().look);await page.mouse.move(500,280,{steps:3});assert.deepEqual(await page.evaluate(()=>__everwild.snapshot().look),beforeLook,'cursor movement must not rotate the camera');await page.mouse.wheel(100,30);await page.waitForFunction(yaw=>Math.abs(__everwild.snapshot().look[0]-yaw)>.2,beforeLook[0]);const afterLook=await page.evaluate(()=>__everwild.snapshot().look);report.trackpadLook={beforeLook,afterLook};
 await page.evaluate(()=>__everwild.look(0,-.08));await page.keyboard.press('Escape');
 const paused=await page.evaluate(()=>__everwild.snapshot());assert(paused.paused);await page.evaluate(()=>__everwild.tick(.1,['gas']));const stopped=await page.evaluate(()=>__everwild.snapshot());assert.deepEqual(stopped.position,paused.position);assert.equal(stopped.weather.elapsed,paused.weather.elapsed);await capture('pause');
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>__everwild.snapshot().paused),false);
 await page.locator('#radio').click();await page.waitForFunction(()=>__everwild.snapshot().cockpit.radio.status==='live');
 const readout=await page.locator('#radio-controls').innerText();assert(readout.includes('FM')&&readout.includes('Drone Zone')&&readout.includes('Ambient / drone'));assert(!readout.includes('United States')&&!readout.includes('LIVE'));assert(await page.locator('#radio-source').isHidden());
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
 const hidden=await page.evaluate(()=>({radio:__everwild.snapshot().cockpit.radio,playing:__radioMedia.some(a=>!a.paused&&a.currentTime>0)}));assert.equal(hidden.radio.status,'live');assert(hidden.playing);report.radioAcrossTab={readout,status:hidden.radio.status,playing:hidden.playing};
 await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
 await page.evaluate(()=>__everwild.view('third-person'));await capture('overcast');
 await page.evaluate(()=>__everwild.surveyField());await capture('earth');
 const dusk=await page.evaluate(()=>__everwild.evolve(80));assert(dusk.weather.daylight<.9&&dusk.weather.daylight>.05);await capture('dusk');
 const night=await page.evaluate(()=>__everwild.evolve(25));assert(night.weather.daylight<.1);await capture('night');report.nightAfterSeconds=105;
 await page.evaluate(()=>{__everwild.climate({elapsed:1800*7.4});__everwild.view('third-person');__everwild.advance(4,['gas']);});
 await page.evaluate(()=>__everwild.tick(.033,['gas']));const moving=await page.evaluate(()=>__everwild.tick(.033,['gas']));assert(moving.post.motionBlur.amount>0);report.motion=moving.post.motionBlur;await capture('moving');
 const faults=report.errors.filter(e=>!e.includes('503'));assert.equal(faults.length,0);report.passed=true;
}finally{fs.writeFileSync('artifacts/cinematic-drive-browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
