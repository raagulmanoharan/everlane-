// Real-time recording of the game's dialogue, cabin and weather buses.
// The bench supplies a slow departure and a tunnel crossing, without rendering WebGL.
const fs = require('node:fs');
const {chromium} = require('playwright');
const dir = 'artifacts/homecoming';

async function record() {
  fs.mkdirSync(dir,{recursive:true});
  const {createServer} = await import('vite');
  const server = await createServer({cacheDir:dir+'/audio-cache',server:{host:'127.0.0.1',hmr:false,watch:null}});
  let browser;
  try {
    await server.listen();
    browser = await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium'});
    const page = await browser.newPage();
    page.on('pageerror',console.error);
    await page.route('**/audition',r=>r.fulfill({
      contentType:'text/html',body:'<div id="app"><button>Play</button></div>'
    }));
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/audition');
    await page.evaluate(async()=>{
      const {createDrivingAudio} = await import('/src/drive-audio.js');
      const {homecomingAudio} = await import('/src/homecoming-audio.js');
      const {homecomingClock,homecomingStory} = await import('/src/homecoming.js');
      const {entryAt} = await import('/src/passenger-performance.js');
      document.querySelector('button').onclick = async()=>{
        const ctx = new AudioContext();
        const audio = createDrivingAudio({recordingBank:'touring',seed:1978,contextFactory:()=>ctx});
        if(!await audio.unlock()) throw Error('Audio locked');
        const tap = ctx.createMediaStreamDestination();
        audio.getBus().destination.connect(tap);
        const recorder = new MediaRecorder(tap.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:128000});
        const chunks = [], lines = [];
        recorder.ondataavailable = e=>chunks.push(e.data);
        const passenger = homecomingAudio(audio,false);
        const story = homecomingStory(homecomingClock(null,true),e=>{
          passenger.cue(e);
          if(e.type==='line') lines.push({id:e.id,time:+(ctx.currentTime-start).toFixed(3),mouth:0});
        });
        recorder.onstop = async()=>{
          const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
          let raw = '';
          for(let i=0;i<bytes.length;i+=16384) raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
          const {starts,failures} = passenger.state, {weather,recordings} = audio.state;
          window.result = {phase:story.phase,starts,failures,weather:weather.status,engine:recordings.status,lines,webm:btoa(raw)};
          passenger.dispose();
          audio.dispose();
        };
        const car = {enabled:true,grounded:true,approach:true,ready:true,beside:true,walk:3.41,distance:3,cover:0,hidden:false,speed:0};
        const weather = {rainIntensity:.72,wind:.45,wetness:.85,mist:.5,daylight:.28};
        const wheels = Array.from({length:4},()=>({contact:true,surface:'asphalt',loadShare:.25}));
        recorder.start();
        const start = ctx.currentTime;
        let prior = start;
        const timer = setInterval(()=>{
          const now = ctx.currentTime, time = now-start, dt = now-prior;
          prior = now;
          const k = Math.min(1,Math.max(0,(time-20)/12));
          car.speed = 14*k*k*(3-2*k);
          car.cover = Math.min(1,Math.max(0,(time-64)*car.speed/22));
          weather.rainIntensity = .72*(1-car.cover);
          car.hidden = time>66;
          const drive = {rpm:850+car.speed*65,load:.08+Math.sin(k*Math.PI)*.35};
          audio.update(car.speed*3.6,dt,weather,drive,{cockpit:true,shelter:car.cover,canopy:.16,contact:{speed:car.speed,wheels}});
          const angle = story.phase==='entry'?entryAt(story.age).angle:0;
          const mouth = passenger.update(dt,weather.rainIntensity,angle,car.cover);
          if(mouth>.04) lines.at(-1).mouth++;
          car.speaking = passenger.speaking;
          story.tick(dt,car);
          if(story.phase==='gone'||time>70){
            clearInterval(timer);
            recorder.stop();
          }
        },1000/30);
      };
    });
    await page.click('button');
    await page.waitForFunction(()=>!!window.result,null,{timeout:98000});
    const {webm,...result} = await page.evaluate(()=>window.result);
    console.log(result);
    fs.writeFileSync(dir+'/ride.webm',Buffer.from(webm,'base64'));
    if(result.phase!=='gone'||result.starts!==5||result.failures||result.lines.some(l=>!l.mouth)||
       result.engine!=='running'||result.weather!=='running') throw Error('Incomplete recording');
  } finally {
    await browser?.close();
    await server.close();
  }
}
record().catch(e=>{console.error(e);process.exitCode=1;});
