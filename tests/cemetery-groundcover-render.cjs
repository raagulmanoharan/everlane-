const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:240,height:160}});page.setDefaultTimeout(120000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__cemetery-grass',r=>r.fulfill({contentType:'text/html',body:'<script type="module">import {checkCemeteryGroundcover} from "/tests/cemetery-groundcover-probe.js";try{window.result=await checkCemeteryGroundcover();}catch(error){window.failure=error.stack;}</script>'}));
  await page.goto('http://127.0.0.1:5446/__cemetery-grass');await page.waitForFunction(()=>window.result||window.failure);
  const {result,failure}=await page.evaluate(()=>({result:window.result,failure:window.failure}));if(failure)throw Error(failure);
  assert.deepEqual(errors,[]);assert.equal(result.glError,0);assert.equal(result.sharedAttributeBytes,240);assert.equal(result.triangles,18);
  fs.writeFileSync('artifacts/fidelity-execution-2026-11-04/agent-06-cemetery-ribbon-gpu.json',JSON.stringify({...result,errors},null,2));console.log(JSON.stringify(result));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
