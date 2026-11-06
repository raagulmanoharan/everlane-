// Entry and graceful failure checks. No game rendering or external pairing claim.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createRequire}=require('node:module'),runtime=createRequire('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/package.json');
let chromium;try{({chromium}=require('playwright'));}catch{({chromium}=runtime('playwright'));}
const root=path.resolve(__dirname,'../..'),out=path.resolve(process.env.CAPTURE_OUTPUT||'artifacts/webgpu-port/entry-gate'),port=Number(process.env.CAPTURE_PORT||5450);
const report={kind:'Actual entry routes and explicit unavailable-WebGPU notice; no gameplay or external-service validation',checks:[],errors:[]};fs.mkdirSync(out,{recursive:true});
(async()=>{
 const {createServer}=await import('vite'),server=await createServer({root,server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:null}});await server.listen();
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'}),requests=[];
  phone.on('request',r=>requests.push(new URL(r.url()).pathname));phone.on('pageerror',e=>report.errors.push(e.message));
  await phone.route('https://**/*',r=>r.fulfill({status:503,body:'External services deliberately unavailable'}));
  await phone.goto(`http://127.0.0.1:${port}/?destination=keeper_pier`);await phone.locator('#mobile-entry').waitFor({state:'visible'});
  await phone.waitForFunction(()=>document.querySelector('#mobile-scenery').complete);
  assert(!requests.some(p=>/src\/(main|world|render\/)|\/world\/.*\.(bin|json)|three[._-]/.test(p)),'mobile landing cannot load the world or renderer');
  await phone.screenshot({path:path.join(out,'phone-landing.png')});
  report.checks.push({name:'mobile landing',passed:true,worldRendererRequests:0,copyLink:await phone.locator('#desktop-link').inputValue()});
  await phone.goto(`http://127.0.0.1:${port}/controller.html`);await phone.locator('[data-control="reverse"]').waitFor({state:'visible'});
  assert(!requests.some(p=>/src\/(main|world|render\/)|three[._-]/.test(p)),'phone controller cannot require a WebGPU adapter');
  report.checks.push({name:'controller entry independent of renderer',passed:true,externalPairing:'Not tested; no desktop peer supplied'});await phone.close();
  const desktop=await browser.newPage({viewport:{width:960,height:540}}),expectedErrors=[];
  desktop.on('pageerror',e=>report.errors.push(e.message));desktop.on('console',m=>{if(m.type()==='error')expectedErrors.push(m.text());});
  await desktop.addInitScript(()=>Object.defineProperty(navigator,'gpu',{configurable:true,value:undefined}));
  await desktop.route('https://**/*',r=>r.fulfill({status:503,body:'External services deliberately unavailable'}));
  await desktop.goto(`http://127.0.0.1:${port}/`);await desktop.locator('#error').waitFor({state:'visible'});
  const notice=await desktop.locator('#error p').innerText();assert.match(notice,/WebGPU/);assert.equal(await desktop.locator('#game canvas').count(),0);
  await desktop.screenshot({path:path.join(out,'unsupported-desktop.png')});report.checks.push({name:'unsupported native WebGPU notice',passed:true,notice,expectedErrors});
  assert.deepEqual(report.errors,[]);report.passed=true;
 }finally{await browser.close();await server.close();}
})().catch(e=>{report.failure=e.stack;process.exitCode=1;}).finally(()=>{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(report.passed?'PASS':'FAIL',out);});
