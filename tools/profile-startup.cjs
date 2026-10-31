// Instrument the served development modules in memory; no game files are edited.
// Uses software WebGL in headless Chromium: timings are diagnostic, not GPU FPS.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const base=process.env.PROFILE_URL||'http://127.0.0.1:5410';
const label=process.argv[2]||'candidate';
if(!/^[a-z0-9-]+$/.test(label))throw new Error('Use a simple profile label');
const mark=name=>`performance.mark('${name}');`;
const replacements=[
  ['  const mobile=false;',`${mark('module-start')}  const mobile=false;`],
  ['    const world=new World(scene,worldSeed)',`${mark('world-construct-start')}    const world=new World(scene,worldSeed)`],
  ["sky=createScenicSky(scene);",`sky=createScenicSky(scene);${mark('world-construct-end')}world.ready.then(()=>performance.mark('world-ready'));`],
  ['  const cockpit=await createCockpit(camera,renderer,scene,{mobile});',`${mark('cockpit-start')}  const cockpit=await createCockpit(camera,renderer,scene,{mobile});${mark('cockpit-ready')}`],
  ['  await world.ready;',`  await world.ready;${mark('world-awaited')}`],
  ['  const destination=world.authored().plan',`${mark('spawn-planning-start')}  const destination=world.authored().plan`],
  ['  const physics=await createPhysics',`${mark('physics-start')}  const physics=await createPhysics`],
  ['  const poses=createVehiclePose(physics);',`${mark('physics-ready')}  const poses=createVehiclePose(physics);`],
  ['  world.preload(position);await world.vegetation.settled();',`${mark('preload-start')}world.preload(position);${mark('preload-end')}window.__profileTrees=world.vegetation.pending.size;await world.vegetation.settled();${mark('trees-settled')}`],
  ['  for(let i=0;i<90;i++)physics.step(1/60,keys);poses.reset();render(0);',`${mark('first-render-start')}  for(let i=0;i<90;i++)physics.step(1/60,keys);poses.reset();render(0);${mark('first-render-end')}`],
  ["  $('loading').classList.add('done');",`${mark('game-ready')}  $('loading').classList.add('done');`],
];
(async()=>{
 fs.mkdirSync('artifacts',{recursive:true});
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:640,height:400},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route(/\/src\/main\.js(?:\?.*)?$/, async route=>{
   const response=await route.fetch();let body=await response.text();
   for(const [needle,replacement] of replacements){if(!body.includes(needle))throw new Error(`Instrumentation target missing: ${needle}`);body=body.replace(needle,replacement);}
   await route.fulfill({response,body});
  });
  await page.route(/\/src\/mirrors\.js(?:\?.*)?$/, async route=>{
   const response=await route.fetch();let body=await response.text();const needle='renderer.render(scene,m.camera);';
   if(!body.includes(needle))throw new Error('Mirror instrumentation target missing');
   body=body.replace(needle,"const t0=performance.now(),calls=renderer.info.render.calls;renderer.render(scene,m.camera);(window.__profileMirrors||=[]).push({name:m.name,ms:performance.now()-t0,drawCalls:renderer.info.render.calls-calls});");
   await route.fulfill({response,body});
  });
  const start=Date.now();await page.goto(`${base}/?qa=1&seed=evergreen`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__everwild?.snapshot().frames>1,null,{timeout:300000});
  const report=await page.evaluate(()=>{
   window.__everwild.stop();
   const marks=Object.fromEntries(performance.getEntriesByType('mark').map(x=>[x.name,x.startTime]));
   const resources=performance.getEntriesByType('resource').filter(r=>new URL(r.name).pathname.startsWith('/assets/')).map(r=>({path:new URL(r.name).pathname,bytes:r.encodedBodySize})).sort((a,b)=>b.bytes-a.bytes);
   return {marks,queuedTrees:window.__profileTrees,mirrors:window.__profileMirrors,resources,initial:window.__everwild.snapshot()};
  });
  for(const name of ['game-ready','world-ready','preload-start','preload-end','trees-settled','first-render-start','first-render-end'])assert(Number.isFinite(report.marks[name]),`Missing ${name}`);
  assert.equal(errors.length,0,errors.join('\n'));
  await page.screenshot({path:path.resolve('artifacts',`startup-${label}.png`),timeout:180000});
  const output={label,scenario:'seed evergreen, 640x400, software WebGL, cold browser cache',elapsedMs:Date.now()-start,marks:report.marks,queuedTrees:report.queuedTrees,mirrors:report.mirrors,assets:report.resources.slice(0,12),totalAssetBytes:report.resources.reduce((s,r)=>s+r.bytes,0),initial:{frames:report.initial.frames,position:report.initial.position,scenery:report.initial.scenery,mirrors:report.initial.cockpit.mirrorDetails},errors};
  fs.writeFileSync(`artifacts/startup-${label}.json`,JSON.stringify(output,null,2));
  console.log(JSON.stringify({label,marks:output.marks,queuedTrees:output.queuedTrees,totalAssetBytes:output.totalAssetBytes,mirrors:output.mirrors,errors}));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
