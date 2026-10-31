const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');fs.mkdirSync('artifacts/signs',{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
const page=await browser.newPage({viewport:{width:640,height:420}});page.setDefaultTimeout(240000);const errors=[];page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log('CONSOLE '+m.text().slice(0,600));}});page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR '+e.message)});
await page.route('**/favicon.ico',r=>r.fulfill({status:204,body:''}));
await page.goto(`${process.env.TEST_BASE_URL||'http://127.0.0.1:5403'}/?qa=1&seed=evergreen`,{waitUntil:'domcontentloaded',timeout:120000});console.log('loading game');
await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0||document.querySelector('#error')?.hidden===false,undefined,{timeout:600000});if(await page.locator('#error').isVisible())throw new Error('Game initialization failed');await page.evaluate(()=>__everwild.stop());console.log('game ready');
const results=[];
for(const view of ['billboard','map']){console.log('preparing '+view);const result=await page.evaluate(view=>__everwild.surveyAuthored('keeper_pier',view),view);results.push({view,site:result.site,clue:result.clue});await page.screenshot({path:`artifacts/signs/game-${view}.png`,timeout:180000});console.log('captured '+view);}
fs.writeFileSync('artifacts/signs/game.json',JSON.stringify({errors,results},null,2));assert.equal(errors.length,0);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
