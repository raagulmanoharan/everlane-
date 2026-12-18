// Run from project root, after tools/patrol/unpack.mjs.
// Bake the original cabin's canvas artwork at twice its screen resolution.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs');
(async()=>{
  const coast=readFileSync('src/county-coast.js','utf8').replaceAll('export ','');
  const cabin=readFileSync('src/caretaker-cabin.js','utf8');
  const sheet=cabin.slice(cabin.indexOf('const pass='),cabin.indexOf('  const texture=new THREE.CanvasTexture'))
    .replace('paper.height=1024','paper.height=2048')
    .replace("const c=paper.getContext('2d');","const c=paper.getContext('2d');c.scale(2,2);");
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--disable-gpu','--disable-dev-shm-usage']});
  try {
    const page=await browser.newPage();
    const data=await page.evaluate('(()=>{'+coast+sheet+'  return paper.toDataURL();}\nreturn printSheet();})()');
    mkdirSync('artifacts/print/9',{recursive:true});
    writeFileSync('artifacts/print/9/atlas.png',Buffer.from(data.split(',')[1],'base64'));
  } finally {await browser.close();}
})();
