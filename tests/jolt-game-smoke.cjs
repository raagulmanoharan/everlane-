const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
const path=require('node:path');

(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const width=Number(process.env.SMOKE_WIDTH||640),height=Number(process.env.SMOKE_HEIGHT||400);
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<320||height<200)throw Error('Invalid smoke-test viewport');
  const page=await browser.newPage({viewport:{width,height}}),errors=[];
  page.setDefaultTimeout(180000);
  page.on('pageerror',error=>{errors.push(error.message);console.log(error.message);});
  page.on('console',message=>{if(message.type()==='error'){errors.push(message.text());console.log(message.text());}});
  const url=new URL(process.env.GAME_URL||'http://127.0.0.1:5403/');
  url.searchParams.set('qa','1');url.searchParams.set('seed','evergreen');
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__everwild?.snapshot().frames>1,undefined,{timeout:240000});
  await page.waitForSelector('#loading',{state:'detached',timeout:180000});
  await page.evaluate(()=>window.__everwild.stop());
  const initial=await page.evaluate(()=>window.__everwild.snapshot());
  assert.equal(initial.drivetrain.backend,'Jolt Physics');
  const driven=await page.evaluate(()=>window.__everwild.advance(3,['gas']));
  assert(driven.speed>5);assert(driven.drivetrain.rpm>850);
  console.log(JSON.stringify({errors,initialSpeed:initial.speed,drivenSpeed:driven.speed,backend:driven.drivetrain.backend,mirrorDetails:driven.cockpit.mirrorDetails}));
  assert.equal(errors.length,0);
  if(process.env.SMOKE_SCREENSHOT==='1')await page.screenshot({path:path.resolve(__dirname,'../artifacts/jolt-game.png'),timeout:180000});
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
