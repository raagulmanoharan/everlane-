// Compare the same seeded understory output and slice times in a real World.
// This is browser CPU work without WebGL rendering, not a hardware FPS test.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {createHash}=require('node:crypto');const fs=require('node:fs');
const base=process.env.PROFILE_URL||'http://127.0.0.1:5414',label=process.argv[2]||'candidate';
if(!/^[a-z0-9-]+$/.test(label))throw new Error('Invalid profile label');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});const errors=[];
 try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__understory-profile',r=>r.fulfill({contentType:'text/html',body:`<script type="module">
   import {World} from '/src/world.js';
   const entry=await fetch('/src/atmosphere.js').then(r=>r.text());const THREE=await import(JSON.parse(entry.match(/from (.*?);/)[1]));
   const world=new World(new THREE.Scene(),'evergreen');await world.ready;
   const camera=new THREE.Vector3(world.roadCenter(180)-1.8,0,180);world.undergrowth.update(camera);
   const samples=[];
   for(const [cx,cz] of [[0,3],[1,3],[-1,3],[1,2],[-1,2],[2,3],[-2,3],[1,1],[-1,1],[0,1]]){
    const ox=cx*64,oz=cz*64,group=new THREE.Group();group.userData.trees=world.treesAt(cx,cz);
    const slices=[],start=performance.now();
    if(typeof world.undergrowth.build==='function'){
     const job=world.undergrowth.build(world,group,ox,oz);let r;
     do{const t=performance.now();r=job.next();slices.push(performance.now()-t);}while(!r.done);
    }else{const t=performance.now();world.undergrowth.populate(world,group,ox,oz);slices.push(performance.now()-t);}
    const elapsed=performance.now()-start;
    const meshes=group.children.map(m=>({name:m.name,count:m.count,matrices:Array.from(m.instanceMatrix.array.slice(0,m.count*16))}));
    samples.push({cell:[cx,cz],elapsed,slices,plants:group.userData.botanicalPlants||0,shrubs:group.userData.treeBaseShrubs||0,meshes});
    world.undergrowth.release(group);for(const mesh of group.children)mesh.dispose();
   }
   window.result=samples;
  </script>`}));
  await page.goto(base+'/__understory-profile');await page.waitForFunction(()=>window.result,null,{timeout:180000});
  const raw=await page.evaluate(()=>window.result);if(errors.length)throw Error(errors.join('\n'));
  const samples=raw.map(({meshes,slices,...sample})=>({...sample,meshCount:meshes.length,hash:createHash('sha256').update(JSON.stringify(meshes)).digest('hex'),maxSliceMs:Math.max(...slices),sliceCount:slices.length}));
  const report={label,scope:'10 deterministic understory chunks, browser CPU without WebGL',samples,errors};
  fs.mkdirSync('artifacts',{recursive:true});fs.writeFileSync(`artifacts/understory-${label}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
