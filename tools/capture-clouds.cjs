const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
const output=process.env.CLOUD_OUTPUT||'artifacts/clouds';
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[],views=[],stage=process.env.STAGE||'after';fs.mkdirSync(output,{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:1000,height:650},ignoreHTTPSErrors:true});page.setDefaultTimeout(300000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.type()==='error'&&/THREE|shader|WebGL/.test(m.text())){errors.push(m.text());console.error(m.text());}});
  if(process.env.CLOUD_BASELINE_DIR){
   const entry=await page.request.get((process.env.GAME_URL||'http://127.0.0.1:5421')+'/src/sky.js');
   const three=(await entry.text()).match(/from (.*?);/)[1];
   for(const name of ['sky.js','cloud-field.js']){
    const source=fs.readFileSync(`${process.env.CLOUD_BASELINE_DIR}/${name}`,'utf8').replace("from 'three'",'from '+three);
    await page.route('**/src/'+name+'*',r=>r.fulfill({contentType:'text/javascript',body:source}));
   }
  }
  await page.addInitScript(()=>{let api;Object.defineProperty(window,'__everwild',{configurable:true,get:()=>api,set:v=>{api=v;queueMicrotask(()=>api.stop?.());}});});
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5421')+'/?qa=1&seed=evergreen',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__everwild?.surveySky);await page.waitForSelector('#loading',{state:'detached'});
  await page.evaluate(async()=>{__everwild.climate({elapsed:13320,solarElapsed:13320,mist:.78,weatherAmount:0,wetness:.65});await __everwild.botanyReady();});
  for(const name of ['sky','mountain','night']){
   const state=await page.evaluate(name=>{if(name==='night')__everwild.climate({elapsed:13320,solarElapsed:23000,weatherAmount:.6});return name==='mountain'?__everwild.surveyBoundary(-1):__everwild.surveySky();},name);
   await page.screenshot({path:`${output}/${stage}-${name}.png`});views.push({name,state});console.log('Captured',stage,name);
  }
  fs.writeFileSync(`${output}/${stage}.json`,JSON.stringify({errors,views},null,2));if(errors.length)throw new Error(errors.join('\n'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
