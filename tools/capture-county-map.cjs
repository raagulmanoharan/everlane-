// Renders the actual map component and atlas without starting the 3D renderer.
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage();
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5173')+'/review/scenic-routes.html');
  const png=await page.evaluate(async()=>{
   const {loadCountyAtlas}=await import('/src/county-atlas.js'),{createCountyMap}=await import('/src/county-map.js'),county=await loadCountyAtlas();
   document.body.innerHTML='';
   createCountyMap({world:{county,roadCenter:z=>county.trunkAt(z).x,authored:()=>({plan:()=>null})},host:document.body,
    position:{x:county.trunkAt(180).x,z:180},discovered:()=>[]});
   const root=document.querySelector('.county-map');root.open=true;root.dispatchEvent(new Event('toggle'));
   return root.querySelector('canvas').toDataURL('image/png').split(',')[1];
  });
  fs.mkdirSync('artifacts/county',{recursive:true});fs.writeFileSync('artifacts/county/district-map.png',Buffer.from(png,'base64'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
