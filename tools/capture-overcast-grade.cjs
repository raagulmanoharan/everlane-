// Run once per build: GRADE_TAG=before|after GRADE_URL=http://127.0.0.1:5403 node tools/capture-overcast-grade.cjs
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const tag=process.env.GRADE_TAG||'before';assert(/^[a-z-]+$/.test(tag));fs.mkdirSync('artifacts/grade',{recursive:true});const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:800,height:500}});page.setDefaultTimeout(240000);const errors=[],shots=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR '+e.message)});page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('503')){errors.push(m.text());console.log(m.text().slice(0,500));}});
 await page.route('https://**/*',r=>r.fulfill({status:503,body:'Offline visual review'}));await page.route('**/favicon.ico',r=>r.fulfill({status:204,body:''}));
 // Freeze the real game at its first completed frame for reproducible lighting,
 // car pose, weather, mist advection and film grain across both builds.
 await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:value=>{api=value;queueMicrotask(()=>api.stop?.());}});});
 await page.goto((process.env.GRADE_URL||'http://127.0.0.1:5403')+'/?qa=1&seed=evergreen',{waitUntil:'domcontentloaded',timeout:120000});console.log(tag+' loading');
 await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0||document.querySelector('#error')?.hidden===false,null,{timeout:600000});assert(!await page.locator('#error').isVisible(),'game starts');await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});console.log(tag+' ready');
 for(const mode of ['third-person','cockpit']){const state=await page.evaluate(async mode=>{await __everwild.botanyReady();__everwild.look(0,-.08);return __everwild.view(mode);},mode);await page.screenshot({path:`artifacts/grade/${tag}-${mode}.png`,timeout:240000});shots.push({mode,weather:state.weather,post:state.post,position:state.position,camera:state.camera,render:state.render});console.log(tag+' captured '+mode);}
 fs.writeFileSync(`artifacts/grade/${tag}.json`,JSON.stringify({errors,shots},null,2));assert.equal(errors.length,0);
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
