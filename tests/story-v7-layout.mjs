// Caption layout only. The real drive and GLB tests exercise other surfaces.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
import lines from '../src/narrative/v7/dialogue.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const host=await openMapHost();
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  const page=await browser.newPage();
  await page.goto(host.url);
  await page.evaluate(async()=>{
    await import('/src/narrative/cinema.css');
    await import('/src/phone-layout.css');
    await import('/src/narrative/v7/hour.css');
    document.body.dataset.uiState='playing';
    const app=document.getElementById('app');
    app.hidden=false;
    app.insertAdjacentHTML('beforeend','<div class="hour"><button type="button" class="recollection-skip">Skip</button></div>'+
      '<div class="story-voice hour-line"><small></small><span></span></div>');
    await document.fonts.ready;
  });
  for(const [width,height,mobile] of [[512,288,false],[568,320,true],[667,375,true],[844,390,true],[390,844,true],[1280,720,false],[1440,900,false]]){
    await page.setViewportSize({width,height});
    const problems=await page.evaluate(({mobile,lines})=>{
      document.documentElement.dataset.device=mobile?'mobile':'desktop';
      const caption=document.querySelector('.story-voice.hour-line');
      const skip=document.querySelector('.hour .recollection-skip');
      const bad=[];
      for(const [id,role,,text] of lines){
        skip.hidden=!id.startsWith('A0-');
        caption.firstChild.textContent=role;
        caption.lastChild.textContent=text;
        const a=caption.getBoundingClientRect(),b=skip.getBoundingClientRect();
        if(a.width<1||a.left<0||a.bottom>innerHeight||a.right>innerWidth||a.top<0||
            (!skip.hidden&&b.left<a.right&&b.right>a.left&&b.top<a.bottom&&b.bottom>a.top))bad.push(id);
      }
      return bad;
    },{lines,mobile});
    assert.deepEqual(problems,[],width+'×'+height);
  }
  console.log('All 200 V7 captions fit seven viewports clear of the opening Skip control.');
}finally{
  await browser?.close();
  await host.close();
}
