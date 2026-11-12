const assert=require('node:assert/strict');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(process.env.GAME_URL||'http://127.0.0.1:5402/credits.html');
 await page.evaluate(async()=>{const {createDrivingAudio}=await import('/src/drive-audio.js');window.audioFixture={createDrivingAudio};});
 await page.evaluate(()=>{const b=document.createElement('button');b.id='test-audio';b.textContent='Start';document.body.appendChild(b);b.onclick=async()=>{const ctx=new AudioContext(),meter=ctx.createAnalyser();meter.fftSize=8192;const silent=ctx.createGain();silent.gain.value=0;meter.connect(silent);silent.connect(ctx.destination);const compressor=ctx.createDynamicsCompressor.bind(ctx);ctx.createDynamicsCompressor=()=>{const node=compressor();node.connect(meter);return node;};const audio=audioFixture.createDrivingAudio({contextFactory:()=>ctx,recordings:false});audioFixture.audio=audio;audioFixture.ctx=ctx;audioFixture.meter=meter;await audio.unlock();audio.update(0,.1,{wind:0,weatherAmount:0},{rpm:850,load:0},{cockpit:true});audioFixture.ready=true;};});
 await page.click('#test-audio');await page.waitForFunction(()=>audioFixture.ready);await page.waitForTimeout(1200);
 const idle=await page.evaluate(()=>{const a=new Float32Array(audioFixture.meter.fftSize);audioFixture.meter.getFloatTimeDomainData(a);return{state:audioFixture.audio.state,rms:Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length)};});
 console.log(JSON.stringify(idle.state.engine));assert.equal(idle.state.engine.status,'running');assert.equal(idle.state.engine.thread,'AudioWorklet');assert(idle.rms>.001&&idle.rms<.15);
 await page.evaluate(()=>audioFixture.audio.update(50,.1,{wind:0,weatherAmount:0},{rpm:2400,load:.35,displayGear:'D3'},{cockpit:true}));await page.waitForTimeout(500);
 const cruise=await page.evaluate(()=>audioFixture.audio.state);assert.equal(cruise.engine.rpm,2400);assert.equal(cruise.engine.load,.35);
 await page.evaluate(()=>audioFixture.audio.pause());assert.equal(await page.evaluate(()=>audioFixture.ctx.state),'suspended');await page.evaluate(()=>audioFixture.audio.unlock());assert.equal(await page.evaluate(()=>audioFixture.ctx.state),'running');
 await page.evaluate(()=>audioFixture.audio.dispose());assert.equal(await page.evaluate(()=>audioFixture.audio.state.status),'disposed');assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,idleRms:idle.rms,engine:cruise.engine,checks:['gesture unlock','live worklet output','RPM/load updates','pause/resume','disposal'],errors}));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
