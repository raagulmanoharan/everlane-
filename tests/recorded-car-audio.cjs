const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const report={errors:[],assetRequests:0};
 try{
  const page=await browser.newPage();page.on('pageerror',e=>report.errors.push(e.message));page.on('request',r=>{if(r.url().includes('/assets/car-audio/'))report.assetRequests++;});
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5402')+'/credits.html');
  await page.evaluate(async()=>{const {createDrivingAudio}=await import('/src/drive-audio.js');window.factory=createDrivingAudio;window.bus=createDrivingAudio();});
  assert.equal(report.assetRequests,0,'locked audio cannot fetch samples');assert.equal(await page.evaluate(()=>bus.state.status),'locked');
  await page.evaluate(()=>bus.dispose());
  report.normal=await page.evaluate(async()=>{
   const ctx=new AudioContext(),meter=ctx.createAnalyser();meter.fftSize=4096;const silent=ctx.createGain();silent.gain.value=0;meter.connect(silent);silent.connect(ctx.destination);
   const compressor=ctx.createDynamicsCompressor.bind(ctx);ctx.createDynamicsCompressor=()=>{const c=compressor();c.connect(meter);return c;};
   const bus=factory({contextFactory:()=>ctx}),wait=ms=>new Promise(r=>setTimeout(r,ms)),data=new Float32Array(meter.fftSize);
   let rpm=850,load=0,inside=true,speed=0,surface='asphalt',slip=0,shiftId=0,grounded=true;
   const tick=()=>bus.update(speed*3.6,1/30,{wetness:.8},{rpm,load,shiftId},{cockpit:inside,contact:{speed,wheels:Array.from({length:4},()=>({surface,contact:grounded,normalY:1,loadShare:.25,roll:speed,spin:speed,slip,sideSlip:slip*4,scrub:slip*4}))}});
   await bus.unlock();const timer=setInterval(tick,33);tick();
   async function sample(){await wait(750);let sum=0,peak=0;for(let j=0;j<8;j++){await wait(30);meter.getFloatTimeDomainData(data);for(const x of data){sum+=x*x;peak=Math.max(peak,Math.abs(x));}}return {rms:Math.sqrt(sum/(8*data.length)),peak,state:bus.state};}
   const idle=await sample();rpm=2600;load=.45;speed=18;const cruise=await sample();inside=false;surface='gravel';const gravel=await sample();surface='asphalt';slip=.8;shiftId=1;const slide=await sample();
   grounded=false;const air=await sample();await bus.pause();const paused=ctx.state;await bus.unlock();const resumed=ctx.state;
   clearInterval(timer);bus.dispose();await wait(20);return {idle,cruise,gravel,slide,air,paused,resumed,disposed:bus.state};
  });
  assert.equal(report.assetRequests,13,'only the selected local package may load, once');
  for(const name of ['idle','cruise','gravel','slide']){const s=report.normal[name];assert(s.rms>.001&&s.rms<.12,name+' must remain audible and restrained');assert(s.peak<.85,'mix must have headroom');assert.equal(s.state.engine.thread,'Web Audio buffer sources');assert.equal(s.state.recordings.status,'running');assert.equal(s.state.recordings.loopCount,9);assert(s.state.recordings.decodedBytes<6_000_000);}
  assert(report.normal.slide.state.recordings.levels.squeal>0);assert.equal(report.normal.air.state.recordings.levels.squeal,0);assert.equal(report.normal.air.state.recordings.levels.road,0);
  assert.equal(report.normal.paused,'suspended');assert.equal(report.normal.resumed,'running');assert.equal(report.normal.disposed.recordings.status,'disposed');assert.equal(report.normal.disposed.recordings.loopCount,0);
  await page.route('**/assets/car-audio/**',r=>r.fulfill({status:503,body:'Unavailable recording fixture'}));
  report.fallback=await page.evaluate(async()=>{const a=factory();await a.unlock();a.update(0,.1,{}, {rpm:850,load:0},{cockpit:true});const state=a.state; a.dispose();return state;});
  assert.equal(report.fallback.engine.status,'unavailable');assert.equal(report.fallback.status,'running');assert.equal(report.fallback.surface.status,'running');assert.equal(report.fallback.recordings.status,'unavailable');
  // Leaving before downloads/decode settle must not resurrect voices or a bus.
  report.cancelled=await page.evaluate(async()=>{const a=factory(),pending=a.unlock();a.dispose();await pending;await new Promise(r=>setTimeout(r,100));return a.state;});
  assert.equal(report.cancelled.status,'disposed');assert.equal(report.cancelled.running,false);assert.equal(report.cancelled.recordings.status,'disposed');assert.equal(report.cancelled.recordings.loopCount,0);
  assert.deepEqual(report.errors,[]);report.passed=true;console.log(JSON.stringify({passed:true,levels:Object.fromEntries(Object.entries(report.normal).filter(([k])=>['idle','cruise','gravel','slide'].includes(k)).map(([k,v])=>[k,{rms:v.rms,peak:v.peak}])),bytes:report.normal.idle.state.recordings.bytes,decodedBytes:report.normal.idle.state.recordings.decodedBytes,fallback:report.fallback.engine.status}));
 }finally{fs.mkdirSync('artifacts/patch-car',{recursive:true});fs.writeFileSync('artifacts/patch-car/audio-browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
