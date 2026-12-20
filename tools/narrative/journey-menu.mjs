// Chromium exercises the real title and pause menus plus a legacy browser
// save across reloads. Engine callbacks are fixtures. Run from project root.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {readAtlas} from '../world/read-atlas.mjs';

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
  async function launch(journey={},query=''){
    await page.goto(origin+query);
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

  await launch({hasJourney:false,free:true},'/?qa=1&mode=free');
  await click('drives');
  assert.ok(await page.locator('.drive-list a').evaluateAll(links=>links.every(link=>{
    const query=new URL(link.href).searchParams;
    return query.get('qa')==='1'&&query.get('mode')==='free';
  })));
  await key('Escape');
  await click('settings');
  await page.locator('#setting-sound').press('ArrowLeft');
  assert.deepEqual(await page.evaluate(()=>['','.qa'].map(suffix=>
    JSON.parse(localStorage.getItem('everwild.interface.v1'+suffix)).sound)),[71,69]);

  // Replay a previous v1 story with no reversal flag and a large v1 road
  // history. Only IDs and lengths are needed to decode the saved ranges.
  const roads=[...readAtlas().roads.values()].filter(r=>r.length>60).slice(0,2048)
    .map(r=>[r.id,{id:r.id,length:r.length,count:0}]);
  async function migrate({roads,seed}){
    const map=document.createElement('script');
    map.type='importmap';
    map.textContent=JSON.stringify({imports:{three:'/node_modules/three/build/three.module.js'}});
    document.head.append(map);
    const {createJourneySession}=await import('/src/narrative/modes.js');
    const {readNarrativeState,STORY_KEY}=await import('/src/narrative/director.js');
    const {createKnowledge,knowledgeKeys}=await import('/src/narrative/knowledge.js');
    const [header,...keys]=knowledgeKeys().slice(0,33);
    if(seed){
      const state=readNarrativeState();
      delete state.reversed;
      state.elapsed=13670;
      state.heard.W02=true;
      localStorage.setItem(STORY_KEY,JSON.stringify(state));
      // Freeze the old v1 partition and range representation in this fixture.
      const buckets=keys.map(()=>[]);
      for(const [id] of roads){
        let hash=0;
        for(let i=0;i<id.length;i++)hash=(31*hash+id.charCodeAt(i))|0;
        buckets[hash&31].push([id,[[2,28,1],[31,46,.68]]]);
      }
      buckets.forEach((data,i)=>localStorage.setItem(keys[i],JSON.stringify({version:1,roads:data})));
      localStorage.setItem(header,JSON.stringify({version:1,parts:keys.map((_,i)=>i),places:[],hints:[]}));
    }
    const before=[header,...keys,STORY_KEY].map(k=>localStorage.getItem(k));
    const session=createJourneySession(new URLSearchParams(location.search),localStorage);
    if(!session.begin())throw Error('Legacy journey was rejected');
    if(session.free){
      for(const key of [header,...keys,STORY_KEY])session.storage.removeItem(key);
    }else{
      const county={roads:new Map(roads),trunkNodes:[],manifest:{trunk:{minZ:-69760,maxZ:1760}}};
      const world={county,authored:()=>({all:()=>[]})};
      const story=readNarrativeState(session.storage);
      if(story.elapsed!==13670||story.reversed!==false||!story.heard.W02)throw Error('Story did not migrate');
      const memory=createKnowledge({world,storage:session.storage,story});
      if(memory.persistenceError)throw Error(memory.persistenceError);
      if(roads.some(([id])=>memory.strength(id,12)!==1||
          memory.strength(id,29)!==0||memory.strength(id,35)!==.68))throw Error('Missing road history');
      memory.save();
    }
    const after=[header,...keys,STORY_KEY].map(k=>localStorage.getItem(k));
    if(after.some((value,i)=>value!==before[i]))throw Error('Rewrote saved journey on entry');
    return {mode:session.mode,records:after.length,bytes:after.join('').length};
  }
  assert.equal(roads.length,2048);
  for(const [i,mode] of ['elsewhere','free','elsewhere'].entries()){
    await page.goto(origin+'/?mode='+mode);
    const result=await page.evaluate(migrate,{roads,seed:i===0});
    assert.equal(result.mode,mode);
    console.log('Migration '+mode,roads.length,result.records,result.bytes);
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(overflow,[],'Home menu buttons and notices must fit in the viewport');
  console.log('Journey menu passed · 1280×800, 680×600, 390×844, 844×390 · captures in '+dir);
}finally{
  await browser.close();
}
