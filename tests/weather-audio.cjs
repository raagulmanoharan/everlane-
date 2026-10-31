const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});const report={errors:[]};try{
 const p=await browser.newPage();p.on('pageerror',e=>report.errors.push(e.message));await p.goto('http://127.0.0.1:5400/credits.html');
 report.audio=await p.evaluate(async()=>{
  const {createWeatherAudio}=await import('/src/weather-audio.js'),ctx=new AudioContext(),analyser=ctx.createAnalyser();analyser.fftSize=4096;analyser.connect(ctx.destination);await ctx.resume();const audio=createWeatherAudio(ctx,analyser,{seed:'audio-qa'});await audio.ready;
  const wait=ms=>new Promise(r=>setTimeout(r,ms)),data=new Float32Array(analyser.fftSize),rms=()=>{analyser.getFloatTimeDomainData(data);return Math.sqrt(data.reduce((s,x)=>s+x*x,0)/data.length)};
  const spatial={cockpit:false,position:{x:0,y:0,z:0},forward:{x:0,z:-1},canopy:.2},weather={elapsed:0,wind:.4,mist:.8,daylight:.1,seasonIndex:1,cloudCover:1,weatherAmount:0};
  audio.update(weather,spatial);await wait(1500);const dry=rms(),status=audio.state;
  audio.update({...weather,weatherAmount:1},spatial);await wait(3500);const rain=rms();
  const event={id:'one',seed:123,time:0,x:900,y:300,z:-300,distance:1029,energy:.8,cloudOnly:true};audio.update({...weather,weatherAmount:1,storm:{event}},spatial);const scheduled=audio.state;
  for(let i=0;i<30;i++)audio.update({...weather,weatherAmount:1,storm:{event}},spatial);const deduplicated=audio.state;
  // Once queued on the audio clock, thunder survives a main-thread pause.
  const blockedStart=performance.now();while(performance.now()-blockedStart<120){}await wait(3200);const during=rms();
  audio.update({...weather,weatherAmount:1}, {...spatial,cockpit:true});await wait(2000);const cabin=audio.state;
  audio.dispose();const disposed=audio.state;await ctx.close();return{dry,rain,during,status,scheduled,deduplicated,cabin,disposed};
 });
 assert.equal(report.audio.status.status,'running');assert.equal(report.audio.status.thread,'AudioWorklet');assert.equal(report.audio.status.error,null);assert(report.audio.dry>.0001);assert(report.audio.rain>report.audio.dry*1.5);assert.equal(report.audio.scheduled.thunderScheduled,1);assert(Math.abs(report.audio.scheduled.pending[0].delay-3)<.12);assert.equal(report.audio.deduplicated.thunderScheduled,1);assert.equal(report.audio.cabin.inside,1);assert.equal(report.audio.disposed.status,'disposed');assert.equal(report.errors.length,0);report.passed=true;console.log(JSON.stringify(report,null,2));
 }finally{fs.writeFileSync('artifacts/weather-audio-browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
