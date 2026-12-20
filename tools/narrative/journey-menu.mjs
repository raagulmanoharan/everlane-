// Chromium exercises the real title and pause menus. Storage and engine
// callbacks are fixtures here. Run from the repository root.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';

const {chromium}=createRequire(import.meta.url)('playwright');
const dir='artifacts/v3/journey-menu';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--disable-gpu']});

try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[],overflow=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(5000);
  // Serve the actual index, styles, fonts and modules without a game build,
  // telemetry, external requests or a listening port. Skip the engine entry.
  const origin='http://127.0.0.1';
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),file=url.pathname;
    if(url.origin!==origin)return route.abort();
    if(file==='/src/entry.js')return route.fulfill({contentType:'application/javascript',body:''});
    const path=file==='/'?'index.html':file.startsWith('/assets/')?'public'+file:file.slice(1);
    return route.fulfill({path});
  });
  const action=id=>page.locator('[data-menu-action="'+id+'"]:visible');
  const click=id=>action(id).click();
  const key=k=>page.keyboard.press(k);
  const screen=()=>page.evaluate(()=>window.menuTest.ui.state.screen);
  const panel=()=>page.evaluate(()=>window.menuTest.ui.state.panel);
  const calls=()=>page.evaluate(()=>window.menuTest.calls);
  const focus=()=>page.evaluate(()=>document.activeElement.dataset.menuAction);
  const capture=name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:64,animations:'disabled'});
  async function launch(journey={}){
    await page.goto(origin);
    for(const path of ['/src/entry.css','/style.css','/src/county-map.css'])await page.addStyleTag({url:path});
    await page.evaluate(async journey=>{
      document.querySelector('#app').hidden=false;
      const {createGameUI}=await import('/src/game-ui.js');
      const ui=createGameUI(),calls=[];
      window.menuTest={ui,calls};
      ui.connect({journey,onResume:()=>calls.push('resume'),onPhoneController:()=>calls.push('phone'),
        onJourney(mode,reset){calls.push([mode,reset]);return !journey.rejectReset;}});
      document.addEventListener('keydown',e=>ui.key(e));
      ui.ready();
      await document.fonts.ready;
    },journey);
    await page.locator('#loading').waitFor({state:'detached'});
    assert.equal(await screen(),'home');
    assert.equal(await focus(),journey.free||journey.blocked?'free':'drive');
    if(!journey.free){
      assert.equal(await page.locator('[data-menu-action="drives"],[data-menu-panel="drives"],a[href*="route="]').count(),0);
      assert.doesNotMatch(await page.locator('.game-menu').textContent(),/North Meridian|Crescent Water|Keeper’s Pier|The Narrows/);
    }
    const buttons=page.locator('.menu-navigation button:visible');
    const expected=[...(journey.hasJourney&&!journey.blocked?['Continue']:[]),'New Journey','Free Drive',
      ...(journey.free?['Scenic drives']:[]),'Settings','Phone controller'];
    assert.deepEqual(await buttons.allTextContents(),expected);
    const outside=await page.locator('.menu-navigation button:visible,[data-save-notice]:visible,#menu-title').evaluateAll(nodes=>nodes.flatMap(el=>{
      const r=el.getBoundingClientRect();
      return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight?[]:
        [{action:el.dataset.menuAction,left:r.left,right:r.right,top:r.top,bottom:r.bottom}];
    }));
    if(outside.length)overflow.push({width:page.viewportSize().width,outside});
  }

  await launch();
  await capture('first');
  await click('phone-controller');
  await click('settings');
  assert.equal(await panel(),'settings');
  await page.locator('#setting-sound').press('ArrowRight');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('everwild.interface.v1')).sound),71);
  await key('Escape');
  assert.equal(await focus(),'settings');
  await click('drive');
  assert.equal(await screen(),'playing');
  assert.deepEqual(await calls(),['phone','resume']);

  await launch({hasJourney:true});
  await click('new-journey');
  assert.equal(await panel(),'new-journey');
  await key('Tab');
  assert.equal(await focus(),'cancel','Default confirmation must preserve the current journey');
  await key('Enter');
  assert.equal(await focus(),'new-journey');
  await click('new-journey');
  await key('Escape');
  assert.equal(await panel(),'overview');
  assert.deepEqual(await calls(),[]);
  await click('drive');
  assert.deepEqual(await calls(),['resume']);
  await page.evaluate(()=>window.menuTest.ui.open('pause'));
  await click('game');
  await click('phone-controller');
  await key('Escape');
  assert.equal(await panel(),'map');
  await key('Escape');
  assert.equal(await screen(),'playing');
  assert.deepEqual(await calls(),['resume','phone','resume']);

  await page.setViewportSize({width:680,height:600});
  await launch({hasJourney:true});
  await capture('saved-narrow');
  await click('new-journey');
  await capture('confirm-narrow');
  assert.deepEqual(await calls(),[]);
  await click('start-over');
  assert.deepEqual(await calls(),[['elsewhere',true]]);

  await page.setViewportSize({width:390,height:844});
  await launch({hasJourney:true});
  await capture('saved-portrait');
  await launch({hasJourney:true,blocked:true,error:'corrupt',rejectReset:true});
  await capture('corrupt-portrait');
  assert.match(await page.locator('[data-save-notice]:visible').innerText(),/kept intact/);
  await page.evaluate(()=>window.menuTest.ui.resume());
  assert.equal(await screen(),'home');
  await click('new-journey');
  await click('start-over');
  assert.equal(await page.locator('[data-reset-failed]').isVisible(),true);
  await click('cancel');
  await click('free');
  assert.deepEqual(await calls(),[['elsewhere',true],['free',false]]);

  await page.setViewportSize({width:844,height:390});
  await launch({hasJourney:true,free:true});
  await capture('free-landscape');
  await click('drives');
  assert.equal(await page.locator('a[href*="route="]:visible').count(),4);
  await key('Escape');
  await click('drive');
  await click('free');
  assert.deepEqual(await calls(),[['elsewhere',false],'resume']);
  assert.deepEqual(errors,[]);
  assert.deepEqual(overflow,[],'Home menu buttons and notices must fit in the viewport');
  console.log('Journey menu passed · 1280×800, 680×600, 390×844, 844×390 · captures in '+dir);
}finally{
  await browser.close();
}
