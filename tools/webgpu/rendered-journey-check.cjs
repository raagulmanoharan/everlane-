const fs=require('node:fs'),path=require('node:path');
// Actual game RAF, Jolt, production cameras and render passes. A QA driver feeds
// the same analogue controls as a phone controller. No replay, timestep speedup,
// scene trimming, body writes or recovery may make a journey pass.
module.exports=async function renderedJourney(page,output){
 const report={kind:'Continuous native game loop with ordinary analogue pedal/steering inputs',hardwarePerformance:false,completeJourney:false,completeCourse:false,passed:false,observations:[],captures:[]};
 const file=path.join(output,'rendered-journey.json'),save=()=>fs.writeFileSync(file,JSON.stringify(report,null,2));
 const wallLimit=Number(process.env.JOURNEY_WALL_MS||1200000),started=Date.now();let lastPhase=-1,lastCapture=0;
 save();
 try{
  await page.locator('#game canvas').focus();
  report.start=await page.evaluate(()=>{if(!window.__pilotDriver)throw Error('Capture frame must specify renderedJourney course');__everwild.startNativeLoop();__pilotDriver.start();return {driver:__pilotDriver.state,motion:__everwild.motionSnapshot()};});report.scope=report.start.driver.course.scope||'complete location journey';report.viewport=page.viewportSize();save();
  while(Date.now()-started<wallLimit){
   await page.waitForTimeout(1000);
   const sample=await page.evaluate(()=>({driver:__pilotDriver.state,motion:__everwild.motionSnapshot(),camera:__connectedCapture.cameraPose(),renderer:__everwild.rendererInfo()}));
   report.observations.push({...sample,wallMs:Date.now()-started});report.end=sample;
   if(report.observations.length>3600)report.observations.shift();save();
   if(Number.isFinite(sample.motion.streaming.maximum)&&sample.motion.streaming.loaded>sample.motion.streaming.maximum)throw Error('Resident chunk cap exceeded');
   if(sample.driver.failed)throw Error(sample.driver.failed);
   if(sample.driver.awaitingPhoto){
    await page.evaluate(()=>__everwild.stopNativeLoop());
    const previous=await page.evaluate(()=>__everwild.snapshot().photography.shots);
    await page.keyboard.press('p');await page.locator('#photography').waitFor({state:'visible'});
    await page.locator('.photo-shutter').click();
    await page.waitForFunction(count=>{const p=__everwild.snapshot().photography;return !p.capturing&&p.shots>count&&p.lastCapture?.saved;},previous,{timeout:600000});
    const photo=await page.evaluate(()=>__everwild.snapshot().photography.lastCapture);
    await page.keyboard.press('Escape');
    await page.evaluate(receipt=>{__pilotDriver.completePhotoStop(receipt);__everwild.startNativeLoop();},photo);
    (report.photographs||=[]).push(photo);save();
   }
   if(sample.renderer.errors.length||sample.renderer.lost)throw Error('Native GPU validation or device loss');
   // Camera choice stays native. Stopping at an observed phase boundary does
   // not move or reset the car; only the animation loop is paused for readback.
   if(sample.driver.phase!==lastPhase||Date.now()-lastCapture>90000||sample.driver.finished){
    lastPhase=sample.driver.phase;lastCapture=Date.now();await page.evaluate(()=>__everwild.stopNativeLoop());
    const image=await page.evaluate(()=>__connectedCapture.nativeCapture()),name=`journey-${String(report.captures.length).padStart(2,'0')}.png`;fs.writeFileSync(path.join(output,name),Buffer.from(image.split(',')[1],'base64'));
    report.captures.push({file:name,frame:sample.motion.frame,phase:sample.driver.phase,simulationSeconds:sample.driver.elapsed,position:sample.motion.position});save();
    if(!sample.driver.finished)await page.evaluate(()=>__everwild.startNativeLoop());
   }
   if(sample.driver.finished){report.completeCourse=true;report.completeJourney=report.scope==='complete location journey'&&(report.photographs?.length||0)>0;report.passed=report.completeJourney||report.scope==='bounded road segment';break;}
  }
  if(report.completeCourse&&!report.passed)throw Error('Course ended without the required native photograph');
  if(!report.completeCourse)throw Error('Rendered course exceeded wall limit; incomplete, not an acceptance pass');
  return report;
 }catch(error){report.failure=error.stack;throw error;}
 finally{await page.evaluate(()=>__everwild.stopNativeLoop()).catch(()=>{});report.wallMs=Date.now()-started;save();}
};
