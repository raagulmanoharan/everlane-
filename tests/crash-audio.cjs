// Record the production audio bus while Jolt runs a handbrake turn, glancing
// scrape, small impact and two hard strikes. No test samples are played.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');

(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({cacheDir:'artifacts/audio/crash-cache',server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--autoplay-policy=no-user-gesture-required']});
  const page=await browser.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url().includes('/assets/impacts/'))requests.push(r.url());});
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/credits.html');
  await page.evaluate(async()=>{
   const {createDrivingAudio}=await import('/src/drive-audio.js');
   window.audio=createDrivingAudio({recordingBank:'touring'});
  });
  assert.equal(requests.length,0);
  const report=await page.evaluate(async()=>{
   const {crashScenario}=await import('/tools/crash-scenario.js');
   const {vehicleConfig}=await (await fetch('/assets/uploaded-car-surfaces.json')).json();
   const bus=window.audio;
   const schedule=[
    {name:'drift',speed:17,open:true,steps:162},
    {name:'rail',speed:15,glance:true,material:'metal',steps:111},
    {name:'bump',speed:4,steps:132},
    {name:'tree',speed:16,material:'wood',steps:149},
    {name:'wall',speed:27,side:0,steps:172},
   ];
   const scenarios=[];
   for(const options of schedule)scenarios.push(await crashScenario(vehicleConfig,options));
   await bus.unlock();
   const {context,destination}=bus.getBus();
   const stream=context.createMediaStreamDestination(),meter=context.createAnalyser();
   destination.connect(meter);destination.connect(stream);
   const signal=new Float32Array(meter.fftSize),recorder=new MediaRecorder(stream.stream),parts=[];
   recorder.ondataavailable=e=>parts.push(e.data);
   const done=new Promise(resolve=>recorder.onstop=resolve);
   let peak=0,frame=0;
   const samples=[],start=context.currentTime;
   recorder.start();
   for(const [i,p] of scenarios.entries()){
    const {name,steps}=schedule[i];
    const result={name,at:frame/60,hits:0,peakDrift:0,peakScrape:0,peakVoices:0};
    for(let tick=0;tick<steps;tick++,frame++){
     const dt=1/60;
     const keys=name==='drift'?(tick<25?['gas']:tick<85?['right','handbrake']:tick<118?['left','gas']:[]):[];
     p.input(dt,Math.abs(p.body.linvel().z),new Set(keys));p.sim.step();
     const v=p.body.linvel(),speed=Math.hypot(v.x,v.z);
     const contact={...p.contacts.state,speed,sampleTime:frame*dt,epoch:i,impacts:p.contacts.drain(),
       wheels:p.wheelAudio().map(w=>({...w,surface:w.material}))};
     result.hits+=contact.impacts.filter(e=>e.kind==='body').length;
     bus.update(speed*3.6,dt,{wetness:0},p.drivetrain.state,{contact,cockpit:false});
     const state=bus.state,bank=state.surface.recordings;
     result.peakVoices=Math.max(result.peakVoices,bank.voices);
     result.peakScrape=Math.max(result.peakScrape,bank.scrapeLevel);
     result.peakDrift=Math.max(result.peakDrift,state.recordings.levels.drift);
     meter.getFloatTimeDomainData(signal);
     for(const n of signal)peak=Math.max(peak,Math.abs(n));
     const wait=start+(frame+1)*dt-context.currentTime;
     if(wait>0)await new Promise(r=>setTimeout(r,wait*1000));
    }
    result.clip=bus.state.surface.recordings.lastClip;
    result.wrecked=p.damage.state.wrecked;
    samples.push(result);p.sim.free();
   }
   recorder.stop();await done;
   const encoded=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(parts));});
   const bank=bus.state.surface.recordings;
   await bus.pause();const paused=bus.state.surface.recordings.voices;
   bus.dispose();
   return {samples,peak,bank,paused,encoded};
  });
  fs.mkdirSync('artifacts/audio',{recursive:true});
  fs.writeFileSync('artifacts/audio/collision.webm',Buffer.from(report.encoded,'base64'));
  delete report.encoded;report.errors=errors;
  fs.writeFileSync('artifacts/audio/collision.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
  assert.equal(requests.length,10);assert.deepEqual(errors,[]);
  assert.equal(report.bank.bytes,111768);assert(report.bank.decodedBytes<1200000);
  assert.equal(report.bank.clips,10);assert.equal(report.bank.failures,0);
  assert(report.peak>.02&&report.peak<1);assert.equal(report.paused,0);
  const [turn,rail,bump,tree,wall]=report.samples;
  assert(turn.peakDrift>.25&&rail.peakScrape>.1);
  assert(bump.hits===1&&tree.hits===1&&wall.hits===1&&wall.wrecked);
  assert(report.samples.every(s=>s.peakVoices<=6));
  assert.notEqual(bump.clip,tree.clip);assert.notEqual(tree.clip,wall.clip);
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
