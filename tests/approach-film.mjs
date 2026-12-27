// Run against the preview build. The release excludes this review page.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL('/approaches/',process.argv[2]||'http://127.0.0.1:5832');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--disable-gpu']});
try{
  for(const width of [390,1280]){
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:width<600});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base.href+'#last_mile_parking',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelectorAll('#chapters button').length===20);
    await page.waitForFunction(()=>{
      const v=document.querySelector('video');
      return v.readyState>=1&&!v.seeking&&v.currentTime>v.duration-11;
    });
    const data=await page.evaluate(async()=>await (await fetch('./chapters.json')).json());
    const {chapters,duration,width:w,height:h}=data;
    assert.equal(new Set(chapters.map(c=>c.id)).size,20);
    assert.equal(chapters.at(-1).id,'last_mile_parking');
    const meta=await page.locator('video').evaluate(v=>[v.videoWidth,v.videoHeight,v.duration]);
    assert.equal(meta[0],w);assert.equal(meta[1],h);assert(Math.abs(meta[2]-duration)<.15);
    assert.equal((await page.textContent('#name')),chapters.at(-1).name);
    for(const i of [0,1,7,8,18,19]){
      if(i===0)await page.click('#next');
      else await page.locator('#chapters button').nth(i).click();
      const clip=chapters[i];
      await page.waitForFunction(start=>{
        const v=document.querySelector('video');
        return !v.paused&&!v.seeking&&v.currentTime>start+.05&&v.currentTime<start+2.5;
      },clip.start);
      await page.locator('video').evaluate(v=>v.pause());
      assert.equal(await page.textContent('#name'),clip.name);
      assert((await page.textContent('#note')).length>24);
      assert.equal(await page.locator('#replay').getAttribute('href'),'/field-drives.html?site='+(i===19?'last_mile_overlook&clip=parking':clip.id));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await page.click('#back');
    assert.equal(await page.textContent('#name'),chapters[18].name);
    assert.deepEqual(errors,[]);
    console.log('Chapter playback, seeking, links and layout passed',width,meta);
    await page.close();
  }
}finally{await browser.close();}
