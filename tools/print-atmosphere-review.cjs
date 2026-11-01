const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});try{
 const root=path.resolve('artifacts/atmosphere-comparison'),page=await browser.newPage({viewport:{width:1160,height:900}});
 await page.setContent(fs.readFileSync(path.join(root,'Atmosphere-before-after.html'),'utf8')); 
 await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
 await page.emulateMedia({media:'print'});
 const layout=await page.evaluate(()=>[...document.querySelectorAll('article')].map((a,i)=>({page:i+1,height:a.clientHeight,content:a.scrollHeight})));
 if(layout.some(a=>a.content>a.height+2))throw Error('Document page overflow: '+JSON.stringify(layout));
 await page.pdf({path:path.join(root,'Atmosphere-before-after.pdf'),printBackground:true,preferCSSPageSize:true});
 console.log(JSON.stringify({pages:layout.length,layout,pdf:path.join(root,'Atmosphere-before-after.pdf')}));
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
