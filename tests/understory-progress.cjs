const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
const base=process.env.GAME_URL||'http://127.0.0.1:5414';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});const errors=[];
 try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__understory-progress-test',r=>r.fulfill({contentType:'text/html',body:`<script type="module">
   import {World} from '/src/world.js';
   const entry=await fetch('/src/atmosphere.js').then(r=>r.text());const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const world=new World(new THREE.Scene(),'evergreen');await world.ready;
   const viewer=new THREE.Vector3(world.roadCenter(180)-1.8,0,180);world.undergrowth.update(viewer);
   const make=()=>{const group=new THREE.Group();group.userData.trees=world.treesAt(1,3);return group;};
   const sync=make(),incremental=make();world.undergrowth.populate(world,sync,64,192);
   const task=world.undergrowth.build(world,incremental,64,192);let result,yields=0;
   do{result=task.next();if(!result.done){yields++;world.undergrowth.update(viewer);}}while(!result.done);
   const snapshot=g=>({plants:g.userData.botanicalPlants,shrubs:g.userData.treeBaseShrubs,meshes:g.children.map(m=>({name:m.name,count:m.count,matrices:Array.from(m.instanceMatrix.array.slice(0,m.count*16))}))});
   const same=JSON.stringify(snapshot(sync))===JSON.stringify(snapshot(incremental));
   world.undergrowth.release(sync);world.undergrowth.release(incremental);
   for(const group of [sync,incremental])for(const mesh of group.children)mesh.dispose();
   const before=world.undergrowth.state.residentBatches,partial=make(),interrupted=world.undergrowth.build(world,partial,64,192);let next;
   do{next=interrupted.next();}while(!next.done&&!partial.children.length);
   const hadPartial=partial.children.length>0;interrupted.return();world.release({group:partial});
   window.result={same,yields,plants:sync.userData.botanicalPlants,hadPartial,before,after:world.undergrowth.state.residentBatches};
  </script>`}));
  await page.goto(base+'/__understory-progress-test');await page.waitForFunction(()=>window.result,null,{timeout:180000});
  const r=await page.evaluate(()=>window.result);assert.equal(errors.length,0,errors.join('\n'));
  assert(r.same,'resuming between slices must preserve plant placement and transforms');
  assert(r.plants>0&&r.yields>20,'a populated chunk must yield regularly');
  assert(r.hadPartial);assert.equal(r.after,r.before,'cancelling a partially built chunk must release its batches');
  console.log(JSON.stringify({passed:true,yields:r.yields,plants:r.plants,partialCleanup:true}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
