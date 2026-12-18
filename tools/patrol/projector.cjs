// Review the cold-start director, decoding, authoring cuts and the text layer
// in isolation. The live WebGPU views are captured by capture.cjs instead.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs');
const path=require('node:path');
const dir=path.resolve('artifacts/patrol/projector');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({cacheDir:dir+'/cache',server:{host:'127.0.0.1',port:5725,hmr:false,watch:null}});
 let browser;
 try{
   await server.listen();
   const host='http://127.0.0.1:'+server.httpServer.address().port;
   browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
   const width=Number(process.env.WIDTH)||832;
   const page=await browser.newPage({viewport:{width,height:width*9/16}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route(host+'/projection',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="stylesheet" href="/style.css"><main id="app"></main>'}));
   await page.goto(host+'/projection');
   const smoke=await page.evaluate(async()=>{
     const {createPatrolOpening}=await import('/src/patrol-opening.js');
     const app=document.getElementById('app');
     const run=async()=>{
       const calls={starts:0,finishes:0,closed:0,lines:[],shots:[]};
       const film=createPatrolOpening({app,cut(){},finish(){calls.closed++;},reducedMotion:{matches:false},audio:{
         running:true,holdOpening(){},opening(){},startEngine(){calls.starts++;},finishIgnition(){calls.finishes++;}
       }});
       film.start();
       const video=app.querySelector('video');
       if(!video.canPlayType('video/mp4; codecs="avc1.64001F"'))throw Error('H.264 unavailable');
       video.playbackRate=1;
       return {film,calls,video};
     };
     const outcomes=[];
     for(const t of [0,24.5,26.8,31,37]){
       const {film,calls,video}=await run();
       if(t>0&&t<37)video.currentTime=t-.45;
       let now=performance.now();
       while(film.active&&film.time<t){
         await new Promise(requestAnimationFrame);
         const next=performance.now();
         if(film.plate&&video.getVideoPlaybackQuality){
           const {totalVideoFrames,droppedVideoFrames}=video.getVideoPlaybackQuality();
           calls.video={totalVideoFrames,droppedVideoFrames};
         }
         film.advance((next-now)/1000);now=next;
         const subtitle=document.querySelector('.patrol-dialogue:not([hidden]) span')?.textContent;
         if(subtitle&&!calls.lines.includes(subtitle))calls.lines.push(subtitle);
         if(!calls.shots.includes(film.state.shot))calls.shots.push(film.state.shot);
       }
       if(t<37)app.querySelector('.patrol-skip').click();
       if(film.state.failed)throw Error('Film failed at '+film.state.time);
       film.stop();
       outcomes.push({t,...calls,leaked:!!app.childElementCount||app.classList.contains('opening-active')||video.hasAttribute('src')});
     }
     return outcomes;
   });
   for(const sample of smoke){
     assert.equal(sample.starts,sample.t<26?0:1);
     assert.equal(sample.finishes,1);assert.equal(sample.closed,1);assert.equal(sample.leaked,false);
   }
   assert.equal(smoke.at(-1).lines.length,3);
   assert.equal(smoke.at(-1).shots.length,12);
   assert.deepEqual(errors,[]);
   console.log(JSON.stringify(smoke));
 }finally{await browser?.close();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
