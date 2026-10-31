// Conservative streaming coverage probe: records chunks published close enough
// to be visible. It does not substitute for actual driving captures.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const label=process.argv[2]||'candidate',base=process.env.PROFILE_URL||'http://127.0.0.1:5410';
if(!/^[a-z0-9-]+$/.test(label))throw new Error('Invalid profile label');
(async()=>{
 fs.mkdirSync('artifacts',{recursive:true});
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 const errors=[];
 try{
  const p=await browser.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await p.route('**/__chunk-pop-probe',r=>r.fulfill({contentType:'text/html',body:`<script type="module">
   import {World} from '/src/world.js';
   const entry=await fetch('/src/atmosphere.js').then(r=>r.text());const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const world=new World(new THREE.Scene(),'evergreen');await world.ready;
   const p=new THREE.Vector3(world.roadCenter(180)-1.8,world.roadHeight(180),180);
   world.preload(p);await world.vegetation.settled();window.__chunkProbe={world,p,THREE};
  </script>`}));
  await p.goto(base+'/__chunk-pop-probe');await p.waitForFunction(()=>window.__chunkProbe,null,{timeout:180000});
  const result=await p.evaluate(async()=>{
   const {world,p}=window.__chunkProbe,known=new Set(world.chunks.keys()),published=[];
   for(let i=0;i<1400;i++){
    p.z=180-i*.5;p.x=world.roadCenter(p.z)-1.8;world.update(p);
    for(const [key,chunk] of world.chunks){
     if(known.has(key))continue;known.add(key);
     const dx=Math.max(0,Math.abs(chunk.group.position.x-p.x)-32),dz=Math.max(0,Math.abs(chunk.group.position.z-p.z)-32);
     published.push({z:p.z,key,nearestDistance:Math.hypot(dx,dz),buildings:(chunk.group.userData.buildings||[]).length,trees:(chunk.group.userData.trees||[]).length});
    }
    for(const key of known)if(!world.chunks.has(key))known.delete(key);
    if(i%4===0)await new Promise(resolve=>setTimeout(resolve,0));
   }
   return {published,loaded:world.chunks.size,pending:world.state.pendingChunks};
  });
  assert.equal(errors.length,0,errors.join('\n'));
  const categories={under150:result.published.filter(p=>p.nearestDistance<150).length,under260:result.published.filter(p=>p.nearestDistance<260).length,total:result.published.length};
  const report={label,scope:'700 m position sweep; nearest tile bounds, not camera visibility',categories,...result,errors};
  fs.writeFileSync(`artifacts/chunk-pop-${label}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({label,categories,loaded:result.loaded,pending:result.pending,errors}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
