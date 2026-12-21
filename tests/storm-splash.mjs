// Isolate the real title / menu during a cold load. The opening, vehicle and
// renderer are exercised separately by tests/phone-driving.cjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
const shots=process.argv.includes('--evidence');
const folder='artifacts/lowcloud';
if(shots)fs.mkdirSync(folder,{recursive:true});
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
  const movies=new Set();
  page.on('request',r=>{if(r.url().endsWith('.mp4'))movies.add(new URL(r.url()).pathname);});
  if(mode==='fallback')await page.route('**/*.mp4',r=>r.fulfill({contentType:'video/mp4',body:'unavailable'}));
  await page.goto(host.url);
  await page.evaluate(async mode=>{
    document.documentElement.dataset.device=mode==='desktop'?'desktop':'mobile';
    if(mode!=='desktop')await import('/src/phone-layout.css');
    const {createGameUI}=await import('/src/game-ui.js');
    const {openStormSplash}=await import('/src/storm-splash.js');
    document.getElementById('app').hidden=false;
    window.menu=createGameUI();
    window.menu.connect({journey:{free:false,hasJourney:false}});
    window.menu.progress('Reading the map…',24);
    window.glass=openStormSplash();
    window.film=document.querySelector('.storm-scene video');
  },mode);
  await page.waitForSelector('.storm-active .storm-scene');
  assert.match(await page.locator('.storm-scene').evaluate(el=>getComputedStyle(el).backgroundImage),/greywater-rain.webp/);
  if(mode==='fallback')await page.waitForFunction(()=>!film.hasAttribute('src'));
  if(mode==='desktop'||mode==='phone'){
    await page.waitForFunction(()=>film.currentTime>.12&&film.classList.contains('rolling'),null,{timeout:12000});
    const info=await page.evaluate(()=>[film.videoWidth,film.videoHeight,film.duration,film.playsInline,film.muted,film.loop]);
    assert.deepEqual(info,[...(mode==='desktop'?[1440,810]:[960,540]),10,true,true,true]);
  }
  const expected=mode==='desktop'?'greywater-rain.mp4':'greywater-rain-mobile.mp4';
  assert.deepEqual([...movies],mode==='reduced'?[]:['/assets/ui/'+expected]);
  await page.locator('.storm-sound').tap();
  assert.equal(await page.locator('.storm-sound').getAttribute('aria-pressed'),'true');
  if(['desktop','phone'].includes(mode)){
    await page.waitForFunction(()=>film.currentTime>.84,null,{timeout:6000});
    if(shots){
      for(const [name,time] of [['wipe',1.4],['flash',2.66],['rest',3.8]]){
        await page.evaluate(at=>new Promise(resolve=>{
          film.pause();
          film.addEventListener('seeked',()=>resolve(),{once:true});
          film.currentTime=at;
        }),time);
        await photo(name);
      }
      await page.evaluate(()=>film.play());
    }
    await page.evaluate(()=>{film.currentTime=9.82;});
    await page.waitForFunction(()=>film.currentTime<1.5&&!film.paused,null,{timeout:5000});
  }else assert(await page.evaluate(()=>film.paused&&!film.hasAttribute('src')));
  await page.evaluate(()=>window.menu.ready());
  await page.waitForSelector('#loading',{state:'detached'});
  await photo('home');
  await page.locator('.storm-sound').tap();
  assert.equal(await page.locator('.storm-sound').getAttribute('aria-pressed'),'false');
  await page.locator('.menu-navigation [data-menu-action=drive]').tap();
  await page.waitForSelector('.storm-scene',{state:'detached'});
  const final=await page.evaluate(()=>({released:film.paused&&!film.hasAttribute('src'),playing:document.body.dataset.uiState,buttons:document.querySelectorAll('.storm-sound').length}));
  assert.deepEqual(final,{released:true,playing:'playing',buttons:0});
  assert.deepEqual(errors,[]);
  console.log(mode,JSON.stringify(final));
  await page.close();
 }
}finally{await browser.close();await host.close();}
