// Capture the actual Web Audio mix in its own pass, without software
// rasterization stalls. This uses a controlled wet-weather input.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 fs.mkdirSync('artifacts/narrative-audio',{recursive:true});
 const {createServer}=await import('vite');
 const server=await createServer({cacheDir:'artifacts/narrative-audio/cache',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
 let browser;
 try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  const page=await browser.newPage();
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url().includes('/assets/patrol/')||r.url().endsWith('/ignition.mp3'))requests.push(r.url().split('/').pop());});
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/credits.html');
  await page.evaluate(async()=>{
   const {createDrivingAudio}=await import('/src/drive-audio.js');
   window.bus=createDrivingAudio({recordingBank:'touring'});
   document.body.innerHTML='<button>Drive</button>';
   document.querySelector('button').onclick=()=>{window.ready=bus.unlock();bus.opening(0);};
  });
  assert.equal(requests.length,0,'no audio samples before a gesture');
  await page.click('button');
  const {encoded,...report}=await page.evaluate(async()=>{
   await ready;
   const {context,destination}=bus.getBus(),stream=context.createMediaStreamDestination();
   const meter=context.createAnalyser(),buf=new Float32Array(meter.fftSize);
   destination.connect(meter);destination.connect(stream);
   const rec=new MediaRecorder(stream.stream),parts=[];
   rec.ondataavailable=e=>parts.push(e.data);
   const done=new Promise(r=>rec.onstop=r);
   let started=false,peak=0;
   const rms=[],begin=context.currentTime;
   const sleep=t=>new Promise(resolve=>setTimeout(resolve,t));
   rec.start();
   while(context.currentTime-begin<37){
    const t=context.currentTime-begin;
    if(!started&&t>=26){started=true;bus.startEngine();}
    bus.opening(t);
    const idle=Math.min(1,Math.max(0,(bus.ignitionTime()-1.1)/.4));
    bus.update(0,1/60,{weatherAmount:.86,wind:.38,elapsed:t},{rpm:850*idle,idleGain:idle,load:0},{cockpit:t>=24&&t<29,contact:{}});
    meter.getFloatTimeDomainData(buf);
    let energy=0;
    for(const v of buf){energy+=v*v;peak=Math.max(peak,Math.abs(v));}
    rms.push([t,Math.sqrt(energy/buf.length)]);
    await sleep(20);
   }
   bus.opening(null);bus.finishIgnition();
   const film=bus.state.patrol;
   const listen=async kind=>{
    const start=context.currentTime,caption=bus.echo(kind);
    while(!bus.state.patrol.echo&&context.currentTime-start<.75)await sleep(20);
    const state=bus.state.patrol;
    while(bus.state.patrol.echo&&context.currentTime-start<5)await sleep(20);
    return {caption,state,elapsed:context.currentTime-start};
   };
   const {caption,state:dispatch}=await listen('dispatch');
   const cinema=await listen('cinema'),baths=await listen('baths');
   const {caption:rare}=await listen('radio');
   console.log(cinema,baths);
   if(!cinema.state.echo||!baths.state.echo)throw Error('missing cues');
   rec.stop();await done;
   const encoded=await new Promise(r=>{const reader=new FileReader();reader.onload=()=>r(reader.result.split(',')[1]);reader.readAsDataURL(new Blob(parts));});
   bus.rearmIgnition();await bus.pause();const paused=context.state;
   await bus.unlock();const resumed=context.state;
   await bus.startEngine();await sleep(175);
   const restarted=bus.ignitionTime();
   bus.finishIgnition();const finished=bus.ignitionTime();
   bus.dispose();
   const samples=Array.from({length:37},(_,i)=>{const levels=rms.filter(([t])=>Math.floor(t)===i).map(x=>x[1]);return +(levels.reduce((a,b)=>a+b,0)/levels.length).toFixed(4);});
   return {film,dispatch,caption,rare,restarted,finished,peak,rms:samples,paused,resumed,encoded};
  });
  report.errors=errors;report.requests=requests;
  fs.writeFileSync('artifacts/narrative-audio/overnight-patrol.webm',Buffer.from(encoded,'base64'));
  fs.writeFileSync('artifacts/narrative-audio/audio-check.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
  assert.equal(report.film.failures,0);
  assert.equal(report.film.playing,0);
  assert.equal(report.film.reelLoaded,false);
  assert.equal(report.dispatch.echo,true);assert.ok(report.caption&&report.rare&&report.caption!==report.rare);
  assert.ok(report.restarted>=0&&report.restarted<1.65);assert.ok(report.finished>=1.65);
  assert.deepEqual(requests,['reel.mp3','ignition.mp3','patrol.mp3','ignition.mp3']);assert.deepEqual(errors,[]);
  assert(report.rms[3]>.001&&report.rms[21]>.001&&report.rms[27]>.001&&report.rms[30]>.0001&&report.peak<1);
  assert.equal(report.paused,'suspended');assert.equal(report.resumed,'running');
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
