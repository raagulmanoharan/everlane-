const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']}),report={errors:[]};
 try{
  const page=await browser.newPage();page.on('pageerror',e=>report.errors.push(e.message));await page.goto((process.env.GAME_URL||'http://127.0.0.1:5419')+'/credits.html');
  report.audio=await page.evaluate(async()=>{
   const {createRoadAudio}=await import('/src/road-audio.js'),{createDrivingAudio}=await import('/src/drive-audio.js'),{createPhysics}=await import('/src/physics.js');
   const ctx=new AudioContext(),meter=ctx.createAnalyser();meter.fftSize=4096;meter.connect(ctx.destination);await ctx.resume();
   const road=createRoadAudio(ctx,meter,{seed:77});await road.ready;
   const wait=ms=>new Promise(r=>setTimeout(r,ms)),data=new Float32Array(meter.fftSize);
   async function rms(){let sum=0;for(let i=0;i<8;i++){await wait(30);meter.getFloatTimeDomainData(data);for(const v of data)sum+=v*v;}return Math.sqrt(sum/(data.length*8));}
   let contact={},inside=false;const timer=setInterval(()=>road.update(contact,{wetness:0},{cockpit:inside}),33);
   const measurements=[];
   for(const [x,surface]of [[0,'asphalt'],[8,'verge'],[20,'grass']]){
    const physics=await createPhysics({heightAt:()=>0,roadCenter:()=>0,roadHalfWidth:()=>8,roadHeight:()=>0},x,0);
    try{for(let i=0;i<300;i++)physics.step(1/60,new Set(i>90?['gas']:[]));contact=physics.audioState();await wait(700);measurements.push({surface,rms:await rms(),state:road.state,contacts:contact.wheels});}
    finally{physics.dispose();}
   }
   inside=true;await wait(700);const cabin=await rms();
   contact={speed:0,wheels:[]};await wait(900);const stopped=await rms();
   road.update({...contact,impacts:[{id:1,material:'metal',strength:.7,pan:.8}]},{},{cockpit:false});const impactState=road.state,impactRms=await rms();
   clearInterval(timer);road.dispose();const disposed=road.state;await ctx.close();
   // Full bus shares the gesture, pause, sound-volume and disposal lifecycle.
   const full=createDrivingAudio({seed:4});const locked=full.state;await full.unlock();full.update(40,.033,{}, {rpm:1800,load:.25},{cockpit:true,contact});await wait(100);const running=full.state;
   await full.pause();const paused=full.state;await full.unlock();const resumed=full.state;full.dispose();
   return{measurements,cabin,stopped,impactState,impactRms,disposed,locked,running,paused,resumed,final:full.state};
  });
  for(const m of report.audio.measurements){assert.equal(m.state.status,'running');assert.equal(m.state.error,null);assert(m.rms>.001);assert(m.contacts.some(w=>w.contact));}
  assert(report.audio.cabin<report.audio.measurements[2].rms*.85);assert(report.audio.stopped<.0001);assert(report.audio.impactRms>.001);assert.equal(report.audio.impactState.impactCount,1);
  assert.equal(report.audio.locked.status,'locked');assert.equal(report.audio.running.surface.status,'running');assert.equal(report.audio.paused.status,'paused');assert.equal(report.audio.resumed.running,true);assert.equal(report.audio.final.surface.status,'disposed');assert.deepEqual(report.errors,[]);
  report.passed=true;console.log(JSON.stringify(report));
 }finally{fs.mkdirSync('artifacts/road-audio',{recursive:true});fs.writeFileSync('artifacts/road-audio/browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
