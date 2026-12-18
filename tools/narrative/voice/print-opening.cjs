// Run the actual opening on an uninterrupted Web Audio clock. Capture the
// game's stereo master before its safety limiter. No device input is opened.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {chromium} = require('playwright');
const dir = 'artifacts/voiced';

async function perform() {
  const [{createDrivingAudio}, {createNarrativeSound}, {createOpening}, {startRPM}, {createWiperDrive}] =
    await Promise.all(['drive-audio','narrative/sound','narrative/opening','ignition','wiper-drive']
      .map(name=>import('/src/'+name+'.js')));
  const audio = createDrivingAudio({recordingBank:'touring',contextFactory:()=>new AudioContext({sampleRate:48000})});
  const app = document.body;
  const sound = createNarrativeSound({app,audio});
  const wiper = createWiperDrive(), weather = {rainIntensity:.54,mist:.69,wind:.25,daylight:.4};
  let view='third-person', finished;
  const glazing = {
    state:{wiperMode:'Auto'}, recollect(){},
    setWiperMode(mode){while(wiper.mode!==mode)wiper.cycle();},
    control(){wiper.once();},
    get sweep(){return wiper.angle;}
  };
  const film = createOpening({app,audio,sound,reducedMotion:{matches:false},cockpit:{glazing},
    getView:()=>view,setView:v=>{view=v;},cut(){},finish:state=>{finished=state;}});
  sound.opening(0);
  await audio.unlock(()=>film.prepare());
  const {context,destination} = audio.getBus();
  // Read samples on the audio thread. Wall-clock jitter must never duplicate,
  // reorder or drop blocks, even on a busy software rendering host.
  const code = `class Stereo extends AudioWorkletProcessor {
    constructor(){
      super();
      this.pcm = new Float32Array(sampleRate*32*2);
      this.pos = 0;
    }
    process([input]){
      if(!input.length)return true;
      for(let i=0;i<input[0].length;i++){
        this.pcm[this.pos++]=input[0][i];
        this.pcm[this.pos++]=(input[1]||input[0])[i];
        if(this.pos===this.pcm.length){
          this.port.postMessage(this.pcm.buffer,[this.pcm.buffer]);
          return false;
        }
      }
      return true;
    }
  }
  registerProcessor("stereo-print",Stereo);`;
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  await context.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  const node=new AudioWorkletNode(context,'stereo-print',{numberOfOutputs:0,channelCount:2,channelCountMode:'explicit'});
  const done=new Promise(resolve=>{node.port.onmessage=e=>resolve(e.data);});
  const marks=[];
  destination.connect(node);
  const t0=context.currentTime;
  let prev=t0, last;
  film.start();
  while(!finished){
    const now=context.currentTime, dt=now-prev, t=now-t0;
    if(t>35)throw Error('Opening clock did not finish');
    prev=now;
    sound.update(dt);
    film.advance(dt);
    wiper.advance(dt,weather.rainIntensity,0,.85);
    const e=audio.ignitionTime();
    const motor={rpm:e<1.65?startRPM(e,850):850,load:0,gear:'P',displayGear:'P',
      idleGain:Math.max(0,Math.min(1,(e-1.1)/.41))};
    audio.update(0,dt,weather,motor,{cockpit:view==='cockpit'});
    const id=sound.state.line;
    if(id && id!==last)marks.push([id,t]);
    last=id;
    await new Promise(r=>setTimeout(r,10));
  }
  const raw=await done;
  const data=await new Promise(resolve=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(new Blob([raw]));
  });
  const state=sound.state;
  destination.disconnect(node);
  film.dispose();
  audio.dispose();
  return {marks,finished,state,data};
}

(async()=>{
  const {createServer}=await import('vite');
  fs.mkdirSync(dir,{recursive:true});
  const server=await createServer({configFile:false,cacheDir:path.resolve(dir,'vite'),
    server:{host:'127.0.0.1',port:0,watch:null,hmr:false},
    optimizeDeps:{include:['alea','tone','three'],noDiscovery:true}});
  let browser;
  try{
    await server.listen();
    browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
      args:['--autoplay-policy=no-user-gesture-required','--disable-gpu','--disable-background-timer-throttling']});
    const page=await browser.newPage();
    page.on('pageerror',e=>console.error(e));
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/credits.html',{waitUntil:'domcontentloaded'});
    const {data,...report}=await page.evaluate(perform);
    assert.equal(report.state.failures,0);
    assert.equal(report.state.starts,11);
    assert.equal(report.finished.skipped,false);
    const {OPENING_LINES}=await import('../../../src/narrative/lines.js');
    assert.deepEqual(report.marks.map(m=>m[0]),OPENING_LINES.map(l=>l.id));
    const raw=Buffer.from(data,'base64');
    assert.equal(raw.length,48000*32*2*4);
    let peak=0;
    for(let i=0;i<raw.length;i+=4)peak=Math.max(peak,Math.abs(raw.readFloatLE(i)));
    assert(peak>0 && peak<1);
    const gain=Math.min(.78/peak,3.2);
    const run=spawnSync('ffmpeg',['-loglevel','error','-nostdin','-y','-f','f32le','-ar','48000','-ac','2',
      '-i','pipe:0','-af','volume='+gain+',afade=t=out:st=31.8:d=0.2',dir+'/Opening-live.flac'],{input:raw});
    if(run.status!==0)throw run.error||Error(run.stderr.toString());
    fs.writeFileSync(dir+'/opening-live.json',JSON.stringify({...report,peak,gain},null,2)+'\n');
    console.log(report.marks,peak,gain);
  }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
