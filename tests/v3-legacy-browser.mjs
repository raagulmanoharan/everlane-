// TMPDIR=/dev/shm node tests/v3-legacy-browser.mjs
// A real pre-V3 writer, normal browser storage and one origin across versions.
// The renderer, Jolt, audio and elapsed wall time are outside this migration check.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,existsSync,mkdtempSync,realpathSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {openMapHost,revision} from '../tools/narrative/bench-v3.mjs';
import {loadMapWorld} from '../tools/narrative/bench-v3-page.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE??'playwright');
const root=mkdtempSync(resolve(tmpdir(),'elsewhere-chapter-00-'));
const story='elsewhere.main-session.v1',intro='elsewhere.recollection.v1';
const geo='elsewhere.geography.v1',lane='elsewhere.position.v1',slot='elsewhere.journey.slot.v1';
const survey='everwild-night-survey-v1',prefs='everwild.interface.v1';
const freeLane='elsewhere.free.position.v1';

async function writeOriginal(){
  const {world,county}=window.mapWorld;
  const [{createDirector},{firstLaunch,narrativeFlags},{createPlaces},{roadStation},
    {createDiscoveryJournal},{sitePoint},{createGameUI}]=await Promise.all([
    'narrative/director','narrative/flags','narrative/places','narrative/turnouts',
    'discovery-journal','authored-sites','game-ui'].map(name=>import('/src/'+name+'.js')));
  const params=new URLSearchParams(),flags=narrativeFlags(params);
  firstLaunch(flags,params,localStorage).finish();
  const cues=[],events=[];
  const director=createDirector({flags,storage:localStorage,
    sound:{say:line=>cues.push(line.id),cancel(){}},onEvent:type=>events.push(type)});
  const places=createPlaces({world,flags}),road='coast-feeder-88';
  function tick(position,heading,dt,speed){
    const frame={position,heading,dt,speed,active:true,input:true,
      weather:'drizzle',climate:{weatherAmount:.72,cloudCover:.86,warmth:.09,mist:.56}};
    director.update({...frame,places:places.update(frame)});
  }
  // Follow the original coastline backwards along the signed lane. A pause
  // creates a personal stop. R01 and the sea memory are scheduled normally.
  const speed=7.5, sample=i=>roadStation(county,road,i,-1,1.7);
  for(let i=776;i>2;i--){
    const a=sample(i),b=sample(i-1);
    if(i===389)for(let n=0;n<56;n++)tick(a,a.yaw,.25,0);
    const duration=Math.hypot(a.x-b.x,a.z-b.z)/speed;
    const steps=Math.ceil(duration/.25);
    for(let j=1;j<=steps;j++){
      const at=k=>a[k]+(b[k]-a[k])*j/steps;
      tick({x:at('x'),y:at('y'),z:at('z')},a.yaw,duration/steps,speed);
    }
  }
  director.dispose();
  places.dispose();
  const journal=createDiscoveryJournal({world,seed:world.seed,pauseMenu:document.createElement('section')});
  const plan=world.authored().plan('blue_hour_lido'),v=plan.arrivalVolumes?.[0]||plan.forecourt;
  journal.update(.6,sitePoint(plan,v.x,v.z));
  const sites=journal.state.found;
  journal.dispose();
  const ui=createGameUI();
  ui.connect({});
  ui.ready();
  const dial=document.querySelector('#setting-sound');
  dial.value='37';
  dial.dispatchEvent(new Event('input',{bubbles:true}));
  return {cues,events,sites};
}

// Use production storage, menu and navigation contracts. Host callbacks
// stand in for the engine. No journey bytes are seeded by the harness.
async function openCurrent(){
  const {world,county}=window.mapWorld;
  const [{createDirector,readNarrativeState},{narrativeFlags,firstLaunch},
    {createJourneySession,journeyLink},{createKnowledge},{createGameUI},
    {createDiscoveryJournal},{sitePoint},{driveStartPose,DRIVE_STARTS}]=await Promise.all([
      'narrative/director','narrative/flags','narrative/modes','narrative/knowledge',
      'game-ui','discovery-journal','authored-sites','drive-starts'].map(name=>import('/src/'+name+'.js')));
  const params=new URLSearchParams(location.search);
  // Inject one failed slot publication while leaving the real reset button,
  // cleanup, storage reads and other writes on their ordinary paths.
  const journey=createJourneySession(params,{
    getItem:k=>localStorage.getItem(k),removeItem:k=>localStorage.removeItem(k),
    setItem(k,v){
      if(window.denySwitch&&k==='elsewhere.journey.slot.v1'){
        window.denySwitch=false;
        throw new DOMException('Full','QuotaExceededError');
      }
      localStorage.setItem(k,v);
    }
  });
  const flags=narrativeFlags(params,journey.mode);
  const launch=firstLaunch(flags,params,journey.free?localStorage:journey.storage);
  const saved=journey.resume(county,world);
  const knowledge=journey.free?null:createKnowledge({world,storage:journey.storage,
    story:readNarrativeState(journey.storage)});
  const director=journey.free?null:createDirector({flags,storage:journey.storage,knowledge});
  const journal=journey.free?createDiscoveryJournal({world,seed:world.seed,pauseMenu:document.createElement('section')}):null;
  document.querySelector('#app').hidden=false;
  const ui=createGameUI();
  ui.connect({journey,onResume(){
    if(!journey.begin())throw Error('Unable to resume');
    launch.finish();
  },onJourney(mode,restart){
    if(restart&&!journey.startOver())return false;
    window.next=journeyLink(location.href,mode);
    return true;
  }});
  ui.ready({autoStart:params.get('entry')==='drive'});
  window.returnHome=()=>ui.open('home');
  window.checkpoint=index=>{
    const pose=driveStartPose(county,DRIVE_STARTS[index],journey.free?1:-1);
    journey.checkpoint(county,pose,pose.yaw,1,true,world);
    if(journey.free){
      const plan=world.authored().plan('orchard_screen'),v=plan.arrivalVolumes?.[0]||plan.forecourt;
      journal.update(.6,sitePoint(plan,v.x,v.z));
    }else{
      knowledge.update({position:pose,heading:pose.yaw,speed:0,dt:0});
      if(!knowledge.save())throw Error(knowledge.persistenceError);
      director.save();
    }
    ui.open('home');
    return {pose,sites:journal?.state.found};
  };
  window.retiredRoad=id=>{
    // A future atlas might lose this checkpoint. Exercise a detached copy
    // without changing the canonical county or writing a degraded save.
    const retired=Object.create(county,{roads:{value:new Map(county.roads)}});
    if(!retired.roads.delete(id)||!knowledge.localRanges(id).length)throw Error('Missing fixture road');
    const future=Object.create(world,{county:{value:retired}});
    const k=createKnowledge({world:future,storage:journey.storage,story:director.state});
    return {pose:journey.resume(retired,future),error:k.persistenceError,
      ranges:k.localRanges(id).length,hints:k.hints().length};
  };
  const surface=saved&&county.candidates(saved.x,saved.z).find(q=>q.edge===saved.roadId);
  return {mode:journey.mode,blocked:journey.blocked,hasJourney:journey.hasJourney,
    opening:launch.play,saved,surface:surface?.structure,height:surface?.surfaceY,
    state:director?.state,sites:journal?.state.found,visits:knowledge&&county.manifest.siteIds.filter(id=>knowledge.visited(id)),
    hints:knowledge?.hints().length,coast:knowledge?.recalled('keeper_pier'),sound:ui.settings.sound};
}

let old,host,browser;
try{
  const tree=execFileSync('git',['archive','--format=tar',revision,'--','src','index.html',
    'style.css','package.json','assets/source/controller-console/design.json'],{maxBuffer:16*1024*1024});
  execFileSync('tar',['-xf','-','-C',root],{input:tree});
  for(const dir of ['node_modules','public'])symlinkSync(realpathSync(dir),resolve(root,dir),'dir');
  old=await openMapHost(root);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??
    (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const snapshot=()=>page.evaluate(()=>({...localStorage}));
  const click=action=>page.locator('[data-menu-action="'+action+'"]:visible').first().click();
  await page.goto(old.url);
  const atlas=await page.evaluate(loadMapWorld,true);
  const playback=await page.evaluate(writeOriginal),before=await snapshot();
  const prior=JSON.parse(before[story]);
  assert.deepEqual(playback.sites,['blue_hour_lido']);
  assert.deepEqual(playback.events,['window']);
  assert.deepEqual(playback.cues,['R01a','R01b','R01c','W01','W02']);
  assert(prior.elapsed>840&&prior.distance>6200&&prior.heard.R01&&prior.heard.window);
  assert(prior.memories.window&&prior.memories.roads.some(r=>r.stops>0));
  assert(before[survey]&&before[intro]==='seen'&&JSON.parse(before[prefs]).sound===37);
  assert(!before[geo]&&!before[lane]&&!before[slot]);

  host=await openMapHost();
  await page.route(old.url+'/**',route=>route.continue({url:route.request().url().replace(old.url,host.url)}));
  async function open(next){
    if(next)await page.goto(await page.evaluate(()=>window.next));
    else await page.reload();
    assert.equal(new URL(page.url()).origin,old.url);
    assert.deepEqual(await page.evaluate(loadMapWorld,true),atlas);
    const state=await page.evaluate(openCurrent);
    assert(!state.blocked);
    assert.equal(state.sound,37);
    return state;
  }
  function laneRestored(from,to){
    assert.equal(to.surface,'ground');
    assert.equal(to.height,to.saved.y);
    assert.equal(to.saved.roadId,from.roadId);
    assert.equal(to.saved.direction,from.direction);
    assert(Math.hypot(to.saved.x-from.x,to.saved.z-from.z)<18&&Math.abs(to.saved.y-from.y)<2.5);
  }
  const resumed=await open(false);
  assert.equal(resumed.mode,'elsewhere');
  assert(resumed.hasJourney&&!resumed.opening&&!resumed.saved);
  assert.deepEqual(resumed.state,prior);
  assert.deepEqual(resumed.visits,[]);
  assert(resumed.coast&&resumed.hints===1);
  assert.deepEqual(await snapshot(),before);
  await click('new-journey');
  await click('cancel');
  assert.deepEqual(await snapshot(),before);
  await click('drive');
  const home=await page.evaluate(()=>window.checkpoint(0));
  const upgraded=await snapshot();
  assert(upgraded[lane]&&upgraded[geo]);
  for(const key of Object.keys(before))assert.equal(upgraded[key],before[key],key);
  await click('free');
  const free=await open(true);
  assert.equal(free.mode,'free');
  assert(!free.opening&&!free.saved&&!free.state);
  assert.deepEqual(free.sites,playback.sites);
  const detour=await page.evaluate(()=>window.checkpoint(1));
  assert.deepEqual(detour.sites,['blue_hour_lido','orchard_screen']);
  const afterFree=await snapshot();
  const protectedRecords=data=>Object.fromEntries(Object.entries(data).filter(([k])=>
    ![survey,freeLane,'elsewhere.mode.v1'].includes(k)));
  assert.deepEqual(protectedRecords(afterFree),protectedRecords(upgraded));
  assert(afterFree[freeLane]);
  await click('drive');
  const returned=await open(true);
  assert.equal(returned.mode,'elsewhere');
  laneRestored(home.pose,returned);
  assert.deepEqual(returned.state,prior);
  assert.deepEqual(returned.visits,[]);
  assert(returned.coast&&returned.hints===1);
  const safe=await snapshot();
  assert.deepEqual(protectedRecords(safe),protectedRecords(upgraded));
  assert.deepEqual(await page.evaluate(id=>window.retiredRoad(id),home.pose.roadId),
    {pose:null,error:null,ranges:0,hints:1});
  await page.evaluate(()=>{window.returnHome();window.denySwitch=true;});
  await click('new-journey');
  await click('start-over');
  assert(await page.locator('[data-reset-failed]').isVisible());
  await click('cancel');
  assert.deepEqual(await snapshot(),safe);
  await click('new-journey');
  await click('start-over');
  const fresh=await open(true);
  assert(fresh.opening&&!fresh.saved&&fresh.state.elapsed===0&&!fresh.hints);
  await page.evaluate(()=>window.checkpoint(2));
  const rotated=await snapshot();
  for(const key of Object.keys(safe))assert.equal(rotated[key],safe[key],key);
  assert.equal(rotated[slot],'1');
  assert.equal(rotated['journey.2.'+intro],'seen');
  assert.equal(JSON.parse(rotated['journey.2.'+story]).elapsed,0);
  assert(rotated['journey.2.'+geo]&&rotated['journey.2.'+lane]&&rotated['journey.2.'+lane]!==safe[lane]);
  await click('free');
  const freeAgain=await open(true);
  laneRestored(detour.pose,freeAgain);
  assert.deepEqual(freeAgain.sites,detour.sites);
  assert.deepEqual(errors,[]);
  const report={revision,browser:browser.version(),originKept:true,
    original:{...playback,seconds:prior.elapsed,metres:prior.distance,phase:prior.phase,keys:Object.keys(before),
      storyBytes:Buffer.byteLength(before[story])},
    resumed:{physicalVisits:resumed.visits.length,recalledHints:resumed.hints,storyIntact:true,
      storyRoad:returned.saved.roadId,freeRoad:freeAgain.saved.roadId,grounded:true,retiredRoadRejected:true,settings:returned.sound},
    reset:{cancelled:true,rejectedSlotWrite:true,confirmedNewSlot:rotated[slot],originalPreserved:true},
    limits:'Chromium, original modules, survey poses and menu callbacks. No renderer, Jolt, sound, hardware or real disk pressure.'};
  mkdirSync('artifacts/ch00',{recursive:true});
  writeFileSync('artifacts/ch00/legacy.json',JSON.stringify(report,null,2)+'\n');
  console.log(report);
}finally{
  await browser?.close();
  await host?.close();
  await old?.close();
  rmSync(root,{recursive:true,force:true});
}
