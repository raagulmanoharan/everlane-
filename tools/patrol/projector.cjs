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
       const calls={starts:0,finishes:0,closed:0,lines:[]};
       const film=createPatrolOpening({app,cut(){},finish(){calls.closed++;},reducedMotion:{matches:false},audio:{
         opening(){},startEngine(){calls.starts++;},finishIgnition(){calls.finishes++;}
       }});
       await film.prepared;
       if(!film.state.ready)throw Error('Opening did not initialize');
       film.start();
       return {film,calls};
     };
     const outcomes=[];
     for(const t of [0,18.5,19.5,23,30]){
       const {film,calls}=await run();
       for(let i=1;i<=Math.round(t*24);i++){
         const target=i/24;film.advance(target-film.time);
         const subtitle=document.querySelector('.patrol-dialogue:not([hidden]) span')?.textContent;
         if(subtitle&&!calls.lines.includes(subtitle))calls.lines.push(subtitle);
       }
       if(t<30)app.querySelector('.patrol-skip').click();
       film.stop();
       outcomes.push({t,...calls,leaked:!!app.childElementCount||app.classList.contains('opening-active')});
     }
     const {film}=await run();
     window.frameAt=t=>film.advance(t-film.time);
     return outcomes;
   });
   for(const sample of smoke){
     assert.equal(sample.starts,sample.t<19?0:1);
     assert.equal(sample.finishes,1);assert.equal(sample.closed,1);assert.equal(sample.leaked,false);
   }
   assert.equal(smoke.at(-1).lines.length,3);
   console.log(JSON.stringify(smoke));
   if(process.argv.includes('--frames')){
     for(let i=0;i<27*24;i++){
       if(i>=14*24&&i<22*24)continue;
       await page.evaluate(t=>window.frameAt(t),i/24);
       await page.screenshot({path:path.join(dir,String(i).padStart(4,'0')+'.jpg'),quality:96});
     }
   }
   assert.deepEqual(errors,[]);
 }finally{await browser?.close();await server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
