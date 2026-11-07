// Short real-RAF/keyboard smoke in the actual game. Never advance simulation,
// move the car body or recover during a sequence. This is not a whole journey,
// wind-quality acceptance, a streaming soak, or a hardware timing benchmark.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function nativeMotionCheck(page,output){
 const wallLimit=Number(process.env.CAPTURE_NATIVE_WALL_MS||120000);
 assert(Number.isFinite(wallLimit)&&wallLimit>=1000&&wallLimit<=300000,'Native smoke wall limit must be 1–300 seconds');
 const report={kind:'Short native RAF driving with actual keyboard input; stopped only at screenshot boundaries, no pose edits or recovery',hardwareTiming:false,completeJourney:false,wallLimitMs:wallLimit,phases:[],passed:false};
 const save=()=>fs.writeFileSync(path.join(output,'native-motion.json'),JSON.stringify(report,null,2));
 const compact=()=>page.evaluate(()=>{const s=__everwild.snapshot();return{frames:s.frames,position:s.position,speed:s.speed,camera:s.camera,recovery:{count:s.recovery.count,pending:s.recovery.pending},weather:{elapsed:s.weather.elapsed,wind:s.weather.wind,snowBlend:s.weather.snowBlend,weatherAmount:s.weather.weatherAmount},renderer:__everwild.rendererInfo()};});
 save();
 try{
  if(await page.evaluate(()=>__everwild.snapshot().paused))await page.locator('[data-menu-action="drive"]').click();
  await page.locator('#game canvas').focus();report.initial=await compact();report.viewport=page.viewportSize();save();
  for(const [name,key,frames]of [['forward','w',8],['handbrake','Space',10],['reverse','s',12],['stop','Space',10]]){
   if(name==='reverse')await page.keyboard.press('c');
   const begin=await page.evaluate(()=>__everwild.startNativeLoop());await page.keyboard.down(key);
   const trace=await page.evaluate(({target,wallLimit,initial,initialRecovery})=>new Promise(resolve=>{
    const start=performance.now();let done=false,timer;
    const finish=reason=>{if(done)return;done=true;clearTimeout(timer);__everwild.stopNativeLoop();resolve({reason,wallMs:performance.now()-start,trace:__everwild.nativeTrace()});};
    const watch=()=>{if(done)return;const s=__everwild.snapshot();if(s.recovery.pending||s.recovery.count!==initialRecovery)return finish('recovery');if(s.frames-initial>=target)return finish('frame-target');requestAnimationFrame(watch);};
    timer=setTimeout(()=>finish('wall-limit'),wallLimit);requestAnimationFrame(watch);
   }),{target:frames,wallLimit,initial:begin.frames,initialRecovery:begin.recovery.count});
   console.log('NATIVE_MOTION_TRACE',name,trace.reason,trace.trace.frames.length);
   await page.keyboard.up(key);const state=await compact(),file='native-motion-'+name+'.png';
   const image=await page.evaluate(()=>__connectedCapture.nativeCapture());fs.writeFileSync(path.join(output,file),Buffer.from(image.split(',')[1],'base64'));
   report.phases.push({name,key,requestedFrames:frames,...trace,state,file});save();console.log('NATIVE_MOTION',name,trace.reason,trace.trace.frames.length);
   assert.equal(trace.reason,'frame-target','Native motion phase did not complete');assert.equal(state.recovery.count,report.initial.recovery.count);assert(!state.recovery.pending);assert.deepEqual(state.renderer.errors,[]);assert.equal(state.renderer.backend,'WebGPU');
  }
  const first=report.initial.position,forward=report.phases[0].state.position,end=report.phases.at(-1).state.position;
  report.forwardDistanceMetres=Math.hypot(...forward.map((v,i)=>v-first[i]));report.netDistanceMetres=Math.hypot(...end.map((v,i)=>v-first[i]));
  assert(report.forwardDistanceMetres>.05,'Actual forward input did not move the car');
  assert.notEqual(report.phases[0].state.camera.mode,report.phases[2].state.camera.mode,'Actual C input did not change native camera');
  report.passed=true;save();return report;
 }catch(error){report.failure=error.stack;save();throw error;}
 finally{await page.keyboard.up('w');await page.keyboard.up('s');await page.keyboard.up('Space');await page.evaluate(()=>__everwild.stopNativeLoop());}
};
