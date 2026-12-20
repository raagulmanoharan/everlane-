// Isolated map benchmark. The same DOM, atlas, map and pause UI as gameplay,
// without WebGPU, Jolt, game boot or a synthetic road graph.
// TMPDIR=/dev/shm node tools/narrative/bench-v3.mjs review
// TMPDIR=/dev/shm V3_CAPTURE=1 node tools/narrative/bench-v3.mjs plates
import {execFileSync} from 'node:child_process';
import {cpSync,mkdirSync,mkdtempSync,realpathSync,rmSync,symlinkSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {stats} from './bench-browser.mjs';
import {loadMapWorld,prepareMapPage,recordJourneys} from './bench-v3-page.mjs';

const modesAvailable=['baseline','free','local','partial','extensive','deteriorating','reconstructed'];
const desktop={width:1440,height:900},mobile={width:844,height:390};

export const revision='cad16b454fcb115c00d454c1d0bf58644201c77c';
function sourceTree(baseline){
  const root=mkdtempSync(resolve(tmpdir(),'elsewhere-v3-source-'));
  const files=['src','index.html','style.css','package.json','assets/source/controller-console/design.json'];
  if(baseline){
    const source=execFileSync('git',['archive','--format=tar',revision,'--',...files],{maxBuffer:16*1024*1024});
    execFileSync('tar',['-xf','-','-C',root],{input:source});
  }else for(const file of files)cpSync(file,resolve(root,file),{recursive:true});
  for(const dir of ['public','node_modules'])symlinkSync(realpathSync(dir),resolve(root,dir),'dir');
  return {root,close:()=>rmSync(root,{recursive:true,force:true})};
}

export async function openMapHost(root=process.cwd()){
  const cacheDir=mkdtempSync(resolve(tmpdir(),'elsewhere-v3-vite-'));
  const server=await createServer({root,configFile:false,cacheDir,logLevel:'error',
    server:{host:'127.0.0.1',port:0,watch:null,hmr:false,fs:{
      allow:[root,realpathSync(resolve(root,'node_modules')),realpathSync(resolve(root,'public')),cacheDir]}},
    optimizeDeps:{entries:['src/world.js','src/county-map.js','src/game-ui.js']},
    plugins:[{name:'map-only',transformIndexHtml:{order:'pre',handler(html){
      return html.replace('<script type="module" src="/src/entry.js"></script>','<link rel="stylesheet" href="/style.css">');
    }}}]});
  await server.listen();
  const url='http://127.0.0.1:'+server.httpServer.address().port;
  return {url,async close(){
    await server.close();
    rmSync(cacheDir,{recursive:true,force:true});
  }};
}

export function driveStats({samples,...drive}){
  return {...drive,ms:stats(samples.map(s=>s.ms)),memoryMs:stats(samples.map(s=>s.memory)),
    paintFrameMs:stats(samples.filter(s=>s.painted).map(s=>s.ms)),rafGapMs:stats(samples.map(s=>s.gap)),
    totalMs:samples.reduce((sum,s)=>sum+s.ms,0),memoryTotalMs:samples.reduce((sum,s)=>sum+s.memory,0)};
}

function fingerprint(root){
  const hash=createHash('sha256');
  for(const name of ['../style.css','../index.html','county-atlas.js','county-map.js','county-map.css','map-chart.js','map-roads.js','map-destinations.js',
      'map-memory.js','map-projection.js','county-route-planner.js','route-guidance.js',
      'narrative/knowledge.js','narrative/knowledge-store.js','narrative/geography.js','game-ui.js']){
    const path=resolve(root,'src',name);
    if(existsSync(path))hash.update(name).update(readFileSync(path));
  }
  return hash.digest('hex');
}

async function fixtures(browser,host){
  const page=await browser.newPage();
  try{
    await page.goto(host.url);
    await page.evaluate(loadMapWorld);
    return await page.evaluate(recordJourneys);
  }finally{await page.close();}
}

// Capture the actual pause UI. Keep all screenshot work in separate contexts
// from timed runs. Rotate and drag in the same page to exercise resize and
// gesture handling without adding synthetic camera controls.
async function captureViews(page,cdp,call,mode,out){
  const views={};
  for(const [name,viewport] of Object.entries({desktop,mobile,portrait:{width:390,height:844}})){
    await page.setViewportSize(viewport);
    await page.evaluate(async()=>{
      await document.fonts.ready;
      for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);
    });
    const before=await call('snapshot');
    const {view}=before.state;
    assert.equal(view.width,Math.max(viewport.width,viewport.height));
    assert(view.height>0&&view.height<=Math.min(viewport.width,viewport.height));
    const car=await page.locator('.chart-driver').boundingBox();
    assert(car&&car.x>=0&&car.y>=0&&car.x+car.width<=viewport.width&&car.y+car.height<=viewport.height,
      'Driver label clipped at '+name);
    if(name!=='portrait'){
      const {data}=await cdp.send('Page.captureScreenshot',{format:'webp',quality:76});
      const file=mode+'-'+name+'.webp',bytes=Buffer.from(data,'base64');
      writeFileSync(resolve(out,file),bytes);
      views[name]={file,bytes:bytes.length};
    }else views[name]={};
    const x=viewport.width*.6,y=viewport.height*.48;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x-63,y+38,{steps:6});
    await page.mouse.up();
    await page.mouse.wheel(0,200);
    await page.evaluate(async()=>{for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);});
    const after=await call('snapshot');
    assert.deepEqual(after.state.view,view,'Unexpected camera movement');
    assert.equal(after.state.route,null,'Unexpected route from drag');
    Object.assign(views[name],{view,car,dragAndWheelPaints:after.counts.chart-before.counts.chart});
  }
  // A keyboard selection and a trip through the Places tab happen after
  // taking the screenshots. Neither can make the first map reveal a site.
  const chart=page.locator('.chart-area canvas');
  const {focus}=(await call('snapshot')).state;
  if(mode!=='local')assert(focus);
  await chart.press('Enter');
  if(focus)await page.waitForFunction(()=>!document.querySelector('[data-map="clear"]').hidden,
    undefined,{timeout:12000});
  const {state}=await call('snapshot');
  assert.equal(state.route?.id??null,focus);
  await chart.press('Backspace');
  assert.equal((await call('snapshot')).state.route,null);
  await page.locator('.pause-tabs [data-menu-action="field-guide"]').click();
  const places=await page.locator('.map-places [data-map-place]').evaluateAll(
    buttons=>buttons.map(b=>b.dataset.mapPlace));
  if(mode==='local')assert.equal(places.length,0);
  if(!['baseline','free'].includes(mode))
    assert(!places.some(id=>['keeper_pier','orchard_screen','reservoir_steps'].includes(id)));
  views.navigation={route:state.route?.id??null,places};
  return views;
}

async function measure(browser,host,mode,frames,journeys,capture){
  const save=mode==='partial'?journeys.partial:['extensive','deteriorating','reconstructed'].includes(mode)?
    journeys.extensive:null;
  const context=await browser.newContext({viewport:desktop,deviceScaleFactor:1,
    storageState:save?{cookies:[],origins:[{origin:host.url,localStorage:save.entries}]}:undefined});
  const page=await context.newPage(),errors=[],memory={},threadMs={};
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  const cdp=await context.newCDPSession(page);
  await cdp.send('Performance.enable',{timeDomain:'threadTicks'});
  async function cpu(){
    const {metrics}=await cdp.send('Performance.getMetrics');
    return metrics.find(m=>m.name==='TaskDuration').value*1000;
  }
  async function timed(label,...args){
    const t=await cpu(),result=await call(...args);
    threadMs[label]=await cpu()-t;
    return result;
  }
  async function heap(stage){
    await cdp.send('HeapProfiler.collectGarbage');
    memory[stage]={...await cdp.send('Runtime.getHeapUsage'),...await cdp.send('Memory.getDOMCounters')};
  }
  const call=(key,...args)=>page.evaluate(([key,...args])=>window.mapBench[key](...args),[key,...args]);
  try{
    await page.goto(host.url);
    const atlas=await page.evaluate(loadMapWorld,!save);
    await page.evaluate(prepareMapPage,{mode});
    await heap('atlas');
    const setup=await call('setup');
    const first=await timed('first','open');
    const snapshot=await call('snapshot');
    assert.equal(setup.preOpenAssets.length,0,'Unexpected relief preload');
    const required=['county.webp','mist.webp','projection.bin'];
    if(!snapshot.history)required.push('landmarks.webp');
    assert.deepEqual(snapshot.assets.map(r=>r.name.split('/').at(-1)).sort(),required.sort());
    if(save){
      assert(!snapshot.history.persistenceError);
      assert(snapshot.history.driven>0,'No driven roads survived the reload');
    }
    if(snapshot.history)assert(!snapshot.assets.some(r=>r.name.endsWith('/landmarks.webp')));
    if(mode==='local'){
      assert.equal(snapshot.state.focus,null);
      assert(snapshot.history.preview>=250&&snapshot.history.preview<=500);
    }
    await heap('first');
    if(capture){
      const views=await captureViews(page,cdp,call,mode,capture);
      await heap('afterNavigation');
      const disposed=await call('dispose');
      await heap('disposed');
      assert(!disposed.mapNodes);
      assert.deepEqual(errors,[]);
      return {mode,atlas,snapshot,views,memory};
    }
    const repeat=await timed('repeat','repeat',8);
    await heap('repeat');
    const idle=await timed('idle','idle');
    const city=driveStats(await timed('city','drive','mere-riverside:link:1',14,frames));
    const fast=driveStats(await timed('fast','drive','peninsula-crescent',42,frames));
    await heap('afterDrive');
    const disposed=await call('dispose');
    await heap('disposed');
    assert.deepEqual(errors,[]);
    assert(repeat.wheel.sameView,'Wheel changed locked framing');
    assert.equal(repeat.wheel.repaints+repeat.idlePaints,0,'Unnecessary chart repaint');
    assert(!disposed.mapNodes,'Map DOM survived disposal');
    assert(fast.paints>0&&city.paints>0,'Minimap did not repaint in transit');
    return {mode,atlas,setup,first,history:snapshot.history,repeat,idle,city,fast,disposed,memory,threadMs};
  }catch(e){
    if(errors.length)console.error(errors);
    throw e;
  }finally{await context.close();}
}

export function summary(runs){
  const result={};
  for(const mode of new Set(runs.map(r=>r.mode))){
    const matched=runs.filter(r=>r.mode===mode);
    const median=fn=>stats(matched.map(fn)).p50;
    const opens=matched.flatMap(r=>r.repeat.observations);
    result[mode]={runs:matched.length,
      setupMs:median(r=>r.setup.mapMs+r.setup.knowledgeMs),firstMiniMs:median(r=>r.setup.firstMiniMs),
      startupMs:median(r=>r.setup.mapMs+r.setup.knowledgeMs+r.setup.firstMiniMs),
      firstOpenMs:median(r=>r.first.sync),firstSettledMs:median(r=>r.first.settled),
      firstThreadMs:median(r=>r.threadMs.first),reopenThreadMs:median(r=>r.threadMs.repeat/r.repeat.observations.length),
      repeatMs:stats(opens.map(o=>o.sync)),repeatSettledMs:stats(opens.map(o=>o.settled)),
      firstHeapDelta:median(r=>r.memory.first.usedSize-r.memory.atlas.usedSize),
      repeatHeapDelta:median(r=>r.memory.repeat.usedSize-r.memory.first.usedSize),
      afterDisposeHeapDelta:median(r=>r.memory.disposed.usedSize-r.memory.atlas.usedSize),
      idleMs:median(r=>r.idle.ms),cityMs:median(r=>r.city.totalMs),fastMs:median(r=>r.fast.totalMs)};
  }
  return result;
}

async function main([label='map',list=modesAvailable.join(','),n='3']){
  const capture=process.env.V3_CAPTURE==='1';
  const modes=list.split(','),repeat=capture?1:Number(n),frames=Number(process.env.V3_FRAMES??180);
  const once=(process.env.V3_ONCE??'').split(',').filter(Boolean);
  assert(/^[\w-]+$/.test(label)&&Number.isInteger(repeat)&&repeat>=1&&repeat<=20);
  assert(modes.every(m=>modesAvailable.includes(m)));
  assert(once.every(m=>modes.includes(m)));
  assert(Number.isInteger(frames)&&frames>=12&&frames<=360);
  const out=resolve('artifacts/narrative/bench',label);
  mkdirSync(out,{recursive:true});
  const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE??'playwright');
  const report={revision,frames:capture?0:frames,repeat,once,modes,runs:[],completed:false,notes:[
    'Isolated map in headless Chromium and Vite at DPR 1. No renderer, Jolt, gameplay FPS or hardware claims.',
    'Histories come from simulated poses along planner routes. Decline and reversal use explicit story flags.',
    ...capture?['Desktop 1440x900, narrow 844x390, rotated 390x844. This bypasses the desktop handoff on phones.']:[
    'Times in milliseconds. Sync is ui.open() return. Settled includes survey, relief images, chart drawing and two more rAFs.',
    'TaskDuration uses CDP threadTicks and includes the UI, rAF and instrumentation. Reopens include resume, wheel and idle checks.',
    'CDP heap after collection. Atlas and DOM included. Canvas and decoded image RGBA sizes are estimates, not GPU memory.',
    'Real atlas poses at 14 and 42 m/s, clamped rAF delta. Idle is 6000 synchronous updates. Locked view tested with wheel events.']
  ]};
  const save=()=>writeFileSync(resolve(out,capture?'views.json':'map.json'),JSON.stringify(report,null,2)+'\n');
  const tree=modes.includes('baseline')?sourceTree(true):null;
  const snapshot=modes.some(m=>m!=='baseline')?sourceTree(false):null;
  let browser,base,candidate;
  try{
    browser=await chromium.launch({headless:true,
      executablePath:process.env.CHROMIUM_PATH??(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
      args:['--disable-background-networking','--enable-precise-memory-info',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
    report.browser=browser.version();
    if(tree)base=await openMapHost(tree.root);
    if(snapshot)candidate=await openMapHost(snapshot.root);
    report.candidateSha256=snapshot?fingerprint(snapshot.root):null;
    const journeys=modes.some(m=>modesAvailable.indexOf(m)>=3)?await fixtures(browser,candidate):{};
    report.journeys=Object.fromEntries(Object.entries(journeys).map(([mode,{entries,...stats}])=>[mode,stats]));
    for(let i=0;i<repeat;i++)for(const mode of i%2?[...modes].reverse():modes){
      if(i&&once.includes(mode))continue;
      const run=await measure(browser,mode==='baseline'?base:candidate,mode,frames,journeys,capture?out:null);
      report.runs.push(run);
      if(!capture)report.summary=summary(report.runs);
      save();
      console.log(mode,i+1,JSON.stringify(capture?run.snapshot:report.summary[mode]));
    }
    const later=report.runs.filter(r=>['extensive','deteriorating','reconstructed'].includes(r.mode));
    for(const run of later){
      const state=r=>r.snapshot?.history??r.history;
      assert.equal(state(run).driven,state(later[0]).driven,'Personal road length changed after decline');
      assert.equal(state(run).hints,run.mode==='reconstructed'?0:3,'Unexpected recalled regions');
    }
    if(candidate)report.matchesWorkingTree=report.candidateSha256===fingerprint(process.cwd());
    report.completed=true;
  }catch(error){report.failure=error.stack;throw error;}
  finally{save();await browser?.close();await candidate?.close();await base?.close();tree?.close();snapshot?.close();}
}
if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url))await main(process.argv.slice(2));
