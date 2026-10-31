const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const report={errors:[],captures:[],radio:'local audio fixture; visibility event simulation'};
try{
 const page=await browser.newPage({viewport:{width:960,height:576}});page.setDefaultTimeout(300000);
 page.on('pageerror',e=>{report.errors.push(e.message);console.log('ERROR',e.message)});page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text());console.log('CONSOLE',m.text().slice(0,3000));}});
 await page.route('https://**/*',route=>route.fulfill({status:503,body:'Directory offline in isolated visual test'}));
 await page.route('**/radio-fixture.wav',route=>route.fulfill({contentType:'audio/wav',body:fs.readFileSync('artifacts/radio-static-preview.wav')}));
 await page.addInitScript(()=>{const NativeAudio=Audio;window.__radioMedia=[];window.Audio=class extends NativeAudio{constructor(){super();this.loop=true;window.__radioMedia.push(this);}set src(url){super.src='/radio-fixture.wav';}get src(){return super.src;}};});
 await page.goto('http://127.0.0.1:5402/?qa=1&seed=evergreen');await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0);await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});
 async function capture(name){await page.screenshot({path:`public/review/cinema-${name}.jpg`,type:'jpeg',quality:92});const s=await page.evaluate(()=>__everwild.snapshot());report.captures.push({name,post:s.post,weather:s.weather,position:s.position});console.log('CAPTURE',name);return s;}

 const opening=await page.evaluate(()=>__everwild.snapshot());console.log('BUILDINGS',opening.buildings.map(b=>({type:b.type,style:b.commercialStyle,id:b.id})).slice(0,20));
 await page.evaluate(()=>{__everwild.climate({elapsed:1800*7.92,mist:.9,weatherAmount:.5});});
 await page.evaluate(()=>__everwild.surveyNeon(__everwild.snapshot().buildings.find(b=>b.type==='cafe').index));await capture('neon');
 await page.evaluate(()=>__everwild.climate({elapsed:1800*7.4,weatherAmount:.3,mist:.78}));
 await page.evaluate(()=>__everwild.relocate(-6780));await page.evaluate(()=>__everwild.surveyRoad());await capture('mountain-road');
 await page.evaluate(()=>__everwild.surveyField());await capture('mountain-earth');
 assert(!report.errors.some(e=>!e.includes('503')));report.passed=true;
}finally{fs.writeFileSync('artifacts/cinematic-terrain-browser.json',JSON.stringify(report,null,2));await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
