// Offline audition of the production recorded-audio mixer driven by a saved
// native Jolt acceleration trace; not a live gameplay recording.
const fs=require('node:fs');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const withFoley=process.argv.includes('--foley'),seconds=withFoley?14:16;
 const trace=withFoley?JSON.parse(fs.readFileSync('artifacts/vehicle-foley/native-courses.json')).results.find(r=>r.kind==='jump').trace.map(s=>({...s,seconds:s.t})):JSON.parse(fs.readFileSync('artifacts/combustion-drivetrain.json')).trace.filter(s=>s.seconds<seconds);
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{const page=await browser.newPage();await page.goto((process.env.GAME_URL||'http://127.0.0.1:5402')+'/credits.html');
 const result=await page.evaluate(async({trace,withFoley,seconds})=>{
  const {createRecordedCarAudio}=await import('/src/recorded-car-audio.js'),{RecordedEngineSynth}=await import('/src/engine-sample-synthesis.js'),rate=24000,ctx=new OfflineAudioContext(1,rate*seconds,rate);let time=0;
  // OfflineAudioContext does not run a worklet constructor until rendering.
  // Render the same pure DSP into PCM; surface/gear automation stays native.
  const proxy=new Proxy(ctx,{get(target,k){if(k==='audioWorklet')return undefined;if(k==='currentTime')return time;if(k==='state')return 'running';const v=Reflect.get(target,k,target);return typeof v==='function'?v.bind(target):v;}});
  const master=ctx.createGain();master.gain.value=.42;master.connect(ctx.destination);const samples=createRecordedCarAudio(proxy,master);await samples.ready;
  const engineSamples=await Promise.all([0,1,2,3,4].map(async i=>(await ctx.decodeAudioData(await(await fetch(`/assets/car-audio/engine-rally-${i}.ogg`)).arrayBuffer())).getChannelData(0)));
  const synth=new RecordedEngineSynth(engineSamples,rate),engineBuffer=ctx.createBuffer(1,rate*seconds,rate),engineData=engineBuffer.getChannelData(0);let engineStep=0;
  for(let i=0;i<engineData.length;i+=128){while(engineStep<trace.length-1&&trace[engineStep+1].seconds<=i/rate)engineStep++;const p=trace[engineStep];synth.process(engineData.subarray(i,i+128),p.rpm,(.105+.065*(p.shifting?0:p.load))*.8);}
  const engineSource=ctx.createBufferSource(),engineFilter=ctx.createBiquadFilter();engineSource.buffer=engineBuffer;engineFilter.type='lowpass';engineSource.connect(engineFilter);engineFilter.connect(master);engineSource.start();
  for(const p of trace)engineFilter.frequency.setTargetAtTime(900+1800*(p.shifting?0:p.load),p.seconds,.12);
  for(const p of trace){time=p.seconds;const speed=p.speed/3.6;samples.update(p,p.contact||{speed,wheels:Array.from({length:4},()=>({contact:true,surface:'asphalt',slip:0,spin:speed}))},{wetness:.8},{cockpit:true});}
  if(withFoley){
   const {RoadSynth}=await import('/src/road-synthesis.js'),road=new RoadSynth(rate,157),buffer=ctx.createBuffer(2,rate*seconds,rate),left=buffer.getChannelData(0),right=buffer.getChannelData(1);let step=0;
   for(let i=0;i<left.length;i+=128){while(step<trace.length&&trace[step].seconds<=i/rate){const s=trace[step++];road.set(s.values);for(const e of s.contact.impacts||[])road.impact(e);if(s.event)road.foley(s.event);}road.process(left.subarray(i,i+128),right.subarray(i,i+128));}
   const source=ctx.createBufferSource();source.buffer=buffer;source.connect(master);source.start();
  }
  const buffer=await ctx.startRendering(),data=buffer.getChannelData(0),pcm=new Int16Array(data.length);let peak=0,sum=0;
  for(let i=0;i<data.length;i++){peak=Math.max(peak,Math.abs(data[i]));sum+=data[i]*data[i];pcm[i]=Math.round(Math.max(-1,Math.min(1,data[i]))*32767);}
  let raw='';const bytes=new Uint8Array(pcm.buffer);for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return {pcm:btoa(raw),rate,peak,rms:Math.sqrt(sum/data.length)};
 },{trace,withFoley,seconds});
 const pcm=Buffer.from(result.pcm,'base64'),h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(pcm.length+36,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(result.rate,24);h.writeUInt32LE(result.rate*2,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(pcm.length,40);
 const directory=withFoley?'artifacts/vehicle-foley':'artifacts/patch-car';fs.mkdirSync(directory,{recursive:true});fs.writeFileSync(`${directory}/recorded-driving-preview.wav`,Buffer.concat([h,pcm]));console.log(JSON.stringify({seconds,peak:result.peak,rms:result.rms,withFoley,kind:'Offline production mixer, actual saved Jolt trace; not live gameplay'}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
