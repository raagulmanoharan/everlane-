// Run with the Vite dev server up. Export already authored geometry (no game
// runtime changes) to Blender. The two Headlands have their own packed .blend.
const {chromium}=require('playwright');
const fs=require('node:fs');
const dir='artifacts/map/terrain/';
(async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--disable-gpu']});
  try{
    const page=await browser.newPage();
    page.on('pageerror',e=>console.error(e.message));
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,160));});
    await page.route('**/src/entry.js*',r=>r.fulfill({contentType:'application/javascript',body:'import "/tools/world/map-models.js";'}));
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:5782/');
    await page.waitForFunction(()=>window.exportSite);
    for(const id of await page.evaluate(()=>window.sites)){
      if(process.argv[2]&&!process.argv.slice(2).includes(id))continue;
      const {encoded,trees}=await page.evaluate(id=>window.exportSite(id),id);
      fs.writeFileSync(dir+id+'.glb',Buffer.from(encoded,'base64'));
      if(trees)fs.writeFileSync(dir+'trees.json',JSON.stringify(trees));
      console.log(id,Math.round(encoded.length*.75/1024),'KB');
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
