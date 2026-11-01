// Capture actual candidate gameplay; run against a built preview from the repository root.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const day=process.env.CAPTURE_DAY==='1',output=day?'artifacts/atmosphere-realism-day':'artifacts/atmosphere-realism';
fs.mkdirSync(output,{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:960,height:576}}),errors=[],shots=[];
 page.setDefaultTimeout(240000);page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)});
 page.on('console',m=>{if(m.type()==='error'&&/THREE.WebGLProgram|VALIDATE_STATUS|Shader Error/.test(m.text()))errors.push(m.text());});
 await page.route('https://**/*',r=>r.fulfill({status:503,body:'Offline visual test'}));
 await page.goto(new URL('?qa=1&seed=evergreen',process.env.GAME_URL||'http://127.0.0.1:5402/').href);
 await page.waitForFunction(()=>window.__everwild?.snapshot().frames>1);await page.evaluate(()=>__everwild.stop());await page.waitForSelector('#loading',{state:'detached'});console.log('READY');
 async function shot(name){await page.screenshot({path:`${output}/${name}.png`});const s=await page.evaluate(()=>__everwild.snapshot());shots.push({name,weather:s.weather,post:s.post,render:s.render});console.log('CAPTURE',name)}
 await page.evaluate(day=>__everwild.climate({solarElapsed:1800*(day?7.4:7.735),mist:.8,weatherAmount:.35,wetness:.8}),day);
 await page.evaluate(()=>__everwild.evolve(12));
 await page.evaluate(()=>__everwild.surveyRoad());await shot('road');
 await page.evaluate(()=>__everwild.surveySky());await shot('sky');
 if(!day){await page.evaluate(()=>__everwild.surveyAuthored('keeper_pier','shore'));await shot('lighthouse');}
 fs.writeFileSync(`${output}/result.json`,JSON.stringify({errors,shots},null,2));if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
