// Playwright and Chromium. Exercise the production menu, map and atlas in
// an isolated context without booting WebGPU, physics or the game renderer.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
import {loadMapWorld} from '../tools/narrative/bench-v3-page.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE??'playwright');
const host=await openMapHost();
let browser;
try{
  browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  });
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[],plates=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url().includes('/assets/relief/'))plates.push(r.url().split('/').pop());});
  await page.goto(host.url);
  await page.evaluate(loadMapWorld,false);
  await page.evaluate(async()=>{
    const {world,county,position}=window.mapWorld;
    const [{createCountyMap},{createGameUI},{createKnowledge},{mapRoads}]=
      await Promise.all(['county-map','game-ui','narrative/knowledge','map-roads'].map(name=>import('/src/'+name+'.js')));
    const hud=document.getElementById('game-hud');
    document.getElementById('app').hidden=false;
    const ui=createGameUI(),memory=createKnowledge({world,storage:localStorage});
    ui.ready({autoStart:true});
    const seen=[],original=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){
      if(this.canvas.closest('.county-map'))seen.push(text);
      return original.call(this,text,...args);
    };
    let map;
    function mount(free){
      map=createCountyMap({world,position,heading:()=>null,menu:ui.menu,hud,showMap:ui.showMap,
        knowledge:free?undefined:memory,discovered:()=>[]});
      ui.connect({journey:{free},onPanel:panel=>map.setPanel(panel)});
      map.update(false);
    }
    memory.update({position,heading:position.yaw,dt:0});
    mount(false);
    // Follow the real ascent, sampling the engineered stations until each
    // level is reached. Move the parked car back to its starting point for
    // a route check without asking the memory system to register that jump.
    const p=mapRoads(county,world.authored().all(),true).find(a=>a.r.id==='north_observatory/main').points;
    const gap=i=>Math.hypot(p[i]-position.x,p[i+2]-position.z);
    let k=0;
    for(let i=8;i<p.length;i+=8)if(gap(i)<gap(k))k=i;
    function approach(level){
      while(memory.level('north_observatory')<level&&k<p.length-8){
        k+=8;
        const dx=p[k]-p[k-8],dz=p[k+2]-p[k-6];
        memory.update({position:{x:p[k],y:p[k+1]+.055,z:p[k+2]},heading:Math.atan2(-dx,-dz),
          speed:Math.hypot(dx,dz)/.2,dt:.2});
      }
      return memory.level('north_observatory');
    }
    window.test={ui,memory,seen,approach,get state(){return map.state;},
      open(){seen.length=0;ui.open('pause');},
      resume(){ui.resume();map.update(false);},
      free(){map.dispose();mount(true);},
      close(){ui.connect({});map.dispose();}
    };
  });
  await page.locator('#loading').waitFor({state:'detached'});
  const map=page.locator('.county-map canvas'),places=page.locator('.map-places [data-map-place]');
  const ready=async()=>page.waitForFunction(()=>window.test.state.opened&&window.test.state.surveyReady&&
    !document.querySelector('.chart-driver').hidden);
  const state=()=>page.evaluate(()=>window.test.state);
  const labels=()=>page.evaluate(()=>window.test.seen);
  async function open(){
    await page.evaluate(()=>window.test.open());
    await ready();
    return state();
  }
  const resume=()=>page.evaluate(()=>window.test.resume());
  const tab=name=>page.locator('.pause-tabs [data-menu-action="'+name+'"]').click();
  assert.deepEqual(plates,[]);
  assert(await page.locator('.driving-map').isVisible());
  const first=await open();
  assert.equal(first.mode,'memory');
  assert.equal(first.models,0);assert.equal(first.focus,null);
  assert(await page.locator('.driving-map').isHidden());
  assert.deepEqual(await labels(),[]);
  assert(!plates.includes('landmarks.webp'));
  for(const key of ['ArrowLeft','ArrowRight','Enter'])await map.press(key);
  assert.equal((await state()).route,null);
  await map.click({position:{x:25,y:35}});
  assert.match(await page.locator('.route-status').textContent(),/you've driven/);
  await tab('field-guide');
  assert.equal(await places.count(),0);
  await resume();
  for(const level of [1,2,3]){
    assert.equal(await page.evaluate(n=>window.test.approach(n),level),level);
    const s=await open();
    assert.equal((await labels()).includes('North Meridian Observatory'),level>=2);
    assert.equal(s.focus,level===3?'north_observatory':null);
    assert.equal(await page.locator('.chart-browser').isVisible(),level===3);
    await tab('field-guide');
    assert.equal(await places.count(),level===3?1:0);
    if(level<3)await resume();
  }
  assert.equal(await places.getAttribute('data-map-place'),'north_observatory');
  await places.click();
  await ready();
  await page.waitForFunction(()=>window.test.state.route!==null);
  const visited=await state();
  assert.equal(visited.route?.id,'north_observatory');
  assert(!('metres' in visited.route));
  assert.equal(await page.locator('.place-distance').textContent(),'');
  assert.notDeepEqual(visited.view,first.view);
  assert(visited.view.scale<=first.view.scale);
  await map.press('Backspace');
  await map.evaluate(canvas=>{
    for(const key of ['ArrowLeft','Enter','Backspace'])
      canvas.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
  });
  assert.equal((await state()).route,null,'A pending route must not undo Clear');
  await resume();
  assert(await page.evaluate(()=>window.test.memory.recall('keeper_pier')));
  const recalled=await open();
  assert(recalled.view.scale<visited.view.scale);
  assert.equal(recalled.focus,'north_observatory');
  assert((await labels()).includes('Greywater Coast'));
  assert(!(await labels()).some(n=>n.includes('Lantern')));
  assert(!/Lantern|Orchard Picture Field/.test(await page.locator('.game-menu').textContent()));
  await resume();
  await page.evaluate(()=>window.test.memory.setStory({phase:'reversal',reversed:true}));
  const restored=await open();
  assert.deepEqual(restored.view,visited.view);
  assert(!(await labels()).includes('Greywater Coast'));
  assert((await labels()).includes('North Meridian Observatory'));
  for(const [width,height] of [[844,390],[390,844]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
    const box=await page.locator('.chart-driver').boundingBox();
    assert(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height);
  }
  await resume();
  await page.evaluate(()=>window.test.free());
  const free=await open();
  assert.equal(free.mode,'county');assert.equal(free.models,12);
  assert(plates.includes('landmarks.webp'));
  await tab('field-guide');
  assert((await places.count())>=16);
  assert.equal(await places.filter({hasText:'Mere Lantern Wharf'}).count(),1);
  await page.locator('[data-map-place="keeper_pier"]').click();
  await ready();
  assert((await state()).route.metres>65000);
  await page.evaluate(()=>window.test.close());
  assert.equal(await page.locator('.driving-map,.county-map canvas,.map-places,.county-turn').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Progressive labels, Places, route selection, framing, reversal and unrestricted Free Drive passed.');
}finally{
  await browser?.close();
  await host.close();
}
