// Isolate the real title / menu during a cold load. The opening, vehicle and
// renderer are exercised separately by tests/phone-driving.cjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
import {bladePhase,bladePosition} from '../src/splash-glass.js';
const shots=process.argv.includes('--evidence');
const folder='artifacts/storm';
if(shots)fs.mkdirSync(folder,{recursive:true});
assert.equal(bladePhase(0),0);
assert.equal(bladePhase(.535*1.43),1);
assert.equal(bladePhase(1.43),0);
for(const [w,h] of [[844,390],[1280,720],[568,320]]){
  for(const side of [0,1])for(let i=0;i<=100;i++){
    const b=bladePosition(w,h,side,bladePhase(i*1.43/100));
    assert.ok(b.tipY>0&&b.tipY<h&&b.tipX>0&&b.tipX<w);
  }
}
const host=await openMapHost();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 for(const [width,height,mode] of [[1280,720,'desktop'],[844,390,'phone'],[390,844,'fallback'],[667,375,'reduced']]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:width<900,deviceScaleFactor:1,reducedMotion:mode==='reduced'?'reduce':'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140));});
  const photo=async name=>{
    if(shots&&['desktop','phone'].includes(mode))await page.screenshot({path:folder+'/'+mode+'-'+name+'.jpg',quality:92,scale:'css'});
  };
  await page.goto(host.url);
  await page.evaluate(async mode=>{
    if(mode==='fallback')HTMLCanvasElement.prototype.transferControlToOffscreen=undefined;
    document.documentElement.dataset.device=mode==='desktop'?'desktop':'mobile';
    if(mode!=='desktop')await import('/src/phone-layout.css');
    const {createGameUI}=await import('/src/game-ui.js');
    const {openStormSplash}=await import('/src/storm-splash.js');
    document.getElementById('app').hidden=false;
    window.menu=createGameUI();
    window.menu.connect({journey:{free:false,hasJourney:false}});
    window.menu.progress('Reading the map…',24);
    window.cues=[];
    const browserWorker=window.Worker;
    window.Worker=class extends browserWorker{
      constructor(...args){
        super(...args);
        this.addEventListener('message',e=>{window.cues.push(e.data.event);});
        this.addEventListener('error',e=>{window.cues.push('error');});
      }
      terminate(){window.workerStopped=true;super.terminate();}
    };
    window.glass=openStormSplash();
  },mode);
  await page.waitForSelector('.storm-active .storm-scene canvas');
  await page.locator('.storm-sound').tap();
  assert.equal(await page.locator('.storm-sound').getAttribute('aria-pressed'),'true');
  if(['desktop','phone'].includes(mode)){
    await page.waitForFunction(()=>window.cues.includes('stroke'),null,{timeout:5000});
    await page.waitForTimeout(447);
    await photo('wipe');
    await page.waitForFunction(()=>window.cues.includes('thunder'),null,{timeout:5000});
    await page.waitForTimeout(177);
    await photo('flash');
    await page.waitForTimeout(1100);
    await photo('rest');
  }else if(mode==='reduced'){
    await page.waitForTimeout(1350);
    assert.deepEqual(await page.evaluate(()=>window.cues),[]);
  }
  await page.evaluate(()=>window.menu.ready());
  await page.waitForSelector('#loading',{state:'detached'});
  await photo('home');
  await page.locator('.storm-sound').tap();
  assert.equal(await page.locator('.storm-sound').getAttribute('aria-pressed'),'false');
  await page.locator('.menu-navigation [data-menu-action=drive]').tap();
  await page.waitForSelector('.storm-scene',{state:'detached'});
  const final=await page.evaluate(()=>({cues,terminated:!!window.workerStopped,playing:document.body.dataset.uiState,buttons:document.querySelectorAll('.storm-sound').length}));
  assert.equal(final.buttons,0);assert.equal(final.playing,'playing');
  if(mode!=='fallback')assert(final.terminated);
  assert(!final.cues.includes('error'));
  assert.deepEqual(errors,[]);
  console.log(mode,JSON.stringify(final));
  await page.close();
 }
}finally{await browser.close();await host.close();}
