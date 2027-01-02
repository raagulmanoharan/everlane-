// Browser render of the production Jolt -> Web Audio path on a flat test road.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const muscle=process.argv.includes('--muscle');
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({cacheDir:'artifacts/audio/cache',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
   args:['--autoplay-policy=no-user-gesture-required']});
  const page=await browser.newPage();
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/\/assets\/(car-audio|v8)\//.test(r.url()))requests.push(r.url());});
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/credits.html');
  await page.evaluate(async muscle=>{
   const {createDrivingAudio}=await import('/src/drive-audio.js');
   window.bus=createDrivingAudio({recordingBank:muscle?'muscle':'touring'});
  },muscle);
  assert.equal(requests.length,0,'no audio samples before a gesture');
  const {encoded,...report}=await page.evaluate(async()=>{
   const {createPhysics}=await import('/src/physics.js');
   const {roadSedanConfig}=await import('/src/vehicle-handling.js');
   const {vehicleConfig}=await (await fetch('/assets/uploaded-car-surfaces.json')).json();
   const physics=await createPhysics({heightAt:()=>0,roadCenter:()=>0},0,0,roadSedanConfig(vehicleConfig,true));
   const gas=new Set(['gas']),coast=new Set(),brake=new Set(['brake']);
   for(let i=0;i<120;i++)physics.step(1/60,coast);
   await bus.unlock();
   const {context,destination}=bus.getBus(),stream=context.createMediaStreamDestination();
   const meter=context.createAnalyser(),buf=new Float32Array(meter.fftSize);
   destination.connect(meter);destination.connect(stream);
   const rec=new MediaRecorder(stream.stream),parts=[];
   rec.ondataavailable=e=>parts.push(e.data);
   const done=new Promise(r=>rec.onstop=r);
   let peak=0,shifts=0,lastGear=1,min=Infinity,max=0,step=0;
   const rms=[],begin=context.currentTime;
   rec.start();
   while(context.currentTime-begin<12){
    const t=context.currentTime-begin;
    while(step<=(t*60|0)){
     physics.step(1/60,step<75?coast:step<525?gas:step<600?coast:brake);step++;
    }
    const motor=physics.drivetrain;
    if(lastGear!==motor.gear){shifts++;lastGear=motor.gear;}
    min=Math.min(min,motor.rpm);max=Math.max(max,motor.rpm);
    bus.update(Math.abs(physics.speed())*3.6,1/60,{},motor,{cockpit:t>=8,contact:physics.audioState()});
    meter.getFloatTimeDomainData(buf);
    let energy=0;
    for(const v of buf){energy+=v*v;peak=Math.max(peak,Math.abs(v));}
    if(t>.5)rms.push(Math.sqrt(energy/buf.length));
    await new Promise(r=>setTimeout(r,16));
   }
   rec.stop();await done;
   const encoded=await new Promise(r=>{const reader=new FileReader();reader.onload=()=>r(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(parts));});
   const audio=bus.state.recordings;
   await new Promise(resolve=>setTimeout(resolve,65));
   bus.followCrank({rpm:2870,load:.6});
   const crank=bus.state.recordings.rpm;
   await bus.pause();const paused=context.state;
   await bus.unlock();const resumed=context.state;
   bus.dispose();physics.dispose();
   return {audio,crank,peak,shifts,min,max,rms:rms.reduce((a,b)=>a+b,0)/rms.length,paused,resumed,encoded};
  });
  report.errors=errors;
  fs.mkdirSync('artifacts/audio',{recursive:true});
  fs.writeFileSync('artifacts/audio/touring.webm',Buffer.from(encoded,'base64'));
  fs.writeFileSync('artifacts/audio/touring.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
  assert.equal(report.crank,2870);
  assert.equal(report.audio.thread,'Web Audio buffer sources');
  assert(report.audio.engineReady&&report.audio.status==='running');
  assert.equal(requests.length,muscle?17:14);
  if(muscle){
   assert.equal(report.audio.bank,'muscle');
   assert.equal(report.audio.loopCount,15);
   assert.equal(requests.filter(url=>url.includes('pipe-')).length,3);
  }
  for(const rpm of [1020,1440,1800,2250,2820,3540,4500,5580]){
   assert(requests.some(url=>url.endsWith(`/assets/v8/chevy-${rpm}.ogg`)));
  }
  assert(!requests.some(url=>/engine-(rally|bmw)-/.test(url)));
  assert(report.audio.decodedBytes<6000000&&report.audio.bytes<(muscle?360000:320000));
  assert.deepEqual(errors,[]);
  assert(report.shifts>=1&&report.max>3000&&report.min<1100);
  assert(report.rms>.001&&report.peak<1);
  assert.equal(report.paused,'suspended');assert.equal(report.resumed,'running');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
