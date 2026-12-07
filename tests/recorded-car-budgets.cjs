const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const report={passed:false,errors:[],rates:[]};
 try{
  const page=await browser.newPage();page.on('pageerror',e=>report.errors.push(e.message));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5402')+'/credits.html');
  for(const sampleRate of [44100,48000,96000]){
   const r=await page.evaluate(async sampleRate=>{
    const {createRecordedCarAudio}=await import('/src/recorded-car-audio.js');
    const ctx=new AudioContext({sampleRate}),meter=ctx.createAnalyser(),silent=ctx.createGain();
    meter.fftSize=4096;silent.gain.value=0;meter.connect(silent);silent.connect(ctx.destination);await ctx.resume();
    let requests=0;const a=createRecordedCarAudio(ctx,meter,{fetcher:(...args)=>{requests++;return fetch(...args);}});await a.ready;
    const wait=ms=>new Promise(r=>setTimeout(r,ms)),wheels=Array.from({length:4},()=>({contact:true,normalY:1,loadShare:.25,surface:'asphalt',roll:18,scrub:2,sideSlip:1}));
    const timer=setInterval(()=>a.update({rpm:2600,load:.45},{speed:18,wheels},{wetness:.8},{cockpit:true}),33);
    await wait(450);const data=new Float32Array(meter.fftSize);let sum=0,peak=0;
    for(let i=0;i<8;i++){await wait(25);meter.getFloatTimeDomainData(data);for(const x of data){sum+=x*x;peak=Math.max(peak,Math.abs(x));}}
    const playing=a.state,horns=[a.horn(),a.horn(),a.horn(),a.horn()],shots=a.state.shotCount;
    clearInterval(timer);a.reset();const reset=a.state;await ctx.suspend();const paused=ctx.state;await ctx.resume();const resumed=ctx.state;
    a.dispose();const disposed=a.state;await ctx.close();return {sampleRate:ctx.sampleRate,requests,playing,rms:Math.sqrt(sum/(8*data.length)),peak,horns,shots,reset,paused,resumed,disposed};
   },sampleRate);
   report.rates.push(r);assert.equal(r.requests,13);assert.equal(r.playing.status,'running');assert.equal(r.playing.loopCount,9);assert.equal(r.playing.bufferCount,13);
   assert(r.playing.bytes<300000&&r.playing.decodedBytes<6000000);assert(r.rms>.001&&r.rms<.12&&r.peak<.85);
   assert.deepEqual(r.horns,[true,true,true,false]);assert.equal(r.shots,3);assert.equal(r.reset.shotCount,0);
   assert.equal(r.paused,'suspended');assert.equal(r.resumed,'running');assert.equal(r.disposed.loopCount,0);assert.equal(r.disposed.bufferCount,0);assert.equal(r.disposed.decodedBytes,0);
  }
  assert.equal(new Set(report.rates.map(r=>r.playing.decodedBytes)).size,1,'retained recordings must not grow with device output rate');
  report.failures=await page.evaluate(async()=>{
   const {createRecordedCarAudio}=await import('/src/recorded-car-audio.js');const ctx=new AudioContext();
   const missing=createRecordedCarAudio(ctx,ctx.destination,{fetcher:async()=>new Response('',{status:503})});await missing.ready;const unavailable=missing.state;missing.dispose();
   const big=createRecordedCarAudio(ctx,ctx.destination,{fetcher:async()=>new Response(new Uint8Array(100001))});await big.ready;const oversized=big.state;big.dispose();
   const cancelled=createRecordedCarAudio(ctx,ctx.destination,{fetcher:(_,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted')),{once:true}))});
   cancelled.dispose();await cancelled.ready;const disposed=cancelled.state;await ctx.close();return {unavailable,oversized,disposed};
  });
  for(const key of ['unavailable','oversized']){assert.equal(report.failures[key].status,'unavailable');assert.equal(report.failures[key].bufferCount,0);assert.equal(report.failures[key].failures.length,13);}
  assert.equal(report.failures.disposed.status,'disposed');assert.equal(report.failures.disposed.loopCount,0);assert.deepEqual(report.errors,[]);report.passed=true;
  console.log(JSON.stringify({passed:true,rates:report.rates.map(r=>({sampleRate:r.sampleRate,bytes:r.playing.bytes,decodedBytes:r.playing.decodedBytes,rms:r.rms,peak:r.peak})),failureAndDisposalChecks:true}));
 }finally{fs.mkdirSync('artifacts/regression',{recursive:true});fs.writeFileSync('artifacts/regression/audio-browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
