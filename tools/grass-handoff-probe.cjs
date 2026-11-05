const fs=require('node:fs');
const label=process.env.GRASS_HANDOFF_LABEL||'r6-handoff-gpu';if(!/^[\w-]+$/.test(label))throw Error('Unsafe GPU probe label');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const errors=[];
 try{
  const page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/__grass_handoff',route=>route.fulfill({contentType:'text/html',body:'<script type="module">import {checkGrassHandoff} from "/tests/grass-handoff-probe.js";window.result=checkGrassHandoff();</script>'}));
  await page.goto('http://127.0.0.1:5456/__grass_handoff');await page.waitForFunction(()=>window.result,{timeout:30000});
  const result=await page.evaluate(()=>window.result);if(errors.length)throw Error(errors.join('\n'));
  fs.writeFileSync('artifacts/fidelity-closeout-2026-11-05/vegetation/'+label+'.json',JSON.stringify({scope:'Shared production GLSL handoff transform; not a full game screenshot or hardware performance result',errors,...result},null,2));console.log(result);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
