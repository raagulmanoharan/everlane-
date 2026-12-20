// TMPDIR=/dev/shm node tests/v3-browser-history.mjs
// The browser keeps its own localStorage across a same-origin upgrade. No
// saved ranges, destination levels or localStorage values are injected.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,realpathSync,rmSync,symlinkSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {openMapHost} from '../tools/narrative/bench-v3.mjs';
import {loadMapWorld,prepareMapPage} from '../tools/narrative/bench-v3-page.mjs';

const revision='6b0b62272e708f07cec32f8762ce760df8b2686f';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE??'playwright');
const root=mkdtempSync(resolve(tmpdir(),'elsewhere-history-'));
const driver='tools/narrative/bench-v3-page.mjs';
function checkout(){
  const tree=execFileSync('git',['archive','--format=tar',revision,'--',driver,'src','index.html',
    'style.css','package.json','assets/source/controller-console/design.json'],{maxBuffer:16*1024*1024});
  execFileSync('tar',['-xf','-','-C',root],{input:tree});
  for(const dir of ['node_modules','public'])symlinkSync(realpathSync(dir),resolve(root,dir),'dir');
  return import(pathToFileURL(resolve(root,driver)));
}

// Supply the director's phases independently. This test exercises the
// geographic save, including what a resumed driver can see and then learn.
async function inspect(story){
  const {county,world}=window.mapWorld;
  const [{createKnowledge},{destinations}]=await Promise.all([
    import('/src/narrative/knowledge.js'),import('/src/map-destinations.js')]);
  const ids=destinations(county,world.authored().all()).map(d=>d.id);
  const t=performance.now(),memory=createKnowledge({world,storage:localStorage,story});
  const readMs=performance.now()-t;
  function snapshot(){
    const roads=[...memory.roads()];
    return {visible:Object.fromEntries(roads),opacity:memory.sourceOpacity,hints:memory.hints(),
      personal:Object.fromEntries(roads.map(([id])=>[id,memory.localRanges(id)]).filter(([,r])=>r.length)),
      levels:Object.fromEntries(ids.map(id=>[id,memory.level(id)])),error:memory.persistenceError};
  }
  window.inspection={memory,snapshot};
  return {readMs,hasPreviewWeight:memory.previewWeight!=null,state:snapshot()};
}

async function rebuild(){
  const {memory,snapshot}=window.inspection,{county,world}=window.mapWorld;
  const {mapRoads}=await import('/src/map-roads.js');
  const points=mapRoads(county,world.authored().all(),true).find(a=>a.r.id==='keeper_pier/main').points;
  memory.interrupt();
  for(let i=points.length-40*8;i<points.length;i+=8){
    const x=points[i],z=points[i+2],dx=x-points[i-8],dz=z-points[i-6];
    memory.update({position:{x,y:points[i+1]+.055,z},heading:Math.atan2(-dx,-dz),
      speed:Math.hypot(dx,dz)/.2,dt:.2});
  }
  const t=performance.now();
  if(!memory.save())throw Error(memory.persistenceError);
  return {saveMs:performance.now()-t,state:snapshot()};
}

function compare(got,expected){
  assert.equal(got.error,null);
  for(const key of ['hints','levels','opacity'])assert.deepEqual(got[key],expected[key],key);
  for(const key of ['personal','visible']){
    assert.equal(Object.keys(got[key]).length,Object.keys(expected[key]).length,key);
    for(const [id,ranges] of Object.entries(expected[key]))assert.deepEqual(got[key][id],ranges,key+' '+id);
  }
}
function totals(state){
  const ranges=Object.values(state.personal).flat();
  const sum=w=>Math.round(ranges.reduce((n,[a,b,weight])=>n+(weight===w?b-a:0),0));
  return {roads:Object.keys(state.personal).length,visibleRoads:Object.keys(state.visible).length,
    ranges:ranges.length,driven:sum(1),preview:sum(.68),
    visited:Object.values(state.levels).filter(n=>n===3).length,hints:state.hints.length};
}

// Normal saves on one road are a single write, without a header change.
// Two tabs in a fresh context see the same storage but keep different maps.
async function checkContinuedRoad(browser,url) {
  const context=await browser.newContext();
  async function openTab(){
    const tab=await context.newPage();
    await tab.goto(url);
    await tab.evaluate(loadMapWorld,false);
    await tab.evaluate(async()=>{
      const {createKnowledge}=await import('/src/narrative/knowledge.js');
      const {roadStation}=await import('/src/narrative/turnouts.js');
      const {world,county}=window.mapWorld;
      const memory=createKnowledge({world,storage:localStorage});
      window.continueRoad=start=>{
        memory.interrupt();
        for(let i=start;i<=start+4;i++){
          const position=roadStation(county,'belt-8-3',i);
          memory.update({position,heading:position.yaw,speed:32,dt:.25});
        }
        return {ok:memory.save(),error:memory.persistenceError,data:{...localStorage}};
      };
    });
    return tab;
  }
  try{
    const active=await openTab();
    const initial=await active.evaluate(()=>window.continueRoad(110));
    assert(initial.ok);
    const other=await openTab();
    const next=await active.evaluate(()=>window.continueRoad(350));
    assert(next.ok);
    const key='elsewhere.geography.v1';
    assert(initial.data[key]&&initial.data[key]===next.data[key]);
    assert.notDeepEqual(initial.data,next.data);
    const outdated=await other.evaluate(()=>window.continueRoad(210));
    assert.equal(outdated.ok,false);
    assert.equal(outdated.error,'changed');
    assert.deepEqual(outdated.data,next.data);
    assert.deepEqual(await active.evaluate(()=>({...localStorage})),next.data);
    return {sameHeader:true,rejectedStaleTab:true};
  }finally{await context.close();}
}

let original,current,browser;
try{
  const previous=await checkout();
  original=await openMapHost(root);
  browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  });
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(original.url);
  const atlas=await page.evaluate(previous.loadMapWorld,false);
  const t=performance.now();
  const {extensive:{entries,bytes,metres,updates,junctionLegs,saveMs}}=await page.evaluate(previous.recordJourneys);
  const journeyMs=Math.round(performance.now()-t);
  assert(metres>280000&&updates>70000&&junctionLegs>0);
  const decline={phase:'deterioration',decline:.45},reversed={phase:'reversal',reversed:true};
  const old=await page.evaluate(inspect,decline);
  // This getter was introduced after the archived trip writer. Checking
  // it on either side of the reload catches a stale browser/module cache.
  assert.equal(old.hasPreviewWeight,false);
  assert.equal(old.state.error,null);
  assert.equal(old.state.hints.length,3);
  assert.equal(old.state.opacity,.55);
  assert(Object.values(old.state.visible).some(runs=>runs.some(([, ,w])=>w===.68*.55)));
  assert(totals(old.state).roads>1000);

  // Keep the tab and origin. Switch the server handling its requests and
  // reload with HTTP caching disabled, like receiving an updated bundle.
  current=await openMapHost();
  await page.route(original.url+'/**',route=>route.continue({
    url:route.request().url().replace(original.url,current.url)}));
  await page.reload();
  assert.equal(new URL(page.url()).origin,original.url);
  assert.deepEqual(await page.evaluate(loadMapWorld,false),atlas);
  const restored=await page.evaluate(inspect,decline);
  assert.equal(restored.hasPreviewWeight,true,'The reloaded tab must use the new source');
  compare(restored.state,old.state);
  const personal={...old.state,visible:old.state.personal,hints:[],opacity:0};
  for(const story of [{phase:'disconnection'},reversed]){
    const after=await page.evaluate(s=>{
      window.inspection.memory.setStory(s);
      return window.inspection.snapshot();
    },story);
    compare(after,personal);
  }
  const built=await page.evaluate(rebuild);
  assert.notEqual(old.state.levels.keeper_pier,3);
  assert.equal(built.state.levels.keeper_pier,3);
  assert(totals(built.state).driven>totals(old.state).driven);
  for(const [id,ranges] of Object.entries(personal.personal)){
    assert.deepEqual(built.state.personal[id],ranges,id);
  }
  await page.reload();
  await page.evaluate(loadMapWorld,false);
  const again=await page.evaluate(inspect,reversed);
  compare(again.state,built.state);
  await page.evaluate(prepareMapPage,{mode:'reconstructed'});
  const {draw,history}=await page.evaluate(async()=>{
    window.mapBench.setup();
    const draw=await window.mapBench.open(),{history}=window.mapBench.snapshot();
    await window.mapBench.dispose();
    return {draw,history};
  });
  assert.equal(history.persistenceError,null);
  assert.equal(history.hints,0);
  assert.equal(Math.round(history.driven),totals(built.state).driven);
  assert.equal(draw.mode,'memory');
  assert.deepEqual(errors,[]);
  const tabs=await checkContinuedRoad(browser,current.url);
  console.log({revision,metres,updates,junctionLegs,entries:entries.length,bytes,journeyMs,saveMs,tabs,
    original:totals(old.state),restored:totals(restored.state),rebuilt:totals(again.state),
    oldReadMs:old.readMs,restoredReadMs:restored.readMs,rebuiltSaveMs:built.saveMs,
    rebuiltReadMs:again.readMs,settledMs:draw.settled});
}finally{
  await browser?.close();
  await current?.close();
  await original?.close();
  rmSync(root,{recursive:true,force:true});
}
