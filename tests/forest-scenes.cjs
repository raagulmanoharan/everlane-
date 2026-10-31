const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const report={errors:[],captures:[]};
try{const page=await browser.newPage({viewport:{width:1200,height:720}});page.setDefaultTimeout(420000);page.on('pageerror',e=>{report.errors.push(e.message);console.log('ERROR',e.message);});page.on('console',m=>{if(m.type()==='error'){report.errors.push(m.text());console.log('CONSOLE',m.text().slice(0,1200));}});
await page.goto('http://127.0.0.1:5401/?qa=1&seed=evergreen',{timeout:180000});await page.waitForFunction(()=>window.__everwild?.snapshot().frames>0,null,{timeout:600000});await page.evaluate(()=>__everwild.stop());
async function save(name){await page.screenshot({path:`public/review/forest-${name}.jpg`,type:'jpeg',quality:90});const s=await page.evaluate(()=>__everwild.snapshot());report.captures.push({name,forest:s.scenery.forestImpostors,vegetation:s.scenery.vegetation,memory:s.memory,render:s.render,weather:s.weather});console.log('Captured',name,JSON.stringify(s.scenery.forestImpostors));}
await page.evaluate(()=>{__everwild.climate({weatherAmount:.1,cloudCover:.58,mist:.23,wetness:.3,elapsed:1800*7.42});__everwild.surveyBoundary(-1);});await save('mountains');
if(process.env.FOREST_SMOKE!=='1'){
 await page.evaluate(()=>{__everwild.relocate(-2700);__everwild.climate({weatherAmount:.15,cloudCover:.75,mist:.30,elapsed:1800*28.42});});await page.evaluate(()=>__everwild.botanyReady());await page.evaluate(()=>__everwild.surveyBoundary(-1));await save('foothills');
 await page.evaluate(()=>{__everwild.climate({weatherAmount:.6,cloudCover:.94,mist:.77,elapsed:1800*18.45});__everwild.surveyBoundary(-1);});await save('mist');
}
assert.equal(report.errors.length,0);assert(report.captures.every(c=>c.forest.instances>1000&&c.forest.instances<=c.forest.capacity&&c.forest.drawCalls===1));report.passed=true;
}finally{fs.writeFileSync('artifacts/forest-scenes.json',JSON.stringify(report,null,2));await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
