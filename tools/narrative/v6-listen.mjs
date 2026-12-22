// From the checkout root: node tools/narrative/v6-listen.mjs
// Needs Playwright, Chromium (CHROMIUM_PATH) and ffmpeg. Give listeners only
// the numbered MP3s. The JSON cue sheet contains spoilers and the edits.
// This is an offline listening rehearsal. It supplies movement, weather and
// passenger cues, not a recording of Jolt, a hardware speaker or a live drive.
import {createRequire} from 'node:module';
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createServer} from 'vite';
const {chromium}=createRequire(import.meta.url)('playwright');

// Optional companion test. Use measured drivetrain inputs on the production
// mixer at 10 Hz. The second pair replays the same path in simulated rain.
// The brake trace comes from story-v6-driver.js in a QA build.
async function roadAudio({frames,cockpit,wet,number}){
  const {createDrivingAudio}=await import('/src/drive-audio.js');
  const {createWiperDrive}=await import('/src/wiper-drive.js');
  const wiper=createWiperDrive();
  const rate=44100,ctx=new OfflineAudioContext(2,frames.length*(rate/10),rate);
  Object.defineProperty(ctx,'state',{value:'running'});
  ctx.resume=async()=>{};
  const audio=createDrivingAudio({contextFactory:()=>ctx,recordingBank:'touring'});
  if(!await audio.unlock()||audio.state.recordings.status!=='running')throw Error('No vehicle samples');
  delete ctx.resume;
  audio.finishIgnition();
  let rendering,peak=0;
  const wheels=Array.from({length:4},()=>({contact:true}));
  for(let i=0;i<frames.length;i++){
    if(i){
      const paused=ctx.suspend(i/10);
      if(i===1)rendering=ctx.startRendering();
      else await ctx.resume();
      await paused;
    }
    const {speed,rpm,load,surface,gear,rain,wetness}=frames[i];
    for(const w of wheels){w.surface=surface;w.roll=speed;}
    const weather={rainIntensity:wet?.62:rain,wetness:wet?1:wetness,weatherAmount:wet?.8:rain};
    audio.update(speed*3.6,.1,weather,{rpm,load,displayGear:gear,idleGain:1},
      {cockpit,contact:{speed,wheels,epoch:1,sampleTime:i/10}});
    wiper.advance(.1,weather.rainIntensity,speed*3.6,weather.wetness,(back,t)=>audio.wipe(back,t));
  }
  await ctx.resume();
  const buffer=await rendering;
  const pcm=buffer.getChannelData(0),right=buffer.getChannelData(1);
  const levels=[];
  for(let i=0;i<pcm.length;i++){
    pcm[i]=(pcm[i]+right[i])/2;
    peak=Math.max(peak,Math.abs(pcm[i]));
    const sec=Math.floor(i/rate);
    levels[sec]=(levels[sec]||0)+pcm[i]**2/rate;
  }
  if(!(peak>0&&peak<1)||levels.some(v=>v<=0))throw Error('Invalid road audio');
  const bytes=new Uint8Array(pcm.buffer);
  let data='';
  for(let i=0;i<bytes.length;i+=32768)data+=String.fromCharCode(...bytes.subarray(i,i+32768));
  await window.encode(number+'.mp3',btoa(data),rate);
  return {number,cockpit,wet,peak,wiperCycles:wiper.cycles,dbBySecond:levels.map(v=>+(10*Math.log10(v)).toFixed(2))};
}

async function rehearse(fullRides){
  const {createDirector}=await import('/src/narrative/v6-director.js');
  const {createOpening}=await import('/src/narrative/opening.js');
  const {createEnding}=await import('/src/narrative/ending.js');
  const {riderCut}=await import('/src/narrative/boarding-shot.js');
  const {entryAt}=await import('/src/passenger-performance.js');
  const {BUCKLE_TIME}=await import('/src/narrative/passenger-cabin.js');
  const {ENTRY_SECONDS}=await import('/src/homecoming.js');
  const {glassTravel}=await import('/src/narrative/window.js');
  const {LINES}=await import('/src/narrative/v6-lines.js');
  const {SCENES}=await import('/src/narrative/v6-sequence.js');
  const {createNarrativeSound}=await import('/src/narrative/sound.js');
  const {createDrivingAudio}=await import('/src/drive-audio.js');
  const {bindStoryWeather}=await import('/src/narrative/v6-weather.js');
  const {rainfall}=await import('/src/storm.js');
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const app=document.body;
  // Log the real opening, director and ending on an uninterrupted story
  // clock first. The edit is made after all waits and conditions have run.
  let t=0, scene='opening', seated=0, arrival=0, restart=Infinity;
  const events=[], fades=[], dt=.01;
  const log=(kind,id,seconds=0,gain=1)=>events.push({t,scene,kind,id,seconds,gain});
  const fx=(id,gain)=>log('fx',id,id==='breath'?2.2:id==='window'?6:.8,gain);
  const cues={
    say:line=>log('say',line.id,line.seconds),room:(level,recorder)=>log('room',level,0,recorder),foley:fx,fx,
    prepare(){},stop(){},cancel(){},opening(){},fade(...values){fades.push({t,values});}
  };
  const film=createOpening({app,sound:cues,cockpit:{glazing:{state:{},setWiperMode(){},recollect(){}}},
    audio:{rearmIgnition(){}},getView:()=>'',setView(){},cut(){},finish(){},reducedMotion:{matches:true}});
  film.start();
  for(let i=1;film.active;i++){t=i*dt;film.advance(dt);}
  film.dispose();
  const intro=t;
  log('engine','start',2.6);
  const site={id:'bay',x:0,y:0,z:0,heading:0};
  // passenger-encounter.js boardCut, V6 contacts only. The simulated rider
  // never exits noisily. The photographer's second line must wait for riding.
  const contacts=[[.43,'hinge'],[3.56,'seat'],[5.27,'door'],[ENTRY_SECONDS+1.71,'buckle']];
  const passenger={reset(){},update({offer,exit}){
    if(!offer)return {phase:'idle'};
    if(exit)return {phase:'departed'};
    if(scene!==offer.id){
      scene=offer.id;arrival=t;seated=t+riderCut.belt+BUCKLE_TIME;
      log('idle',offer.id,seated-arrival);
    }
    const age=t-arrival;
    for(const [at,id] of contacts){
      const when=at<ENTRY_SECONDS?riderCut.dash+at/ENTRY_SECONDS*(riderCut.belt-riderCut.dash)
        :riderCut.belt+at-ENTRY_SECONDS;
      if(Math.round(age/dt)===Math.ceil(when/dt))fx(id);
    }
    return {phase:t<seated?'entry':'riding'};
  }};
  const director=createDirector({passenger,sound:cues,knowledge:{setStory(){},firstTraversal:()=>true},onEvent(type,data){
    if(type==='window'){
      if(data.final)scene='final';
      log('pane','sea',7);
    }
  }});
  const ending=createEnding({app,sound:cues,flags:{v6:true},blackout:director.blackout,rest(){}});
  director.openingComplete(intro);
  const s=director.state;
  const places={road:'coast',direction:1,seaApproach:'coast',seaCanOpen:true,seaCanStart:true,
    bendAhead:'bend',bendVisible:'bend',firstBay:site,strangerBay:site,houseAhead:true,cinema:true,
    screenFacing:true,meridianApproach:true};
  const stopAt=SCENES.road.start+120;
  for(let i=1;i<=360000&&!s.completed.final;i++){
    t=intro+i*dt;
    if(t>SCENES.road.start+1)places.road='new';
    const stopping=t>stopAt&&t<stopAt+13;
    const frame={dt,active:true,places,speed:stopping||t<seated?0:14,braking:stopping,engineOn:true};
    if(s.echoAt&&s.elapsed>=s.echoAt)scene='echo';
    director.update(frame);
    if(s.sequence)scene=s.sequence.key;
    if(s.phase==='disconnection'&&scene!=='disconnection'){
      scene='disconnection';
      log('hold','black',12);
    }
    ending.update(frame,s);
    if(ending.state.age>=9.5&&ending.ready){
      restart=t;log('engine','restart',2.6);
      director.restart();ending.restore();
    }
  }
  ending.dispose();
  check(s.completed.final==='done','Return did not trigger');
  const spoken=events.filter(e=>e.kind==='say');
  check(spoken.map(e=>e.id).join()===Object.keys(LINES).join(),'Unexpected script: '+spoken.map(e=>e.id));
  for(const [id,n] of Object.entries({hinge:2,seat:2,door:2,buckle:2,shutter:2,page:3,record:1,key:1}))
    check(events.filter(e=>e.id===id).length===n,'Unexpected contact count for '+id);
  // A zero-wait first line may start on the very frame the row was chosen.
  for(const e of spoken)e.scene=e.id.replace(/\d+$/,'');
  for(const e of events)if(e.kind==='room'||e.id==='record')e.scene=e.t>=SCENES.loss.start?'loss':'reveal';
  // Retain one second on each side when a gap exceeds five seconds.
  // The eight-second blackout is an authored hold and stays in full.
  const intervals=[];
  for(const e of events){
    const last=intervals.at(-1);
    // For a pacing review keep both passenger conversations in real
    // time, including the long stretch after the photographer's quote.
    const holdRide=fullRides&&last&&['photographer','stranger'].some(role=>
      e.scene===role&&spoken.some(c=>c.scene===role&&c.t>=last.begin&&c.t<e.t));
    if(!last||(!holdRide&&e.t-last.end>5))intervals.push({begin:Math.max(0,e.t-1),end:e.t+e.seconds});
    else last.end=Math.max(last.end,e.t+e.seconds);
  }
  let length=0;
  for(const span of intervals){
    span.end+=1;
    span.offset=length;
    length+=span.end-span.begin;
  }
  for(const e of events){
    const span=intervals.find(x=>x.end>=e.t);
    e.at=span.offset+e.t-span.begin;
  }

  // Pause the offline render at the same instants the browser would dispatch
  // the sounds. While scheduling, expose the already unlocked bus to the game.
  const rate=44100;
  const ctx=new OfflineAudioContext(2,Math.ceil(length*rate),rate);
  Object.defineProperty(ctx,'state',{value:'running'});
  ctx.resume=async()=>{};
  let seed=8203;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const audio=createDrivingAudio({contextFactory:()=>ctx,recordingBank:'touring'});
  check(await audio.unlock(),'Drive audio unavailable');
  delete ctx.resume;
  const bank=audio.state.recordings;console.log(bank.status,bank.thread,length);
  check(bank.status==='running',JSON.stringify(bank));
  const sound=createNarrativeSound({app,audio});
  const clock={elapsed:0}, environment={}, weather={};
  bindStoryWeather(environment,clock);
  const wheels=Array.from({length:4},()=>({contact:true,surface:'asphalt'}));
  const schedule=new Map();
  function tick(at,e){
    const key=Math.round(at*100);
    if(!schedule.has(key))schedule.set(key,[]);
    if(e)schedule.get(key).push(e);
  }
  for(const fade of fades){
    const span=intervals.find(x=>x.begin<=fade.t&&x.end>=fade.t);
    if(span)tick(span.offset+fade.t-span.begin,{kind:'fade',values:fade.values});
  }
  for(const e of events){
    tick(e.at,e);
    if(e.kind==='pane')tick(e.at+.46,{kind:'fx',id:'window'});
  }
  for(let i=0;i<length-.01;i+=.1)tick(i);
  let windowAt=-100, ignition=Infinity, span=0, count=0, rendering, boarding;
  for(const [centis,actions] of [...schedule].sort((a,b)=>a[0]-b[0])){
    const at=centis/100;
    if(at>0){
      const paused=ctx.suspend(at);
      if(rendering)await ctx.resume();else rendering=ctx.startRendering();
      await paused;
    }
    while(intervals[span+1]?.offset<=at)span++;
    const x=intervals[span],now=x.begin+at-x.offset;
    clock.elapsed=now;clock.reversed=now>=restart;
    environment.storyClimate(weather);
    weather.wetness=rainfall(weather);
    if(now<intro)sound.opening(now);
    const entry=events.find(e=>e.kind==='idle'&&now>=e.t&&now<e.t+e.seconds);
    if(entry!==boarding){
      if(entry){
        await sound.prepareBoarding(entry.id);
        check(sound.state.boarding,'Missing physical contact edit');
      }else sound.releaseBoarding();
      boarding=entry;
    }
    const age=entry?now-entry.t:0;
    sound.passengerDoor(age>=riderCut.dash&&age<riderCut.belt
      ?entryAt(ENTRY_SECONDS*(age-riderCut.dash)/(riderCut.belt-riderCut.dash)).angle:0);
    const parked=!!entry||now>stopAt&&now<stopAt+13;
    const speed=parked||now<ignition+1.65?0:14;
    for(const e of actions){
      if(e.kind==='say'){
        const line=LINES[e.id];
        await sound.prepare(line);
        sound.say(line);
        check(sound.state.starts===++count,'Missing '+e.id);
        if(count%20===0)console.log('Rendered',count,'lines at',at,'seconds');
      }else if(e.kind==='fx'){
        if(e.id==='key')await sound.prepareKey();
        check(sound.fx(e.id,e.gain),'Missing '+e.id);
        if(e.id==='key')sound.releaseBoarding();
      }
      else if(e.kind==='room')sound.room(e.id,e.gain);
      else if(e.kind==='fade')sound.fade(...e.values);
      else if(e.kind==='pane')windowAt=now;
      else if(e.kind==='engine'){
        ignition=now;sound.opening(null);audio.rearmIgnition();await audio.startEngine();
      }
    }
    if(now>=intro){
      const age=now-windowAt,open=age<29?glassTravel(age):0;
      const u=Math.min(1,Math.max(0,(age-.5)/1.15));
      sound.mix({window:open,sea:open*u*u*(3-2*u),rain:rainfall(weather),speed:speed*3.6});
    }
    audio.update(speed*3.6,.1,weather,{rpm:speed?1750:850,load:speed?.24:0,idleGain:now<ignition+1?0:1},
      {cockpit:true,contact:{speed,wheels,epoch:1}});
  }
  await ctx.resume();
  const buffer=await rendering;
  check(!sound.state.failures&&count===spoken.length,'Dialogue decode failure');
  check(!audio.state.weather.recording.fallback,'Rain recordings unavailable');
  const left=buffer.getChannelData(0),right=buffer.getChannelData(1);
  // Cut only in a pause. Avoid a separate file for every short exchange.
  const clips=[];
  let start=0;
  for(const [i,e] of events.entries()){
    const next=events[i+1];
    if(next&&(next.at-start<18||length-start<24||next.at-e.at-e.seconds<.1))continue;
    const end=next?(next.at+e.at+e.seconds)/2:length;
    const pcm=new Float32Array(Math.round(end*rate)-Math.round(start*rate));
    let peak=0;
    for(let j=0,k=Math.round(start*rate);j<pcm.length;j++,k++){
      pcm[j]=(left[k]+right[k])/2;
      peak=Math.max(peak,Math.abs(pcm[j]));
    }
    check(peak>0&&peak<1,'Invalid output peak '+peak);
    const name=String(clips.length+1).padStart(2,'0')+'.mp3';
    const bytes=new Uint8Array(pcm.buffer);
    let binary='';
    for(let j=0;j<bytes.length;j+=32768)binary+=String.fromCharCode(...bytes.subarray(j,j+32768));
    await window.encode(name,btoa(binary),rate);
    clips.push({name,start,end,peak,cues:events.filter(c=>c.at>=start&&c.at<end)});
    start=end;
  }
  return {count,length,bank:bank.bank,thread:bank.thread,weather:audio.state.weather.status,
    method:'Offline game mixer, all cues in order. Mock boarding, asphalt at 14 m/s and 1750 rpm or idle, story weather targets. Pauses over 5 s reduced to 2 s except blackout'+(fullRides?' and passenger conversations':'')+'. Each cue has story time t and edited time at in seconds.',
    surface:audio.state.surface.status,intervals,clips};
}

const out=process.env.OUT||'artifacts/direction/listen';
mkdirSync(out,{recursive:true});
const server=await createServer({configFile:false,cacheDir:process.env.V6_CACHE||mkdtempSync(join(tmpdir(),'v6-listen-')),
  server:{host:'127.0.0.1',port:0,hmr:false},resolve:{preserveSymlinks:true},
  optimizeDeps:{noDiscovery:true,include:['alea','three','three/webgpu','three/tsl','tone/build/esm/classes.js','tone/build/esm/core/Global.js']}});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error(e));
  page.on('console',m=>{console.error(m.text().slice(0,240));});
  const home='http://127.0.0.1:'+server.httpServer.address().port+'/';
  await page.route(home,r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
  await page.goto(home);
  await page.exposeFunction('encode',(name,data,rate)=>{
    if(!/^\d+\.mp3$/.test(name))throw Error('Unexpected output file');
    execFileSync('ffmpeg',['-loglevel','error','-y','-f','f32le','-ar',String(rate),'-ac','1','-i','pipe:0',
      '-codec:a','libmp3lame','-b:a','64k','-map_metadata','-1',join(out,name)],{input:Buffer.from(data,'base64')});
  });
  if(process.env.MOTOR_TRACE){
    const trace=JSON.parse(readFileSync(process.env.MOTOR_TRACE,'utf8'));
    const frames=trace.trace.flatMap(t=>t.engine);
    if(!trace.passed||frames.length<370||!frames.every(f=>Number.isFinite(f.rpm+f.speed+f.load)))
      throw Error('Expected full 10 Hz drive trace');
    const results=[];
    for(const wet of [false,true])for(const cockpit of [true,false]){
      const result=await page.evaluate(roadAudio,{frames,cockpit,wet,number:results.length+1});
      results.push(result);
      console.log(result.number,cockpit,wet,result.peak,result.wiperCycles);
    }
    writeFileSync(join(out,'motor.json'),JSON.stringify({frames,results},null,2)+'\n');
  }else{
    const report=await page.evaluate(rehearse,process.env.FULL_RIDES==='1');
    writeFileSync(join(out,'cues.json'),JSON.stringify(report,null,2)+'\n');
    console.log(report.count,'lines in',report.clips.length,'files,',report.length.toFixed(2),'seconds');
  }
}finally{
  await browser?.close();
  await server.close();
}
