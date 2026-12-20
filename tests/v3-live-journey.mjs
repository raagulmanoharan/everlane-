// Opt-in full WebGPU acceptance run. Run at the repository root. This is a
// local production build with a populated test profile. No QA game hooks,
// shared browser profile, private save data or published URLs are involved.
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,existsSync,rmSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import {build,preview} from 'vite';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
import {loadMapWorld,recordJourneys} from '../tools/narrative/bench-v3-page.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE??'playwright');
const out=resolve('artifacts/ch00');
mkdirSync(out,{recursive:true});
const scratch=mkdtempSync(resolve(tmpdir(),'elsewhere-play-'));
const report={software:true,viewport:{width:480,height:270},complete:false,errors:[],visits:[]};
function checkpoint(stage){
  report.stage=stage;
  writeFileSync(resolve(out,'live.json'),JSON.stringify(report,null,2)+'\n');
  console.log(stage,Math.round(performance.now()/1000)+'s');
}
async function priorSave(browser){
  const host=await openMapHost(),setup=await browser.newPage();
  try{
    await setup.goto(host.url);
    await setup.evaluate(loadMapWorld,false);
    const {extensive:{updates,metres,bytes}}=await setup.evaluate(recordJourneys);
    const seed=await setup.evaluate(async()=>{
      const {world,county}=window.mapWorld;
      const [{readNarrativeState,STORY_KEY},{createJourneySession},{driveStartPose}]=await Promise.all([
        import('/src/narrative/director.js'),import('/src/narrative/modes.js'),import('/src/drive-starts.js')]);
      // A v1 story fixture accompanies the map produced by the normal
      // discovery code above. Both modes already have different checkpoints.
      const state=readNarrativeState(localStorage);
      state.elapsed=2700;state.distance=26200;state.phase='familiarity';
      state.heard.R01=true;state.rides.photographer=true;
      localStorage.setItem(STORY_KEY,JSON.stringify(state));
      localStorage.setItem('elsewhere.recollection.v1','seen');
      localStorage.setItem('everwild.interface.v1',JSON.stringify({sound:46,radio:34}));
      for(const [mode,road,index,dir] of [['free','belt-8-3',390,1],['elsewhere','coast-feeder-88',776,-1]]){
        const game=createJourneySession(new URLSearchParams({mode}),localStorage);
        const p=driveStartPose(county,{road,index},dir);
        if(!p||!game.begin())throw Error('Invalid starting lane for '+mode);
        game.checkpoint(county,p,p.yaw,0,true,world);
      }
      return {...localStorage};
    });
    assert(seed['elsewhere.position.v1']&&seed['elsewhere.free.position.v1']);
    report.history={updates,metres,bytes,story:JSON.parse(seed['elsewhere.position.v1']),free:JSON.parse(seed['elsewhere.free.position.v1'])};
    return seed;
  }finally{await setup.close();await host.close();}
}

let browser,host;
try{
  const env={...process.env};
  if(existsSync('/usr/lib/chromium/vk_swiftshader_icd.json'))env.VK_ICD_FILENAMES='/usr/lib/chromium/vk_swiftshader_icd.json';
  browser=await chromium.launch({headless:true,env,executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',
    args:['--disable-background-networking','--disable-gpu-watchdog','--enable-unsafe-webgpu',
      '--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=vulkan','--use-vulkan=swiftshader',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
  report.browser=browser.version();
  const seed=await priorSave(browser);
  checkpoint('Seeded');
  await build({mode:'game',logLevel:'error',build:{outDir:scratch,reportCompressedSize:false}});
  host=await preview({configFile:false,logLevel:'error',build:{outDir:scratch},preview:{host:'127.0.0.1',port:0}});
  const origin='http://127.0.0.1:'+host.httpServer.address().port;
  const page=await browser.newPage({viewport:report.viewport,deviceScaleFactor:1});
  page.setDefaultTimeout(420000);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('response',r=>{if(r.url().startsWith(origin+'/')&&r.status()>=400)report.errors.push(r.status()+' '+r.url().slice(origin.length));});
  await page.addInitScript(({origin,seed})=>{
    if(location.origin!==origin||sessionStorage.getItem('seeded'))return;
    for(const [k,v] of Object.entries(seed))localStorage.setItem(k,v);
    sessionStorage.setItem('seeded','yes');
  },{origin,seed});
  const story=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)
    .filter(([k])=>/^elsewhere\.(main-session|geography|position|recollection|remembered-road|journey)\./.test(k))));
  const click=action=>page.locator('[data-menu-action="'+action+'"]:visible').first().click();
  const state=()=>page.evaluate(()=>{
    const s=window.__everwild.snapshot();
    return {mode:s.mode,frames:s.frames,position:s.position,speed:s.speed,seed:s.seed,
      weather:s.weather.weatherAmount,wetness:s.weather.wetness,quality:s.quality.ratio,
      memory:s.memory,settings:localStorage.getItem('everwild.interface.v1'),
      preferred:localStorage.getItem('elsewhere.mode.v1')};
  });
  async function run(mode,action){
    const start=performance.now();
    if(action==='start'){
      await page.goto(origin,{waitUntil:'domcontentloaded'});
      const button=page.locator('.menu-navigation [data-menu-action="drive"]');
      await button.waitFor();
      assert.equal((await button.innerText()).toLowerCase(),'continue');
      await click('drive');
    }else await click(action);
    await page.waitForFunction(expected=>window.__everwild?.snapshot().mode===expected&&
      document.body.dataset.uiState==='playing'&&window.__everwild.snapshot().frames>=2,mode,{polling:500});
    const now=await state();
    const elapsedMs=Math.round(performance.now()-start);
    assert.equal(now.preferred,mode);
    assert.equal(now.settings,seed['everwild.interface.v1']);
    assert.equal(await page.locator('#app.recollecting').count(),0);
    assert(!new URL(page.url()).searchParams.has('qa'));
    const phase={mode,action,elapsedMs,entry:now};
    report.visits.push(phase);checkpoint('Entered '+mode);
    if(action!=='drive'){
      await page.keyboard.down('w');
      try{
        await page.waitForFunction(frame=>window.__everwild.snapshot().frames>=frame+5,now.frames,{polling:250});
      }finally{await page.keyboard.up('w');}
      phase.input=await state();
      assert(phase.input.speed>0);
    }
    await page.keyboard.press('Escape');
    await page.locator('.chart-driver:visible').waitFor();
    await click('field-guide');
    phase.places=await page.locator('[data-map-place]').count();
    await click('game');
    await click('title');
    checkpoint('Parked '+mode);
    return phase;
  }
  checkpoint('Release ready');
  const first=await run('elsewhere','start');
  assert(first.places>0&&first.places<18);
  const before=await story();
  await click('new-journey');await click('cancel');
  assert.deepEqual(await story(),before);
  const free=await run('free','free');
  assert.equal(free.places,18);
  assert.deepEqual(await story(),before);
  report.unchanged=true;
  const returned=await run('elsewhere','drive');
  assert.equal(first.places,returned.places);
  const after=await story();
  const a=JSON.parse(before['elsewhere.position.v1']),b=JSON.parse(after['elsewhere.position.v1']);
  assert.equal(a.road,b.road);assert.equal(a.direction,b.direction);assert(Math.abs(a.index-b.index)<=3);
  const resumed=JSON.parse(after['elsewhere.main-session.v1']);
  assert(resumed.heard.R01&&resumed.rides.photographer&&resumed.elapsed>=2700);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('elsewhere.free.position.v1')).road),report.history.free.road);
  assert.deepEqual(report.errors,[]);
  report.complete=true;checkpoint('Returned');
}catch(error){report.failure=error.message.slice(0,300);checkpoint('Failed');throw error;}
finally{
  await browser?.close();
  if(host)await host.close();
  rmSync(scratch,{recursive:true,force:true});
}
