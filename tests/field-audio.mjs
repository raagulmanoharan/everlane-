// Record the actual game audio buses with Jolt on a flat test road.
// No graphics loop, invented motor tones or mocked audio nodes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {createServer} from 'vite';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const folder='artifacts/field-audio';
fs.mkdirSync(folder,{recursive:true});
const receipt=JSON.parse(fs.readFileSync('tools/field-audio/receipt.json'));
for(const [file,entry] of Object.entries(receipt)){
  const bytes=fs.readFileSync(file);
  assert.equal(bytes.length,entry.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256);
}
const server=await createServer({cacheDir:'artifacts/audio/cache',server:{host:'127.0.0.1',port:0,hmr:false,watch:null}});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--autoplay-policy=no-user-gesture-required']});
  const page=await browser.newPage();
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{
    const name=new URL(r.url()).pathname;
    if(/^\/assets\/(car|field)-audio\//.test(name))requests.push(name);
  });
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/credits.html');
  await page.evaluate(async()=>{
    const {createDrivingAudio}=await import('/src/drive-audio.js');
    window.audio=createDrivingAudio({recordingBank:'touring'});
  });
  assert.equal(requests.length,0);
  const {encoded,...report}=await page.evaluate(async()=>{
    const {createPhysics}=await import('/src/physics.js');
    const {roadSedanConfig}=await import('/src/vehicle-handling.js');
    const {createWiperDrive}=await import('/src/wiper-drive.js');
    const {startRPM,readyAt}=await import('/src/ignition.js');
    const {vehicleConfig}=await (await fetch('/assets/uploaded-car-surfaces.json')).json();
    const physics=await createPhysics({heightAt:()=>0,roadCenter:()=>0},0,0,roadSedanConfig(vehicleConfig));
    const drive=createWiperDrive(),audio=window.audio;
    const gas=new Set(['gas']),off=new Set(),hold=new Set(['handbrake']);
    for(let i=0;i<120;i++)physics.step(1/60,off);
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    await audio.unlock();
    const {context, destination}=audio.getBus(), stream=context.createMediaStreamDestination();
    destination.connect(stream);
    const recorder=new MediaRecorder(stream.stream),parts=[];
    const done=new Promise(resolve=>recorder.onstop=resolve);
    recorder.ondataavailable=e=>parts.push(e.data);
    let step=0,cranked=false,peakSpeed=0;
    const begin=context.currentTime;
    const events=[],sweeps=[];
    const weather={rainIntensity:.62,wind:.28,mist:.72,wetness:1,daylight:.18};
    const spatial={cockpit:true,position:{x:0,z:0},forward:{x:0,z:-1}};
    const blade=(back,duration)=>{
      sweeps.push({back,duration,at:step/60});
      audio.wipe(back,duration);
    };
    let nextMark=0;
    recorder.start();
    while(context.currentTime-begin<18){
      const time=context.currentTime-begin;
      if(time>=3.45&&!cranked){cranked=true;void audio.startEngine();}
      while(step<=time*60){
        const t=step/60;
        if(step===0||step===360||step===660||step===900)drive.cycle();
        if(step===88)drive.once();
        const held=t>=5.7&&t<6.7;
        physics.step(1/60,held?hold:t>=7.5&&t<13.6?gas:off);
        spatial.parkingLights=t>=2.95&&t<7.45;
        spatial.handbrake=held;
        spatial.cockpit=t<12||t>15.7;
        spatial.contact=physics.audioState();
        const speed=Math.abs(physics.speed())*3.6;
        peakSpeed=Math.max(peakSpeed,speed);
        const motor=physics.drivetrain,key=audio.ignitionTime();
        const starting={...motor,load:0,rpm:startRPM(key,850),idleGain:Math.max(0,Math.min(1,(key-1.1)/.41))};
        audio.update(speed,1/60,weather,key<readyAt?starting:motor,spatial);
        drive.advance(1/60,.62,speed,1,blade);
        if(t>=nextMark){
          const state=audio.state;
          events.push({time:t,speed,rpm:state.motor.rpm,foley:state.foley,rain:state.weather.recording});
          nextMark++;
        }
        step++;
      }
      await wait(12);
    }
    recorder.stop();await done;
    const encoded=await new Promise(resolve=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(new Blob(parts));
    });
    const active=audio.state;
    for(let i=0;i<14;i++){
      audio.update(0,.016,{rainIntensity:0},{},{cockpit:true,shelter:1});
      await wait(110);
    }
    const dry=audio.state.weather.recording;
    audio.dispose();physics.dispose();
    return {encoded,events,sweeps,peakSpeed,foley:active.foley,engine:active.recordings,wet:active.weather.recording,dry};
  });
  fs.writeFileSync(folder+'/listening.webm',Buffer.from(encoded,'base64'));
  assert.equal(requests.filter(n=>n.endsWith('/controls.mp3')).length,1);
  assert.equal(requests.filter(n=>n.endsWith('/rain.mp3')).length,1);
  assert.equal(requests.filter(n=>n.endsWith('/leaves.mp3')).length,1);
  requests.length=0;
  report.compatibility=await page.evaluate(async()=>{
    const {createDrivingAudio}=await import('/src/drive-audio.js');
    HTMLMediaElement.prototype.canPlayType=()=>'';
    const audio=createDrivingAudio({recordingBank:'muscle'});
    await audio.unlock();
    const recorder=audio.state.recordings;
    audio.dispose();
    return recorder;
  });
  report.errors=errors;
  fs.writeFileSync(folder+'/test.json',JSON.stringify(report,null,2)+'\n');
  console.log({speed:report.peakSpeed,foley:report.foley,wet:report.wet,dry:report.dry,compatibility:report.compatibility.status,errors});
  assert(!requests.some(n=>n.endsWith('.ogg')));
  assert.equal(report.compatibility.format,'mp3');
  assert.equal(report.compatibility.status,'running');
  assert.equal(report.compatibility.bank,'muscle');
  assert.equal(report.compatibility.loopCount,15);
  assert(report.engine.engineReady&&report.engine.status==='running');
  assert(report.foley.ready&&report.foley.out>2&&report.foley.back>2);
  assert.equal(report.foley.switch,2);
  assert.equal(report.foley.brake,2);
  assert.equal(report.foley.out+report.foley.back,report.sweeps.length);
  assert(report.wet.roof>0&&!report.wet.fallback);
  assert(report.events.some(e=>e.rain.exterior>0));
  assert(report.peakSpeed>30);
  assert.equal(report.dry.voices,0);
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();
  await server.close();
}
