// Chromium, real UI, county atlas and chart. No 3D renderer or physics.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
import {loadMapWorld} from '../tools/narrative/bench-v3-page.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE??'playwright');
const host=await openMapHost();
let browser;
try{
  browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  });
  for(const mobile of process.argv.includes('--desktop')?[false]:[false,true]){
    const viewport=mobile?{width:844,height:390}:{width:1440,height:900};
    const page=await browser.newPage({viewport,hasTouch:mobile});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(host.url);
    await page.evaluate(loadMapWorld,true);
    await page.evaluate(async mobile=>{
      const {world,county,position}=window.mapWorld;
      const [{createCountyMap},{createGameUI},{createKnowledge},{mapRoads},{V6_START},{roadStation}]=
        await Promise.all(['county-map','game-ui','narrative/knowledge','map-roads','narrative/v6-route','narrative/turnouts']
          .map(name=>import('/src/'+name+'.js')));
      document.documentElement.dataset.device=mobile?'mobile':'desktop';
      document.getElementById('app').hidden=false;
      const ui=createGameUI(),hud=document.getElementById('game-hud');
      const story={version:6,decline:0};
      const memory=createKnowledge({world,storage:localStorage,story});
      const id=V6_START.road;
      for(let j=0;j<=26;j++){
        Object.assign(position,roadStation(county,id,V6_START.index-j,-1,1.8));
        memory.update({position,heading:position.yaw,speed:j?16:0,dt:j?.5:0});
      }
      ui.ready({autoStart:true});
      let map;
      function mount(free){
        map=createCountyMap({world,position,heading:()=>null,menu:ui.menu,hud,showMap:ui.showMap,
          knowledge:free?undefined:memory,discovered:()=>[]});
        ui.connect({journey:{free},onPanel:panel=>map.setPanel(panel)});
        map.update(false);
        ui.open('pause');
      }
      mount(false);
      window.test={
        get state(){return map.state;},
        fade(decline){
          story.decline=decline;story.reversed=decline===1;
          map.update(true);
          return {visible:memory.ranges(id),stored:memory.localRanges(id)};
        },
        visit(){
          const p=mapRoads(county,world.authored().all(),true).find(a=>a.r.id==='keeper_pier/main').points;
          memory.interrupt();
          for(let i=p.length-40*8;i<p.length;i+=8){
            const dx=p[i]-p[i-8],dz=p[i+2]-p[i-6];
            memory.update({position:{x:p[i],y:p[i+1]+.055,z:p[i+2]},heading:Math.atan2(-dx,-dz),
              speed:Math.hypot(dx,dz)/.2,dt:.2});
          }
          map.update(true);
          return memory.visited('keeper_pier');
        },
        free(){ui.resume();map.dispose();mount(true);}
      };
    },mobile);
    const ready=()=>page.waitForFunction(()=>window.test.state.opened&&window.test.state.surveyReady&&
      !document.querySelector('.chart-driver').hidden);
    const menu=page.locator('.pause-tabs [data-menu-action="field-guide"]');
    const canvas=page.locator('.county-map canvas');
    await ready();
    assert.equal(await menu.count(),0);
    assert.equal(await page.locator('[data-map], [data-map-place]').count(),0);
    assert.doesNotMatch(await canvas.getAttribute('aria-label'),/route|select|browse/i);
    const before=await page.evaluate(()=>window.test.fade(0));
    const during=await page.evaluate(()=>window.test.fade(.5));
    const restored=await page.evaluate(()=>window.test.fade(1));
    assert.deepEqual(before.stored,during.stored);
    assert.deepEqual(before.stored,restored.stored);
    assert.ok(before.visible.some(r=>r[2]===1)&&before.visible.some(r=>r[2]<1));
    assert.deepEqual(during.visible,before.visible.map(([a,b,w])=>[a,b,w===1?1:w/2]));
    assert.deepEqual(restored.visible,before.visible.filter(r=>r[2]===1));
    assert.equal(await page.evaluate(()=>window.test.visit()),true);
    if(mobile)await canvas.tap();else await canvas.click();
    await canvas.press('ArrowRight');
    await canvas.press('Enter');
    const state=await page.evaluate(()=>window.test.state);
    assert.equal(state.route,null);assert.equal(state.focus,null);assert.equal(state.cue,null);
    assert.equal(await page.locator('[data-map], [data-map-place]').count(),0);
    await page.evaluate(()=>window.test.free());
    await ready();
    assert.ok(await menu.isVisible());
    assert.ok(await page.locator('.chart-browser').isVisible());
    assert.equal(await page.evaluate(()=>window.test.state.mode),'county');
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(mobile?'Phone':'Desktop','V6 read-only map, preview loss, visit and Free Roam controls passed.');
  }
}finally{
  await browser?.close();
  await host.close();
}
