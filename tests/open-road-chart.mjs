// The shipping title, menus, atlas and route planner in a browser. No renderer
// or fixture roads. This checks input and routing, not 3D driving performance.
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
  for(const mobile of [false,true]){
    const viewport=mobile?{width:844,height:390}:{width:1440,height:900};
    const page=await browser.newPage({viewport,hasTouch:mobile,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(host.url);
    await page.evaluate(loadMapWorld,true);
    const total=await page.evaluate(async mobile=>{
      const {world,position,county}=window.mapWorld;
      document.documentElement.dataset.device=mobile?'mobile':'desktop';
      if(mobile)await import('/src/phone-layout.css');
      const [{createCountyMap},{createGameUI},{createDriveSession},{cinemaParking}]=await Promise.all(
        ['county-map','game-ui','narrative/modes','narrative/v6-route'].map(s=>import('/src/'+s+'.js')));
      world.pictureField=cinemaParking(county);
      document.getElementById('app').hidden=false;
      const ui=createGameUI(),hud=document.getElementById('game-hud');
      const journey=createDriveSession(new URLSearchParams(),localStorage);
      const map=createCountyMap({world,position,heading:()=>null,menu:ui.menu,hud,showMap:ui.showMap});
      ui.connect({journey,onResume:()=>journey.begin(),onPanel:panel=>map.setPanel(panel)});
      ui.ready();
      window.test={ui,map};
      return world.authored().all().length+7;
    },mobile);
    await page.locator('#loading').waitFor({state:'detached'});
    const activate=sel=>mobile?page.tap(sel):page.click(sel);
    const plate=async name=>{
      if(process.env.MAP_CAPTURE)await page.screenshot({path:process.env.MAP_CAPTURE+'/'+(mobile?'phone':'desktop')+'-'+name+'.png'});
    };
    const primary='.menu-navigation [data-menu-action="drive"]';
    assert.equal(await page.locator(primary).textContent(),'Drive');
    assert.equal(await page.locator('[data-menu-action="free"],[data-menu-action="new-journey"],.discovery-notice').count(),0);
    await plate('home');
    await activate(primary);
    assert.equal(await page.evaluate(()=>window.test.ui.state.screen),'playing');
    await page.evaluate(()=>window.test.ui.open('pause'));
    await page.waitForFunction(()=>window.test.map.state.surveyReady&&!document.querySelector('.chart-driver').hidden);
    assert.equal(await page.evaluate(()=>window.test.map.state.mode),'county');
    await page.evaluate(async()=>await Promise.all(Array.from(document.images,image=>image.decode().catch(()=>{}))));
    await plate('map');
    await activate('[data-menu-action="field-guide"]');
    await plate('directory');
    const places=await page.locator('[data-map-place]').evaluateAll(list=>list.map(p=>p.dataset.mapPlace));
    assert.equal(new Set(places).size,total);
    assert.equal(places.length,total);
    const results=await page.evaluate(ids=>{
      const routes=[];
      for(const id of ids){
        document.querySelector('[data-menu-action="field-guide"]').click();
        document.querySelector('[data-map-place="'+id+'"]').click();
        const route=window.test.map.state.route;
        routes.push([id,route?.id||null,document.querySelector('.route-status').textContent]);
      }
      return routes;
    },places);
    assert.deepEqual(results.filter(([id,target])=>id!==target),[]);
    await activate('[data-menu-action="field-guide"]');
    await activate('[data-map-place="blue_hour_lido"]');
    await page.waitForFunction(()=>window.test.map.state.route?.id==='blue_hour_lido'&&!document.querySelector('.chart-driver').hidden);
    await plate('route');
    await activate('[data-map="clear"]');
    assert.equal(await page.evaluate(()=>window.test.map.state.route),null);
    if(mobile){
      // At 640px the West Reach marker sits within the gauge house hit box.
      await page.setViewportSize({width:640,height:360});
      await page.waitForFunction(()=>window.test.map.state.view.width===640);
      const marker=await page.evaluate(async()=>{
        const [{project,mapElevation},{destinations}]=await Promise.all(
          ['map-projection','map-destinations'].map(s=>import('/src/'+s+'.js')));
        const place=destinations(window.mapWorld.county,[]).find(p=>p.id==='west-reach');
        const data=await fetch('/assets/relief/projection.bin').then(r=>r.arrayBuffer());
        const view={...window.test.map.state.view,rise:mapElevation(new Uint8Array(data))};
        const [x,y]=project(view,place.x,place.z);
        return {x,y:y+10};
      });
      await page.locator('.chart-area canvas').tap({position:marker});
      assert.equal(await page.evaluate(()=>window.test.map.state.route?.id),'west-reach');
    }
    await activate('[data-menu-action="game"]');
    await activate('[data-menu-action="title"]');
    assert.equal(await page.locator(primary).textContent(),'Continue');
    assert.deepEqual(errors,[]);
    console.log(mobile?'Phone':'Desktop','Drive and Continue, county map, all',total,'places routed, selected and cleared via',mobile?'touch':'mouse');
    await page.close();
  }
}finally{
  await browser?.close();
  await host.close();
}
