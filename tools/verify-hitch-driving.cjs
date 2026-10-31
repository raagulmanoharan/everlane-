const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const report={errors:[],renderer:'SwiftShader: functional driving and screenshot verification, not hardware FPS'};
 try{
  const p=await browser.newPage({viewport:{width:960,height:600}});p.setDefaultTimeout(300000);p.on('pageerror',e=>report.errors.push(e.message));
  await p.route('**/src/main.js*',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('window.__everwild={snapshot:', 'window.__hitchTest={world,physics,poses,render};window.__everwild={snapshot:')});});
  await p.goto('http://127.0.0.1:5395/?qa=1&seed=evergreen',{timeout:180000});
  await p.waitForFunction(()=>window.__everwild?.snapshot().frames>=1,null,{timeout:420000});await p.evaluate(()=>window.__everwild.stop());console.log('Loaded');
  report.drive=await p.evaluate(async()=>{
   const {world,physics,poses}=window.__hitchTest,start=physics.body.translation().z,emergencies=physics.collisionStreaming.emergencyBuilds,frames=[],missing=[];let minClearance=Infinity,maxResident=0,maxLaneError=0;
   for(let i=0;i<2100;i++){
    const p=physics.body.translation(),q=physics.body.rotation(),speed=Math.abs(physics.speed()),tz=p.z-(14+speed*.45),tx=world.roadCenter(tz)-1.8;
    const yaw=Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.x*q.x+q.y*q.y)),want=Math.atan2(-(tx-p.x),-(tz-p.z)),e=Math.atan2(Math.sin(want-yaw),Math.cos(want-yaw)),keys=new Set();
    if(speed<18)keys.add('gas');if(e>.017)keys.add('left');if(e<-.017)keys.add('right');
    const t=performance.now();poses.step(1/60,keys);world.update(poses.sample(1).position);frames.push(performance.now()-t);
    const pos=physics.body.translation();minClearance=Math.min(minClearance,pos.y-world.roadSurfaceAt(pos.x,pos.z));maxLaneError=Math.max(maxLaneError,Math.abs(pos.x-world.roadCenter(pos.z)+1.8));maxResident=Math.max(maxResident,world.chunks.size);
    if(i%60===0)for(const dz of [-128,-64,0,64,128])for(const dx of [-128,-64,0,64,128]){const key=`${Math.floor((pos.x+dx+32)/64)},${Math.floor((pos.z+dz+32)/64)}`;if(!world.chunks.has(key))missing.push({i,key});}
    if(i%4===0)await new Promise(r=>setTimeout(r,0));
   }
   const sorted=[...frames].sort((a,b)=>a-b);return{distance:start-physics.body.translation().z,position:physics.body.translation(),minClearance,maxLaneError,maxResident,missing,emergencyBuilds:physics.collisionStreaming.emergencyBuilds-emergencies,collisionRebuilds:physics.collisionStreaming.rebuilds,cpu:{p95:sorted[Math.floor(sorted.length*.95)],p99:sorted[Math.floor(sorted.length*.99)],max:sorted.at(-1)}};
  });console.log('Driven',JSON.stringify(report.drive));
  assert(report.drive.distance>400);assert(report.drive.minClearance>.7);assert(report.drive.maxLaneError<2);assert.equal(report.drive.missing.length,0);assert.equal(report.drive.emergencyBuilds,0);assert(report.drive.maxResident<=121);
  for(const view of ['third-person','cockpit']){
   const state=await p.evaluate(async view=>{await window.__hitchTest.world.vegetation.settled();window.__everwild.view(view);return window.__everwild.snapshot();},view);
   assert.equal(state.camera.mode,view);assert(state.render.triangles>100000);await p.screenshot({path:'artifacts/hitch-'+view+'.jpg',type:'jpeg',quality:90,timeout:180000});report[view]={camera:state.camera,triangles:state.render.triangles,chunks:state.chunks};console.log('Captured',view);
  }
  assert.equal(report.errors.length,0);report.passed=true;
 }finally{fs.writeFileSync('artifacts/hitch-driving-verification.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
