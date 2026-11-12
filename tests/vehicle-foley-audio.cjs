const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const evidence=JSON.parse(fs.readFileSync('artifacts/vehicle-foley/native-courses.json'));
 const trace=evidence.results.find(r=>r.kind==='jump').trace;
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const report={scope:'Real Chromium AudioWorklet replay of a saved native Jolt ramp drive; not live rendered gameplay',errors:[]};
 try{
  const page=await browser.newPage();page.on('pageerror',e=>report.errors.push(e.message));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5402')+'/credits.html');
  report.audio=await page.evaluate(async trace=>{
   const {createRoadAudio}=await import('/src/road-audio.js');
   const ctx=new AudioContext(),meter=ctx.createAnalyser(),mute=ctx.createGain();meter.fftSize=2048;mute.gain.value=0;meter.connect(mute);mute.connect(ctx.destination);
   const audio=createRoadAudio(ctx,meter,{seed:23});await ctx.resume();await audio.ready;
   const wait=ms=>new Promise(r=>setTimeout(r,ms)),samples=new Float32Array(meter.fftSize);let sum=0,count=0,peak=0;
   // Keep the actual 20 Hz sample cadence; only the viewing/listening is replayed.
   for(const step of trace){audio.update(step.contact,{wetness:.85},{cockpit:true});await wait(50);meter.getFloatTimeDomainData(samples);for(const x of samples){sum+=x*x;peak=Math.max(peak,Math.abs(x));count++;}}
   const played=audio.state;
   audio.reset();await wait(1600);meter.getFloatTimeDomainData(samples);const resetPeak=Math.max(...samples.map(Math.abs));
   audio.update({epoch:2,sampleTime:0,speed:25,wheels:[]},{},{cockpit:true});await wait(350);meter.getFloatTimeDomainData(samples);const airbornePeak=Math.max(...samples.map(Math.abs));
   await wait(1900);meter.getFloatTimeDomainData(samples);const stalePeak=Math.max(...samples.map(Math.abs));
   audio.dispose();const disposed=audio.state;await ctx.close();return {played,rms:Math.sqrt(sum/count),peak,resetPeak,airbornePeak,stalePeak,disposed};
  },trace);
  const a=report.audio;assert.equal(a.played.status,'running');assert.equal(a.played.error,null);assert.equal(a.played.foleyCount,2);assert.equal(a.played.lastFoley.kind,'landing');assert.equal(a.played.foleyCapacity,2);assert.equal(a.played.impactCapacity,6);
  assert(a.rms>.001&&a.peak<.2);assert(a.resetPeak<.00001);assert(a.airbornePeak>.0001);assert(a.stalePeak<.00001);assert.equal(a.disposed.status,'disposed');assert.deepEqual(report.errors,[]);
  report.passed=true;console.log(JSON.stringify({passed:true,...a,disposed:undefined}));
 }finally{fs.mkdirSync('artifacts/vehicle-foley',{recursive:true});fs.writeFileSync('artifacts/vehicle-foley/browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
