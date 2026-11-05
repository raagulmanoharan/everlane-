const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root='docs/plans/webgpu-sector/coast/refinement';
const views=JSON.parse(fs.readFileSync('experiments/webgpu-sector/detail-views.json'));
const names={pier:'Pier and layered hills',keeper:'Keeper entrance',waterline:'Rocky waterline',forest:'Forest floor','coastal-rise':'Coastal approach',water:'Water and lighthouse','keeper-dusk':'Keeper entrance at dusk'};
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 try{const page=await browser.newPage({viewport:{width:1600,height:510},deviceScaleFactor:1});
 for(const name of ['waterline','keeper']){
  const image=version=>'data:image/png;base64,'+fs.readFileSync(`${root}/${version}/${name}.png`).toString('base64');
  await page.setContent(`<html><head><style>*{box-sizing:border-box}body{margin:0;background:#10151a;color:#c8d0d7;font:15px system-ui}.labels{height:60px;display:grid;grid-template-columns:1fr 1fr;align-items:center;padding:0 22px;gap:28px}.labels span{display:block;font-size:12px;color:#8898a5;margin-top:4px}.images{display:flex}img{display:block;width:800px;height:450px}</style></head><body><div class="labels"><div>Before<span>${names[name]} · actual WebGPU capture</span></div><div>Material and terrain iteration<span>Same camera · actual WebGPU capture</span></div></div><div class="images"><img src="${image('before')}"><img src="${image('after')}"></div></body></html>`);
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  await page.screenshot({path:`${root}/${name}-comparison.png`});
 }
 }finally{await browser.close();}
 let md='# Coastal material and terrain comparisons\n\nActual browser renders at 1600×900. These are isolated WebGPU diagnostic views, not concept art or production gameplay. [Changes, tests and limitations](RESULTS.md).\n\n![Waterline before and after](waterline-comparison.png)\n\n![Keeper entrance before and after](keeper-comparison.png)\n';
 for(const v of views)md+=`\n## ${names[v.name]}\n\n![${names[v.name]} after](after/${v.name}.png)\n\n[Open before](before/${v.name}.png) · [Open after at full resolution](after/${v.name}.png)\n`;
 fs.writeFileSync(root+'/README.md',md);
 console.log('Created screenshot comparison layouts and phone-readable gallery.');
})().catch(e=>{console.error(e);process.exit(1)});
