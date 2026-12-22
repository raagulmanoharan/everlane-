// Touch the existing UI and real county atlas without a WebGPU session.
// PHONE_UI_CAPTURE=1 writes review frames under artifacts/phone-ui.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
import {loadMapWorld} from '../tools/narrative/bench-v3-page.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE??'playwright');
const host=await openMapHost();
const out='artifacts/phone-ui';
const capture=process.env.PHONE_UI_CAPTURE;
if(capture)mkdirSync(out,{recursive:true});
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(host.url);
  await page.evaluate(loadMapWorld,true);
  await page.evaluate(async()=>{
    const {world,position}=window.mapWorld;
    document.documentElement.dataset.device='mobile';
    await import('/src/phone-layout.css');
    const [{createCountyMap},{createGameUI},{createKnowledge}]=await Promise.all(
      ['county-map','game-ui','narrative/knowledge'].map(name=>import('/src/'+name+'.js')));
    await Promise.all(['narrative/cinema','ui-journal','ui-photography'].map(name=>import('/src/'+name+'.css')));
    document.getElementById('app').hidden=false;
    const ui=createGameUI();
    const memory=createKnowledge({world,storage:localStorage});
    memory.update({position,heading:position.yaw,dt:0});
    let map;
    window.study={ui,memory,selection:[],get map(){return map;},mount(free,hasJourney){
      map?.dispose();
      map=createCountyMap({world,position,heading:()=>position.yaw,menu:ui.menu,
        hud:document.getElementById('game-hud'),showMap:ui.showMap,knowledge:free?undefined:memory,discovered:()=>[]});
      ui.connect({journey:{free,hasJourney},onPanel:panel=>map.setPanel(panel),
        carSettings:()=>({parked:true,camera:'Driver’s seat',photo:'Take photo',lights:'Auto',engine:'Stop',wipers:'Intermittent',
          sound:'Mute',radio:'Turn on',previous:'Previous',tune:'Next station'}),
        onCarAction:name=>(window.vehicleActions??=[]).push(name),
        onJourney:(mode,reset)=>window.study.selection.push([mode,reset]),canReplay:()=>true});
      ui.ready();
    }};
    window.study.mount(true,true);
    // Inspect the crossfade itself, before the splash is removed.
    const splash=document.querySelector('#loading.done .loading-wordmark');
    if(!splash||getComputedStyle(splash).visibility!=='hidden')throw Error('Loading and home titles overlap');
    const {createPhotoGallery}=await import('/src/photo-gallery.js');
    const host=document.createElement('section');
    host.id='photography';
    document.getElementById('app').append(host);
    const button=document.createElement('button');
    button.append(document.createElement('span'));
    window.study.gallery=createPhotoGallery({host,button});
    await document.fonts.ready;
  });
  const snap=async name=>{
    if(capture)await page.screenshot({path:out+'/'+name+'.jpg',quality:86,scale:'css'});
  };
  const tap=selector=>page.locator(selector).tap({timeout:3500});
  const menu=name=>tap('.menu-navigation [data-menu-action="'+name+'"]');
  const tab=name=>tap('.pause-tabs [data-menu-action="'+name+'"]');
  const resume=()=>tap('.resume-drive');
  const play=()=>page.evaluate(()=>window.study.ui.state.screen);
  const openMap=async()=>{
    await page.evaluate(()=>window.study.ui.open('pause'));
    await page.waitForFunction(()=>window.study.map.state.surveyReady&&!document.querySelector('.chart-driver').hidden);
  };
  const fit=async selector=>{
    const {width,height}=page.viewportSize();
    const boxes=await page.locator(selector).evaluateAll(els=>els.filter(el=>el.getClientRects().length).map(el=>{
      const {left,top,right,bottom}=el.getBoundingClientRect();
      return {left,top,right,bottom,label:el.textContent.trim().slice(0,40)};
    }));
    assert(boxes.length,selector);
    for(const {left,top,right,bottom,label} of boxes)
      assert(left>=-.5&&top>=-.5&&right<=width+.5&&bottom<=height+.5,
        [label,width,height,left,top,right,bottom].join(' '));
  };
  await page.locator('#loading').waitFor({state:'detached'});
  assert.equal(await play(),'home');
  assert(await page.locator('#phone-controller').isHidden());
  await snap('home');
  await menu('new-journey');
  await tap('[data-menu-action="cancel"]');
  assert.deepEqual(await page.evaluate(()=>window.study.selection),[]);
  await menu('new-journey');
  await tap('[data-menu-action="start-over"]');
  assert.deepEqual(await page.evaluate(()=>window.study.selection),[['elsewhere',true]]);
  await tap('[data-menu-back]');
  await menu('free');
  assert.equal(await play(),'playing');
  for(const [width,height] of [[844,390],[667,375],[390,844],[568,320]]){
    await page.setViewportSize({width,height});
    await page.evaluate(notch=>{
      document.documentElement.style.setProperty('--safe-left',notch?'48px':'0px');
      document.documentElement.style.setProperty('--safe-right',notch?'32px':'0px');
      document.documentElement.style.setProperty('--safe-bottom',notch?'20px':'0px');
      window.study.ui.open('home');
    },width===844||height===844);
    await fit('.menu-identity h1, .menu-navigation .menu-item');
    await snap('home-'+width);
    await menu('settings');
    assert(await page.locator('.car-settings').isHidden());
    await fit('[data-menu-back], #setting-sound');
    await snap('settings-'+width);
    const sound=await page.locator('#setting-sound').boundingBox();
    const landscape=width>height,level=landscape ? .25 : .75;
    await page.touchscreen.tap(sound.x+sound.width*(landscape ? level : .5),sound.y+sound.height*(landscape ? .5 : level));
    assert(Math.abs(await page.evaluate(()=>window.study.ui.settings.sound)-level*100)<8,'Volume at '+width);
    await tap('[data-setting="fps"]');
    await tap('.journey-settings [data-menu-action="controls"]');
    const help=await page.locator('.game-menu .control-list').textContent();
    assert.match(help,/right arc. Lift to centre/);
    assert.match(help,/Lift to keep power/);
    assert.match(help,/Release Brake to resume power. Slide below idle to reverse/);
    await tap('[data-menu-back]');
    await menu('free');
    assert.equal(await play(),'playing');
    await page.evaluate(()=>window.study.gallery.open());
    await fit('.album-close, .album-empty');
    await tap('.album-close');
    assert.equal(await page.evaluate(()=>window.study.gallery.openState),false);
    await openMap();
    await fit('.pause-tabs button, .resume-drive, .chart-driver, .chart-browser button');
    const selector=await page.locator('.chart-browser').boundingBox();
    const map=await page.locator('.chart-area').boundingBox();
    assert(width>height?selector.y>=map.y+map.height-.5:selector.x+selector.width<=map.x+.5,
      'The selector must leave every coastal road tappable');
    await snap('map-'+width);
    const before=await page.evaluate(()=>window.study.map.state);
    await tap('[data-map="next"]');
    const after=await page.evaluate(()=>window.study.map.state);
    assert.deepEqual(after.player,before.player);
    assert.notEqual(after.focus,before.focus);
    await tap('[data-map="visit"]');
    await page.waitForFunction(()=>window.study.map.state.route);
    await fit('.chart-browser button');
    await tap('[data-map="clear"]');
    assert.equal(await page.evaluate(()=>window.study.map.state.route),null);
    await tab('field-guide');
    assert.equal(await page.locator('[data-map-place]').count(),18);
    await tab('controls');
    await tab('settings');
    await snap('car-'+width);
    const carActions=['camera','photo','engine','lights','wipers','sound','radio','previous','tune'];
    await page.evaluate(()=>window.vehicleActions=[]);
    for (const name of carActions) {
      const selector='[data-car-action='+name+']';
      await tap(selector);
    }
    assert.deepEqual(await page.evaluate(()=>window.vehicleActions),carActions);
    await tap('[data-setting="motion"]');
    await resume();
    assert.equal(await play(),'playing');
    await openMap();
    await tab('game');
    await tap('[data-menu-action="title"]');
    assert.equal(await play(),'home');
  }
  await page.evaluate(()=>window.study.mount(false,false));
  await menu('drive');
  await openMap();
  assert(await page.locator('.chart-browser').isHidden());
  await fit('.chart-driver');
  await tab('field-guide');
  assert.equal(await page.locator('[data-map-place]').count(),0);
  await resume();
  assert.equal(await play(),'playing');
  // The phone map used to cross the middle of every V6 subtitle.
  await page.evaluate(()=>{
    window.study.memory.setStory({version:6,decline:0});
    window.study.mount(false,false);
    const caption=document.createElement('div');
    caption.className='story-voice memory-line';
    caption.textContent="I can't remember what she looked like between them.";
    document.getElementById('app').append(caption);
  });
  await menu('drive');
  for(const [width,height] of [[844,390],[667,375],[390,844],[568,320]]){
    await page.setViewportSize({width,height});
    const gap=await page.evaluate(()=>{
      const m=document.querySelector('.driving-map.story-map');
      m.hidden=false;
      const a=m.getBoundingClientRect(),b=document.querySelector('.story-voice').getBoundingClientRect();
      if(!a.width||!a.height||!b.width||!b.height)throw Error('HUD not visible');
      return innerWidth>innerHeight?b.left-a.right:b.top-a.bottom;
    });
    assert.ok(gap>4,'Map and subtitle clearance '+gap+' at '+width);
  }
  assert.deepEqual(errors,[]);
  console.log('Touch menu, protected restart, map navigation, route clearing, discovery and return passed at all phone sizes.');
}finally{
  await browser?.close();
  await host.close();
}
