/* Static report checks only: no game, WebGL context, or simulated performance. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

(async()=>{
  const base=process.env.PLANTS_REPORT_URL||'http://127.0.0.1:5230';
  const output=process.env.PLANTS_REPORT_RESULT||'artifacts/sparse-plants-materials-2026-11-05/report-verification.json';
  const expectedControls=Number(process.env.PLANTS_REPORT_CONTROLS||4);
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const report={startedAt:new Date().toISOString(),scope:'Static report delivery and UI; does not validate game performance.',errors:[],externalRequests:[]};
  try{
    const context=await browser.newContext({viewport:{width:1440,height:1100}});
    const page=await context.newPage();
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)report.externalRequests.push(r.url());});
    await page.goto(base+'/index.html',{waitUntil:'networkidle'});
    const cards=page.locator('article[data-comparison]');
    assert.equal(await cards.count(),4);
    const dimensions=await page.locator('.comparison img').evaluateAll(async imgs=>{await Promise.all(imgs.map(i=>i.decode()));return imgs.map(i=>[i.naturalWidth,i.naturalHeight]);});
    assert.equal(dimensions.length,8);
    assert(dimensions.every(([w,h])=>w===1200&&h===750));
    const controlDimensions=await page.locator('.alt-grid img').evaluateAll(async imgs=>{await Promise.all(imgs.map(i=>i.decode()));return imgs.map(i=>[i.naturalWidth,i.naturalHeight]);});
    assert.equal(controlDimensions.length,expectedControls);
    assert(controlDimensions.every(([w,h])=>w===1200&&h===750));
    assert.equal(await page.locator('[data-criterion]').count(),8);
    await context.setOffline(true);
    for(let i=0;i<4;i++){
      const card=cards.nth(i),input=card.locator('input[type=range]');
      await card.locator('button[data-value="0"]').click();assert.equal(await input.inputValue(),'0');
      await input.focus();await page.keyboard.press('ArrowRight');assert(Number(await input.inputValue())>0);
      await card.locator('button[data-value="100"]').click();assert.equal(await input.inputValue(),'100');
      assert.equal(await card.locator('.comparison').evaluate(el=>el.style.getPropertyValue('--cut')),'100%');
      await input.evaluate(el=>{el.value='50';el.dispatchEvent(new Event('input',{bubbles:true}));});
    }
    const link=page.locator('a[data-image-download]').first();
    const expected=await link.evaluate(a=>document.getElementById(a.dataset.imageDownload).dataset.sha256);
    const [download]=await Promise.all([page.waitForEvent('download'),link.click()]);
    const file=await download.path();
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),expected);
    report.decodedPrimaryImages=8;report.decodedDetailImages=expectedControls;report.criteria=8;report.sliders=4;report.offlineControls=true;report.keyboardControls=true;report.exactOriginalImageDownload=true;
    await page.setViewportSize({width:390,height:844});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1));
    report.mobileNoOverflow=true;
    await page.setViewportSize({width:1440,height:1100});
    const overview=path.join(path.dirname(output),'report-overview.png');
    await page.screenshot({path:overview});report.overview={file:overview,meaning:'Static report UI screenshot; not additional game evidence.'};
    assert.deepEqual(report.errors,[]);assert.deepEqual(report.externalRequests,[]);
    report.passed=true;
    await context.close();
  }finally{
    report.completedAt=new Date().toISOString();fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');await browser.close();
  }
  console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1;});
