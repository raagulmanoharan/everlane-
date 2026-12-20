// TMPDIR=/dev/shm node tools/narrative/bench-v3-urban.mjs [candidate revision]
// Isolate the discovery and driving-map calls. Both revisions use the same
// survey, poses, draw clock, browser and viewport. No in-game instrumentation.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,mkdtempSync,realpathSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {stats} from './bench-browser.mjs';
import {openMapHost} from './bench-v3.mjs';
import {loadMapWorld} from './bench-v3-page.mjs';

const revisions={before:'6b0b62272e708f07cec32f8762ce760df8b2686f',
  after:execFileSync('git',['rev-parse','--verify','--end-of-options',(process.argv[2]??'HEAD')+'^{commit}'],
    {encoding:'utf8'}).trim()};
const root=mkdtempSync(resolve(tmpdir(),'elsewhere-urban-'));
async function host(name){
  const dir=resolve(root,name);
  mkdirSync(dir);
  const source=execFileSync('git',['archive',revisions[name],'--','src','index.html','style.css',
    'package.json','assets/source/controller-console/design.json'],{maxBuffer:16*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:source});
  for(const link of ['node_modules','public'])symlinkSync(realpathSync(link),resolve(dir,link),'dir');
  return openMapHost(dir);
}

async function prepare(){
  const {world,county}=window.mapWorld;
  const [{createKnowledge},{createDrivingMap},{mapRoads},{avenueAt}]=await Promise.all(
    ['narrative/knowledge','map-chart','map-roads','crosstown'].map(name=>import('/src/'+name+'.js')));
  const {sections,centres}=county.manifest.crosstown;
  const road=i=>county.roads.get(sections[i].road);
  const crossings=[];
  for(let i=1;i<sections.length;i++){
    // Count only shared graph nodes that the survey calls urban junction
    // centres. Neither a nearby overpass nor a slip-lane arm qualifies.
    const left=road(i-1),right=road(i);
    const shared=left.connections.find(a=>right.connections.some(b=>b.node===a.node));
    if(!shared)throw Error('Disconnected Crosstown sections');
    const c=centres.find(c=>c.urban&&c.id===shared.node);
    if(!c)continue;
    const nearby=county.surfacesNear(c.x,c.z,340);
    const ids=new Set(nearby.map(q=>q.edge));
    const arms=[...ids].filter(id=>county.roads.get(id).connections.some(v=>v.node===c.id)).length;
    if(arms<3)throw Error('Unbranched junction '+c.id);
    crossings.push({id:c.id,street:c.street,m:sections[i].start,arms,edges340m:ids.size,segments340m:nearby.length});
  }
  const paths=mapRoads(county,world.authored().all(),true);
  const trace=Array.from({length:4001},(_,i)=>{
    const s=i/4,{x,y,z,tx,tz}=avenueAt(county,s);
    return {position:{x,y:y+.055,z},heading:Math.atan2(-tx,-tz),speed:15,dt:1/60,
      approaching:crossings.some(c=>s<=c.m&&c.m-s<=50)};
  });
  window.runUrban=async()=>{
    localStorage.clear();
    const memory=createKnowledge({world,storage:localStorage});
    const canvas=document.body.appendChild(document.createElement('canvas'));
    const paint=createDrivingMap(canvas,world,paths,memory);
    const c=canvas.getContext('2d'),transform=c.setTransform.bind(c);
    let paints=0;
    c.setTransform=(...args)=>{paints++;return transform(...args);};
    const samples=[];
    for(let i=0;i<trace.length;i++){
      if(i%100===0)await new Promise(requestAnimationFrame);
      const pose=trace[i],before=paints,angle=Math.atan2(-Math.sin(pose.heading),-Math.cos(pose.heading));
      const start=performance.now();
      memory.update(pose);
      const mid=performance.now();
      paint(pose.position,angle,null,i*1000/60);
      const end=performance.now();
      if(i)samples.push([mid-start,end-mid,paints!==before,pose.approaching]);
    }
    canvas.remove();
    const driven=new Set(),previews=new Set();
    let metres=0;
    for(const [id,ranges] of memory.roads())for(const [a,b,w] of ranges){
      if(w===1){metres+=b-a;driven.add(id);}else previews.add(id);
    }
    if(memory.persistenceError)throw Error(memory.persistenceError);
    return {samples,history:{drivenM:metres,drivenEdges:driven.size,previewEdges:previews.size,
      drivenSections:sections.filter(s=>driven.has(s.road)).length,visited:memory.visited('crosstown')}};
  };
  return {seed:county.manifest.seedNumber,sections:sections.length,crossings,
    streets:new Set(crossings.map(c=>c.street)).size};
}

function metrics(samples){
  const sum=k=>samples.reduce((n,row)=>n+row[k],0);
  const painted=samples.filter(r=>r[2]);
  return {discoveryMs:sum(0),minimapMs:sum(1),combinedMs:sum(0)+sum(1),
    updates:stats(samples.map(([d,m])=>d+m)),paintMs:stats(painted.map(r=>r[1]))};
}
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE??'playwright');
const viewport={width:1440,height:900},servers={},pages={},errors=[],runs=[];
const report={revisions,viewport,runs,notes:[
  'Central Crosstown from 0 to 1000 m, eastbound centreline at 15 m/s. 4000 updates per pass after the spawn sample.',
  'The 50 m before each connected junction is a subset of the full pass. Density uses the 340 m atlas segment query at each centre. Edge IDs include junction turns.',
  'Fresh discovery, localStorage and minimap per pass. Three alternating pairs reuse one page per revision. Includes periodic saves and canvas submission.',
  'A fixed 60 Hz simulation clock drives discovery and minimap throttling. Yield every 100 updates. Timings use the actual browser clock, subject to quantisation and host load.',
  'Headless Chromium at DPR 1. No routing, physics, GPU world, frame pacing, device, FPS or long-session claims. Uses the same installed public atlas for both source archives.'
]};
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??
    (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
  report.browser=browser.version();
  for(const name of Object.keys(revisions)){
    servers[name]=await host(name);
    const page=pages[name]=await browser.newPage({viewport,deviceScaleFactor:1});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(servers[name].url);
    await page.evaluate(loadMapWorld,false);
    const route=await page.evaluate(prepare);
    assert(route.streets>=4&&route.crossings.length>=5);
    if(report.route)assert.deepEqual(route,report.route);
    report.route=route;
  }
  const pooled={before:[],after:[]};
  for(const name of ['before','after','after','before','before','after']){
    const page=pages[name];
    await page.bringToFront();
    const {samples,history}=await page.evaluate(()=>window.runUrban());
    assert.equal(samples.length,4000);
    assert(history.visited&&history.drivenM>975);
    assert.equal(history.drivenSections,report.route.sections);
    if(report.history)assert.deepEqual(history,report.history);
    report.history=history;
    const result=metrics(samples);
    assert(result.paintMs.count>1000);
    runs.push({name,discoveryMs:result.discoveryMs,minimapMs:result.minimapMs,combinedMs:result.combinedMs,
      paints:result.paintMs.count,maxMs:result.updates.max});
    pooled[name].push(...samples);
  }
  assert.deepEqual(errors,[]);
  for(const [name,samples] of Object.entries(pooled)){
    const passes=runs.filter(r=>r.name===name);
    report[name]={medianPassMs:stats(passes.map(r=>r.combinedMs)).p50,
      all:metrics(samples),approaching:metrics(samples.filter(r=>r[3]))};
  }
  const out=resolve('artifacts/v3/urban.json');
  mkdirSync(resolve('artifacts/v3'),{recursive:true});
  const json=JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(3):v);
  writeFileSync(out,json+'\n');
  console.log(json);
}finally{
  await browser?.close();
  for(const server of Object.values(servers))await server.close();
  rmSync(root,{recursive:true,force:true});
}
