const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'127.0.0.1,localhost'}:undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 const fixture=process.argv.includes('--fixture');const report={mode:fixture?'local-audio-fixture':'external-live',errors:[],stations:[]};
 try{
  const page=await browser.newPage({viewport:{width:1100,height:620}});page.on('pageerror',e=>report.errors.push(e.message));page.on('requestfailed',r=>console.log('REQUEST',r.url(),r.failure()?.errorText));
  await page.goto('http://127.0.0.1:5400/credits.html');
  const html=fs.readFileSync('index.html','utf8'),panel=html.match(/<div id="radio-controls"[\s\S]*?<\/div><\/div>/)?.[0]||html.slice(html.indexOf('<div id="radio-controls"'),html.indexOf('<div class="controls"'));
  await page.setContent('<link rel="stylesheet" href="/style.css"><button id="radio" style="position:absolute;top:60px;right:25px">Radio power</button>'+panel+'<button id="choose" style="position:absolute;bottom:20px">Choose station</button>');
  await page.evaluate(async fixture=>{
   const {createWorldRadio}=await import('/src/world-radio.js'),{bindRadioControls}=await import('/src/radio-controls.js');window.media=[];
   const options={mediaFactory:()=>{const audio=new Audio();if(fixture){audio.loop=true;Object.defineProperty(audio,'src',{get:()=>audio.getAttribute('src'),set:value=>audio.setAttribute('src','http://localhost:5400/artifacts/radio-static-preview.wav?station='+encodeURIComponent(value))});}media.push(audio);return audio;}};if(fixture){const {INITIAL_STATIONS}=await import('/src/radio-directory.js');options.directory=async()=>({stations:INITIAL_STATIONS,source:'test-fixture',server:null});}window.radio=createWorldRadio(options);bindRadioControls(radio);
   document.getElementById('radio').onclick=()=>radio.power();document.getElementById('choose').onclick=()=>radio.select(Number(document.getElementById('choose').dataset.index));
  },fixture);
  const count=await page.evaluate(()=>radio.state.count);
  for(let index=0;index<count;index++){
   await page.locator('#choose').evaluate((button,i)=>button.dataset.index=i,index);await page.locator('#choose').click();
   await page.waitForFunction(i=>['live','no-signal','blocked'].includes(radio.state.status)||radio.state.index!==i,index,{timeout:18000}).catch(()=>{});
   const state=await page.evaluate(()=>({state:radio.state,media:media.map(a=>({src:a.getAttribute('src'),time:a.currentTime,ready:a.readyState,error:a.error?.message,volume:a.volume,cors:a.crossOrigin}))}));
   await page.waitForTimeout(350);const later=await page.evaluate(()=>media.map(a=>a.currentTime));
   const advancing=state.media.some((a,i)=>a.src&&later[i]>a.time);
   report.stations.push({requested:index,...state,advancing});console.log(JSON.stringify({index,name:state.state.station.name,status:state.state.status,advancing,static:state.state.staticStatus}));
  }
  await page.locator('#choose').evaluate(button=>button.dataset.index=4);await page.locator('#choose').click();
  await page.waitForFunction(()=>radio.state.status==='live');
  assert.match(await page.locator('#radio-status').textContent(),/Noir lounge/);
  await page.screenshot({path:'artifacts/world-radio-controls.png'});
  report.directory=await page.evaluate(()=>radio.state.directorySource);
  await page.locator('#radio-next').click();await page.locator('#radio-previous').click();await page.locator('#radio').click();
  report.off=await page.evaluate(()=>radio.state);assert.equal(report.off.activeStreams,0);assert.equal(report.off.status,'off');
  assert.equal(report.errors.length,0);assert(report.stations.every(s=>s.state.staticStatus==='ready'),'AudioWorklet loads');
  report.passed=report.stations.every(s=>s.state.index===s.requested&&s.state.status==='live'&&s.advancing);
  await page.evaluate(()=>radio.dispose());console.log(JSON.stringify({passed:report.passed,directory:report.directory,errors:report.errors}));
 }finally{fs.writeFileSync('artifacts/world-radio-browser'+(fixture?'-fixture':'-external')+'.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
