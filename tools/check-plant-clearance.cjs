const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const {createServer}=await import('vite');
 const server=await createServer({server:{host:'127.0.0.1',port:5525,hmr:false,watch:null}});
 let browser;
 try{
   await server.listen();
   const icd='/usr/lib/chromium/vk_swiftshader_icd.json';
   browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,
     env:{...process.env,...(fs.existsSync(icd)?{VK_ICD_FILENAMES:icd}:{})},
     args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface']});
   const page=await browser.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   const origin='http://127.0.0.1:'+server.httpServer.address().port;
   await page.route(origin+'/test.html',r=>r.fulfill({contentType:'text/html',body:'<meta charset="utf-8">'}));
   await page.goto(origin+'/test.html');
   const result=await page.evaluate(async()=> (await import('/tests/fixtures/plant-clearance.js')).checkClearance());
   console.log(JSON.stringify({result,errors}));
   assert.deepEqual(errors,[]);
   for(const row of Object.values(result)){
     assert(row[0]>100&&row.at(-1)===row[0],'visible turf outside the car and fully restored on exit');
     assert.deepEqual(row.slice(1,-1),[0,0,0,0],'no plant pixels over the sill under the car');
   }
 }finally{await browser?.close();await server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
